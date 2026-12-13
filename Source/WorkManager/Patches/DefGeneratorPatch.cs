using System;
using System.Linq;
using HarmonyLib;
using JetBrains.Annotations;
using LordKuper.WorkManager.DefOfs;
using RimWorld;

namespace LordKuper.WorkManager.Patches;

/// <summary>
///     Harmony patch for <see cref="DefGenerator.GenerateImpliedDefs_PreResolve" /> to inject custom pawn columns.
/// </summary>
[HarmonyPatch(typeof(DefGenerator), nameof(DefGenerator.GenerateImpliedDefs_PreResolve))]
[HarmonyBefore("fluffy.worktab")]
[UsedImplicitly]
public static class DefGeneratorPatch
{
    /// <summary>
    ///     Inserts <paramref name="column" /> immediately before the first column of <paramref name="table" /> matched by
    ///     <paramref name="target" />. If no column matches, the column is appended to the end instead.
    /// </summary>
    /// <param name="table">The pawn table to modify.</param>
    /// <param name="column">The column to insert.</param>
    /// <param name="target">Predicate identifying the column to insert before.</param>
    private static void InsertBefore(PawnTableDef table, PawnColumnDef column, Func<PawnColumnDef, bool> target)
    {
        if (table.columns is not { } columns) return;
        var targetIndex = columns.FindIndex(x => x != null && target(x));
        if (targetIndex < 0)
        {
            Logger.LogWarning(
                $"Target column not found in '{table.defName}' table; appending '{column.defName}' to the end." +
                Environment.NewLine +
                $"Registered columns: {string.Join(", ", columns.Select(c => c?.defName))}");
            columns.Add(column);
            return;
        }
        columns.Insert(targetIndex, column);
    }

    /// <summary>
    ///     Postfix method that inserts custom pawn columns into the Work and Restrict tables.
    ///     <see cref="PawnColumnDefOf.AutoWorkPriorities" /> is inserted before the first column whose defName starts with
    ///     "WorkPriority"; <see cref="PawnColumnDefOf.AutoWorkSchedule" /> is inserted before the "Timetable" column.
    /// </summary>
    [UsedImplicitly]
    public static void Postfix()
    {
        if (PawnTableDefOf.Work is { } work)
            InsertBefore(work, PawnColumnDefOf.AutoWorkPriorities,
                x => x.defName?.StartsWith("WorkPriority", StringComparison.Ordinal) == true);
        if (PawnTableDefOf.Restrict is { } restrict)
            InsertBefore(restrict, PawnColumnDefOf.AutoWorkSchedule,
                x => string.Equals(x.defName, "Timetable", StringComparison.Ordinal));
    }
}
