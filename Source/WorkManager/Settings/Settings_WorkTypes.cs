using System;
using System.Collections.Generic;
using System.Linq;
using LordKuper.Common;
using LordKuper.Common.Filters;
using LordKuper.Common.Helpers;
using LordKuper.Common.UI;
using LordKuper.Common.UI.Widgets;
using RimWorld;
using UnityEngine;
using Verse;
using Strings = LordKuper.WorkManager.Resources.Strings.Settings.WorkTypes;

namespace LordKuper.WorkManager;

/// <summary>
///     Partial class for managing WorkType-related settings, including UI logic for displaying and editing work type
///     assignment rules.
/// </summary>
public partial class Settings
{
    /// <summary>
    ///     Local input ID for allowed workers pawn capacity.
    /// </summary>
    private const int AllowedWorkersPawnCapacityInputLocalId = 0;

    /// <summary>
    ///     Local input ID for allowed workers pawn skill.
    /// </summary>
    private const int AllowedWorkersPawnSkillInputLocalId =
        AllowedWorkersPawnCapacityInputLocalId + 100;

    /// <summary>
    ///     Local input ID for allowed workers pawn stat.
    /// </summary>
    private const int AllowedWorkersPawnStatInputLocalId =
        AllowedWorkersPawnSkillInputLocalId + 100;

    /// <summary>
    ///     Local input ID for the need limit range sliders; clear of the worker filter ranges above.
    /// </summary>
    private const int NeedLimitsInputLocalId = 1000;

    /// <summary>
    ///     Local input ID for dedicated workers pawn capacity.
    /// </summary>
    private const int DedicatedWorkersPawnCapacityInputLocalId =
        AllowedWorkersPawnCapacityInputLocalId + 50;

    /// <summary>
    ///     Local input ID for dedicated workers pawn skill.
    /// </summary>
    private const int DedicatedWorkersPawnSkillInputLocalId =
        DedicatedWorkersPawnCapacityInputLocalId + 100;

    /// <summary>
    ///     Local input ID for dedicated workers pawn stat.
    /// </summary>
    private const int DedicatedWorkersPawnStatInputLocalId =
        DedicatedWorkersPawnSkillInputLocalId + 100;

    /// <summary>
    ///     Provides a function to get the label for a dedicated worker mode.
    /// </summary>
    private static readonly Func<DedicatedWorkerMode, string> DedicatedWorkerModeLabel =
        Resources.Strings.DedicatedWorkerMode.GetDedicatedWorkerModeLabel;

    /// <summary>
    ///     Provides a function to get the tooltip for a dedicated worker mode.
    /// </summary>
    private static readonly Func<DedicatedWorkerMode, string> DedicatedWorkerModeTooltip =
        Resources.Strings.DedicatedWorkerMode.GetDedicatedWorkerModeTooltip;

    /// <summary>
    ///     Caches all available dedicated worker modes.
    /// </summary>
    private static readonly List<DedicatedWorkerMode> DedicatedWorkerModesCache =
        Enum.GetValues(typeof(DedicatedWorkerMode)).Cast<DedicatedWorkerMode>().ToList();

    /// <summary>
    ///     Provides a function to get the label for a nullable dedicated worker mode.
    /// </summary>
    private static readonly Func<DedicatedWorkerMode?, string> DedicatedWorkerNullableModeLabel =
        Resources.Strings.DedicatedWorkerMode.GetDedicatedWorkerModeLabel;

    /// <summary>
    ///     Provides a function to get the tooltip for a nullable dedicated worker mode.
    /// </summary>
    private static readonly Func<DedicatedWorkerMode?, string> DedicatedWorkerNullableModeTooltip =
        Resources.Strings.DedicatedWorkerMode.GetDedicatedWorkerModeTooltip;

    /// <summary>
    ///     Caches all available nullable dedicated worker modes.
    /// </summary>
    private static readonly List<DedicatedWorkerMode?> DedicatedWorkerNullableModesCache =
        new DedicatedWorkerMode?[] { null }
            .Concat(Enum.GetValues(typeof(DedicatedWorkerMode)).Cast<DedicatedWorkerMode?>())
            .ToList();

    /// <summary>
    ///     List of pawns allowed to work for the selected work type rule.
    /// </summary>
    private readonly List<Pawn> _allowedWorkers = [];

