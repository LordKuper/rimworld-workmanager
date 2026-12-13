---
responsibility:
  owns: test approach, evidence, defects and manual verification
  delegates_to: plan.md (tasks), sprint.md (acceptance)
---

# Test plan — sprint 003-rimworld-1-7

## Entry log

| Entry | HEAD analysed | Scope |
|---|---|---|
| 1 | 1a5d140b | full change surface |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-1, AC-2: versioned payload and build | A wrong target changes an old payload or ships the wrong configuration | Static comparison and both solution builds | none | Compare all 1.1–1.6 paths to base, inspect 1.7 metadata and build output, and check Release is the shipped assembly. |
| AC-3, AC-4: framework, runner and dependency versions | Assembly resolution or discovery can fail after the target change | Keep suite, run coverage collector, inspect payload and compare actual game modules | keep | Every test shares the target and runner; running the full suite checks the migration without duplicating discovery assertions. The isolated game verifies actual loaded dependencies. |
| AC-5: locales | A missing key, invalid XML or mismatched format slot breaks localized controls | Static XML, key and placeholder comparison | none | The orchestrator's comparison covers all locales and verifies the intended fallback without a new code fixture. |
| AC-6: startup and live behavior | Host patching, loading and game UI can fail even with a green managed test suite | Isolated required and optional profiles with startup logs; live controls and ordinary priority update | none | Startup and assembly identities come from the game logs. UI behavior requires the real game. |
| AC-7: minimum skill | An off-by-one or a bypass gives an unqualified pawn priority | Focused updater behavior cases | add | No existing updater test. Cover disabled threshold, skilled work below and at the boundary, unskilled work, and dedicated day and hourly assignment with fallback as well as a representative non-dedicated path. Trace remaining call sites that share the eligibility rule. |
| AC-7: safety valve and raw filters | A disallowed or unmanaged qualified pawn suppresses the waiver, or the waiver admits a blocked pawn | Focused updater behavior cases | add | The needs suite covers the rule itself. Exercise assignments where no qualified eligible pawn exists, with the valve off and on, and where an eligible qualified pawn prevents the waiver. Include a needs-blocked or raw-filtered candidate in fallback. |
| AC-8: awake coverage | A sleeping pawn counts toward coverage, the default changes assignment, or a stale hour is used | Dedicated assignment behavior and live verification | add | Exercise default behavior, awake alternative and no eligible awake pawn in daily and current-hour paths. Confirm normal update timing, shifts and timetables in the real game. |
| AC-9: dedicated assignments | An unmanaged pawn with no manual priority suppresses day fallback or skews ranking, or legitimate manual coverage is lost or counted twice | Dedicated assignment regression cases | add | Reproduce confirmed fallback and normalization defects and apply equivalent fail-first mutations. Verify manual coverage by hour and managed-worker counting. A synthetic regression does not reproduce the historical save. |
| AC-10: Schedule Everything settings and ownership | Disabled provider choices remain or filtering hides unrelated choices or alters saved schedules | Focused selector boundary plus real-provider verification | add | Check fail-open behavior when optional data is unavailable, explicit disabled and enabled entries and unrelated definitions with a matching key where constructible without live global state. The live provider is required to verify reflection, setting changes and saved shifts end to end. |
| AC-11: warning gate | Formatting or inspection fails under the wrong MSBuild, or a migration weakens tests | Configured lint, inspection and review of changed assertions | keep | Inspect the SARIF warning and error levels and verify the configured SDK toolset. Retain all existing assertions. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:DedicatedFallback_RequiresMinimumSkillInclusively` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation compare with `>` instead of `>=`: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~DedicatedFallback_RequiresMinimumSkillInclusively` → exit 1, `DedicatedFallback_RequiresMinimumSkillInclusively(False) and (True)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:CommonWork_MinimumSkillAppliesOnlyWhenEnabledAndSkilled` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation bypass the minimum-skill wrapper in common assignments: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~CommonWork_MinimumSkillAppliesOnlyWhenEnabledAndSkilled` → exit 1, `CommonWork_MinimumSkillAppliesOnlyWhenEnabledAndSkilled(True,True,False)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:DedicatedSafetyValve_RespectsWorkerFilterAndManagement` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation let unmanaged workers satisfy the threshold; independently let day fallback select from all capable workers: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~DedicatedSafetyValve_RespectsWorkerFilterAndManagement` → exit 1, `DedicatedSafetyValve_RespectsWorkerFilterAndManagement(False,True) and (True,True) for the first mutation; (False,False) and (False,True) for the second`; runs: 2. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:DedicatedSafetyValve_QualifiedCandidatePreventsWaiver` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation waive the threshold when a qualified worker exists: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~DedicatedSafetyValve_QualifiedCandidatePreventsWaiver` → exit 1, `DedicatedSafetyValve_QualifiedCandidatePreventsWaiver(False) and (True)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:AwakeDedication_UsesCurrentStateOnEachAssignment` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation ignore awake state: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~AwakeDedication_UsesCurrentStateOnEachAssignment` → exit 1, `AwakeDedication_UsesCurrentStateOnEachAssignment(False) and (True)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:AwakeDedication_DoesNotFilterFutureShift` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation require awake for every future hour: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~AwakeDedication_DoesNotFilterFutureShift` → exit 1, `AwakeDedication_DoesNotFilterFutureShift`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:ScheduledDedication_UnmanagedScheduleDoesNotPreventDayFallback` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation include unmanaged schedules in detection of a workable hour (pre-fix behavior): `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~ScheduledDedication_UnmanagedScheduleDoesNotPreventDayFallback` → exit 1, `ScheduledDedication_UnmanagedScheduleDoesNotPreventDayFallback`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:DedicatedRanking_UnmanagedPawnDoesNotChangeManagedWinner` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation normalize scores across all pawns, then exclude unmanaged pawns from selection (pre-fix behavior): `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~DedicatedRanking_UnmanagedPawnDoesNotChangeManagedWinner` → exit 1, `DedicatedRanking_UnmanagedPawnDoesNotChangeManagedWinner(False) and (True)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:ScheduledDedication_RespectsManualWorkTabPriorityOnlyForCoveredHour` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation look up the aggregate WorkTab priority instead of the scheduled hour: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~ScheduledDedication_RespectsManualWorkTabPriorityOnlyForCoveredHour` → exit 1, `ScheduledDedication_RespectsManualWorkTabPriorityOnlyForCoveredHour(8,False)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:ScheduledDedication_DoesNotCountPreviousPriorityForManagedPawn` | `git grep -n -E 'WorkPriorityUpdater\|AssignDedicatedWorkers\|AssignCommonWork' 5a64627 -- Source/WorkManager.Tests`: no test of the updater. | Mutation count managed pawns' prior priorities as manual coverage: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~ScheduledDedication_DoesNotCountPreviousPriorityForManagedPawn` → exit 1, `ScheduledDedication_DoesNotCountPreviousPriorityForManagedPawn`; runs: 1. |
| `Source/WorkManager.Tests/ScheduleEverythingTests.cs:ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments` | `git grep -n -E 'ScheduleEverything\|GetVisibleAssignments\|IsAssignmentVisible' 5a64627 -- Source/WorkManager.Tests`: no test of the selector. | Mutation invert package ownership guard: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments` → exit 1, `ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments("DisabledWork","Mazo.Schedules",False), ("DisabledWork","example.OtherScheduleMod",True), and ("DisabledWork",null,True)`; runs: 1. |
| `Source/WorkManager.Tests/ScheduleEverythingTests.cs:MissingProvider_LeavesAllChoicesAvailable` | `git grep -n -E 'ScheduleEverything\|GetVisibleAssignments\|IsAssignmentVisible' 5a64627 -- Source/WorkManager.Tests`: no test of the selector. | Mutation return an empty list when the provider is absent: `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~MissingProvider_LeavesAllChoicesAvailable` → exit 1, `MissingProvider_LeavesAllChoicesAvailable`; runs: 1. |

Each mutation ran in a scratch source copy and was restored there. No production files were changed in the shared checkout.

## Suite run

- Command: `dotnet test Source/WorkManager.slnx`
- Scope: full
- Scope evidence: The shared target, project references and VSTest runtime affect the whole test project. The run used no filter and took its sources from an archive of the checked commit so Debug output could not overwrite the shipped DLL.
- Result: pass — exit 0, 160 passed, 0 failed, 0 skipped.
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` and `dotnet build Source/WorkManager.slnx -c Release` exited 0 against the same archive. The build reported 0 warnings and 0 errors.
- ReSharper InspectCode: pass — SDK MSBuild 18.9 from .NET SDK 10.0.405, run from the project checkout with the configured `--build` and an isolated MSBuild `OutputPath`. The SARIF contained 0 warnings and 0 errors, and the shared 1.7 DLL hash matched before and after analysis.
- HEAD: bf2654dae4c412f2180188a11a25c9ef4125e7e6

