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
| 2 | 6e3d87e4 | delta since entry 1 |
| 3 | 67d4db52 | delta since entry 2 |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| Manual verification evidence | Reporting could obscure the actual versions or overstate the detail of user confirmation | Source comparison and impacted suite | none | The change is prose-only: recorded versions match isolated launch logs and installed provider metadata; user confirmations and unreported subcases remain explicit. No executable, fixture, runner or parsed result token changed. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|

## Suite run

Pre-strategy, entry 2: the six fixtures below passed at `e3f5d242bcb0218804afff4f226eb94bf844812b` (exit 0, 83 passed, 0 failed, 0 skipped). The command used the same filter and game references as below, with `OutDir=.asd/tmp/004-entry2-pre-strategy/`. The review-fix gate record below remains eligible for reuse because no code, tests, runner configuration or stubs changed after its verified revision.

Pre-strategy only, at `a73eb281bd2250530057f08cc9644fa0c93c9cd7`. The test command selected `WorkPriorityUpdaterTests`, `GetTargetWorkersCountTests`, `WorkShiftTests`, `ScheduleEverythingTests` and `PriorityMasterCompatibilityTests` via `FullyQualifiedName`. `dotnet test Source/WorkManager.slnx` ran with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld` and isolated `OutDir=.asd/tmp/004-test-build`. Exit 0: 81 passed, 0 failed, 0 skipped. The suite gate records its own run after authoring.

- Command: `dotnet test Source/WorkManager.slnx -p:OutDir=D:/Projects/rimworld-workmanager/.asd/tmp/004-entry3-tests/ --filter "FullyQualifiedName~WorkPriorityUpdaterTests|FullyQualifiedName~ScheduleEligibilityTests|FullyQualifiedName~ScheduleEverythingTests|FullyQualifiedName~PriorityMasterCompatibilityTests|FullyQualifiedName~GetTargetWorkersCountTests|FullyQualifiedName~WorkShiftTests"` with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld`.
- Scope: impacted
- Scope evidence: the changed paths are the priority and schedule updaters, tab controls, and priority helper. Search confirms their test consumers and related schedule/provider paths are covered by the six fixtures. Shared runner setup, adapter, dependencies, and test fixtures used outside those areas are unchanged. The safety valve retains scoped coverage. Build output was isolated from the tracked package.
- Result: pass — exit 0, 83 passed, 0 failed, 0 skipped
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` exit 0. `dotnet build Source/WorkManager.slnx -c Release -p:OutDir=D:/Projects/rimworld-workmanager/.asd/tmp/004-reviewfix-release/` exit 0, 0 warnings, 0 errors.
- HEAD: 67d4db5
- Scope decision: the review-fix changed only ordinary explanatory prose in `test-plan.md`; all six named impacted fixtures were rerun, with no executable, test, runner or stub changes.
- Line delta: tests +0/−0 (net 0); other +123/−27 (net 96)

Terminal full suite at `1f75993ea340b7f7bc08ad7307419974ac943532`:
- Command: `dotnet test Source/WorkManager.slnx -p:OutDir=D:/Projects/rimworld-workmanager/.asd/tmp/004-full-suite/` with `RIMWORLD_DIR=D:/Games/Steam/steamapps/common/RimWorld`.
- Scope: full (unfiltered)
- Result: pass — exit 0, 189 passed, 0 failed, 0 skipped
- HEAD: `1f75993ea340b7f7bc08ad7307419974ac943532` (matched before and after the run; `suite-git-check` passed before and after)

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

## Manual verification

Guest selection was traced in the installed RimWorld 1.7 `Assembly-CSharp.dll`, Royalty quest definitions, and the supported Work Tab DLL. Refugee Hospitality assigns an extra MiniFaction and arrives with `joinPlayer = true`. Royalty Hospitality assigns non-prisoner lodgers and temporary helpers to the player through `QuestNode_JoinPlayer` and can retain an extra HomeFaction. `Pawn.SetFaction` clears the native guest host before changing current faction. The `FreeColonists` test uses current `Faction` and `HostFaction`, so the originating faction does not exclude eligible, spawned temporary helpers or lodgers from the Work and Work Tab rosters or from WorkManager. `QuestPart_WorkDisabled` restrictions enter the game's `WorkTypeIsDisabled` check, which both provider UI and WorkManager use. Installed quest sources: `Script_Hospitality_Worker.xml`, `Script_EndGame_RoyalAscent.xml`, and `Scripts_Utility_Helpers.xml`. The [quest descriptions](https://rimworldwiki.com/wiki/Quests#Hospitality) distinguish working refugees and temporary soldiers. No guest-specific roster defect is established by this trace. User-confirmed runtime outcomes and their detail limits are recorded below.

The isolated launch logs identify RimWorld **1.7.5028 rev893**; the supported provider is **Work Tab 5.1.1kx** (`mbesh.WorkTab`), verified against the installed metadata and DLL hash recorded in its tech reference.

Worker filters use a separate classification. The installed Common 1.7 `PawnHelper.GetPawnType` returns `Colonist` for `IsFreeNonSlaveColonist` before checking quest affiliation. A humanlike, non-subhuman, non-slave lodger with current `Faction.OfPlayer` and null `HostFaction` therefore matches `Colonist`, including when the game marks it as a quest guest. The default WorkManager filter allows both categories. A rule selecting only `Guest` can exclude this lodger from work assignments even though the row remains eligible for automation. Confirm the applied filter configuration before treating a missed assignment as a roster defect.

| AC | Steps | Expected observation |
|---|---|---|
| AC-1, AC-2, AC-5 | In an isolated RimWorld 1.7 profile, record the game build and play once with vanilla Work and once with the supported Work Tab integration (record provider version). Inspect an adult, working child, hosted slave, and visible unsupported rows. During actual quests also inspect a temporarily player-controlled working refugee or other non-prisoner lodger and a temporarily controlled quest helper or royal lodger whose work is disabled. Record the quest and, if observable, the pawn's `HomeFaction`, current `Faction`, `HostFaction` and `FreeColonists` membership. Compare row visibility, native editability, pawn toggle, middle-click, and a forced priority update with default worker filters. Check filter classification with a rule allowing only `Guest` and then only `Colonist`. If practical, check roster removal after the guest departs or loses player control. | Eligible working quest guests behave like other editable pawns with default filters. A free quest guest matches the Common `Colonist` category. A visible guest with all work disabled has no actionable automation toggle, and a disabled type has no actionable work cell. Disabling automation preserves a manual priority on editable work after an update. Report any quest where an editable visible row receives no updates with a rule permitting that pawn, or remains available after departure. |
| AC-1, AC-3, AC-5 | In the Schedule tab inspect a working pawn, a visually present controllable subhuman without a native timetable editor, and the same eligible pawn with each global scheduling switch disabled in turn. | Eligible editable rows expose the schedule toggle. The subhuman row shows no automation toggle. A global disable makes the control inactive, with no schedule writes. |
| AC-2, AC-3, AC-4, AC-5 | In an isolated profile, compare actual writes and staffing with one available worker and one higher-skilled eligible pawn held in a game container, then on release. Set the held pawn's opt-outs while its row remains editable, release and refresh. Re-enable, refresh, then transfer a supported pawn to a second loaded map or send it off-map. Use a shift threshold of two and a one-worker dedicated work rule. Run only the runtime cases still outside automated coverage. | The held pawn can keep or change its preference where editable, receives no writes while held, supplies no dedicated coverage and does not activate the second-worker threshold. On release the saved opt-outs still apply. Once enabled and available, the pawn can receive assignments. Updates use the appropriate loaded map and do not write to an off-map pawn. |

- AC-1, AC-2, AC-5 row result: pass — user reported vanilla and Work Tab work, explicitly confirmed quest guests, a slave and child passed, and confirmed the Guest-only and Colonist-only filter cases work. The confirmations are aggregate: the user did not enumerate outcomes for every pawn category, quest restriction, cell interaction or filter separately for each provider. Guest-faction and filter semantics were additionally traced in the installed game and Common assemblies, as above.
- AC-1, AC-3, AC-5 row result: pass — user confirmed the schedule checks passed in aggregate; individual pawn categories, the subhuman row and global switches were not separately enumerated.
- AC-2, AC-3, AC-4, AC-5 row result: pass — user explicitly confirmed held and released pawns with retained preferences, exclusion from worker count and shift threshold, work on another map, and absence of new assignments after leaving the map.