    /// <summary>
    ///     Scroll position for the allowed workers list UI.
    /// </summary>
    private Vector2 _allowedWorkersScrollPosition;

    /// <summary>
    ///     Cached height of the allowed workers section content.
    /// </summary>
    private float _allowedWorkersSectionContentHeight;

    /// <summary>
    ///     Cached height of the assignment section content.
    /// </summary>
    private float _assignmentSectionContentHeight;

    /// <summary>
    ///     Cached height of the needs section content.
    /// </summary>
    private float _needsSectionContentHeight;

    /// <summary>
    ///     Cached height of the dedicated workers section content.
    /// </summary>
    private float _dedicatedWorkersSectionContentHeight;

    /// <summary>
    ///     List of work type assignment rules, initialized with default rules.
    ///     Nullable because <see cref="Verse.Scribe_Collections" /> can set this to null during loading.
    /// </summary>
    private List<WorkTypeAssignmentRule>? _workTypeRules = [.. WorkTypeAssignmentRule.DefaultRules];

    /// <summary>
    ///     Cached height of the scrollable content in the work types tab.
    /// </summary>
    private float _workTypesScrollableContentHeight;

    /// <summary>
    ///     Cached height of the top part of the work types tab.
    /// </summary>
    private float _workTypesTopHeight;

    /// <summary>
    ///     Gets or sets the currently selected work type rule for editing.
    ///     When set, updates the allowed workers list.
    /// </summary>
    private WorkTypeAssignmentRule? SelectedWorkTypeRule
    {
        get;
        set
        {
            if (Equals(field, value)) return;
            field = value;
            UpdateAllowedWorkers();
        }
    }

    /// <summary>
    ///     Gets the list of work type assignment rules as a read-only list.
    /// </summary>
    internal IReadOnlyList<WorkTypeAssignmentRule> WorkTypeRules => _workTypeRules ??= [.. WorkTypeAssignmentRule.DefaultRules];

    /// <summary>
    ///     Gets the height of the bottom part of the work types tab, calculating if not cached.
    /// </summary>
    private float WorkTypesBottomHeight
    {
        get
        {
            if (field <= 0f)
                field = PawnBox.GetPawnBoxHeight(2) + Labels.SectionHeaderHeight +
                        Layout.ElementGap;
            return field;
        }
    }

    /// <summary>
    ///     Draws a label indicating that no work type rule is selected.
    /// </summary>
    /// <param name="rect">The rectangle in which to draw the label.</param>
    /// <returns>The height of the label drawn.</returns>
    private float DoNoWorkTypeRuleSelectedLabel(Rect rect)
    {
        var labelRect = Layout.GetTopRowRect(rect, Labels.LabelHeight, out _);
        Labels.DoLabel(labelRect, Strings.NoRuleSelected, TextAnchor.MiddleCenter);
        return labelRect.height;
    }

    /// <summary>
    ///     Processes the "Allowed Workers" rule section within the specified rectangle and updates the layout.
    /// </summary>
    /// <param name="rect">The rectangle within which the "Allowed Workers" section is rendered.</param>
    /// <param name="remRect">
    ///     When this method returns, contains the remaining rectangle after the "Allowed Workers" section has been
    ///     processed.
    /// </param>
    /// <returns>
    ///     The vertical position after processing the "Allowed Workers" section, which can be used for further layout
    ///     adjustments.
    /// </returns>
    private float DoRuleAllowedWorkers(Rect rect, out Rect remRect)
    {
        var y = Sections.DoLabeledSectionBox(rect, _allowedWorkersSectionContentHeight,
            Strings.AllowedWorkersLabel, Strings.AllowedWorkersTooltip, out var allowedWorkersRect,
            out remRect);
        var allowedWorkersContentHeight = PawnFilterWidget.DoPawnFilter(allowedWorkersRect,
            SelectedWorkTypeRule!.AllowedWorkers!, PawnFilterSections.All,
            WorkManagerMod.GetModInputId(AllowedWorkersPawnSkillInputLocalId),
            WorkManagerMod.GetModInputId(AllowedWorkersPawnStatInputLocalId),
            WorkManagerMod.GetModInputId(AllowedWorkersPawnCapacityInputLocalId),
            UpdateAllowedWorkers, out _);
        if (Event.current?.type == EventType.Layout)
            _allowedWorkersSectionContentHeight = allowedWorkersContentHeight;
        return y;
    }

