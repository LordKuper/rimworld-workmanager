using System;
using System.Collections.Concurrent;
using UnityEngine;
using Verse;
using static LordKuper.Common.Resources.Strings;

namespace LordKuper.WorkManager;

internal static class Resources
{
    internal static class Strings
    {
        internal static readonly string GlobalDisableTooltip =
            "WorkManager.GlobalDisableTooltip".Translate();

        internal static readonly string GlobalEnableTooltip =
            "WorkManager.GlobalEnableTooltip".Translate();

        internal static readonly string ModTitle =
            $"{WorkManagerMod.ModId}.{nameof(ModTitle)}".Translate();

        internal static readonly string OpenSettingsTooltip =
            $"{WorkManagerMod.ModId}.{nameof(OpenSettingsTooltip)}".Translate();

        internal static readonly string PawnDisableTooltip =
            "WorkManager.PawnDisableTooltip".Translate();

        internal static readonly string PawnEnableTooltip =
            "WorkManager.PawnEnableTooltip".Translate();

        internal static readonly string PawnScheduleDisableTooltip =
            "WorkManager.PawnScheduleDisableTooltip".Translate();

        internal static readonly string PawnScheduleEnableTooltip =
            "WorkManager.PawnScheduleEnableTooltip".Translate();

        internal static readonly string UpdateNowTooltip =
            $"{WorkManagerMod.ModId}.{nameof(UpdateNowTooltip)}".Translate();

        internal static readonly string WorkTypeDisableTooltip =
            "WorkManager.WorkTypeDisableTooltip".Translate();

        internal static readonly string WorkTypeEnableTooltip =
            "WorkManager.WorkTypeEnableTooltip".Translate();

        /// <summary>
        ///     Provides localized labels and tooltips for <see cref="WorkManager.DedicatedWorkerMode" /> values.
        /// </summary>
        internal static class DedicatedWorkerMode
        {
            /// <summary>
            ///     Caches translated labels for each <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            private static readonly ConcurrentDictionary<WorkManager.DedicatedWorkerMode, string>
                Labels = new();

            /// <summary>
            ///     Caches translated tooltips for each <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            private static readonly ConcurrentDictionary<WorkManager.DedicatedWorkerMode, string>
                Tooltips = new();

            /// <summary>
            ///     Gets the localized label for the specified <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            /// <param name="mode">The dedicated worker mode, or <c>null</c> for the default label.</param>
            /// <returns>The translated label string.</returns>
            public static string GetDedicatedWorkerModeLabel(WorkManager.DedicatedWorkerMode? mode)
            {
                return mode == null
                    ? Settings.WorkTypes.DefaultWorkTypeRuleLabel
                    : GetDedicatedWorkerModeLabel(mode.Value);
            }

            /// <summary>
            ///     Retrieves the localized label for the specified <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            /// <remarks>
            ///     The label is generated based on the mode and is localized using the
            ///     translation system.
            /// </remarks>
            /// <param name="mode">The dedicated worker mode for which to retrieve the label.</param>
            /// <returns>A string containing the localized label for the specified mode.</returns>
            public static string GetDedicatedWorkerModeLabel(WorkManager.DedicatedWorkerMode mode)
            {
                return Labels.GetOrAdd(mode,
                    dwm => $"{WorkManagerMod.ModId}.{nameof(DedicatedWorkerMode)}.{dwm}.Label"
                        .Translate());
            }

            /// <summary>
            ///     Gets the localized tooltip for the specified <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            /// <param name="mode">The dedicated worker mode, or <c>null</c> for the undefined setting tooltip.</param>
            /// <returns>The translated tooltip string.</returns>
            public static string GetDedicatedWorkerModeTooltip(
                WorkManager.DedicatedWorkerMode? mode)
            {
                return mode == null
                    ? Settings.WorkTypes.WorkTypeRuleUndefinedSettingTooltip
                    : GetDedicatedWorkerModeTooltip(mode.Value);
            }

