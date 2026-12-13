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
| 2 | 5c1bce82 | delta since entry 1 |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-2, AC-4, AC-11: single .NET 10 test path and cold analysis | Removing the intermediate resolver might break discovery. An incorrect dependency annotation might hide real null warnings. | Full suite, configured lint/build and cold SARIF with a real-null control | keep | Every fixture shares the runner and assertion contracts. The review-fix exit-status control confirms that actual nullable game input still fails inspection. |
| AC-1, AC-6: package metadata and Work Tab compatibility | The fork can start without WorkManager's patches or hourly integration | Compare metadata, keep the hourly-input fixture and use the accepted isolated game evidence | keep | Startup and priority writes depend on the actual optional mod; reflection doubles would omit that interface. |
| AC-7, AC-8: assignment-specific waiver | An asleep or unsuitable high-skilled worker suppresses a waiver, or the current sleep state contaminates future assignments | Keep the five fail-first cases added during review | keep | Existing review-fix tests cover both dedicated modes, the future shift and both non-dedicated filters. |
| AC-4: missing game/API data | Guard placement changes a valid assignment, crashes on absent game state or makes absent arguments silently succeed | Keep the PawnCount boundary case, both suites' original assertions, and the isolated startup/in-game results | keep | PawnCount checks the exact new failure contract; other modes check that null is still accepted. The UI, asset resolution and runtime patches require the actual game. |
| AC-10: Schedule Everything missing definition name | A provider-owned entry without a name causes the dictionary lookup to throw and disables filtering for the whole selector | Extend the existing provider-boundary matrix | add | Hide only provider entries named and explicitly disabled by its settings. Keep the unnamed entry visible without interrupting filtering of the other entries. The prior matrix covers only named entries. |
| AC-6: PriorityMaster and Work Tab priority limits | PriorityMaster may advertise values that an unpatched Work Tab converts to zero, including values saved with a different backend | Test compatibility initialization against Harmony's actual patch registry, forwarded priorities and saved-rule validation. Check the installed mods together with different limits. | add | Existing hourly coverage fixtures read manually assigned priorities. They do not select a limit, forward a priority write, or validate a saved rule against the active limit. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `Source/WorkManager.Tests/ScheduleEverythingTests.cs:ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments` (extended) | The matrix at `72815bc` covers named provider, unlisted and foreign options only. Removing the null-name guard left the five existing cases green. | Mutation remove the null-name guard before the provider dictionary lookup. `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments --logger "console;verbosity=normal"` → exit 1 for `ProviderChoices_HideOnlyExplicitlyDisabledProviderAssignments(null,"Mazo.Schedules",True)` with `ArgumentNullException` for `key`. The same run passed the five existing cases; runs: 1. |
| `Source/WorkManager.Tests/PriorityMasterCompatibilityTests.cs:InitializingPriorityMaster_UsesLimitForActiveBackend` | `git grep -n -E 'PriorityMaster\|MaxWorkTypePriority' da0dc48^ -- Source/WorkManager.Tests` finds no backend-limit selection test. | Pre-fix source from `da0dc48^`: `dotnet test Source/WorkManager.slnx --filter "FullyQualifiedName~PriorityMasterCompatibilityTests\|FullyQualifiedName~ApplyingWorkTabPriority_RespectsBackendLimit\|FullyQualifiedName~ValidatingSavedAssignEveryonePriority_UsesSelectedBackendLimit" --logger "console;verbosity=normal"` → exit 1. `InitializingPriorityMaster_UsesLimitForActiveBackend` failed for the fork without a patch, legacy without a patch, legacy with a different patch owner, and legacy with a different patch method. Vanilla and legacy with the expected registered Harmony patch stayed green; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:ApplyingWorkTabPriority_RespectsBackendLimit` | The existing hourly cases supply a Work Tab getter and never invoke its setter. | The same pre-fix run exited 1 for `ApplyingWorkTabPriority_RespectsBackendLimit(8,4)` because the forwarded value was 8. Priorities 0 and 3 passed as controls; runs: 1 (shared). |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:ValidatingSavedAssignEveryonePriority_UsesSelectedBackendLimit` | Existing rule tests check inheritance and merge results. They do not validate saved priorities after selecting a backend. | The same pre-fix run exited 1 for `ValidatingSavedAssignEveryonePriority_UsesSelectedBackendLimit(4,8,4)` because the saved value remained 8. In-range and disabled values passed as controls; runs: 1 (shared). |

