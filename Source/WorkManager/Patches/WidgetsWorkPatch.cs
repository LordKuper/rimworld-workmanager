using HarmonyLib;
using JetBrains.Annotations;
using LordKuper.WorkManager.Helpers;
using RimWorld;
using UnityEngine;
using Verse;

namespace LordKuper.WorkManager.Patches;

/// <summary>
///     Harmony patch class for customizing the behavior of work box drawing in the work tab.
/// </summary>
[HarmonyPatch(typeof(WidgetsWork))]
[UsedImplicitly]
public static class WidgetsWorkPatch
{
    /// <summary>
    ///     Postfix patch for <see cref="WidgetsWork.DrawWorkBoxFor" />.
    ///     Draws a semi-transparent overlay if the pawn's work type is disabled.
    /// </summary>
    /// <param name="x">The x position of the work box.</param>
    /// <param name="y">The y position of the work box.</param>
    /// <param name="p">The pawn for which the work box is drawn.</param>
    /// <param name="wType">The work type definition.</param>
    [UsedImplicitly]
    [HarmonyPatch(nameof(WidgetsWork.DrawWorkBoxFor))]
    [HarmonyPostfix]
    private static void DrawWorkBoxForPostfix(float x, float y, Pawn p, WorkTypeDef wType)
    {
        if (!WorkManagerGameComponent.IsInitialized) return;
        var component = WorkManagerGameComponent.Instance!;
        if (!component.PriorityManagementEnabled || Find.PlaySettings?.useWorkPriorities != true ||
            !WorkTypePriorityHelper.CanManagePriorities(p, wType)) return;
        Rect rect = new(x, y, 25f, 25f);
        var enabled = component.GetPawnWorkTypeEnabled(p, wType);
        if (!enabled)
        {
            GUI.color = new Color(1f, 1f, 1f, 0.6f);
            var position = rect;
            position.xMax = rect.center.x;
            position.yMax = rect.center.y;
            GUI.DrawTexture(position.ContractedBy(2f), Resources.Textures.PawnWorkTypeDisabled);
        }
        GUI.color = Color.white;
    }

    /// <summary>
    ///     Prefix patch for <see cref="WidgetsWork.DrawWorkBoxFor" />.
    ///     Handles middle mouse button clicks to toggle the enabled state of a pawn's work type.
    /// </summary>
    /// <param name="x">The x position of the work box.</param>
    /// <param name="y">The y position of the work box.</param>
    /// <param name="p">The pawn for which the work box is drawn.</param>
    /// <param name="wType">The work type definition.</param>
    [UsedImplicitly]
    [HarmonyPatch(nameof(WidgetsWork.DrawWorkBoxFor))]
    [HarmonyPrefix]
    private static void DrawWorkBoxForPrefix(float x, float y, Pawn? p, WorkTypeDef? wType)
    {
        if (p == null || wType == null) return;
        if (!WorkManagerGameComponent.IsInitialized) return;
        var component = WorkManagerGameComponent.Instance!;
        if (!component.PriorityManagementEnabled || Find.PlaySettings?.useWorkPriorities != true ||
            !WorkTypePriorityHelper.CanManagePriorities(p, wType)) return;
        Rect rect = new(x, y, 25f, 25f);
        var enabled = component.GetPawnWorkTypeEnabled(p, wType);
        if (Event.current is { type: EventType.MouseDown, button: 2 } && Mouse.IsOver(rect))
            component.SetPawnWorkTypeEnabled(p, wType, !enabled);
    }
}
