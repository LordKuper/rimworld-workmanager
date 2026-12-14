using System;
using LordKuper.WorkManager.Compatibility;
using Verse;

namespace LordKuper.WorkManager.Helpers;

/// <summary>
///     Provides helper methods for getting and setting work type priorities for pawns,
///     supporting compatibility with WorkTab if active.
/// </summary>
internal static class WorkTypePriorityHelper
{
    /// <summary>
    ///     Checks whether a pawn shown in the Work table supports automatic priority management.
    /// </summary>
    internal static bool CanManagePriorities(Pawn pawn, WorkTypeDef? workType = null)
    {
        if (pawn is not { Dead: false, workSettings.EverWork: true, skills: not null, RaceProps.IsMechanoid: false } ||
            pawn.DevelopmentalStage.Baby() || (WorkTab.WorkTabActive && pawn.story == null)) return false;
        return workType != null
            ? !pawn.WorkTypeIsDisabled(workType)
            : DefDatabase<WorkTypeDef>.AllDefsListForReading?.Any(type => !pawn.WorkTypeIsDisabled(type)) == true;
    }

    /// <summary>
    ///     Gets the priority of the specified work type for the given pawn.
    ///     Uses WorkTab if it is active; otherwise, uses the pawn's work settings.
    /// </summary>
    /// <param name="pawn">The pawn whose work priority is being queried.</param>
    /// <param name="workType">The work type definition.</param>
    /// <param name="hour">A specific WorkTab hour, or -1 for the usual priority lookup.</param>
    /// <returns>The priority value for the specified work type.</returns>
    internal static int GetPriority(Pawn pawn, WorkTypeDef workType, int hour = -1)
    {
        if (pawn.workSettings is not { EverWork: true })
            return 0;
        return WorkTab.WorkTabActive
            ? WorkTab.GetPriority!(pawn, workType, hour)
            : pawn.workSettings.GetPriority(workType);
    }

    /// <summary>
    ///     Sets the priority of the specified work type for the given pawn.
    ///     Uses WorkTab if it is active; otherwise, sets the priority in the pawn's work settings.
    ///     Limits the value to the maximum accepted by the active priority backend.
    /// </summary>
    /// <param name="pawn">The pawn whose work priority is being set.</param>
    /// <param name="workType">The work type definition.</param>
    /// <param name="priority">The priority value to set.</param>
    internal static void SetPriority(Pawn pawn, WorkTypeDef workType, int priority)
    {
        if (pawn.workSettings is not { EverWork: true })
            return;
        priority = Math.Min(priority, WorkManagerMod.Settings.MaxWorkTypePriority);
        if (WorkTab.WorkTabActive)
        {
            WorkTab.SetPriority!(pawn, workType, priority, null);
            return;
        }
        pawn.workSettings.SetPriority(workType, priority);
    }
}