    /// <summary>
    ///     Renders the rule assignment settings section within the specified rectangle and updates the associated rule
    ///     settings.
    /// </summary>
    /// <param name="rect">The rectangle within which the section is rendered.</param>
    /// <param name="defaultRule">
    ///     A value indicating whether the default rule settings should be used. If <see langword="true" />, default rule
    ///     settings are applied; otherwise, custom rule settings are used.
    /// </param>
    /// <param name="remRect">When this method returns, contains the remaining rectangle after rendering the section.</param>
    /// <returns>The vertical offset after rendering the section, which can be used to position subsequent UI elements.</returns>
    private float DoRuleAssignmentSettings(Rect rect, bool defaultRule, out Rect remRect)
    {
        var rule = SelectedWorkTypeRule!;
        var y = Sections.DoLabeledSectionBox(rect, _assignmentSectionContentHeight,
            Strings.AssignmentSettingsLabel, Strings.AssignmentSettingsTooltip,
            out var assignmentRect, out remRect);
        var assignmentContentHeight = 0f;
        if (defaultRule)
        {
            var value = rule.EnsureWorkerAssigned == true;
            assignmentContentHeight += Fields.DoLabeledCheckbox(assignmentRect, 0, null, ref value,
                Strings.EnsureWorkerAssignedLabel, Strings.GetEnsureWorkerAssignedTooltip(false),
                null, out assignmentRect);
            rule.EnsureWorkerAssigned = value;
        }
        else
        {
            assignmentContentHeight += Fields.DoLabeledCheckbox(assignmentRect, 0, null,
                ref rule.EnsureWorkerAssigned, Strings.EnsureWorkerAssignedLabel,
                Strings.GetEnsureWorkerAssignedTooltip(true), null, out assignmentRect);
        }
        if (rule.EnsureWorkerAssigned == true)
            assignmentContentHeight += Fields.DoLabeledIntegerSlider(assignmentRect, 1, null,
                Strings.MinWorkerNumberLabel, Strings.MinWorkerNumberTooltip,
                ref rule.MinWorkerNumber, 1, 10, 1, null, out assignmentRect);
        if (defaultRule)
        {
            var value = rule.AssignEveryone == true;
            assignmentContentHeight += Fields.DoLabeledCheckbox(assignmentRect, 0, null, ref value,
                Strings.AssignEveryoneLabel, Strings.GetAssignEveryoneTooltip(false), null,
                out assignmentRect);
            rule.AssignEveryone = value;
        }
        else
        {
            var value = rule.AssignEveryone;
            assignmentContentHeight += Fields.DoLabeledCheckbox(assignmentRect, 0, null, ref value,
                Strings.AssignEveryoneLabel, Strings.GetAssignEveryoneTooltip(true), null,
                out assignmentRect);
            rule.AssignEveryone = value;
        }
        if (rule.AssignEveryone == true)
            assignmentContentHeight += Fields.DoLabeledIntegerSlider(assignmentRect, 1, null,
                Strings.AssignEveryonePriorityLabel, Strings.AssignEveryonePriorityTooltip,
                ref rule.AssignEveryonePriority, 0, MaxWorkTypePriority, 1, null,
                out assignmentRect);
        if (Event.current?.type == EventType.Layout)
            _assignmentSectionContentHeight = assignmentContentHeight;
        return y;
    }

    /// <summary>
    ///     Gets the needs that can still be added to a needs filter, in menu order.
    /// </summary>
    /// <param name="all">All known need definitions.</param>
    /// <param name="existing">The need limits already present; their def names are excluded.</param>
    /// <returns>
    ///     The addable needs, excluding mechanoid-only needs, the Authority need and already listed needs, sorted by
    ///     list priority (descending) and then by label.
    /// </returns>
    internal static IEnumerable<NeedDef> GetAddableNeeds(IEnumerable<NeedDef> all,
        IReadOnlyList<NeedLimit> existing)
    {
        return all
            .Where(def => IsAddableNeed(def, existing))
            .OrderByDescending(def => def.listPriority)
            .ThenBy(def => def.GetLabel(), StringComparer.CurrentCulture)
            .ToList();
    }