            /// <summary>
            ///     Retrieves the tooltip text associated with the specified <see cref="WorkManager.DedicatedWorkerMode" />.
            /// </summary>
            /// <remarks>
            ///     The tooltip text is localized and retrieved based on the provided
            ///     <paramref
            ///         name="mode" />
            ///     .
            /// </remarks>
            /// <param name="mode">The dedicated worker mode for which to retrieve the tooltip.</param>
            /// <returns>A string containing the tooltip text for the specified mode.</returns>
            public static string GetDedicatedWorkerModeTooltip(WorkManager.DedicatedWorkerMode mode)
            {
                return Tooltips.GetOrAdd(mode,
                    dwm => $"{WorkManagerMod.ModId}.{nameof(DedicatedWorkerMode)}.{dwm}.Tooltip"
                        .Translate());
            }
        }

        internal static class Settings
        {
            internal static class Schedule
            {
                internal static readonly string AddWorkShift =
                    "WorkManager.Settings_Schedule_AddWorkShift".Translate();

                internal static readonly string ColonistWorkShifts =
                    "WorkManager.Settings_Schedule_ColonistWorkShifts".Translate();

                internal static readonly string ColonistWorkShiftsTooltip =
                    "WorkManager.Settings_Schedule_ColonistWorkShiftsTooltip".Translate();

                internal static readonly string DeleteWorkShift =
                    "WorkManager.Settings_Schedule_DeleteWorkShift".Translate();

                internal static readonly string ManageWorkSchedule =
                    "WorkManager.Settings_Schedule_ManageWorkSchedule".Translate();

                internal static readonly string ManageWorkScheduleTooltip =
                    "WorkManager.Settings_Schedule_ManageWorkScheduleTooltip".Translate();

                internal static readonly string NightOwlWorkShifts =
                    "WorkManager.Settings_Schedule_NightOwlWorkShifts".Translate();

                internal static readonly string NightOwlWorkShiftsTooltip =
                    "WorkManager.Settings_Schedule_NightOwlWorkShiftsTooltip".Translate();

                internal static readonly string ResetWorkShifts =
                    "WorkManager.Settings_Schedule_ResetWorkShifts".Translate();

                internal static readonly string Title =
                    "WorkManager.Settings_Schedule_Title".Translate();

                internal static readonly string UpdateFrequency =
                    "WorkManager.Settings_Schedule_UpdateFrequency".Translate();

                internal static readonly string UpdateFrequencyTooltip =
                    "WorkManager.Settings_Schedule_UpdateFrequencyTooltip".Translate();

                internal static readonly string WorkShiftColumnHeader =
                    "WorkManager.Settings_Schedule_WorkShiftColumnHeader".Translate();

                internal static readonly string WorkShiftColumnHeaderTooltip =
                    "WorkManager.Settings_Schedule_WorkShiftColumnHeaderTooltip".Translate();

                internal static readonly string WorkShiftNumberColumnHeader =
                    "WorkManager.Settings_Schedule_WorkShiftNumberColumnHeader".Translate();

                internal static readonly string WorkShiftThresholdColumnHeader =
                    "WorkManager.Settings_Schedule_WorkShiftThresholdColumnHeader".Translate();

                internal static readonly string WorkShiftThresholdColumnHeaderTooltip =
                    "WorkManager.Settings_Schedule_WorkShiftThresholdColumnHeaderTooltip"
                        .Translate();
            }

            internal static class WorkPriorities
            {
                internal static readonly string AssignAllWorkTypes =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(AssignAllWorkTypes)}"
                        .Translate();

                internal static readonly string AssignAllWorkTypesTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(AssignAllWorkTypesTooltip)}"
                        .Translate();

                internal static readonly string AssignWorkToIdlePawns =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(AssignWorkToIdlePawns)}"
                        .Translate();

                internal static readonly string AssignWorkToIdlePawnsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(AssignWorkToIdlePawnsTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerLearningRateScoreFactor =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerLearningRateScoreFactor)}"
                        .Translate();

                internal static readonly string DedicatedWorkerLearningRateScoreFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerLearningRateScoreFactorTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerPassionScoreFactor =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerPassionScoreFactor)}"
                        .Translate();

                internal static readonly string DedicatedWorkerPassionScoreFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerPassionScoreFactorTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerPriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerPriority)}"
                        .Translate();

                internal static readonly string DedicatedWorkerPriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerPriorityTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerSkillScoreFactor =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerSkillScoreFactor)}"
                        .Translate();

                internal static readonly string DedicatedWorkerSkillScoreFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerSkillScoreFactorTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerWorkCountScoreFactor =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerWorkCountScoreFactor)}"
                        .Translate();

                internal static readonly string DedicatedWorkerWorkCountScoreFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(DedicatedWorkerWorkCountScoreFactorTooltip)}"
                        .Translate();

                internal static readonly string HighestSkillPriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(HighestSkillPriority)}"
                        .Translate();

                internal static readonly string HighestSkillPriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(HighestSkillPriorityTooltip)}"
                        .Translate();

                internal static readonly string IdlePriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(IdlePriority)}"
                        .Translate();

                internal static readonly string IdlePriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(IdlePriorityTooltip)}"
                        .Translate();

                internal static readonly string LeftoverPriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(LeftoverPriority)}"
                        .Translate();

                internal static readonly string LeftoverPriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(LeftoverPriorityTooltip)}"
                        .Translate();

                internal static readonly string MajorLearningRatePriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MajorLearningRatePriority)}"
                        .Translate();

                internal static readonly string MajorLearningRatePriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MajorLearningRatePriorityTooltip)}"
                        .Translate();

                internal static readonly string MajorLearningRateThreshold =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MajorLearningRateThreshold)}"
                        .Translate();

                internal static readonly string MajorLearningRateThresholdTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MajorLearningRateThresholdTooltip)}"
                        .Translate();

                internal static readonly string MinorLearningRatePriority =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MinorLearningRatePriority)}"
                        .Translate();

                internal static readonly string MinorLearningRatePriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MinorLearningRatePriorityTooltip)}"
                        .Translate();

                internal static readonly string MinorLearningRateThreshold =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MinorLearningRateThreshold)}"
                        .Translate();

                internal static readonly string MinorLearningRateThresholdTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(MinorLearningRateThresholdTooltip)}"
                        .Translate();

                internal static readonly string Title =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(Title)}"
                        .Translate();

                internal static readonly string UpdateFrequency =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UpdateFrequency)}"
                        .Translate();

                internal static readonly string UpdateFrequencyTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UpdateFrequencyTooltip)}"
                        .Translate();

                internal static readonly string UseDedicatedWorkers =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseDedicatedWorkers)}"
                        .Translate();

                internal static readonly string UseDedicatedWorkersTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseDedicatedWorkersTooltip)}"
                        .Translate();

                internal static readonly string UseLearningRatesPriorities =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseLearningRatesPriorities)}"
                        .Translate();

                internal static readonly string UseLearningRatesPrioritiesTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseLearningRatesPrioritiesTooltip)}"
                        .Translate();

                internal static readonly string UsePassionPriorities =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UsePassionPriorities)}"
                        .Translate();

                internal static readonly string UsePassionPrioritiesTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UsePassionPrioritiesTooltip)}"
                        .Translate();

                internal static readonly string UsePawnLearningRateThresholds =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UsePawnLearningRateThresholds)}"
                        .Translate();

                internal static readonly string UsePawnLearningRateThresholdsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UsePawnLearningRateThresholdsTooltip)}"
                        .Translate();

                internal static readonly string SkilledWorkMinSkill =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(SkilledWorkMinSkill)}"
                        .Translate();

                internal static readonly string SkilledWorkMinSkillTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(SkilledWorkMinSkillTooltip)}"
                        .Translate();

                internal static readonly string SkilledWorkSafetyValve =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(SkilledWorkSafetyValve)}"
                        .Translate();

                internal static readonly string SkilledWorkSafetyValveTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(SkilledWorkSafetyValveTooltip)}"
                        .Translate();

                internal static readonly string UseAwakeDedicatedWorkers =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseAwakeDedicatedWorkers)}"
                        .Translate();

                internal static readonly string UseAwakeDedicatedWorkersTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseAwakeDedicatedWorkersTooltip)}"
                        .Translate();

                internal static readonly string UseScheduleForDedicatedWorkers =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseScheduleForDedicatedWorkers)}"
                        .Translate();

                internal static readonly string UseScheduleForDedicatedWorkersTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkPriorities)}.{nameof(UseScheduleForDedicatedWorkersTooltip)}"
                        .Translate();
            }

            internal static class WorkTypes
            {
                internal static readonly string AddWorkTypeTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AddWorkTypeTooltip)}"
                        .Translate();

                internal static readonly string AllowDedicatedWorkerLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AllowDedicatedWorkerLabel)}"
                        .Translate();

                internal static readonly string AllowDedicatedWorkerOffTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AllowDedicatedWorkerOffTooltip)}"
                        .Translate();

                internal static readonly string AllowDedicatedWorkerOnTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AllowDedicatedWorkerOnTooltip)}"
                        .Translate();

                internal static readonly string AllowedWorkersLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AllowedWorkersLabel)}"
                        .Translate();

                internal static readonly string AllowedWorkersTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AllowedWorkersTooltip)}"
                        .Translate();

                internal static readonly string AssignEveryoneLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignEveryoneLabel)}"
                        .Translate();

                internal static readonly string AssignEveryoneOffTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignEveryoneOffTooltip)}"
                        .Translate();

                internal static readonly string AssignEveryoneOnTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignEveryoneOnTooltip)}"
                        .Translate();

                internal static readonly string AssignEveryonePriorityLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignEveryonePriorityLabel)}"
                        .Translate();

                internal static readonly string AssignEveryonePriorityTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignEveryonePriorityTooltip)}"
                        .Translate();

                internal static readonly string AssignmentSettingsLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignmentSettingsLabel)}"
                        .Translate();

                internal static readonly string AssignmentSettingsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AssignmentSettingsTooltip)}"
                        .Translate();

                internal static readonly string AvailablePawnsLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AvailablePawnsLabel)}"
                        .Translate();

                internal static readonly string AvailablePawnsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(AvailablePawnsTooltip)}"
                        .Translate();

                internal static readonly string CapablePawnRatioFactorLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(CapablePawnRatioFactorLabel)}"
                        .Translate();

                internal static readonly string CapablePawnRatioFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(CapablePawnRatioFactorTooltip)}"
                        .Translate();

                internal static readonly string ConstantWorkerCountLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(ConstantWorkerCountLabel)}"
                        .Translate();

                internal static readonly string ConstantWorkerCountTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(ConstantWorkerCountTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerModeLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DedicatedWorkerModeLabel)}"
                        .Translate();

                internal static readonly string DedicatedWorkerModeTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DedicatedWorkerModeTooltip)}"
                        .Translate();

                internal static readonly string DedicatedWorkerSettingsLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DedicatedWorkerSettingsLabel)}"
                        .Translate();

                internal static readonly string DedicatedWorkerSettingsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DedicatedWorkerSettingsTooltip)}"
                        .Translate();

                internal static readonly string DefaultWorkTypeRuleLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DefaultWorkTypeRuleLabel)}"
                        .Translate();

                internal static readonly string DeleteWorkTypeTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(DeleteWorkTypeTooltip)}"
                        .Translate();

                internal static readonly string EnsureWorkerAssignedLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(EnsureWorkerAssignedLabel)}"
                        .Translate();

                internal static readonly string EnsureWorkerAssignedOffTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(EnsureWorkerAssignedOffTooltip)}"
                        .Translate();

                internal static readonly string EnsureWorkerAssignedOnTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(EnsureWorkerAssignedOnTooltip)}"
                        .Translate();

                internal static readonly string MinWorkerNumberLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(MinWorkerNumberLabel)}"
                        .Translate();

                internal static readonly string MinWorkerNumberTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(MinWorkerNumberTooltip)}"
                        .Translate();

                /// <summary>Label of the needs filter section.</summary>
                internal static readonly string NeedsLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NeedsLabel)}"
                        .Translate();

                /// <summary>Tooltip of the needs filter section.</summary>
                internal static readonly string NeedsTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NeedsTooltip)}"
                        .Translate();

                /// <summary>Label of the needs filter state checkbox.</summary>
                internal static readonly string FilterNeedsLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(FilterNeedsLabel)}"
                        .Translate();

                /// <summary>Tooltip of the enabled needs filter state.</summary>
                internal static readonly string FilterNeedsOnTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(FilterNeedsOnTooltip)}"
                        .Translate();

                /// <summary>Tooltip of the disabled needs filter state.</summary>
                internal static readonly string FilterNeedsOffTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(FilterNeedsOffTooltip)}"
                        .Translate();

                /// <summary>Text shown when the needs filter is enabled but has no entries.</summary>
                internal static readonly string NeedsEmptyLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NeedsEmptyLabel)}"
                        .Translate();

                /// <summary>Format of the label of a need that cannot be resolved; <c>{0}</c> is the def name.</summary>
                internal static readonly string NeedUnavailableLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NeedUnavailableLabel)}"
                        .Translate();

                /// <summary>Tooltip of a need that cannot be resolved.</summary>
                internal static readonly string NeedUnavailableTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NeedUnavailableTooltip)}"
                        .Translate();

                internal static readonly string NoRuleSelected =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(NoRuleSelected)}"
                        .Translate();

                internal static readonly string PawnCountFactorLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(PawnCountFactorLabel)}"
                        .Translate();

                internal static readonly string PawnCountFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(PawnCountFactorTooltip)}"
                        .Translate();

                internal static readonly string ResetWorkTypesTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(ResetWorkTypesTooltip)}"
                        .Translate();

                internal static readonly string SelectWorkTypeTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(SelectWorkTypeTooltip)}"
                        .Translate();

                internal static readonly string Title =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(Title)}"
                        .Translate();

                internal static readonly string WorkTypeCountFactorLabel =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeCountFactorLabel)}"
                        .Translate();

                internal static readonly string WorkTypeCountFactorTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeCountFactorTooltip)}"
                        .Translate();

                internal static readonly string WorkTypeRuleDisabledSettingTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleDisabledSettingTooltip)}"
                        .Translate();

                internal static readonly string WorkTypeRuleEnabledSettingTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleEnabledSettingTooltip)}"
                        .Translate();

                internal static readonly string WorkTypeRuleHeader =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleHeader)}"
                        .Translate();

                internal static readonly string WorkTypeRuleHeaderDefault =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleHeaderDefault)}"
                        .Translate();

                internal static readonly string WorkTypeRuleHeaderTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleHeaderTooltip)}"
                        .Translate();

                internal static readonly string WorkTypeRuleHeaderTooltipDefault =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleHeaderTooltipDefault)}"
                        .Translate();

                internal static readonly string WorkTypeRuleSummary =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleSummary)}"
                        .Translate();

                public static readonly string WorkTypeRuleUndefinedSectionTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleUndefinedSectionTooltip)}"
                        .Translate();

                public static readonly string WorkTypeRuleUndefinedSettingTooltip =
                    $"{WorkManagerMod.ModId}.{nameof(Settings)}.{nameof(WorkTypes)}.{nameof(WorkTypeRuleUndefinedSettingTooltip)}"
                        .Translate();

                private static string? _allowDedicatedWorkerTooltip;
                private static string? _allowDedicatedWorkerTriStateTooltip;
                private static string? _assignEveryoneTooltip;
                private static string? _assignEveryoneTriStateTooltip;
                private static string? _ensureWorkerAssignedTooltip;
                private static string? _ensureWorkerAssignedTriStateTooltip;
                private static string? _filterNeedsTooltip;
                private static string? _filterNeedsTriStateTooltip;

                private static string AppendUndefinedSettingTooltip(string tooltip)
                {
                    return
                        $"{tooltip}{Environment.NewLine}{MultiCheckboxStates.Partial}: {WorkTypeRuleUndefinedSettingTooltip}";
                }

                public static string GetAllowDedicatedWorkerTooltip(bool triState)
                {
                    if (!triState)
                        return _allowDedicatedWorkerTooltip ??= string.Concat(
                            MultiCheckboxStates.On, ": ", AllowDedicatedWorkerOnTooltip,
                            Environment.NewLine, MultiCheckboxStates.Off, ": ",
                            AllowDedicatedWorkerOffTooltip);
                    if (_allowDedicatedWorkerTriStateTooltip != null)
                        return _allowDedicatedWorkerTriStateTooltip;
                    var baseTooltip = GetAllowDedicatedWorkerTooltip(false);
                    _allowDedicatedWorkerTriStateTooltip =
                        AppendUndefinedSettingTooltip(baseTooltip);
                    return _allowDedicatedWorkerTriStateTooltip;
                }

                public static string GetAssignEveryoneTooltip(bool triState)
                {
                    if (!triState)
                        return _assignEveryoneTooltip ??= string.Concat(MultiCheckboxStates.On,
                            ": ", AssignEveryoneOnTooltip, Environment.NewLine,
                            MultiCheckboxStates.Off, ": ", AssignEveryoneOffTooltip);
                    if (_assignEveryoneTriStateTooltip != null)
                        return _assignEveryoneTriStateTooltip;
                    var baseTooltip = GetAssignEveryoneTooltip(false);
                    _assignEveryoneTriStateTooltip = AppendUndefinedSettingTooltip(baseTooltip);
                    return _assignEveryoneTriStateTooltip;
                }

                /// <summary>Gets the tooltip of the needs filter state checkbox.</summary>
                /// <param name="triState">Whether the checkbox has the additional undefined state.</param>
                /// <returns>The tooltip text.</returns>
                public static string GetFilterNeedsTooltip(bool triState)
                {
                    if (!triState)
                        return _filterNeedsTooltip ??= string.Concat(MultiCheckboxStates.On, ": ",
                            FilterNeedsOnTooltip, Environment.NewLine, MultiCheckboxStates.Off, ": ",
                            FilterNeedsOffTooltip);
                    if (_filterNeedsTriStateTooltip != null) return _filterNeedsTriStateTooltip;
                    var baseTooltip = GetFilterNeedsTooltip(false);
                    _filterNeedsTriStateTooltip = AppendUndefinedSettingTooltip(baseTooltip);
                    return _filterNeedsTriStateTooltip;
                }

                public static string GetEnsureWorkerAssignedTooltip(bool triState)
                {
                    if (!triState)
                        return _ensureWorkerAssignedTooltip ??= string.Concat(
                            MultiCheckboxStates.On, ": ", EnsureWorkerAssignedOnTooltip,
                            Environment.NewLine, MultiCheckboxStates.Off, ": ",
                            EnsureWorkerAssignedOffTooltip);
                    if (_ensureWorkerAssignedTriStateTooltip != null)
                        return _ensureWorkerAssignedTriStateTooltip;
                    var baseTooltip = GetEnsureWorkerAssignedTooltip(false);
                    _ensureWorkerAssignedTriStateTooltip =
                        AppendUndefinedSettingTooltip(baseTooltip);
                    return _ensureWorkerAssignedTriStateTooltip;
                }
            }
        }
    }

    [StaticConstructorOnStartup]
    internal static class Textures
    {
        internal static readonly Texture2D PawnToggleButtonDisabled =
            GetRequiredTexture("work-manager-pawn-off");

        internal static readonly Texture2D PawnToggleButtonEnabled =
            GetRequiredTexture("work-manager-pawn-on");

        internal static readonly Texture2D PawnToggleButtonInactive =
            GetRequiredTexture("work-manager-pawn-inactive");

        internal static readonly Texture2D PawnWorkTypeDisabled =
            GetRequiredTexture("work-manager-pawn-work-type-off");

        internal static readonly Texture2D PrioritiesToggleButtonDisabled =
            GetRequiredTexture("work-manager-priorities-off");

        internal static readonly Texture2D PrioritiesToggleButtonEnabled =
            GetRequiredTexture("work-manager-priorities-on");

        internal static readonly Texture2D RefreshButton =
            GetRequiredTexture("work-manager-refresh");

        internal static readonly Texture2D ScheduleToggleButtonDisabled =
            GetRequiredTexture("work-manager-schedule-off");

        internal static readonly Texture2D ScheduleToggleButtonEnabled =
            GetRequiredTexture("work-manager-schedule-on");

        internal static readonly Texture2D SettingsButton =
            GetRequiredTexture("work-manager-settings");

        internal static readonly Texture2D WorkTypeToggleButtonDisabled =
            GetRequiredTexture("work-manager-work-type-off");

        internal static readonly Texture2D WorkTypeToggleButtonEnabled =
            GetRequiredTexture("work-manager-work-type-on");

        private static Texture2D GetRequiredTexture(string path)
        {
            return ContentFinder<Texture2D>.Get(path) ??
                   throw new InvalidOperationException($"Work Manager texture '{path}' is missing.");
        }
    }
}
