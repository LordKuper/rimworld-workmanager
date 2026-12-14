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
| 1 | 247bc623 | full change surface |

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

## Suite run

Pre-strategy only, at `a73eb281bd2250530057f08cc9644fa0c93c9cd7`. The test command selected `WorkPriorityUpdaterTests`, `GetTargetWorkersCountTests`, `WorkShiftTests`, `ScheduleEverythingTests` and `PriorityMasterCompatibilityTests` via `FullyQualifiedName`. `dotnet test Source/WorkManager.slnx` ran with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld` and isolated `OutDir=.asd/tmp/004-test-build`. Exit 0: 81 passed, 0 failed, 0 skipped. The suite gate records its own run after authoring.

- Command: `dotnet test Source/WorkManager.slnx -p:OutDir=D:/Projects/rimworld-workmanager/.asd/tmp/004-reviewfix-gate/ --filter "FullyQualifiedName~WorkPriorityUpdaterTests|FullyQualifiedName~ScheduleEligibilityTests|FullyQualifiedName~ScheduleEverythingTests|FullyQualifiedName~PriorityMasterCompatibilityTests|FullyQualifiedName~GetTargetWorkersCountTests|FullyQualifiedName~WorkShiftTests"` with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld` and `LORDKUPER_COMMON_DIR=D:/Projects/rimworld-common`.
- Scope: impacted
- Scope evidence: the changed paths are the priority and schedule updaters, tab controls, and priority helper. Search confirms their test consumers and related schedule/provider paths are covered by the six fixtures. Shared runner setup, adapter, dependencies, and test fixtures used outside those areas are unchanged. The safety valve retains scoped coverage. Build output was isolated from the tracked package.
- Result: pass — exit 0, 83 passed, 0 failed, 0 skipped
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` exit 0. `dotnet build Source/WorkManager.slnx -c Release -p:OutDir=D:/Projects/rimworld-workmanager/.asd/tmp/004-reviewfix-release/` exit 0, 0 warnings, 0 errors.
- HEAD: 4572cf10a8e9a8e33f9eff2f4b2d64e606f5b78b
- Line delta: tests +0/−0 (net 0); other +118/−27 (net 91)

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

## Manual verification

Guest selection was traced in the installed RimWorld 1.7 `Assembly-CSharp.dll`, Royalty quest definitions, and the supported Work Tab DLL. Refugee Hospitality assigns an extra MiniFaction and arrives with `joinPlayer = true`. Royalty Hospitality assigns non-prisoner lodgers and temporary helpers to the player through `QuestNode_JoinPlayer` and can retain an extra HomeFaction. `Pawn.SetFaction` clears the native guest host before changing current faction. The `FreeColonists` test uses current `Faction` and `HostFaction`, so the originating faction does not exclude eligible, spawned temporary helpers or lodgers from the Work and Work Tab rosters or from WorkManager. `QuestPart_WorkDisabled` restrictions enter the game's `WorkTypeIsDisabled` check, which both provider UI and WorkManager use. Installed quest sources: `Script_Hospitality_Worker.xml`, `Script_EndGame_RoyalAscent.xml`, and `Scripts_Utility_Helpers.xml`. The [quest descriptions](https://rimworldwiki.com/wiki/Quests#Hospitality) distinguish working refugees and temporary soldiers. No guest-specific roster defect is established by this trace. The actual row, control and write observations for active quests in both providers remain open below.

Worker filters use a separate classification. The installed Common 1.7 `PawnHelper.GetPawnType` returns `Colonist` for `IsFreeNonSlaveColonist` before checking quest affiliation. A humanlike, non-subhuman, non-slave lodger with current `Faction.OfPlayer` and null `HostFaction` therefore matches `Colonist`, including when the game marks it as a quest guest. The default WorkManager filter allows both categories. A rule selecting only `Guest` can exclude this lodger from work assignments even though the row remains eligible for automation. Confirm the applied filter configuration before treating a missed assignment as a roster defect.

| AC | Steps | Expected observation |
|---|---|---|
| AC-1, AC-2, AC-5 | In an isolated RimWorld 1.7 profile, record the game build and play once with vanilla Work and once with the supported Work Tab integration (record provider version). Inspect an adult, working child, hosted slave, and visible unsupported rows. During actual quests also inspect a temporarily player-controlled working refugee or other non-prisoner lodger and a temporarily controlled quest helper or royal lodger whose work is disabled. Record the quest and, if observable, the pawn's `HomeFaction`, current `Faction`, `HostFaction` and `FreeColonists` membership. Compare row visibility, native editability, pawn toggle, middle-click, and a forced priority update with default worker filters. Check filter classification with a rule allowing only `Guest` and then only `Colonist`. If practical, check roster removal after the guest departs or loses player control. | Eligible working quest guests behave like other editable pawns with default filters. A free quest guest matches the Common `Colonist` category. A visible guest with all work disabled has no actionable automation toggle, and a disabled type has no actionable work cell. Disabling automation preserves a manual priority on editable work after an update. Report any quest where an editable visible row receives no updates with a rule permitting that pawn, or remains available after departure. |
| AC-1, AC-3, AC-5 | In the Schedule tab inspect a working pawn, a visually present controllable subhuman without a native timetable editor, and the same eligible pawn with each global scheduling switch disabled in turn. | Eligible editable rows expose the schedule toggle. The subhuman row shows no automation toggle. A global disable makes the control inactive, with no schedule writes. |
| AC-2, AC-3, AC-4, AC-5 | In an isolated profile, compare actual writes and staffing with one available worker and one higher-skilled eligible pawn held in a game container, then on release. Set the held pawn's opt-outs while its row remains editable, release and refresh. Re-enable, refresh, then transfer a supported pawn to a second loaded map or send it off-map. Use a shift threshold of two and a one-worker dedicated work rule. Run only the runtime cases still outside automated coverage. | The held pawn can keep or change its preference where editable, receives no writes while held, supplies no dedicated coverage and does not activate the second-worker threshold. On release the saved opt-outs still apply. Once enabled and available, the pawn can receive assignments. Updates use the appropriate loaded map and do not write to an off-map pawn. |

- AC-1, AC-2, AC-5 row result: partial — user reported vanilla and Work Tab work and explicitly confirmed quest guests, a slave and child passed. The guest-faction and filter semantics were additionally traced in the installed game and Common assemblies, as above; live Guest-only / Colonist-only filter results remain unconfirmed.
- AC-1, AC-3, AC-5 row result: pass — user confirmed the schedule checks passed; individual pawn categories and switches were not enumerated.
- AC-2, AC-3, AC-4, AC-5 row result: partial — user explicitly confirmed held and released pawns with retained preferences, exclusion from worker count and shift threshold, and work on another map passed. Off-map write prevention remains unconfirmed.