    /// <summary>
    ///     Determines whether at least one need can still be added to a needs filter. Allocation-free, safe to call
    ///     every frame.
    /// </summary>
    /// <param name="all">All known need definitions.</param>
    /// <param name="existing">The need limits already present; their def names are excluded.</param>
    /// <returns><see langword="true" /> if <see cref="GetAddableNeeds" /> would return a non-empty list.</returns>
    internal static bool HasAddableNeeds(IReadOnlyList<NeedDef> all, IReadOnlyList<NeedLimit> existing)
    {
        for (var i = 0; i < all.Count; i++)
        {
            if (IsAddableNeed(all[i], existing)) return true;
        }
        return false;
    }

    private static bool IsAddableNeed(NeedDef def, IReadOnlyList<NeedLimit> existing)
    {
        if (def.playerMechsOnly || string.Equals(def.defName, "Authority", StringComparison.Ordinal))
            return false;
        for (var i = 0; i < existing.Count; i++)
        {
            if (string.Equals(existing[i].DefName, def.defName, StringComparison.OrdinalIgnoreCase))
                return false;
        }
        return true;
    }

    /// <summary>
    ///     Renders the needs filter section of the selected work type rule.
    /// </summary>
    /// <param name="rect">The rectangle within which the section is rendered.</param>
    /// <param name="defaultRule">Whether the selected rule is the default rule (two-state) or a work type rule.</param>
    /// <param name="remRect">When this method returns, contains the remaining rectangle after the section.</param>
    /// <returns>The vertical offset after rendering the section.</returns>
    private float DoRuleNeeds(Rect rect, bool defaultRule, out Rect remRect)
    {
        var rule = SelectedWorkTypeRule!;
        var y = Sections.DoLabeledSectionBox(rect, _needsSectionContentHeight, Strings.NeedsLabel,
            Strings.NeedsTooltip, out var needsRect, out remRect);
        var contentHeight = 0f;
        var oldFilterNeeds = rule.FilterNeeds;
        if (defaultRule)
        {
            var value = rule.FilterNeeds == true;
            contentHeight += Fields.DoLabeledCheckbox(needsRect, 0, null, ref value,
                Strings.FilterNeedsLabel, Strings.GetFilterNeedsTooltip(false), null,
                out needsRect);
            rule.FilterNeeds = value;
        }
        else
        {
            contentHeight += Fields.DoLabeledCheckbox(needsRect, 0, null, ref rule.FilterNeeds,
                Strings.FilterNeedsLabel, Strings.GetFilterNeedsTooltip(true), null,
                out needsRect);
        }
        var needsChanged = rule.FilterNeeds != oldFilterNeeds;
        if (rule.FilterNeeds == true)
        {
            var limits = rule.NeedLimits ??= [];
            if (limits.Count == 0)
            {
                var emptyRect = Layout.GetTopRowRect(needsRect, Labels.LabelHeight, out needsRect);
                Labels.DoLabel(emptyRect, Strings.NeedsEmptyLabel, TextAnchor.MiddleLeft);
                contentHeight += emptyRect.height;
            }
            var removeIndex = -1;
            for (var i = 0; i < limits.Count; i++)
            {
                var limit = limits[i];
                var index = i;
                var resolved = limit.Def != null;
                var label = resolved
                    ? limit.Label ?? limit.DefName!
                    : string.Format(Strings.NeedUnavailableLabel, limit.DefName);
                var tooltip = resolved ? limit.Def!.description ?? string.Empty : Strings.NeedUnavailableTooltip;
                var oldLimit = limit.Limit;
                contentHeight += Fields.DoLabeledPercentRangeSlider(needsRect,
                    WorkManagerMod.GetModInputId(NeedLimitsInputLocalId + i), 1,
                    [
                        new IconButton(TexUI.DismissTex, () => { removeIndex = index; },
                            Common.Resources.Strings.Actions.Delete)
                    ], label, tooltip, ref limit.Limit, 0f, 1f, 0.01f, ToStringStyle.PercentZero, null, out needsRect);
                if (!Mathf.Approximately(limit.Limit.min, oldLimit.min) ||
                    !Mathf.Approximately(limit.Limit.max, oldLimit.max)) needsChanged = true;
            }
            if (removeIndex >= 0)
            {
                limits.RemoveAt(removeIndex);
                needsChanged = true;
            }
            if (HasAddableNeeds(DefProvider.Current.AllDefsListForReading<NeedDef>(), limits))
            {
                var addRect = Layout.GetTopRowRect(needsRect, Buttons.ActionButtonHeight, out needsRect);
                contentHeight += addRect.height;
                Buttons.DoActionButton(addRect, Common.Resources.Strings.Actions.Add, () =>
                {
                    var addable = GetAddableNeeds(DefProvider.Current.AllDefsListForReading<NeedDef>(),
                        limits);
                    Find.WindowStack?.Add(new FloatMenu([
                        .. addable.Select(def => new FloatMenuOption(def.GetLabel(),
                            () =>
                            {
                                limits.Add(new NeedLimit(def));
                                UpdateAllowedWorkers();
                            })
                        {
                            tooltip = new TipSignal(def.description ?? string.Empty)
                        })
                    ]));
                });
            }
        }
        if (needsChanged) UpdateAllowedWorkers();
        if (Event.current?.type == EventType.Layout) _needsSectionContentHeight = contentHeight;
        return y;
    }

