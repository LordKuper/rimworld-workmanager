using System.Reflection;
using RimWorld;
using Verse;

namespace LordKuper.WorkManager.Tests;

[TestFixture]
public class ScheduleEligibilityTests
{
    [Test]
    public void ScheduleAutomation_RejectsSubhumanWithTimetable_AC3()
    {
        var pawn = new Pawn { def = new ThingDef { race = new RaceProperties() } };
        pawn.health = new Pawn_HealthTracker(pawn);
        pawn.skills = new Pawn_SkillTracker(pawn);
        pawn.story = new Pawn_StoryTracker(pawn);
        pawn.timetable = new Pawn_TimetableTracker(pawn);
        var mutant = new Pawn_MutantTracker(pawn);
        RequiredTestValue.Get(typeof(Pawn_MutantTracker).GetField("def", BindingFlags.Instance | BindingFlags.NonPublic))
            .SetValue(mutant, new MutantDef { consideredSubhuman = true });

        var eligibleAsColonist = ScheduleUpdater.CanManageSchedule(pawn);
        pawn.mutant = mutant;
        var eligibleAsSubhuman = ScheduleUpdater.CanManageSchedule(pawn);

        eligibleAsColonist.Should().BeTrue();
        eligibleAsSubhuman.Should().BeFalse();
    }
}
