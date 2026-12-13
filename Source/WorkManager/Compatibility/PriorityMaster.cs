using System;
using System.Linq;
using System.Reflection;
using HarmonyLib;
using RimWorld;
using Verse;

namespace LordKuper.WorkManager.Compatibility;

/// <summary>
///     Provides compatibility integration with the PriorityMaster mod, which expands the vanilla work priority range.
/// </summary>
internal static class PriorityMaster
{
    private const string ModId = "Lauriichan.PriorityMaster";

    /// <summary>
    ///     Indicates whether the PriorityMaster mod is active.
    /// </summary>
    private static bool _priorityMasterActive;

    /// <summary>
    ///     Indicates whether the PriorityMaster compatibility has been initialized.
    /// </summary>
    private static bool _isInitialized;

    /// <summary>
    ///     Initializes PriorityMaster compatibility by reading the mod's configured maximum work priority.
    /// </summary>
    /// <remarks>
    ///     PriorityMaster's maximum applies to vanilla priorities and to Work Tab only if PriorityMaster patched
    ///     the work giver priority setter used by that Work Tab assembly.
    /// </remarks>
    internal static void Initialize()
    {
        if (_isInitialized) return;
        _isInitialized = true;
        _priorityMasterActive = LoadedModManager.RunningModsListForReading?.Any(m =>
            ModId.Equals(m?.PackageId, StringComparison.OrdinalIgnoreCase)) == true;
        if (!_priorityMasterActive) return;
#if DEBUG
        Logger.LogMessage("PriorityMaster detected.");
#endif
        try
        {
            var workTabAssembly = WorkTab.SetPriority?.Method.DeclaringType?.Assembly;
            if (!CanUsePriorityMasterLimit(WorkTab.WorkTabActive, workTabAssembly)) return;
            var modType = AccessTools.TypeByName("PriorityMod.Core.PriorityMaster") ??
                          throw new InvalidOperationException(
                              "Could not find 'PriorityMod.Core.PriorityMaster' type.");
            var settings = AccessTools.Field(modType, "settings")?.GetValue(null) ??
                           throw new InvalidOperationException(
                               "PriorityMaster settings are not loaded.");
            var getMaxPriority = AccessTools.Method(settings.GetType(), "GetMaxPriority", Type.EmptyTypes) ??
                                 throw new InvalidOperationException("Could not find the 'GetMaxPriority' method.");
            var readMaxPriority = AccessTools.MethodDelegate<Func<int>>(getMaxPriority, settings) ??
                                  throw new InvalidOperationException("Could not read the PriorityMaster priority limit.");
            var maxPriority = readMaxPriority();
            if (maxPriority <= 0)
                throw new InvalidOperationException("Invalid max priority.");
            WorkManagerMod.Settings.SetWorkPriorityLimitProvider(readMaxPriority, maxPriority);
        }
        catch (Exception e)
        {
            Logger.LogError("Failed to initialize PriorityMaster compatibility.", e);
            _priorityMasterActive = false;
        }
#if DEBUG
        Logger.LogMessage($"Max priority is {WorkManagerMod.Settings.MaxWorkTypePriority}.");
#endif
    }

    private static bool CanUsePriorityMasterLimit(bool workTabActive, Assembly? workTabAssembly)
    {
        if (!workTabActive) return true;
        var tracker = workTabAssembly?.GetType("WorkTab.PriorityTracker");
        if (tracker == null) return false;
        var target = AccessTools.Method(tracker, "SetPriority",
            [typeof(WorkGiverDef), typeof(int), typeof(int), typeof(bool)]);
        if (target == null) return false;
        return Harmony.GetPatchInfo(target)?.Transpilers?.Any(patch =>
            patch is { owner: ModId, PatchMethod.Name: "PriorityRedirectTranspiler" }) == true;
    }
}