Pre-strategy evidence at `5a6462754d9067ecca198154a2c5495dc77856b2`:

- `dotnet test Source/WorkManager.slnx` exited 0 with 134 passed, 0 failed, 0 skipped. The shared target and test project put every existing fixture in scope.
- `dotnet test Source/WorkManager.slnx --collect "Code Coverage" --results-directory .asd/tmp/003-coverage` exited 0 with 134 passed, 0 failed, 0 skipped and a `.coverage` attachment. Uses Microsoft.CodeCoverage 18.13.0 from Microsoft.NET.Test.Sdk and the VSTest host.
- Both checks used the installed RimWorld 1.7 references and sibling Common 1.7.
- Line delta: tests +0/−0 (net 0); other +4255/−158 (net 4097)

## Defects

| ID | Entry | Location | Symptom | Failing test | Status | Fix commit |
|---|---|---|---|---|---|---|

## Manual verification

| AC | Steps | Expected observation |
|---|---|---|
| AC-6 | In the isolated required-dependency profile, start a test colony and open WorkManager's mod settings, Work tab and Schedule tab. Trigger or await a normal update. | Settings and tabs open, and enabled priorities and schedules update without WorkManager errors in the game log.<br>result: pass — Isolated colony, settings and both tabs opened; priorities changed on update; no WorkManager errors in the observed log. |
| AC-7 | In the 1.7 settings, adjust minimum skill and toggle the safety valve. Load a test colony with workers either side of the threshold. Compare the next priority update with the default. | Settings render and persist. Priorities reflect the threshold and waiver in the real Work tab.<br>result: pass — Minimum 20 was set through isolated XML; disabling/enabling the safety valve removed/restored skilled assignments in the colony. Slider interaction itself was not established. |
| AC-8 | Test the default and toggle awake-aware dedication. Observe a normal update while one worker sleeps, another is awake, and an eligible worker later wakes or changes shift. Test the no-awake case and compare the Schedule tab before and after the updates. | Default behavior remains available. With the option on, awake eligibility changes with the current shift at ordinary updates. Timetable assignments are not rewritten by the awake option.<br>result: pass — Default off and persistence verified; live daily-mode sleep, wake and all-sleep scenarios passed. Current-hour schedule mode was covered by targeted automated tests. |
| AC-10 | With the actual Schedule Everything package active, save a shift with a provider assignment, disable that work type in Schedule Everything, reopen WorkManager's selector, and re-enable it. Check an enabled provider assignment, a vanilla choice, any available unrelated mod choice and the saved shift. | The disabled choice disappears from the picker and returns after re-enabling. Other available choices and the existing shift assignment are preserved.<br>result: pass — Actual provider: Cook disappeared and returned on toggle; saved Cook shift and vanilla choices remained. Provider metadata does not declare 1.7 support. |
