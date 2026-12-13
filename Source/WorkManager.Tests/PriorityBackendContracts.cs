using System;
using System.Diagnostics.CodeAnalysis;
using LordKuper.WorkManager.Tests;
using RimWorld;

namespace PriorityMod.Core
{
    /// <summary>
    ///     Provides the reflected settings shape of PriorityMaster for tests that do not load optional mods.
    /// </summary>
    internal static class PriorityMaster
    {
        [SuppressMessage("ReSharper", "InconsistentNaming",
            Justification = "PriorityMaster exposes this exact field name to the compatibility code.")]
        public static readonly BackendSettings settings = new();

        internal sealed class BackendSettings
        {
            public int MaxPriority { get; set; } = PriorityMasterCompatibilityTests.PriorityMasterLimit;

            public int GetMaxPriority()
            {
                return MaxPriority;
            }
        }
    }
}

namespace WorkTab
{
    /// <summary>
    ///     Provides the legacy Work Tab tracker signature as an isolated Harmony patch target.
    /// </summary>
    internal sealed class PriorityTracker
    {
        public void SetPriority(WorkGiverDef workGiver, int priority, int hour, bool increment)
        {
            ArgumentOutOfRangeException.ThrowIfNegative(priority);
        }
    }
}