    /// <summary>
    ///     Configures and renders the UI for dedicated worker settings within a specified rectangular area.
    /// </summary>
    /// <param name="rect">The rectangular area in which the dedicated worker settings UI will be rendered.</param>
    /// <param name="defaultRule">
    ///     A boolean value indicating whether the default rule should be applied.  If <see langword="true" />, the default
    ///     rule is used; otherwise, custom settings are applied.
    /// </param>
    /// <param name="remRect">
    ///     When this method returns, contains the remaining rectangular area after rendering the dedicated worker settings
    ///     UI.
    /// </param>
    /// <returns>The vertical offset (Y-coordinate) after rendering the dedicated worker settings UI.</returns>
    /// <exception cref="ArgumentOutOfRangeException">Thrown if an unsupported <c>DedicatedWorkerMode</c> value is encountered.</exception>
    private float DoRuleDedicatedWorkerSettings(Rect rect, bool defaultRule, out Rect remRect)
    {
        var rule = SelectedWorkTypeRule!;
        var y = Sections.DoLabeledSectionBox(rect, _dedicatedWorkersSectionContentHeight,
            Strings.DedicatedWorkerSettingsLabel, Strings.DedicatedWorkerSettingsTooltip,
            out var dedicatedWorkersRect, out remRect);
        var dedicatedWorkersContentHeight = 0f;
        if (defaultRule)
        {
            var value = rule.DedicatedWorkerSettings!.AllowDedicated == true;
            dedicatedWorkersContentHeight += Fields.DoLabeledCheckbox(dedicatedWorkersRect, 0, null,
                ref value, Strings.AllowDedicatedWorkerLabel,
                Strings.GetAllowDedicatedWorkerTooltip(false), null, out dedicatedWorkersRect);
            rule.DedicatedWorkerSettings.AllowDedicated = value;
        }
        else
        {
            dedicatedWorkersContentHeight += Fields.DoLabeledCheckbox(dedicatedWorkersRect, 0, null,
                ref rule.DedicatedWorkerSettings!.AllowDedicated, Strings.AllowDedicatedWorkerLabel,
                Strings.GetAllowDedicatedWorkerTooltip(true), null, out dedicatedWorkersRect);
        }
        if (rule.DedicatedWorkerSettings.AllowDedicated == true)
        {
            var mode = rule.DedicatedWorkerSettings.Mode;
            if (defaultRule)
                dedicatedWorkersContentHeight += Fields.DoLabeledSelector(dedicatedWorkersRect, 1,
                    null, Strings.DedicatedWorkerModeLabel, Strings.DedicatedWorkerModeTooltip,
                    mode ?? DedicatedWorkerMode.Constant, DedicatedWorkerModesCache,
                    DedicatedWorkerModeLabel, DedicatedWorkerModeTooltip,
                    m => { rule.DedicatedWorkerSettings.Mode = m; }, null,
                    out dedicatedWorkersRect);
            else
                dedicatedWorkersContentHeight += Fields.DoLabeledSelector(dedicatedWorkersRect, 1,
                    null, Strings.DedicatedWorkerModeLabel, Strings.DedicatedWorkerModeTooltip,
                    mode, DedicatedWorkerNullableModesCache, DedicatedWorkerNullableModeLabel,
                    DedicatedWorkerNullableModeTooltip,
                    m => { rule.DedicatedWorkerSettings.Mode = m; }, null,
                    out dedicatedWorkersRect);
            switch (rule.DedicatedWorkerSettings.Mode)
            {
                case DedicatedWorkerMode.Constant:
                    dedicatedWorkersContentHeight += Fields.DoLabeledIntegerSlider(
                        dedicatedWorkersRect, 1, null, Strings.ConstantWorkerCountLabel,
                        Strings.ConstantWorkerCountTooltip,
                        ref rule.DedicatedWorkerSettings.ConstantWorkerCount,
                        DedicatedWorkerSettings.ConstantWorkerCountMin,
                        DedicatedWorkerSettings.ConstantWorkerCountMax, 1, null,
                        out dedicatedWorkersRect);
                    break;
                case DedicatedWorkerMode.WorkTypeCount:
                    dedicatedWorkersContentHeight += Fields.DoLabeledFloatSlider(
                        dedicatedWorkersRect, 1, null, Strings.WorkTypeCountFactorLabel,
                        Strings.WorkTypeCountFactorTooltip,
                        ref rule.DedicatedWorkerSettings.WorkTypeCountFactor,
                        DedicatedWorkerSettings.WorkTypeCountFactorMin,
                        DedicatedWorkerSettings.WorkTypeCountFactorMax, 0.05f, null,
                        out dedicatedWorkersRect);
                    break;
                case DedicatedWorkerMode.CapablePawnRatio:
                    dedicatedWorkersContentHeight += Fields.DoLabeledFloatSlider(
                        dedicatedWorkersRect, 1, null, Strings.CapablePawnRatioFactorLabel,
                        Strings.CapablePawnRatioFactorTooltip,
                        ref rule.DedicatedWorkerSettings.CapablePawnRatioFactor,
                        DedicatedWorkerSettings.CapablePawnRatioFactorMin,
                        DedicatedWorkerSettings.CapablePawnRatioFactorMax, 0.1f, null,
                        out dedicatedWorkersRect);
                    break;
                case DedicatedWorkerMode.PawnCount:
                    dedicatedWorkersContentHeight += Fields.DoLabeledFloatSlider(
                        dedicatedWorkersRect, 1, null, Strings.PawnCountFactorLabel,
                        Strings.PawnCountFactorTooltip,
                        ref rule.DedicatedWorkerSettings.PawnCountFactor,
                        DedicatedWorkerSettings.PawnCountFactorMin,
                        DedicatedWorkerSettings.PawnCountFactorMax, 0.1f, null,
                        out dedicatedWorkersRect);
                    dedicatedWorkersContentHeight += PawnFilterWidget.DoPawnFilter(
                        dedicatedWorkersRect, rule.DedicatedWorkerSettings.PawnCountFilter!,
                        PawnFilterSections.All,
                        WorkManagerMod.GetModInputId(DedicatedWorkersPawnSkillInputLocalId),
                        WorkManagerMod.GetModInputId(DedicatedWorkersPawnStatInputLocalId),
                        WorkManagerMod.GetModInputId(DedicatedWorkersPawnCapacityInputLocalId),
                        null, out _);
                    break;
                case null:
                    break;
                default:
                    throw new ArgumentOutOfRangeException();
            }
        }
        if (Event.current?.type == EventType.Layout)
            _dedicatedWorkersSectionContentHeight = dedicatedWorkersContentHeight;
        return y;
    }

