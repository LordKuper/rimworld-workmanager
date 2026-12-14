---
responsibility:
  owns: task breakdown, task status, sprint-specific DoD additions
  excludes: requirements, design decisions, code, review findings, standing DoD
  delegates_to: reviews/, docs/
---

# Plan

## Overview

Reconcile pawn eligibility and automation with verified game and supported provider behavior. The user selected tab-aligned eligibility, with provider-specific behavior only where evidence warrants it. The audit identifies priority and schedule selection plus both column workers as the relevant sites; work-type interaction patches must also be checked. `MapPawns.FreeColonists` includes held pawns and hosted slaves, while `FreeColonistsSpawned` excludes hosted slaves; a blind list replacement would alter availability and staffing. The updater's own map, native editability, automation preference and actual availability are separate concerns. See [research](research.md) and [audit](audit.md).

External APIs: RimWorld 1.7 `Map.mapPawns.FreeColonists`, native Work/Schedule table and cell predicates, pawn work settings and timetable; Work Tab's reflected priority backend. Existing references: `docs/architecture/tech-reference/RimWorld-1.7.5028.md` and `WorkTab-5.1.1kx.md`. The separate Common `PawnCountFilter` is a user-selected population and must not be changed without a confirmed defect.

## Definition of Done

Standing DoD applies (`sprint-lifecycle.md` "Plan file format").

Record an isolated vanilla and supported Work Tab matrix covering row visibility, native editability, control state, actual updates and staffing contribution for relevant available, held, released, incapable and out-of-map pawn states. Document actual game/provider versions and unresolved manual checks.

### Task 1: Reconcile work priority eligibility
Material risk: change: broad-reasoning
- [x] For AC-1, AC-2 and AC-4, trace installed Work and Work Tab row and cell behavior, `WorkPriorityUpdater.UpdateCache`, `ApplyWorkPriorities`, all `_pawnCache` and `_capablePawns` consumers, `PawnColumnWorkers/AutoWorkPriorities.cs`, `Patches/WidgetsWorkPatch.cs` and `Patches/WorkTabPatch.cs`. Verify hosted slaves, held/released pawns, children, guests, non-working and unsupported rows against actual capabilities.
- [x] Correct confirmed discrepancies in the updater and relevant existing controls. Use the updater's own map; preserve saved pawn/work-type opt-outs and existing priority backend limits. Separate visible and editable pawns from currently available workers and from writes; do not allow a held or unavailable pawn to satisfy staffing merely because it appears in the table. Preserve user-selected Common pawn-count behavior unless a defect is established in scope.
- [x] Register any runtime-only verification in `manual-steps.md` under the implementation workflow; do not assume provider-specific behavior without evidence. Runtime behavioral verification routes to impl-test, not an operational setup step.

### Task 2: Reconcile schedule eligibility
Material risk: change: broad-reasoning
- [x] For AC-1, AC-3 and AC-4, compare the installed Schedule table and native timetable editability with `ScheduleUpdater.UpdateSchedule` and `PawnColumnWorkers/AutoWorkSchedule.cs`, including babies, controllable subhumans, held/released pawns, missing trackers and map transitions.
- [x] Correct confirmed discrepancies while keeping unavailable pawns out of shift thresholds, skill normalization and balancing. Preserve per-pawn and global opt-outs and existing available-pawn count semantics unless a confirmed defect requires otherwise. Use the updater's own map.
- [x] Register any runtime-only verification in `manual-steps.md` under the implementation workflow. Runtime behavior verification routes to impl-test, not an operational setup step.

The orchestrator records the runtime matrix and coordinates any human-only steps at the implementation manual-verification gate. `impl-test` owns behavior-based test strategy and tests for AC-5, including selection/update paths rather than only injected caches, held-versus-available staffing, toggles, opt-outs, map and lifecycle transitions. `design-promote` updates existing persistent documentation to match verified behavior.

## Dependencies

| Wave | Tasks |
|---|---|
| 1 | Task 1 |
| 2 | Task 2 |

- Task 2 follows Task 1 so the eligibility and provider evidence can be reused without concurrent edits to shared logic. Any shared helper must have a concrete caller in each path and retain separate availability decisions.

## Risks

- Native editability differs from row visibility and provider implementation; verify actual installed versions before changing behavior.
- An unavailable pawn counted as staff can suppress real workers; preserve staffing semantics and test the transition back to availability.
- The existing default game path is absent; the baseline Release build passed with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld` (zero warnings, zero errors).

## Out of scope

- Reviewing an existing PR or introducing unrelated provider-specific policy.
