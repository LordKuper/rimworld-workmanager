using System;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using HarmonyLib;
using JetBrains.Annotations;
using LordKuper.Common.UI;
using LordKuper.WorkManager.Helpers;
using RimWorld;
using UnityEngine;
using Verse;

namespace LordKuper.WorkManager.Patches;

/// <summary>
///     Contains Harmony patches for the WorkTab mod, enabling enhanced work type management features.
/// </summary>
public static class WorkTabPatch
{
    /// <summary>
    ///     Extra header height (pixels) reserved for the work type toggle button.
    /// </summary>
    private const int HeaderHeightExtension = 30;

    /// <summary>
    ///     Applies all Harmony patches related to the WorkTab mod.
    /// </summary>
    /// <param name="harmony">The Harmony instance to use for patching.</param>
    internal static void Apply(Harmony harmony)
    {
        var tabWindow = AccessTools.TypeByName("WorkTab.MainTabWindow_WorkTab") ??
                        throw new InvalidOperationException("Could not find the Work Tab window type.");
        var worker = AccessTools.TypeByName("WorkTab.PawnColumnWorker_WorkType") ??
                     throw new InvalidOperationException("Could not find the Work Tab work column type.");
        var doWindowContents = GetPatchTarget(tabWindow, "DoWindowContents");
        var getMinHeaderHeight = GetPatchTarget(worker, "GetMinHeaderHeight");
        var doHeader = GetPatchTarget(worker, "DoHeader");
        var handleInteractions = GetPatchTarget(worker, "HandleInteractionsDetailed");
        var drawWorkTypeBox = GetPatchTarget(worker, "DrawWorkTypeBoxFor");
        _ = harmony.Patch(
            doWindowContents,
            postfix: new HarmonyMethod(typeof(WorkTabPatch), nameof(DoWindowContentsPostfix)));
        _ = harmony.Patch(
            getMinHeaderHeight,
            postfix: new HarmonyMethod(typeof(WorkTabPatch), nameof(GetMinHeaderHeightPostfix)));
        _ = harmony.Patch(
            doHeader, new HarmonyMethod(typeof(WorkTabPatch), nameof(DoHeaderPrefix)));
        _ = harmony.Patch(
            handleInteractions,
            new HarmonyMethod(typeof(WorkTabPatch), nameof(HandleInteractionsDetailedPrefix)));
        _ = harmony.Patch(
            drawWorkTypeBox,
            postfix: new HarmonyMethod(typeof(WorkTabPatch), nameof(DrawWorkTypeBoxForPostfix)));
    }

    private static MethodInfo GetPatchTarget(Type type, string method)
    {
        return AccessTools.Method(type, method) ??
               throw new InvalidOperationException($"Could not find Work Tab patch target '{type.FullName}.{method}'.");
    }

    /// <summary>
    ///     Prefix patch for the DoHeader method. Draws a toggle button for enabling/disabling work types in the header.
    /// </summary>
    /// <param name="__instance">The PawnColumnWorker instance.</param>
    /// <param name="rect">The header rectangle, modified to accommodate the button.</param>
    [UsedImplicitly]
    [SuppressMessage("ReSharper", "InconsistentNaming")]
    [SuppressMessage("ReSharper", "PossibleLossOfFraction")]
    public static void DoHeaderPrefix(PawnColumnWorker __instance, ref Rect rect)
    {
        if (!WorkManagerGameComponent.IsInitialized || __instance.def?.workType is not { } workType) return;
        const int iconSize = 16;
        Rect buttonRect = new(rect.center.x - iconSize / 2, rect.yMax - iconSize - 4, iconSize,
            iconSize);
        var component = WorkManagerGameComponent.Instance!;
        Buttons.DoIconButtonToggle(buttonRect,
            () => component.GetWorkTypeEnabled(workType),
            newValue => component.SetWorkTypeEnabled(workType, newValue),
            Resources.Strings.WorkTypeDisableTooltip,
            Resources.Textures.WorkTypeToggleButtonEnabled, Resources.Strings.WorkTypeEnableTooltip,
            Resources.Textures.WorkTypeToggleButtonDisabled);
        rect = new Rect(rect.x, rect.y, rect.width, rect.height - HeaderHeightExtension);
    }

