using System;
using System.Collections.Generic;
using System.Reflection;
using RimWorld;
using Verse;

namespace LordKuper.WorkManager.Compatibility;

internal static class ScheduleEverything
{
    private const string PackageId = "Mazo.Schedules";
    private static readonly (FieldInfo? Settings, FieldInfo? WorkTypes) Fields = FindFields();
    private static bool _settingsUnreadable;

    private static (FieldInfo? Settings, FieldInfo? WorkTypes) FindFields()
    {
        var mod = LoadedModManager.RunningModsListForReading?.Find(pack =>
            PackageId.Equals(pack?.PackageIdPlayerFacing, StringComparison.OrdinalIgnoreCase));
        if (mod == null) return default;
        try
        {
            foreach (var assembly in mod.assemblies?.loadedAssemblies ?? [])
            {
                var settings = assembly.GetType("MazoScheduleMod.MazoScheduleMod")
                    ?.GetField("Settings", BindingFlags.Public | BindingFlags.Static);
                var workTypes = settings?.FieldType.GetField("worktypeEnabled",
                    BindingFlags.Public | BindingFlags.Instance);
                if (workTypes != null &&
                    typeof(IReadOnlyDictionary<string, bool>).IsAssignableFrom(workTypes.FieldType))
                    return (settings, workTypes);
            }
            Logger.LogWarning("Could not find Schedule Everything work type settings.");
        }
        catch (Exception e)
        {
            Logger.LogWarning("Could not resolve Schedule Everything work type settings.", e);
        }
        return default;
    }

    internal static List<TimeAssignmentDef> GetVisibleAssignments(
        List<TimeAssignmentDef> assignments)
    {
        if (_settingsUnreadable || Fields.Settings == null || Fields.WorkTypes == null)
            return assignments;
        try
        {
            var settings = Fields.Settings.GetValue(null);
            if (settings == null ||
                Fields.WorkTypes.GetValue(settings) is not IReadOnlyDictionary<string, bool>
                    enabled)
                return assignments;
            return assignments.FindAll(assignment => IsAssignmentVisible(assignment, enabled));
        }
        catch (Exception e)
        {
            _settingsUnreadable = true;
            Logger.LogWarning("Could not read Schedule Everything work type settings.", e);
            return assignments;
        }
    }

    private static bool IsAssignmentVisible(Def assignment,
        IReadOnlyDictionary<string, bool> enabled)
    {
        return !PackageId.Equals(assignment.modContentPack?.PackageIdPlayerFacing,
                   StringComparison.OrdinalIgnoreCase) ||
               assignment.defName is not { } defName ||
               !enabled.TryGetValue(defName, out var isEnabled) || isEnabled;
    }
}
