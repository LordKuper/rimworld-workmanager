using System;
using System.Collections.Generic;
using System.Reflection;
using System.Runtime.CompilerServices;
using HarmonyLib;
using LordKuper.WorkManager.Compatibility;
using Verse;
using PriorityMasterFixture = PriorityMod.Core.PriorityMaster;
using WorkTabCompatibility = LordKuper.WorkManager.Compatibility.WorkTab;

namespace LordKuper.WorkManager.Tests;

[TestFixture]
public class PriorityMasterCompatibilityTests : StateIsolationTestBase
{
    internal const int PriorityMasterLimit = 8;
    private const int RaisedLimit = 9;
    private const int WorkTabLimit = 4;
    private const string PriorityMasterPackage = "Lauriichan.PriorityMaster";
    private const string LegacyWorkTab = "fluffy.worktab";
    private const string WorkTabFork = "mbesh.WorkTab";
    private const string DifferentPatchOwner = "test.different-priority-owner";
    private const BindingFlags StaticNonPublic = BindingFlags.Static | BindingFlags.NonPublic;
    private static readonly PropertyInfo SettingsProperty = RequiredTestValue.Get(typeof(WorkManagerMod)
        .GetProperty(nameof(WorkManagerMod.Settings), StaticNonPublic));
    private static readonly FieldInfo PriorityMasterInitialized = RequiredTestValue.Get(
        typeof(PriorityMaster).GetField("_isInitialized", StaticNonPublic));
    private static readonly FieldInfo PriorityMasterActive = RequiredTestValue.Get(
        typeof(PriorityMaster).GetField("_priorityMasterActive", StaticNonPublic));
    private static readonly MethodInfo TrackerSetter = RequiredTestValue.Get(
        typeof(WorkTab.PriorityTracker).GetMethod(nameof(WorkTab.PriorityTracker.SetPriority)));

    private Settings? _originalSettings;
    private object? _originalPriorityMasterInitialized;
    private object? _originalPriorityMasterActive;
    private bool _originalWorkTabActive;
    private WorkTabCompatibility.SetPriorityDelegate? _originalWorkTabSetter;
    private int _originalFixtureLimit;
    private List<ModContentPack> _runningMods = null!;
    private readonly List<ModContentPack> _addedMods = [];

    [SetUp]
    public void SetUp()
    {
        _originalSettings = WorkManagerMod.Settings;
        _originalPriorityMasterInitialized = PriorityMasterInitialized.GetValue(null);
        _originalPriorityMasterActive = PriorityMasterActive.GetValue(null);
        _originalWorkTabActive = WorkTabCompatibility.WorkTabActive;
        _originalWorkTabSetter = WorkTabCompatibility.SetPriority;
        _originalFixtureLimit = PriorityMasterFixture.settings.MaxPriority;
        PriorityMasterFixture.settings.MaxPriority = PriorityMasterLimit;
        _runningMods = RequiredTestValue.Get(LoadedModManager.RunningModsListForReading);
        SettingsProperty.SetValue(null, new Settings { MaxWorkTypePriority = WorkTabLimit });
        PriorityMasterInitialized.SetValue(null, false);
        AddMod(PriorityMasterPackage);
    }

    [TearDown]
    public void TearDown()
    {
        foreach (var mod in _addedMods)
        {
            _runningMods.Remove(mod);
        }
        _addedMods.Clear();
        SettingsProperty.SetValue(null, _originalSettings);
        PriorityMasterInitialized.SetValue(null, _originalPriorityMasterInitialized);
        PriorityMasterActive.SetValue(null, _originalPriorityMasterActive);
        WorkTabCompatibility.WorkTabActive = _originalWorkTabActive;
        WorkTabCompatibility.SetPriority = _originalWorkTabSetter;
        PriorityMasterFixture.settings.MaxPriority = _originalFixtureLimit;
    }

