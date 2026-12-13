using System;
using System.Collections.Generic;
using HarmonyLib;
using LordKuper.WorkManager.Patches;
using Verse;

namespace LordKuper.WorkManager.Compatibility;

/// <summary>
///     Provides compatibility integration with the WorkTab mod.
/// </summary>
internal static class WorkTab
{
    /// <summary>
    ///     Delegate for retrieving a pawn's work priority for a specific work type and hour.
    /// </summary>
    internal static GetPriorityDelegate? GetPriority;

    /// <summary>
    ///     Delegate for setting a pawn's work priority for a specific work type, priority, and list of hours.
    /// </summary>
    internal static SetPriorityDelegate? SetPriority;

    /// <summary>
    ///     Indicates whether the Work Tab mod is active.
    /// </summary>
    internal static bool WorkTabActive;

    /// <summary>
    ///     Indicates whether the WorkTab compatibility has been initialized.
    /// </summary>
    private static bool _isInitialized;

    /// <summary>
    ///     Initializes WorkTab compatibility by applying patches and setting up delegates for priority management.
    /// </summary>
    /// <param name="harmony">The Harmony instance used for patching.</param>
    internal static void Initialize(Harmony harmony)
    {
        if (_isInitialized) return;
        _isInitialized = true;
        WorkTabActive = LoadedModManager.RunningModsListForReading?.Any(m =>
            "fluffy.worktab".Equals(m?.PackageId, StringComparison.OrdinalIgnoreCase) ||
            "mbesh.WorkTab".Equals(m?.PackageId, StringComparison.OrdinalIgnoreCase)) == true;
        if (!WorkTabActive) return;
#if DEBUG
        Logger.LogMessage("WorkTab detected.");
#endif
        try
        {
            var pawnExtensions = AccessTools.TypeByName("WorkTab.Pawn_Extensions") ??
                                 throw new InvalidOperationException(
                                     "Could not find 'Pawn_Extensions' type.");
            var getPriority = AccessTools.Method(pawnExtensions, "GetPriority",
                                  [typeof(Pawn), typeof(WorkTypeDef), typeof(int)]) ??
                              throw new InvalidOperationException("Could not find the 'GetPriority' method.");
            GetPriority = AccessTools.MethodDelegate<GetPriorityDelegate>(getPriority);
            if (GetPriority == null)
                throw new InvalidOperationException(
                    "Could not create 'GetPriority' method delegate.");
            var setPriority = AccessTools.Method(pawnExtensions, "SetPriority",
                                  [typeof(Pawn), typeof(WorkTypeDef), typeof(int), typeof(List<int>)]) ??
                              throw new InvalidOperationException("Could not find the 'SetPriority' method.");
            SetPriority = AccessTools.MethodDelegate<SetPriorityDelegate>(setPriority);
            if (SetPriority == null)
                throw new InvalidOperationException(
                    "Could not create 'SetPriority' method delegate.");
            var settingsType = pawnExtensions.Assembly.GetType("WorkTab.Settings") ??
                               throw new InvalidOperationException(
                                   "Could not find 'WorkTab.Settings' type.");
            var maxPriorityField = AccessTools.Field(settingsType, "maxPriority") ??
                                   throw new InvalidOperationException("Could not find the 'maxPriority' field.");
            var readMaxPriority = AccessTools.StaticFieldRefAccess<int>(maxPriorityField) ??
                                  throw new InvalidOperationException("Could not read the Work Tab priority limit.");
            var maxPriority = readMaxPriority();
            if (maxPriority <= 0)
                throw new InvalidOperationException("Invalid max priority.");
            WorkTabPatch.Apply(harmony);
            WorkManagerMod.Settings.SetWorkPriorityLimitProvider(() => readMaxPriority(), maxPriority);
        }
        catch (Exception e)
        {
            Logger.LogError("Failed to initialize WorkTab compatibility.", e);
            WorkTabActive = false;
            GetPriority = null;
            SetPriority = null;
        }
#if DEBUG
        Logger.LogMessage($"Max priority is {WorkManagerMod.Settings.MaxWorkTypePriority}.");
#endif
    }

    /// <summary>
    ///     Delegate signature for retrieving a pawn's work priority for a given work type and hour.
    /// </summary>
    /// <param name="pawn">The pawn whose priority is being queried.</param>
    /// <param name="workType">The work type definition.</param>
    /// <param name="hour">The hour for which the priority is requested.</param>
    /// <returns>The work priority as an integer.</returns>
    internal delegate int GetPriorityDelegate(Pawn pawn, WorkTypeDef workType, int hour);

    /// <summary>
    ///     Delegate signature for setting a pawn's work priority for a given work type, priority, and list of hours.
    /// </summary>
    /// <param name="pawn">The pawn whose priority is being set.</param>
    /// <param name="workType">The work type definition.</param>
    /// <param name="priority">The priority value to set.</param>
    /// <param name="hours">The list of hours for which to set the priority.</param>
    internal delegate void SetPriorityDelegate(Pawn pawn, WorkTypeDef workType, int priority,
        List<int>? hours);
}
