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
| 3 | d16acb00 | delta since entry 2 |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-6: PriorityMaster limit selection | A Work Tab fork, unpatched legacy backend or unrelated transpiler can be mistaken for an active PriorityMaster patch | Keep the six initialization cases and the isolated mismatch scenario | keep | The matrix uses Harmony's actual patch registry and covers absence, matching owner and method, wrong owner, wrong method and the vanilla path. The game evidence exercises the installed packages with different limits. |
| AC-6: forwarded and saved work priorities | An old saved priority or calculated write can exceed the current backend's limit and be discarded | Keep the seven priority-write and saved-rule cases | keep | The fixtures check 8 → 4, valid and disabled values, and preserving 8 when the backend supports it. The failure proofs are in the preceding segment. |
| AC-3, AC-4, AC-11: Harmony test dependency and release integrity | A native patch fixture could leak registration into later tests or add a runtime library to the mod payload | Full suite with shared runner, Release output inspection and cold analysis | keep | The fixture removes its method-specific patch in a finally block. The test runner loads Harmony 3.0.0-rc.11. Production keeps its compile-only reference, and cold inspection must preserve the tested package. |
| AC-6: priority limit changes during a session | A startup snapshot can forward a priority above the current backend limit; an unchanged rule cache can retain an out-of-range value | Exercise the live provider and the shared assignment update in focused fixtures, plus a real Work Tab settings change | add | The bound PriorityMaster getter is exercised for vanilla and for a legacy Work Tab with an actual Harmony patch. Assignment cases verify that the configured value and cache follow a limit decrease while preserving a disabled priority. |
| AC-4, AC-6: settings outside an active save | A live limit refresh while saving settings in the main menu can modify a stale game component | Verify the actual mod settings write with a stale component and no current game | add | The mod still normalizes the settings, while the stale component's cached assignment remains untouched. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `Source/WorkManager.Tests/PriorityMasterCompatibilityTests.cs:RefreshingPriorityMasterLimit_UsesLatestValueFromBoundProvider` | `git grep -n RefreshWorkPriorityLimit 71f6a28^ -- Source/WorkManager.Tests` finds no live provider refresh case. The startup tests held the provider value constant. | Mutation bind a delegate that always returns the startup maximum. `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~RefreshingPriorityMasterLimit_UsesLatestValueFromBoundProvider --logger "console;verbosity=normal"` → exit 1 for `RefreshingPriorityMasterLimit_UsesLatestValueFromBoundProvider(False)` and `(True)`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:UpdatingPriorities_RefreshesBackendLimitAndCachedAssignments` | The pre-fix suite selects a fixed limit, validates saved assignments separately and uses updater subroutines. It never changes the limit during `Update()` with an already-populated game cache. | `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~UpdatingPriorities_RefreshesBackendLimitAndCachedAssignments --logger "console;verbosity=normal"` → exit 1 on updater source from `71f6a28^` for `UpdatingPriorities_RefreshesBackendLimitAndCachedAssignments(8,4)` and `(0,0)` because the maximum stayed at 9. Also exit 1 for `(8,4)` when the refresh updated settings but did not rebuild the cache, which retained 8; runs: 2. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:RefreshingPriorityLimit_WithoutUsableProvider_KeepsVanillaMaximum` | Existing no-Work-Tab coverage activates PriorityMaster. It does not check the default without a backend, or a backend returning an invalid maximum. | Mutation accept a zero maximum from the provider. `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~RefreshingPriorityLimit_WithoutUsableProvider_KeepsVanillaMaximum --logger "console;verbosity=normal"` → exit 1 for `RefreshingPriorityLimit_WithoutUsableProvider_KeepsVanillaMaximum`; runs: 1. |
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:WritingSettings_WithoutActiveGame_DoesNotRebuildStaleAssignmentCache` | `IsInitializedTests` verifies the initialization predicate, but it does not call the mod's settings writer with a stale component. | `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~WritingSettings_WithoutActiveGame_DoesNotRebuildStaleAssignmentCache --logger "console;verbosity=normal"` → exit 1 for `WritingSettings_WithoutActiveGame_DoesNotRebuildStaleAssignmentCache` with pre-guard source from `0b7c384^`. The stale cache changed from 8 to 4; runs: 1. |

## Suite run

- Command: `dotnet test Source/WorkManager.slnx`
- Scope: full
- Scope evidence: The settings writer, common priority update entry and backend initialization touch shared game/static state. The full test project ran in an archive of the checked source tree.
- Result: pass — exit 0, 185 passed, 0 failed, 0 skipped, including six added cases.
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` and `dotnet build Source/WorkManager.slnx -c Release` exited 0 in the same source copy. The build reported 0 warnings and 0 errors.
- ReSharper InspectCode: pass — `powershell -NoProfile -File scripts\run-resharper.ps1 -Command inspectcode` exited 0 with a fresh cache, shared settings, and SDK MSBuild 18.9 (.NET SDK 10.0.405). SARIF contained 0 warnings, 0 errors and 12 notes.
- Artifact preservation: the isolated Release DLL and XML retained their SHA-256 values after cold InspectCode. All builds and runner invocations used the scratch checkout.
- Actual priority backends: RimWorld 1.7.5028, candidate DLL SHA-256 `8DC958F31CAABACFDFA0857156020222DF4F7264D2E3D027DF3634455994C254`, all available optional mods active. Work Tab had a limit of 4 and PriorityMaster a limit of 9. Work Manager's dedicated and idle settings stopped at 4. In the loaded colony, setting Unay's Cook priority manually from 4 to 3 and selecting Update automatic work assignments restored 4. The isolated log `.asd/tmp/003-game-profile-conflict/final.log` contained no ERROR. Loading the copied save with added mods produced missing think-node warnings.
- Actual same-session limit change: with the build at `71f6a28`, the installed Work Tab and PriorityMaster were active. Changing the Work Tab limit without restarting changed the Work Manager UI limit from 9 to 4 and back to 9. The focused update and cache cases verify normalization of an above-limit saved priority. Ordinary ticking and Update Now share the tested `WorkPriorityUpdater.Update()` entry.
- ReSharper seeded violation: in scratch, removed the explicit guards for `lower.Pawn.jobs.curDriver` in `AwakeDedication_UsesCurrentStateOnEachAssignment`. The same configured command exited 1 with two `PossibleNullReferenceException` warnings on that access while the FluentAssertions return annotations were active. The source change was restored. The earlier capture-warning seed also exited 1 with `AccessToModifiedClosure`.
- Regression rerun: the five skill-waiver cases added during review still failed against the two scratch variants recorded above.
- HEAD: 7d7ad3578a183b5ae3e9dc3bcf00e75b26d2aa1b
- Test project line delta: +901/−145 (net +756), measured with `git diff --numstat f579e13...7d7ad35 -- Source/WorkManager.Tests`. The default classifier excludes this repository's `Source/WorkManager.Tests` path and reports zero test lines.
- Pre-strategy, entry 2: `dotnet test Source/WorkManager.slnx` at `72815bc11d4b82799066825e3d6f1c138f222bcd` exited 0 with 165 passed, 0 failed, 0 skipped. The shared .NET 10 runner and assertion contracts put every existing fixture in the impacted set.
- Defect triage: the checks found no new code defect or acceptance deviation.

Pre-strategy evidence at `5a6462754d9067ecca198154a2c5495dc77856b2`:

- `dotnet test Source/WorkManager.slnx` exited 0 with 134 passed, 0 failed, 0 skipped. The shared target and test project put every existing fixture in scope.
- `dotnet test Source/WorkManager.slnx --collect "Code Coverage" --results-directory .asd/tmp/003-coverage` exited 0 with 134 passed, 0 failed, 0 skipped and a `.coverage` attachment. Uses Microsoft.CodeCoverage 18.13.0 from Microsoft.NET.Test.Sdk and the VSTest host.
- Both checks used the installed RimWorld 1.7 references and sibling Common 1.7.
- Line delta: tests +0/−0 (net 0); other +5027/−495 (net 4532)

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