    [TestCase(null, null, null, PriorityMasterLimit)]
    [TestCase(WorkTabFork, null, null, WorkTabLimit)]
    [TestCase(LegacyWorkTab, null, null, WorkTabLimit)]
    [TestCase(LegacyWorkTab, PriorityMasterPackage, nameof(PriorityRedirectTranspiler), PriorityMasterLimit)]
    [TestCase(LegacyWorkTab, DifferentPatchOwner, nameof(PriorityRedirectTranspiler), WorkTabLimit)]
    [TestCase(LegacyWorkTab, PriorityMasterPackage, nameof(UnrelatedTranspiler), WorkTabLimit)]
    public void InitializingPriorityMaster_UsesLimitForActiveBackend(string? workTabPackage, string? patchOwner,
        string? patchMethod, int expected)
    {
        WorkTabCompatibility.WorkTabActive = workTabPackage != null;
        WorkTabCompatibility.SetPriority = workTabPackage == null ? null : WriteThroughFixture;
        if (workTabPackage != null) AddMod(workTabPackage);
        WithTrackerTranspiler(patchOwner, patchMethod, () =>
        {
            PriorityMaster.Initialize();

            WorkManagerMod.Settings.MaxWorkTypePriority.Should().Be(expected);
        });
    }

    [TestCase(false)]
    [TestCase(true)]
    public void RefreshingPriorityMasterLimit_UsesLatestValueFromBoundProvider(bool patchedWorkTab)
    {
        WorkTabCompatibility.WorkTabActive = patchedWorkTab;
        WorkTabCompatibility.SetPriority = patchedWorkTab ? WriteThroughFixture : null;
        if (patchedWorkTab) AddMod(LegacyWorkTab);
        PriorityMasterFixture.settings.MaxPriority = RaisedLimit;
        WithTrackerTranspiler(patchedWorkTab ? PriorityMasterPackage : null,
            patchedWorkTab ? nameof(PriorityRedirectTranspiler) : null, () =>
            {
                PriorityMaster.Initialize();
                var settings = WorkManagerMod.Settings;
                settings.MaxWorkTypePriority.Should().Be(RaisedLimit);

                PriorityMasterFixture.settings.MaxPriority = WorkTabLimit;
                settings.RefreshWorkPriorityLimit().Should().BeTrue();
                settings.MaxWorkTypePriority.Should().Be(WorkTabLimit);

                PriorityMasterFixture.settings.MaxPriority = RaisedLimit;
                settings.RefreshWorkPriorityLimit().Should().BeTrue();
                settings.MaxWorkTypePriority.Should().Be(RaisedLimit);
            });
    }

    private static void WithTrackerTranspiler(string? patchOwner, string? patchMethod, Action action)
    {
        var harmony = patchOwner == null ? null : new Harmony(patchOwner);
        var transpiler = patchMethod == null
            ? null
            : RequiredTestValue.Get(typeof(PriorityMasterCompatibilityTests).GetMethod(patchMethod, StaticNonPublic));

        try
        {
            if (harmony != null && transpiler != null)
                _ = harmony.Patch(TrackerSetter, transpiler: new HarmonyMethod(transpiler));

            action();
        }
        finally
        {
            if (harmony != null && transpiler != null)
                harmony.Unpatch(TrackerSetter, transpiler);
        }
    }

    private void AddMod(string packageId)
    {
        var mod = (ModContentPack)RuntimeHelpers.GetUninitializedObject(typeof(ModContentPack));
        RequiredTestValue.Get(typeof(ModContentPack).GetField("packageIdInt",
            BindingFlags.Instance | BindingFlags.NonPublic)).SetValue(mod, packageId);
        _runningMods.Add(mod);
        _addedMods.Add(mod);
    }

    private static void WriteThroughFixture(Pawn pawn, WorkTypeDef workType, int priority, List<int>? hours)
    {
        throw new InvalidOperationException("This fixture exercises backend discovery without writing a priority.");
    }

    private static IEnumerable<CodeInstruction> PriorityRedirectTranspiler(IEnumerable<CodeInstruction> instructions)
    {
        return instructions;
    }

    private static IEnumerable<CodeInstruction> UnrelatedTranspiler(IEnumerable<CodeInstruction> instructions)
    {
        return instructions;
    }
}