    /// <summary>
    ///     Draws the UI for editing a selected work type rule.
    /// </summary>
    /// <param name="rect">The rectangle in which to draw the rule UI.</param>
    /// <returns>The total height of the UI drawn.</returns>
    private float DoWorkTypeRule(Rect rect)
    {
        var y = 0f;
        var rule = SelectedWorkTypeRule!;
        var defaultRule = rule.DefName == null;
        var header = defaultRule
            ? Strings.WorkTypeRuleHeaderDefault
            : string.Format(Strings.WorkTypeRuleHeader, rule.Label);
        var tooltip = defaultRule
            ? $"{Strings.WorkTypeRuleHeaderTooltipDefault}{Environment.NewLine}{Environment.NewLine}{rule.Description}"
            : $"{string.Format(Strings.WorkTypeRuleHeaderTooltip, rule.Label)}{Environment.NewLine}{Environment.NewLine}{rule.Description}";
        y += Sections.DoSectionHeader(rect, header, tooltip, out var remRect);
        y += DoRuleAssignmentSettings(remRect, defaultRule, out remRect);
        if (WorkManagerMod.Settings.UseDedicatedWorkers)
            y += DoRuleDedicatedWorkerSettings(remRect, defaultRule, out remRect);
        y += DoRuleAllowedWorkers(remRect, out remRect);
        y += DoRuleNeeds(remRect, defaultRule, out remRect);
        return y;
    }

