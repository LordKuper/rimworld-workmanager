# Test plan — entry 1

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-2 work eligibility | An otherwise work-capable pawn blocked from all work shows an automation control and can enter the worker pool. An eligible pawn can still have an individual work type disabled. | Component/contract | add | Exercise both the row check and the per-work-type check used by the control handlers. An eligible row must allow an editable work type and reject a disabled work type. Existing assignment tests inject their roster and skip selection. |
| AC-3 timetable eligibility | A visible subhuman or pawn missing a usable timetable shows an automation toggle or enters shift planning | Component/contract | add | Exercise the production schedule eligibility with a timetable-capable pawn and a visible subhuman with trackers populated, or document the real game dependency if a faithful isolated fixture cannot be constructed. Existing schedule tests exercise provider assignments and shift data. |
| AC-4 temporary and cross-map availability | A held pawn fills coverage, inflates a shift threshold, or loses the opt-out when it returns | Isolated in-game verification | add | Real holder and map transitions need the live game's pawn registry and assignment trackers. The existing NUnit fixtures can inject a cache but cannot verify that selection path. Exercise actual writes and observable coverage after holding, release and transfer. |
| AC-2/AC-4 priority provider and fallback | A roster change regresses hourly coverage or existing provider limits | Existing component/contract | keep | `WorkPriorityUpdaterTests` covers dedicated-worker availability, manual Work Tab hourly coverage and allowed-work fallback. `PriorityMasterCompatibilityTests` covers backend ownership and limits. |
| AC-1/AC-5 native and provider tab behavior | Game GUI and the active Work Tab provider render or handle rows differently from the inferred predicates | Isolated in-game verification | add | Exercise the actual game tables, menu configuration and provider with observed pawn rows and controls. The NUnit harness does not host the game GUI or the actual Work Tab plugin. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

No removals proposed. No `temporary(` tests found in `Source/WorkManager.Tests`.

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `WorkPriorityUpdaterTests.PawnPriorityAutomation_RespectsDisabledWorkTypes` | Search `CanManagePriorities`, `AllPawnsSpawned`, and `FreeColonists` in `Source/WorkManager.Tests` before authoring: no test covered this selection or control predicate. Before review-fix, the only assertion path omitted the work type argument, leaving the cell branch untested. | The original temporary archive mutation returned `true` for the whole-row check. The historical command below exited **1** with `PawnPriorityAutomation_RequiresAtLeastOneEditableWorkType_AC2` failing. For the cell branch, returning `true` for a specific work type made `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~PawnPriorityAutomation_RespectsDisabledWorkTypes` in an isolated archive exit **1**. The runner reported `PawnPriorityAutomation_RespectsDisabledWorkTypes` failing because the disabled work type was eligible. Runs: 2. |
| `ScheduleEligibilityTests.ScheduleAutomation_RejectsSubhumanWithTimetable` | Search `CanManageSchedule`, `ScheduleUpdater`, and `AutoWorkSchedule` in `Source/WorkManager.Tests` before authoring: no test of schedule eligibility. Existing schedule tests cover provider assignments or shift data. | The historical temporary archive mutation omitted the subhuman guard. The command below exited **1** with `ScheduleAutomation_RejectsSubhumanWithTimetable_AC3` failing because a subhuman with trackers was eligible. Runs: 1 (shared invocation). |

Mutation command from the temporary archive's root, with the same game references and the sibling Common project: `dotnet test Source/WorkManager.slnx --filter "FullyQualifiedName~PawnPriorityAutomation_RequiresAtLeastOneEditableWorkType_AC2|FullyQualifiedName~ScheduleAutomation_RejectsSubhumanWithTimetable_AC3"`. Both targeted tests executed and failed on their corresponding assertions. Both files were restored in the temporary copy before it was removed.
