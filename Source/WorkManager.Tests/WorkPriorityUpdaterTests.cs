using System;
using System.Collections.Generic;
using System.Reflection;
using System.Runtime.CompilerServices;
using HarmonyLib;
using LordKuper.Common;
using LordKuper.Common.UI;
using LordKuper.WorkManager.Cache;
using LordKuper.WorkManager.Compatibility;
using LordKuper.WorkManager.Helpers;
using RimWorld;
using Verse;
using Verse.AI;
using WorkTabCompatibility = LordKuper.WorkManager.Compatibility.WorkTab;

namespace LordKuper.WorkManager.Tests;

[TestFixture]
public class WorkPriorityUpdaterTests : StateIsolationTestBase
{
    private const int ShiftHour = 8;
    private const int MinimumSkill = 10;
    private const int WorkTabLimit = 4;
    private const int PriorityMasterLimit = 8;
    private const int RaisedBackendLimit = 9;
    private const int ValidPriority = 3;
    private const BindingFlags InstanceField = BindingFlags.Instance | BindingFlags.NonPublic;
    private static readonly PropertyInfo SettingsProperty = typeof(WorkManagerMod)
        .GetProperty(nameof(WorkManagerMod.Settings), BindingFlags.Static | BindingFlags.NonPublic)!;

    private Settings _settings = null!;
    private Settings _originalSettings = null!;
    private IDefProvider _originalDefProvider = null!;
    private WorkTabCompatibility.GetPriorityDelegate? _originalWorkTabGetter;
    private WorkTabCompatibility.SetPriorityDelegate? _originalWorkTabSetter;
    private bool _originalWorkTabActive;
    private MoreThanCapable.IsBadWorkDelegate? _originalIsBadWork;
    private bool _originalMoreThanCapableActive;
    private WorkTypeDef _workType = null!;
    private WorkTypeAssignmentRule _rule = null!;
    private WorkPriorityUpdater _updater = null!;
    private WorkManagerGameComponent _game = null!;
    private List<WorkTypeDef>? _liveDefinitions;
    private int _pawnId;

    [SetUp]
    public void SetUp()
    {
        _originalSettings = WorkManagerMod.Settings;
        _originalDefProvider = DefProvider.Current;
        _originalWorkTabGetter = WorkTabCompatibility.GetPriority;
        _originalWorkTabSetter = WorkTabCompatibility.SetPriority;
        _originalWorkTabActive = WorkTabCompatibility.WorkTabActive;
        _originalIsBadWork = MoreThanCapable.IsBadWork;
        _originalMoreThanCapableActive = MoreThanCapable.MoreThanCapableActive;

        _settings = new Settings();
        SettingsProperty.SetValue(null, _settings);
        _pawnId = 0;
        _workType = new WorkTypeDef { defName = "TestWork", relevantSkills = [new SkillDef()] };
        var defs = new FakeDefProvider();
        defs.Register(_workType);
        DefProvider.Current = defs;
        _rule = new WorkTypeAssignmentRule(_workType.defName)
        {
            DedicatedWorkerSettings = new DedicatedWorkerSettings
            {
                Mode = DedicatedWorkerMode.Constant,
                ConstantWorkerCount = 1
            }
        };
        _game = new WorkManagerGameComponent(null!);
        _game.DedicatedWorkTypes.Add(_workType);
        _updater = new WorkPriorityUpdater(null!);
        ReadField<Dictionary<WorkTypeDef, WorkTypeAssignmentRule>>(_updater, "_managedWorkTypeRules")
            .Add(_workType, _rule);
    }

    [TearDown]
    public void TearDown()
    {
        _liveDefinitions?.Remove(_workType);
        _liveDefinitions = null;
        SettingsProperty.SetValue(null, _originalSettings);
        DefProvider.Current = _originalDefProvider;
        WorkTabCompatibility.GetPriority = _originalWorkTabGetter;
        WorkTabCompatibility.SetPriority = _originalWorkTabSetter;
        WorkTabCompatibility.WorkTabActive = _originalWorkTabActive;
        MoreThanCapable.IsBadWork = _originalIsBadWork;
        MoreThanCapable.MoreThanCapableActive = _originalMoreThanCapableActive;
    }