## Suite run

- Command: `dotnet test Source/WorkManager.slnx`
- Scope: full
- Scope evidence: The Harmony test runtime changes the test project's shared dependencies. The full suite ran without a filter in an archive of the checked commit so Debug output was isolated from the shipped assembly. Harmony was copied to the test output only.
- Result: pass — exit 0, 179 passed, 0 failed, 0 skipped.
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` and `dotnet build Source/WorkManager.slnx -c Release` exited 0 in the same source copy. The build reported 0 warnings and 0 errors.
- ReSharper InspectCode: pass — `powershell -NoProfile -File scripts\run-resharper.ps1 -Command inspectcode` exited 0 with a fresh cache, shared settings, and SDK MSBuild 18.9 (.NET SDK 10.0.405). SARIF contained 0 warnings, 0 errors and 14 notes.
- Artifact preservation: the isolated Release DLL and XML had identical SHA-256 values before and after cold InspectCode. The shared packaged DLL hash was unchanged during the run.
- Actual priority backends: RimWorld 1.7.5028, candidate DLL SHA-256 `8DC958F31CAABACFDFA0857156020222DF4F7264D2E3D027DF3634455994C254`, all available optional mods active. Work Tab had a limit of 4 and PriorityMaster a limit of 9. Work Manager's dedicated and idle settings stopped at 4. In the loaded colony, setting Unay's Cook priority manually from 4 to 3 and selecting Update automatic work assignments restored 4. The isolated log `.asd/tmp/003-game-profile-conflict/final.log` contained no ERROR. Loading the copied save with added mods produced missing think-node warnings.
- ReSharper seeded violation: in scratch, removed the explicit guards for `lower.Pawn.jobs.curDriver` in `AwakeDedication_UsesCurrentStateOnEachAssignment`. The same configured command exited 1 with two `PossibleNullReferenceException` warnings on that access while the FluentAssertions return annotations were active. The source change was restored. The earlier capture-warning seed also exited 1 with `AccessToModifiedClosure`.
- Regression rerun: the five skill-waiver cases added during review still failed against the two scratch variants recorded above.
- HEAD: 33360776b907688f3b526e4b300e0a487213b9ff
- Test project line delta: +777/−145 (net +632), measured with `git diff --numstat f579e13...3336077 -- Source/WorkManager.Tests`. The default classifier excludes this repository's `Source/WorkManager.Tests` path and reports zero test lines.
- Pre-strategy, entry 2: `dotnet test Source/WorkManager.slnx` at `72815bc11d4b82799066825e3d6f1c138f222bcd` exited 0 with 165 passed, 0 failed, 0 skipped. The shared .NET 10 runner and assertion contracts put every existing fixture in the impacted set.
- Defect triage: the checks found no new code defect or acceptance deviation.

Pre-strategy evidence at `5a6462754d9067ecca198154a2c5495dc77856b2`:

- `dotnet test Source/WorkManager.slnx` exited 0 with 134 passed, 0 failed, 0 skipped. The shared target and test project put every existing fixture in scope.
- `dotnet test Source/WorkManager.slnx --collect "Code Coverage" --results-directory .asd/tmp/003-coverage` exited 0 with 134 passed, 0 failed, 0 skipped and a `.coverage` attachment. Uses Microsoft.CodeCoverage 18.13.0 from Microsoft.NET.Test.Sdk and the VSTest host.
- Both checks used the installed RimWorld 1.7 references and sibling Common 1.7.
- Line delta: tests +0/−0 (net 0); other +4753/−490 (net 4263)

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