    /// <summary>
    ///     Adds additional UI elements to the window, including toggle buttons and action buttons for managing priority
    ///     settings and accessing mod settings.
    /// </summary>
    /// <remarks>
    ///     This method adds a priority-management toggle button, an "Update Now" button, and a settings button to the UI.
    /// </remarks>
    /// <param name="rect">
    ///     The rectangular area within which the UI elements are drawn. This defines the layout space available for the
    ///     buttons.
    /// </param>
    [UsedImplicitly]
    public static void DoWindowContentsPostfix(Rect rect)
    {
        if (!WorkManagerGameComponent.IsInitialized) return;
        var component = WorkManagerGameComponent.Instance!;
        var buttonRow = new Rect(rect.xMin + Layout.ElementGapTiny,
            rect.yMin + Layout.ElementGapTiny, rect.width - Layout.ElementGapTiny * 2,
            Buttons.IconButtonSize);
        var buttonRect = Layout.GetLeftColumnRect(buttonRow, Buttons.IconButtonSize, out buttonRow);
        Buttons.DoIconButtonToggle(buttonRect, () => component.PriorityManagementEnabled,
            component.SetPriorityManagementEnabled, Resources.Strings.GlobalDisableTooltip,
            Resources.Textures.PrioritiesToggleButtonEnabled, Resources.Strings.GlobalEnableTooltip,
            Resources.Textures.PrioritiesToggleButtonDisabled);
        Layout.GetLeftColumnRect(buttonRow, Layout.ElementGapSmall, out buttonRow);
        buttonRect = Layout.GetLeftColumnRect(buttonRow, Buttons.IconButtonSize, out buttonRow);
        Buttons.DoIconButton(buttonRect,
            new IconButton(Resources.Textures.RefreshButton,
                WorkManagerGameComponent.ForceUpdateAssignments,
                Resources.Strings.UpdateNowTooltip));
        Layout.GetLeftColumnRect(buttonRow, Layout.ElementGapSmall, out buttonRow);
        buttonRect = Layout.GetLeftColumnRect(buttonRow, Buttons.IconButtonSize, out buttonRow);
        Buttons.DoIconButton(buttonRect,
            new IconButton(Resources.Textures.SettingsButton, WorkManagerMod.OpenModSettingsWindow,
                Resources.Strings.OpenSettingsTooltip));
    }

    /// <summary>
    ///     Postfix patch for the DrawWorkTypeBoxFor method. Draws a visual indicator if a pawn's work type is disabled.
    /// </summary>
    /// <param name="box">The rectangle representing the work type box.</param>
    /// <param name="pawn">The pawn for whom the box is drawn.</param>
    /// <param name="worktype">The work type definition.</param>
    [UsedImplicitly]
    [SuppressMessage("ReSharper", "InconsistentNaming")]
    [SuppressMessage("ReSharper", "IdentifierTypo")]
    public static void DrawWorkTypeBoxForPostfix(Rect box, Pawn pawn, WorkTypeDef worktype)
    {
        if (!WorkManagerGameComponent.IsInitialized) return;
        var component = WorkManagerGameComponent.Instance!;
        if (!component.PriorityManagementEnabled || Find.PlaySettings?.useWorkPriorities != true ||
            !WorkTypePriorityHelper.CanManagePriorities(pawn, worktype)) return;
        var enabled = component.GetPawnWorkTypeEnabled(pawn, worktype);
        if (!enabled)
        {
            GUI.color = new Color(1f, 1f, 1f, 0.6f);
            var position = box;
            position.xMax = box.center.x;
            position.yMax = box.center.y;
            GUI.DrawTexture(position.ContractedBy(2f), Resources.Textures.PawnWorkTypeDisabled);
        }
        GUI.color = Color.white;
    }

    /// <summary>
    ///     Postfix patch for the GetMinHeaderHeight method. Increases the minimum header height to accommodate custom UI
    ///     elements.
    /// </summary>
    /// <param name="__result">The minimum header height result to modify.</param>
    [UsedImplicitly]
    [SuppressMessage("ReSharper", "InconsistentNaming")]
    public static void GetMinHeaderHeightPostfix(ref int __result)
    {
        __result += HeaderHeightExtension;
    }

    /// <summary>
    ///     Prefix patch for the HandleInteractionsDetailed method. Handles middle-click interactions to toggle pawn work type
    ///     enablement.
    /// </summary>
    /// <param name="__instance">The PawnColumnWorker instance.</param>
    /// <param name="rect">The rectangle representing the UI element.</param>
    /// <param name="pawn">The pawn being interacted with.</param>
    [UsedImplicitly]
    [SuppressMessage("ReSharper", "InconsistentNaming")]
    public static void HandleInteractionsDetailedPrefix(PawnColumnWorker __instance, Rect rect,
        Pawn pawn)
    {
        if (!WorkManagerGameComponent.IsInitialized) return;
        var component = WorkManagerGameComponent.Instance!;
        if (!component.PriorityManagementEnabled || Find.PlaySettings?.useWorkPriorities != true ||
            __instance.def?.workType is not { } workType ||
            !WorkTypePriorityHelper.CanManagePriorities(pawn, workType)) return;
        var enabled = component.GetPawnWorkTypeEnabled(pawn, workType);
        if (Event.current is { type: EventType.MouseDown, button: 2 } && Mouse.IsOver(rect))
            component.SetPawnWorkTypeEnabled(pawn, workType, !enabled);
    }
}
