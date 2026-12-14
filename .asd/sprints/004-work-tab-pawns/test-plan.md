---
responsibility:
  owns: test approach, gap and regression proof, suite results, defects and manual verification
  excludes: requirements, implementation and review verdicts
  delegates_to: plan.md (tasks), sprint.md (acceptance), reviews/ (verdicts)
---

# Test plan — sprint 004-work-tab-pawns

## Entry log

| Entry | HEAD analysed | Scope |
|---|---|---|
| 1 | | full change surface |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-2 work eligibility | An otherwise work-capable pawn blocked from all work shows an automation control and can enter the worker pool | Component/contract | add | Exercise the live pawn eligibility used by the updater and controls with one editable work type and no editable work types. Check a concrete work type where its editability differs from the row. Existing tests inject their roster and skip selection. |
| AC-3 timetable eligibility | A visible subhuman or pawn missing a usable timetable shows an automation toggle or enters shift planning | Component/contract | add | Exercise the production schedule eligibility with a timetable-capable pawn and a visible subhuman with trackers populated, or document the real game dependency if a faithful isolated fixture cannot be constructed. Existing schedule tests exercise provider assignments and shift data. |
| AC-4 temporary and cross-map availability | A held pawn fills coverage, inflates a shift threshold, or loses the opt-out when it returns | Component/contract or isolated game | add | Use observable assignment or timetable writes from an update, with a higher-skilled held pawn and one available pawn. Test release with opted-in and opted-out states wherever the existing test harness can model real map membership. Carry game-dependent cases to manual verification. A fixture that only populates the updater cache cannot prove selection. |
| AC-2/AC-4 priority provider and fallback | A roster change regresses hourly coverage or existing provider limits | Existing component/contract | keep | `WorkPriorityUpdaterTests` covers dedicated-worker availability, manual Work Tab hourly coverage and allowed-work fallback. `PriorityMasterCompatibilityTests` covers backend ownership and limits. |
| AC-1/AC-5 native and provider tab behavior | Game GUI and the active Work Tab provider render or handle rows differently from the inferred predicates | Isolated in-game verification | add | Exercise the actual game tables, menu configuration and provider with observed pawn rows and controls. The NUnit harness does not host the game GUI or the actual Work Tab plugin. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

No removals proposed. No `temporary(` tests found in `Source/WorkManager.Tests`.

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|

## Suite run

Pre-strategy only, at `a73eb281bd2250530057f08cc9644fa0c93c9cd7`. The test command selected `WorkPriorityUpdaterTests`, `GetTargetWorkersCountTests`, `WorkShiftTests`, `ScheduleEverythingTests` and `PriorityMasterCompatibilityTests` via `FullyQualifiedName`. `dotnet test Source/WorkManager.slnx` ran with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld` and isolated `OutDir=.asd/tmp/004-test-build`. Exit 0: 81 passed, 0 failed, 0 skipped. The suite gate records its own run after authoring.

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

## Manual verification

| AC | Steps | Expected observation |
|---|---|---|
| AC-1, AC-2, AC-5 | In an isolated RimWorld 1.7 profile, record the game build and play once with vanilla Work and once with the supported Work Tab integration (record provider version). Inspect an adult, a working child, a hosted slave, a guest with or without editable work, and visible unsupported rows. Check both pawn toggle and work-type middle-click where an editable cell exists. | Working, otherwise eligible rows permit automation with both providers. Inapplicable cells expose no automation interaction. Disabling a pawn or work type preserves its manual priority after an update. Record category visibility in each provider even where the game displays no row. |
| AC-1, AC-3, AC-5 | In the Schedule tab inspect a working pawn, a visually present controllable subhuman without a native timetable editor, and the same eligible pawn with each global scheduling switch disabled in turn. | Eligible editable rows expose the schedule toggle. The subhuman row shows no automation toggle. A global disable makes the control inactive, with no schedule writes. |
| AC-2, AC-3, AC-4, AC-5 | In an isolated profile, compare actual writes and staffing with one available worker and one higher-skilled eligible pawn held in a game container, then on release. Set the held pawn's opt-outs while its row remains editable, release and refresh. Re-enable, refresh, then transfer a supported pawn to a second loaded map or send it off-map. Use a shift threshold of two and a one-worker dedicated work rule. Run only the runtime cases still outside automated coverage. | The held pawn can keep or change its preference where editable, receives no writes while held, supplies no dedicated coverage and does not activate the second-worker threshold. On release the saved opt-outs still apply. Once enabled and available, the pawn can receive assignments. Updates use the appropriate loaded map and do not write to an off-map pawn. |