    /// <summary>
    ///     Draws the main Work Types tab, including the top and scrollable parts.
    /// </summary>
    /// <param name="rect">The rectangle in which to draw the tab.</param>
    private void DoWorkTypesTab(Rect rect)
    {
        var doBottomPart = SelectedWorkTypeRule != null && Find.CurrentMap != null &&
                           Find.Maps is { Count: > 0 };
        Tabs.DoTab(rect, _workTypesTopHeight, DoWorkTypesTabTopPart,
            _workTypesScrollableContentHeight, ref _scrollPosition, DoWorkTypesTabScrollablePart,
            doBottomPart ? WorkTypesBottomHeight : 0f,
            doBottomPart ? DoWorkTypesTabBottomPart : null);
    }

    /// <summary>
    ///     Draws the bottom part of the Work Types tab.
    /// </summary>
    /// <param name="rect">The rectangle in which to draw the bottom part.</param>
    private void DoWorkTypesTabBottomPart(Rect rect)
    {
        var headerRect = Sections.GetSectionHeaderRect(rect, out var remRect);
        var buttonRect =
            Layout.GetRightColumnRect(headerRect, headerRect.width / 4f, out headerRect);
        Layout.GetRightColumnRect(headerRect, Layout.ElementGap, out headerRect);
        Sections.DoSectionHeaderLabel(headerRect, Strings.AvailablePawnsLabel,
            Strings.AvailablePawnsTooltip);
        Buttons.DoActionButton(buttonRect, Common.Resources.Strings.Actions.Refresh,
            UpdateAllowedWorkers);
        Layout.DoVerticalGap(remRect, out remRect);
        PawnBox.DoPawnBox(remRect, ref _allowedWorkersScrollPosition, _allowedWorkers);
    }

    /// <summary>
    ///     Draws the scrollable part of the Work Types tab, including the selected rule or a placeholder label.
    /// </summary>
    /// <param name="rect">The rectangle in which to draw the scrollable content.</param>
    private void DoWorkTypesTabScrollablePart(Rect rect)
    {
        var y = 0f;
        if (SelectedWorkTypeRule == null)
            y += DoNoWorkTypeRuleSelectedLabel(rect);
        else
            y += DoWorkTypeRule(rect);
        if (Event.current?.type == EventType.Layout) _workTypesScrollableContentHeight = y;
    }

