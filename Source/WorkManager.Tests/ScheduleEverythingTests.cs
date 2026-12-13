using System.Collections.Generic;
using System.Reflection;
using System.Runtime.CompilerServices;
using LordKuper.WorkManager.Compatibility;
using RimWorld;
using Verse;

namespace LordKuper.WorkManager.Tests;

[TestFixture]
public class ScheduleEverythingTests
{
    private const string ProviderPackage = "Mazo.Schedules";
    private const string OtherPackage = "example.OtherScheduleMod";
    private const string DisabledWork = "DisabledWork";
    private const string EnabledWork = "EnabledWork";
    private const string UnlistedWork = "UnlistedWork";

    [Test]
    public void MissingProvider_LeavesAllChoicesAvailable()
    {
        List<TimeAssignmentDef> assignments = [
            Assignment(DisabledWork, ProviderPackage), Assignment(EnabledWork, OtherPackage)
        ];

        ScheduleEverything.GetVisibleAssignments(assignments).Should().Equal(assignments);
    }

    [TestCase(DisabledWork, ProviderPackage, false)]
    [TestCase(EnabledWork, ProviderPackage, true)]
    [TestCase(UnlistedWork, ProviderPackage, true)]
    [TestCase(null, ProviderPackage, true)]
    [TestCase(DisabledWork, OtherPackage, true)]
    [TestCase(DisabledWork, null, true)]
    public void ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments(
        string? name, string? package, bool expected)
    {
        var assignment = Assignment(name, package);
        var enabled = new Dictionary<string, bool> { [DisabledWork] = false, [EnabledWork] = true };
        var visible = typeof(ScheduleEverything)
            .GetMethod("IsAssignmentVisible", BindingFlags.Static | BindingFlags.NonPublic)!;

        var result = (bool)visible.Invoke(null, [assignment, enabled])!;

        result.Should().Be(expected);
    }

    /// <summary>
    ///     Creates a standalone assignment or an uninitialized definition when testing a missing name.
    /// </summary>
    private static TimeAssignmentDef Assignment(string? name, string? package)
    {
        var assignment = name == null
            ? (TimeAssignmentDef)RuntimeHelpers.GetUninitializedObject(typeof(TimeAssignmentDef))
            : new TimeAssignmentDef { defName = name };
        if (package == null) return assignment;
        var pack = (ModContentPack)RuntimeHelpers.GetUninitializedObject(typeof(ModContentPack));
        typeof(ModContentPack).GetField("packageIdPlayerFacingInt", BindingFlags.Instance | BindingFlags.NonPublic)!
            .SetValue(pack, package);
        assignment.modContentPack = pack;
        return assignment;
    }
}