    [TestCase(false)]
    [TestCase(true)]
    public void DedicatedFallback_RequiresMinimumSkillInclusively(bool byHour)
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _settings.SkilledWorkSafetyValve = false;
        var below = AddPawn(MinimumSkill - 1);
        var eligible = AddPawn(MinimumSkill, dangerous: true);

        AssignDedicated(byHour);

        below.GetWorkPriority(_workType).Should().Be(0);
        eligible.GetWorkPriority(_workType).Should().Be(_settings.DedicatedWorkerPriority);
    }

    [TestCase(false, true, true)]
    [TestCase(true, false, true)]
    [TestCase(true, true, false)]
    public void CommonWork_MinimumSkillAppliesOnlyWhenEnabledAndSkilled(
        bool enabled, bool skilled, bool expected)
    {
        if (enabled) _settings.SkilledWorkMinSkill = MinimumSkill;
        if (!skilled) _workType.relevantSkills = [];
        _settings.SkilledWorkSafetyValve = false;
        var commonPriorities = ReadField<Dictionary<WorkTypeDef, int>>(_game, "_assignEveryoneWorkTypes");
        commonPriorities.Add(_workType, _settings.DedicatedWorkerPriority);
        var below = AddPawn(MinimumSkill - 1);

        InvokeUpdater("AssignCommonWork");

        below.IsActiveWork(_workType).Should().Be(expected);
    }

    [TestCase(false, false)]
    [TestCase(false, true)]
    [TestCase(true, false)]
    [TestCase(true, true)]
    public void DedicatedSafetyValve_RespectsWorkerFilterAndManagement(bool byHour, bool valve)
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _settings.SkilledWorkSafetyValve = valve;
        _rule.DedicatedWorkerSettings!.ConstantWorkerCount = 2;
        var below = AddPawn(MinimumSkill - 1);
        var filtered = AddPawn(MinimumSkill + 1, allowed: false);
        var unmanaged = AddPawn(MinimumSkill + 2, false);

        AssignDedicated(byHour);

        below.IsActiveWork(_workType).Should().Be(valve);
        filtered.IsActiveWork(_workType).Should().BeFalse();
        unmanaged.IsActiveWork(_workType).Should().BeFalse();
    }

    [TestCase(false)]
    [TestCase(true)]
    public void DedicatedSafetyValve_QualifiedCandidatePreventsWaiver(bool byHour)
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _rule.DedicatedWorkerSettings!.ConstantWorkerCount = 2;
        var qualified = AddPawn(MinimumSkill);
        var below = AddPawn(MinimumSkill - 1);

        AssignDedicated(byHour);

        qualified.IsActiveWork(_workType).Should().BeTrue();
        below.IsActiveWork(_workType).Should().BeFalse();
    }

    [TestCase(false)]
    [TestCase(true)]
    public void AwakeDedication_UsesCurrentStateOnEachAssignment(bool byHour)
    {
        var higher = AddPawn(MinimumSkill, asleep: true);
        var lower = AddPawn(MinimumSkill - 1, asleep: false);

        AssignDedicated(byHour);
        higher.IsActiveWork(_workType).Should().BeTrue();
        lower.IsActiveWork(_workType).Should().BeFalse();

        _settings.UseAwakeDedicatedWorkers = true;
        higher.SetWorkPriority(_workType, 0);
        AssignDedicated(byHour);
        higher.IsActiveWork(_workType).Should().BeFalse();
        lower.IsActiveWork(_workType).Should().BeTrue();

        lower.SetWorkPriority(_workType, 0);
        RequiredTestValue.Get(RequiredTestValue.Get(lower.Pawn.jobs).curDriver).asleep = true;
        AssignDedicated(byHour);
        higher.IsActiveWork(_workType).Should().BeFalse();
        lower.IsActiveWork(_workType).Should().BeFalse();

        RequiredTestValue.Get(RequiredTestValue.Get(higher.Pawn.jobs).curDriver).asleep = false;
        AssignDedicated(byHour);
        higher.IsActiveWork(_workType).Should().BeTrue();
    }

    [Test]
    public void AwakeDedication_DoesNotFilterFutureShift()
    {
        _settings.UseAwakeDedicatedWorkers = true;
        var laterShift = AddPawn(MinimumSkill, asleep: true, hour: ShiftHour + 1);

        AssignDedicated(true);

        laterShift.IsActiveWork(_workType).Should().BeTrue();
    }

    /// <summary>
    ///     The waiver keeps the slot covered when sleep excludes the only worker who meets the threshold.
    /// </summary>
    [TestCase(false)]
    [TestCase(true)]
    public void DedicatedSafetyValve_QualifiedSleeperCannotBlockAwakeWorker(bool byHour)
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _settings.SkilledWorkSafetyValve = true;
        _settings.UseAwakeDedicatedWorkers = true;
        var sleeper = AddPawn(MinimumSkill, asleep: true);
        var awake = AddPawn(MinimumSkill - 1, asleep: false);

        AssignDedicated(byHour);

        awake.GetWorkPriority(_workType).Should().Be(_settings.DedicatedWorkerPriority);
        sleeper.IsActiveWork(_workType).Should().BeFalse();
    }

    /// <summary>
    ///     A worker who meets the threshold can still cover a future slot while currently asleep.
    /// </summary>
    [Test]
    public void DedicatedSafetyValve_FutureShiftKeepsQualifiedSleeperEligible()
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _settings.SkilledWorkSafetyValve = true;
        _settings.UseAwakeDedicatedWorkers = true;
        var qualified = AddPawn(MinimumSkill, asleep: true, hour: ShiftHour + 1);
        var below = AddPawn(MinimumSkill - 1, asleep: false, hour: ShiftHour + 1);

        AssignDedicated(true);

        qualified.GetWorkPriority(_workType).Should().Be(_settings.DedicatedWorkerPriority);
        below.IsActiveWork(_workType).Should().BeFalse();
    }

    /// <summary>
    ///     The waiver accounts for workers disqualified by the assignment's work filters.
    /// </summary>
    [TestCase(false)]
    [TestCase(true)]
    public void SkillAssignmentSafetyValve_IneligibleQualifiedWorkerCannotBlockSuitableWorker(bool dangerous)
    {
        _settings.SkilledWorkMinSkill = MinimumSkill;
        _settings.SkilledWorkSafetyValve = true;
        _settings.UseDedicatedWorkers = false;
        var qualified = AddPawn(MinimumSkill, dangerous: dangerous);
        var suitable = AddPawn(MinimumSkill - 1);
        if (!dangerous)
        {
            MoreThanCapable.MoreThanCapableActive = true;
            MoreThanCapable.IsBadWork = (pawn, _) => pawn == qualified.Pawn;
        }

        InvokeUpdater("UpdateSkillThresholdWaivers");
        InvokeUpdater("AssignWorkersBySkill");

        suitable.GetWorkPriority(_workType).Should().Be(_settings.HighestSkillPriority);
        qualified.IsActiveWork(_workType).Should().BeFalse();
    }

    [Test]
    public void ScheduledDedication_UnmanagedScheduleDoesNotPreventDayFallback()
    {
        _settings.UseScheduleForDedicatedWorkers = true;
        var managed = AddPawn(MinimumSkill, hour: -1);
        var unmanaged = AddPawn(MinimumSkill + 1, false);

        InvokeUpdater("AssignDedicatedWorkers");

        managed.IsActiveWork(_workType).Should().BeTrue();
        unmanaged.IsActiveWork(_workType).Should().BeFalse();
    }

    [TestCase(false)]
    [TestCase(true)]
    public void DedicatedRanking_UnmanagedPawnDoesNotChangeManagedWinner(bool byHour)
    {
        var higherSkill = AddPawn(MinimumSkill, learningRate: 1f);
        var fasterLearner = AddPawn(MinimumSkill - 1, learningRate: 2f);
        var unmanaged = AddPawn(MinimumSkill + 10, false, learningRate: 1f);

        AssignDedicated(byHour);

        higherSkill.IsActiveWork(_workType).Should().BeTrue();
        fasterLearner.IsActiveWork(_workType).Should().BeFalse();
        unmanaged.IsActiveWork(_workType).Should().BeFalse();
    }

    [TestCase(ShiftHour, false)]
    [TestCase(ShiftHour + 1, true)]
    public void ScheduledDedication_RespectsManualWorkTabPriorityOnlyForCoveredHour(
        int manualHour, bool expected)
    {
        var managed = AddPawn(MinimumSkill);
        var unmanaged = AddPawn(MinimumSkill + 1, false);
        MakeWorkSettingsAvailable(unmanaged.Pawn);
        WorkTabCompatibility.WorkTabActive = true;
        WorkTabCompatibility.GetPriority = (_, _, hour) => hour == manualHour ? _settings.DedicatedWorkerPriority : 0;

        AssignDedicated(true);

        managed.IsActiveWork(_workType).Should().Be(expected);
        unmanaged.IsActiveWork(_workType).Should().BeFalse();
    }

    [Test]
    public void ScheduledDedication_DoesNotCountPreviousPriorityForManagedPawn()
    {
        var managed = AddPawn(MinimumSkill);
        MakeWorkSettingsAvailable(managed.Pawn);
        WorkTabCompatibility.WorkTabActive = true;
        WorkTabCompatibility.GetPriority = (_, _, _) => _settings.DedicatedWorkerPriority;

        AssignDedicated(true);

        managed.IsActiveWork(_workType).Should().BeTrue();
    }

    [TestCase(PriorityMasterLimit, WorkTabLimit)]
    [TestCase(ValidPriority, ValidPriority)]
    [TestCase(0, 0)]
    public void ApplyingWorkTabPriority_RespectsBackendLimit(int requested, int expected)
    {
        _settings.MaxWorkTypePriority = WorkTabLimit;
        var pawn = AddPawn(MinimumSkill).Pawn;
        MakeWorkSettingsAvailable(pawn);
        WorkTabCompatibility.WorkTabActive = true;
        var delivered = -1;
        WorkTabCompatibility.SetPriority = (_, _, priority, _) => delivered = priority;

        WorkTypePriorityHelper.SetPriority(pawn, _workType, requested);

        delivered.Should().Be(expected);
    }

    [Test]
    public void PawnPriorityAutomation_RespectsDisabledWorkTypes()
    {
        var pawn = AddPawn(MinimumSkill).Pawn;
        pawn.health = new Pawn_HealthTracker(pawn);
        RequiredTestValue.Get(typeof(RaceProperties).GetField("fleshType", InstanceField))
            .SetValue(pawn.RaceProps, new FleshTypeDef());
        MakeWorkSettingsAvailable(pawn);
        WorkTabCompatibility.WorkTabActive = false;
        _liveDefinitions = RequiredTestValue.Get(DefDatabase<WorkTypeDef>.AllDefsListForReading);
        _liveDefinitions.Add(_workType);
        var disabledWorkType = new WorkTypeDef { defName = "DisabledTestWork" };
        var disabledWork = new List<WorkTypeDef>(_liveDefinitions) { disabledWorkType };
        typeof(Pawn).GetField("cachedDisabledWorkTypes", InstanceField)!.SetValue(pawn, disabledWork);

        var eligibleWithAllWorkDisabled = WorkTypePriorityHelper.CanManagePriorities(pawn);
        disabledWork.Remove(_workType);
        var eligibleWithOneEditableWorkType = WorkTypePriorityHelper.CanManagePriorities(pawn);
        var editableWorkTypeIsEligible = WorkTypePriorityHelper.CanManagePriorities(pawn, _workType);
        var disabledWorkTypeIsEligible = WorkTypePriorityHelper.CanManagePriorities(pawn, disabledWorkType);

        eligibleWithAllWorkDisabled.Should().BeFalse();
        eligibleWithOneEditableWorkType.Should().BeTrue();
        editableWorkTypeIsEligible.Should().BeTrue();
        disabledWorkTypeIsEligible.Should().BeFalse();
    }

    [TestCase(WorkTabLimit, PriorityMasterLimit, WorkTabLimit)]
    [TestCase(WorkTabLimit, ValidPriority, ValidPriority)]
    [TestCase(WorkTabLimit, 0, 0)]
    [TestCase(PriorityMasterLimit, PriorityMasterLimit, PriorityMasterLimit)]
    public void ValidatingSavedAssignEveryonePriority_UsesSelectedBackendLimit(int maxPriority,
        int savedPriority, int expected)
    {
        _settings.Version = 1;
        _settings.MaxWorkTypePriority = maxPriority;
        _rule.AssignEveryone = true;
        _rule.AssignEveryonePriority = savedPriority;
        RequiredTestValue.Get(typeof(Settings).GetField("_workTypeRules", InstanceField))
            .SetValue(_settings, new List<WorkTypeAssignmentRule> { _rule });

        _settings.Validate();

        _rule.AssignEveryonePriority.Should().Be(expected);
    }

    [TestCase(false)]
    [TestCase(true)]
    public void FirstSettingsInitialization_PreservesPriorityUnderLiveBackendLimit(bool enterGame)
    {
        SetAssignEveryoneRule(PriorityMasterLimit);
        _settings.DedicatedWorkerPriority = PriorityMasterLimit;
        var currentLimit = new PriorityLimit { Value = RaisedBackendLimit };
        _settings.SetWorkPriorityLimitProvider(() => currentLimit.Value, WorkTabLimit);
        var originalGame = Current.Game;

        try
        {
            if (enterGame)
            {
                Current.Game = (Game)RuntimeHelpers.GetUninitializedObject(typeof(Game));
                _game.LoadedGame();
                _game.AssignEveryoneWorkTypes[_workType].Should().Be(PriorityMasterLimit);
            }
            else
            {
                OpenSettingsWithoutDrawing();
            }

            _settings.MaxWorkTypePriority.Should().Be(RaisedBackendLimit);
            _settings.DedicatedWorkerPriority.Should().Be(PriorityMasterLimit);
            _rule.AssignEveryonePriority.Should().Be(PriorityMasterLimit);

            currentLimit.Value = WorkTabLimit;
            OpenSettingsWithoutDrawing();

            _settings.MaxWorkTypePriority.Should().Be(WorkTabLimit);
            _settings.DedicatedWorkerPriority.Should().Be(WorkTabLimit);
            _rule.AssignEveryonePriority.Should().Be(WorkTabLimit);
            if (enterGame) _game.AssignEveryoneWorkTypes[_workType].Should().Be(WorkTabLimit);
        }
        finally
        {
            RequiredTestValue.Get(typeof(Current).GetProperty(nameof(Current.Game))).SetValue(null, originalGame);
        }
    }

    private void OpenSettingsWithoutDrawing()
    {
        var target = RequiredTestValue.Get(typeof(Tabs).GetMethod(nameof(Tabs.DoTabs)));
        var hook = RequiredTestValue.Get(typeof(WorkPriorityUpdaterTests).GetMethod(nameof(StopBeforeDraw),
            BindingFlags.Static | BindingFlags.NonPublic));
        var harmony = new Harmony("workmanager.tests.settings-initialization");
        try
        {
            _ = harmony.Patch(target, new HarmonyMethod(hook));
            Action open = () => _settings.DoWindowContents(default);
            open.Should().ThrowExactly<DrawBoundaryReachedException>();
        }
        finally
        {
            harmony.Unpatch(target, hook);
        }
    }

    private static void StopBeforeDraw()
    {
        throw new DrawBoundaryReachedException();
    }

    private sealed class DrawBoundaryReachedException : Exception;

    [TestCase(PriorityMasterLimit, WorkTabLimit)]
    [TestCase(0, 0)]
    public void UpdatingPriorities_RefreshesBackendLimitAndCachedAssignments(int savedPriority, int expected)
    {
        SetAssignEveryoneRule(savedPriority);
        var currentLimit = new PriorityLimit { Value = RaisedBackendLimit };
        _settings.SetWorkPriorityLimitProvider(() => currentLimit.Value, currentLimit.Value);
        _game.UpdateSettingsCache();
        _game.AssignEveryoneWorkTypes[_workType].Should().Be(savedPriority);
        var loadedGame = (Game)RuntimeHelpers.GetUninitializedObject(typeof(Game));
        loadedGame.playSettings = new PlaySettings { useWorkPriorities = true };
        var originalGame = Current.Game;

        try
        {
            Current.Game = loadedGame;
            currentLimit.Value = WorkTabLimit;
            _updater.Update();

            _settings.MaxWorkTypePriority.Should().Be(WorkTabLimit);
            _rule.AssignEveryonePriority.Should().Be(expected);
            _game.AssignEveryoneWorkTypes[_workType].Should().Be(expected);

            currentLimit.Value = RaisedBackendLimit;
            _updater.Update();

            _settings.MaxWorkTypePriority.Should().Be(RaisedBackendLimit);
            _rule.AssignEveryonePriority.Should().Be(expected);
            _game.AssignEveryoneWorkTypes[_workType].Should().Be(expected);
        }
        finally
        {
            RequiredTestValue.Get(typeof(Current).GetProperty(nameof(Current.Game))).SetValue(null, originalGame);
        }
    }

    [Test]
    public void RefreshingPriorityLimit_WithoutUsableProvider_KeepsVanillaMaximum()
    {
        _settings.RefreshWorkPriorityLimit().Should().BeFalse();
        _settings.MaxWorkTypePriority.Should().Be(WorkTabLimit);

        _settings.SetWorkPriorityLimitProvider(() => 0, WorkTabLimit);

        _settings.RefreshWorkPriorityLimit().Should().BeFalse();
        _settings.MaxWorkTypePriority.Should().Be(WorkTabLimit);
    }

    [Test]
    public void WritingSettings_WithoutActiveGame_DoesNotRebuildStaleAssignmentCache()
    {
        if (Current.Game != null) throw new AssertionException("Expected a game-less test context.");
        SetAssignEveryoneRule(PriorityMasterLimit);
        _settings.SetWorkPriorityLimitProvider(() => WorkTabLimit, RaisedBackendLimit);
        _game.UpdateSettingsCache();
        var mod = (WorkManagerMod)RuntimeHelpers.GetUninitializedObject(typeof(WorkManagerMod));

        mod.WriteSettings();

        _rule.AssignEveryonePriority.Should().Be(WorkTabLimit);
        _game.AssignEveryoneWorkTypes[_workType].Should().Be(PriorityMasterLimit);
    }

    private void SetAssignEveryoneRule(int savedPriority)
    {
        _settings.Version = 1;
        _rule.AssignEveryone = true;
        _rule.AssignEveryonePriority = savedPriority;
        RequiredTestValue.Get(typeof(Settings).GetField("_workTypeRules", InstanceField))
            .SetValue(_settings, new List<WorkTypeAssignmentRule> { WorkTypeAssignmentRule.CreateRule(null), _rule });
        _liveDefinitions = RequiredTestValue.Get(DefDatabase<WorkTypeDef>.AllDefsListForReading);
        _liveDefinitions.Add(_workType);
    }

    private sealed class PriorityLimit
    {
        internal int Value { get; set; }
    }

    private void AssignDedicated(bool byHour)
    {
        InvokeUpdater("UpdateSkillThresholdWaivers");
        List<WorkTypeAssignmentRule> rules = [_rule];
        if (byHour)
        {
            var awakeHour = _settings.UseAwakeDedicatedWorkers ? ShiftHour : -1;
            InvokeUpdater("TryAssignDedicatedWorkersBySchedule", _rule, rules, awakeHour);
        }
        else
        {
            InvokeUpdater("AssignDedicatedWorkersForDay", _rule, rules);
        }
    }

    // Populate the updater's precomputed input snapshot without starting a game or simulating a tick.
    private PawnCache AddPawn(int skill, bool managed = true, bool allowed = true, bool dangerous = false,
        float learningRate = 1f, bool? asleep = null, int hour = ShiftHour)
    {
        var pawn = new Pawn
        {
            def = new ThingDef { race = new RaceProperties { alwaysAwake = true } },
            Name = new NameSingle($"Test worker {_pawnId}"),
            thingIDNumber = _pawnId++
        };
        pawn.skills = new Pawn_SkillTracker(pawn);
        typeof(Pawn).GetField("cachedDisabledWorkTypes", InstanceField)!.SetValue(pawn, new List<WorkTypeDef>());
        if (asleep is { } sleeping)
        {
            pawn.health = new Pawn_HealthTracker(pawn);
            pawn.jobs = new Pawn_JobTracker(pawn)
            {
                curJob = new Job(),
                curDriver = new JobDriver_Wait { asleep = sleeping }
            };
        }
        var cache = new PawnCache(pawn);
        typeof(PawnCache).GetProperty(nameof(PawnCache.IsManaged))!.SetValue(cache, managed);
        typeof(PawnCache).GetProperty(nameof(PawnCache.IsCapable))!.SetValue(cache, true);
        ReadField<Dictionary<WorkTypeDef, bool>>(cache, "_managedWorkTypes").Add(_workType, managed);
        ReadField<Dictionary<WorkTypeDef, bool>>(cache, "_allowedWorkTypes").Add(_workType, allowed);
        if (hour >= 0) ReadField<bool[]>(cache, "_workHours")[hour] = true;
        var skillCache = typeof(PawnCache).GetProperty("Skill", InstanceField)!.GetValue(cache)!;
        ReadField<Dictionary<WorkTypeDef, int>>(skillCache, "_workSkillLevels").Add(_workType, skill);
        ReadField<Dictionary<WorkTypeDef, float>>(skillCache, "_workSkillLearningRates").Add(_workType, learningRate);
        var workCache = typeof(PawnCache).GetProperty("Work", InstanceField)!.GetValue(cache)!;
        ReadField<Dictionary<WorkTypeDef, bool>>(workCache, "_dangerousWorkTypes").Add(_workType, dangerous);
        ReadField<Dictionary<WorkTypeDef, Passion>>(workCache, "_workPassions").Add(_workType, Passion.None);

        ReadField<HashSet<PawnCache>>(_updater, "_capablePawns").Add(cache);
        ReadField<Dictionary<Pawn, PawnCache>>(_updater, "_pawnCache").Add(pawn, cache);
        return cache;
    }

    private static void MakeWorkSettingsAvailable(Pawn pawn)
    {
        pawn.workSettings = new Pawn_WorkSettings(pawn);
        var priorities = RuntimeHelpers.GetUninitializedObject(typeof(DefMap<WorkTypeDef, int>));
        typeof(Pawn_WorkSettings).GetField("priorities", InstanceField)!.SetValue(pawn.workSettings, priorities);
    }

    private void InvokeUpdater(string method, params object[] arguments)
    {
        typeof(WorkPriorityUpdater).GetMethod(method, InstanceField)!.Invoke(_updater, arguments);
    }

    private static T ReadField<T>(object instance, string name)
    {
        return (T)instance.GetType().GetField(name, InstanceField)!.GetValue(instance)!;
    }
}