    /// <summary>
    ///     Manages the user interface and interactions for the top section of the Work Types tab.
    /// </summary>
    /// <remarks>
    ///     This method handles the display and functionality of action buttons for managing work type
    ///     rules, including selecting, adding, deleting, and resetting work type assignments. It dynamically determines
    ///     which work types can be added or deleted based on the current state of the rules and available
    ///     definitions.
    /// </remarks>
    /// <param name="rect">The rectangular area within which the UI elements are rendered.</param>
    private void DoWorkTypesTabTopPart(Rect rect)
    {
        var workTypeRules = _workTypeRules!;
        var workTypeRulesCount = workTypeRules.Count;
        var allDefs = DefDatabase<WorkTypeDef>.AllDefsListForReading;
        List<WorkTypeDef> addableDefs;
        var canAdd = false;
        if (allDefs is { Count: > 0 })
        {
            addableDefs = new List<WorkTypeDef>(allDefs.Count);
            foreach (var def in allDefs)
            {
                if (!def.visible) continue;
                var found = false;
                for (var j = 0; j < workTypeRulesCount; j++)
                {
                    var r = workTypeRules[j];
                    if (string.Equals(def.defName, r.DefName, StringComparison.OrdinalIgnoreCase))
                    {
                        found = true;
                        break;
                    }
                }
                if (!found) addableDefs.Add(def);
            }
            canAdd = addableDefs.Count > 0;
        }
        else
        {
            addableDefs = [];
        }
        var canDelete = false;
        List<WorkTypeAssignmentRule> deletableRules;
        if (workTypeRulesCount > 0)
        {
            deletableRules = new List<WorkTypeAssignmentRule>(workTypeRulesCount);
            for (var i = 0; i < workTypeRulesCount; i++)
            {
                var r = workTypeRules[i];
                if (r.DefName != null)
                {
                    deletableRules.Add(r);
                    canDelete = true;
                }
            }
        }
        else
        {
            deletableRules = [];
        }
        _workTypesTopHeight = Buttons.DoActionButtonGrid(rect, [
            new ActionButton(Common.Resources.Strings.Actions.Select, () =>
            {
                Find.WindowStack?.Add(new FloatMenu([
                    .. workTypeRules.Select(r =>
                        new FloatMenuOption(r.Label, () => { SelectedWorkTypeRule = r; }))
                ]));
            }, Strings.SelectWorkTypeTooltip),
            new ActionButton(Common.Resources.Strings.Actions.Add, () =>
            {
                Find.WindowStack?.Add(new FloatMenu([
                    .. addableDefs.OrderBy(def => def.labelShort, StringComparer.CurrentCulture)
                        .Select(def => new FloatMenuOption(def.GetLabel(), () =>
                        {
                            var rule = WorkTypeAssignmentRule.CreateRule(def.defName);
                            workTypeRules.Add(rule);
                            SelectedWorkTypeRule = rule;
                        }))
                ]));
            }, Strings.AddWorkTypeTooltip, canAdd),
            new ActionButton(Common.Resources.Strings.Actions.Delete, () =>
            {
                Find.WindowStack?.Add(new FloatMenu([
                    .. deletableRules.Select(r => new FloatMenuOption(r.Label, () =>
                    {
                        _ = workTypeRules.Remove(r);
                        if (r == SelectedWorkTypeRule) SelectedWorkTypeRule = null;
                    }))
                ]));
            }, Strings.DeleteWorkTypeTooltip, canDelete),
            new ActionButton(Common.Resources.Strings.Actions.Reset, ResetWorkTypes,
                Strings.ResetWorkTypesTooltip)
        ], out _);
    }

    /// <summary>
    ///     Exposes work type rules data for saving and loading.
    /// </summary>
    private void ExposeWorkTypesData()
    {
        if (Scribe.mode == LoadSaveMode.Saving) ValidateWorkTypes();
        Scribe_Collections.Look(ref _workTypeRules, nameof(WorkTypeRules), LookMode.Deep);
    }

    /// <summary>
    ///     Resets the work type rules to their default state.
    /// </summary>
    /// <remarks>
    ///     This method clears all existing work type rules, restores the default rules,  and sets the
    ///     selected work type rule to <see langword="null" />.
    /// </remarks>
    private void ResetWorkTypes()
    {
        _workTypeRules!.Clear();
        _workTypeRules.AddRange(WorkTypeAssignmentRule.DefaultRules);
        SelectedWorkTypeRule = null;
    }

    /// <summary>
    ///     Updates the list of allowed workers based on the currently selected work type rule.
    /// </summary>
    /// <remarks>
    ///     This method clears the existing list of allowed workers and repopulates it by applying  the
    ///     filtering logic defined in the selected work type rule, then removes pawns that the rule's effective needs
    ///     filter currently blocks. If no rule is selected or  the rule does not specify allowed workers, the list
    ///     remains empty.
    /// </remarks>
    private void UpdateAllowedWorkers()
    {
        _allowedWorkers.Clear();
        var rule = SelectedWorkTypeRule;
        if (rule?.AllowedWorkers == null) return;
        if (Find.CurrentMap == null || Find.Maps == null || !Find.Maps.Any()) return;
        // Mirror assignment: a rule that inherits its needs filter uses the default rule's.
        var needsRule = rule.FilterNeeds.HasValue
            ? rule
            : WorkTypeRules.FirstOrDefault(r => r.DefName == null) ?? rule;
        foreach (var pawn in rule.AllowedWorkers.GetFilteredPawns(Find.Maps, rule.Def))
        {
            if (!needsRule.IsNeedBlocked(pawn)) _allowedWorkers.Add(pawn);
        }
    }

    /// <summary>
    ///     Validates the work type rules list, ensuring it is initialized with default rules if null.
    /// </summary>
    private void ValidateWorkTypes()
    {
        _workTypeRules ??= [.. WorkTypeAssignmentRule.DefaultRules];
        foreach (var rule in _workTypeRules)
        {
            rule.ClampAssignEveryonePriority(MaxWorkTypePriority);
        }
    }
}
