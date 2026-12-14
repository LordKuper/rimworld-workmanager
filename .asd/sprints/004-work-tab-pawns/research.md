---
responsibility:
  owns: staged-design research for sprint scope
  excludes: acceptance criteria, technical design, plan, code
  delegates_to: sprint.md, plan.md, decisions-log.md
---

# Research

## Requirements

- Raw scope: Check that the mod covers all pawns displayed to the player in the work tab; correct confirmed discrepancies. Exclude review of an existing PR.
- Problem: The current pawn selection for work priorities and schedules differs and may omit pawns shown in the work tab.
- Actors: RimWorld players using WorkManager and the in-game work tab.
- Functional requirements: Identify the work-tab pawn population, compare management coverage, and correct confirmed gaps while respecting pawn capabilities and player settings.
- Constraints: Focus on existing RimWorld 1.7 support and preserve intentional eligibility and user controls; no existing PR to review.
- Success criteria: Evidence establishes the relevant work-tab categories and appropriate management behavior, and changes are verified.

## Findings

- The installed game assembly at `D:/Games/Steam/steamapps/common/RimWorld/Assembly-CSharp.dll` selects the current map's `FreeColonists`, excluding babies, for the vanilla work table. `FreeColonists` includes held pawns, whereas both updaters currently start with `AllPawnsSpawned`. Verify actual editability and staffing behavior before treating every held pawn as eligible for automated writes. Corroboration: [work window](https://github.com/IlyaChichkov/RimworldDecompiled/blob/main/RimWorld/MainTabWindow_Work.cs), [base table](https://github.com/IlyaChichkov/RimworldDecompiled/blob/main/RimWorld/MainTabWindow_PawnTable.cs), [map pawns](https://github.com/IlyaChichkov/RimworldDecompiled/blob/main/Verse/MapPawns.cs).
- Priority and schedule updaters apply different eligibility filters, and their automation toggles check fewer conditions. Visibility, native editability, automation eligibility, staffing participation and per-pawn opt-out need separate verification. Sources: `Source/WorkManager/WorkPriorityUpdater.cs`, `Source/WorkManager/ScheduleUpdater.cs`, `Source/WorkManager/PawnColumnWorkers/`.
- The supported Work Tab replacement derives from the base pawn table without the vanilla work subclass's baby exclusion; verify actual rows and editability rather than assume identical provider behavior. [Window replacement](https://github.com/mbesh/RimWorld-WorkTab/blob/main/Source/HarmonyPatches/DefGenerator_GenerateImpliedDefs_PreResolve.cs), [replacement class](https://github.com/mbesh/RimWorld-WorkTab/blob/main/Source/PawnTable/MainTabWindow_WorkTab.cs).
- Investigate adults, children, slaves, guests, held pawns, babies, ghouls, prisoners, mechs and pawns outside the current map; classify actual visibility and editability rather than presuppose eligibility.

## Approaches

- **Match tab eligibility**: verify each relevant game's and supported provider's rows and editability, then reconcile automation, opt-outs and staffing for proven differences. Benefit: aligned behavior; cost: separate work and schedule checks and lifecycle validation.
- **Fix confirmed categories only**: widen existing selection for demonstrated cases. Benefit: potentially smaller change; cost: duplicated rules may drift.
- **Provider-specific roster**: keep distinct compatibility rules for each provider. Benefit: covers proven provider differences; cost: additional complexity and tests.
- Recommended: Match tab eligibility, using provider-specific treatment only where evidence demonstrates it is needed.
- Chosen: Match tab eligibility — user selected option 1.
