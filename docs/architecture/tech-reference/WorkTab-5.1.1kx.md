---
responsibility:
  owns: project reference for Work Tab 1.7 continuation 5.1.1kx
  excludes: upstream implementation and application requirements
  delegates_to: stack.html, upstream repository
---

# Work Tab @ 5.1.1kx

## Canonical source
- https://github.com/mbesh/RimWorld-WorkTab
- Last verified: 2026-12-13.

## API surface used in project
- The downloaded DLL exposes `WorkTab.Pawn_Extensions.GetPriority(Pawn, WorkTypeDef, int)` and `SetPriority(Pawn, WorkTypeDef, int, List<int>)`. They read and mutate a specified pawn's work priority, optionally by hour.
- `WorkTab.Settings.maxPriority` supplies the priority range; reading it does not mutate settings.
- Harmony targets are `MainTabWindow_WorkTab.DoWindowContents(Rect)` and `PawnColumnWorker_WorkType` methods `GetMinHeaderHeight(PawnTable)`, `DoHeader(Rect, PawnTable)`, `HandleInteractionsDetailed(Rect, Pawn)` and `DrawWorkTypeBoxFor(Rect, Pawn, WorkTypeDef, bool)`.

## Version-specific notes
- The inspected Workshop DLL SHA-256 is `FBAA28562B1BB58AEC6C3DF20255ED075E4EE81C5EFD35C9CC1EEF9835DEF07C`. Its package ID is `mbesh.WorkTab`; its Harmony ID remains `fluffy.worktab`.

## Deprecations and breaking changes from prior version
- The continuation uses a different package ID from `fluffy.worktab`; recognize both without assuming future forks expose the same API.

## Project conventions
- This optional dependency is provided by the player and is never bundled. Detect the package before reflecting its methods, and retain the original package support.

## Known issues and workarounds
- These reflected APIs are not a published stable contract; a missing target must be surfaced in the game log.
