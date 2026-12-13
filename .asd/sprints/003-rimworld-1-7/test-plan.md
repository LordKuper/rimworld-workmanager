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
| 4 | 376a4652 | delta since entry 3 |
| 5 | 0fdcebab | delta since entry 4 |

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-6: priority settings initialization order | First validation can discard a saved priority while the live backend permits it | Keep both first-initialization cases | keep | The real settings-window and loaded-game entry points are exercised with saved priority 8, startup limit 4 and live limit 9. Both failed on the old implementation. The fixture only skips rendering and removes its patch on exit. |
| AC-6: limit decrease after initialization | Refreshing settings after first use can leave an active game cache above the new bound | Keep the follow-up cache check in the game-entry case | keep | The same test lowers the live limit from 9 to 4, opens settings and verifies settings and cached assignments. The cache-only mutant failed. Earlier dynamic priority cases remain in the full suite. |
| AC-1, AC-11: packaged release after the review fix | Rebuilds or inspection can overwrite the tested Release DLL/XML | Run the complete suite and configured Release build/lint in an archive and verify retained hashes | none | The code, tests, configured script and tracked artifacts match the cold InspectCode run at `1251c0a`. Preserve that result and compare the current package with its hashes. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|

## Suite run

- Command: `dotnet test Source/WorkManager.slnx --logger "console;verbosity=normal"`
- Scope: full
- Scope evidence: Settings initialization is shared by the UI and game lifecycle. The pre-strategy impacted set therefore includes all fixtures. The full run from the checked commit's archive is reused for this gate because entry 5 made no test changes.
- Result: pass — exit 0, 187 passed, 0 failed, 0 skipped. The runner listed both new initialization cases and the six previous limit-change cases as passing.
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` and `dotnet build Source/WorkManager.slnx -c Release` exited 0 in the same source copy. The build reported 0 warnings and 0 errors.
- ReSharper InspectCode: pass — reused from `1251c0a`. `powershell -NoProfile -File scripts\run-resharper.ps1 -Command inspectcode` exited 0 with a fresh cache, shared settings, and SDK MSBuild 18.9 (.NET SDK 10.0.405). SARIF contained 0 warnings, 0 errors and 12 notes. A Git comparison confirmed identical code, tests, scripts, command configuration, stubs and packaged files at the checked commit.
- Artifact preservation: the exact Release DLL and XML from the checked commit retained their SHA-256 values after cold InspectCode. DLL: `BDE46394487E06D04FAD6F6E6D50143D833D42E7FA213F3FDFB0A9147498A48C`; XML: `3AC0E3B5AD5B93D6CF418E58BCCE5CA2DFA9AA0DC85892D8D7535C5A95F487D1`. The workspace's packaged DLL hash also remained unchanged.
- Actual priority backends: RimWorld 1.7.5028, candidate DLL SHA-256 `8DC958F31CAABACFDFA0857156020222DF4F7264D2E3D027DF3634455994C254`, all available optional mods active. Work Tab had a limit of 4 and PriorityMaster a limit of 9. Work Manager's dedicated and idle settings stopped at 4. In the loaded colony, setting Unay's Cook priority manually from 4 to 3 and selecting Update automatic work assignments restored 4. The isolated log `.asd/tmp/003-game-profile-conflict/final.log` contained no ERROR. Loading the copied save with added mods produced missing think-node warnings.
- Actual same-session limit change: with the build at `71f6a28`, the installed Work Tab and PriorityMaster were active. Changing the Work Tab limit without restarting changed the Work Manager UI limit from 9 to 4 and back to 9. The focused update and cache cases verify normalization of an above-limit saved priority. Ordinary ticking and Update Now share the tested `WorkPriorityUpdater.Update()` entry.
- Final Release startup: the packaged DLL above initialized in isolated RimWorld 1.7.5028 with all available optional mods. The game log `.asd/tmp/003-game-profile-conflict/current4-out.log` records the active list and contains no ERROR. Redirected stderr includes a separate Steam Fossilize shader-cache error.
- ReSharper seeded violation: in scratch, removed the explicit guards for `lower.Pawn.jobs.curDriver` in `AwakeDedication_UsesCurrentStateOnEachAssignment`. The same configured command exited 1 with two `PossibleNullReferenceException` warnings on that access while the FluentAssertions return annotations were active. The source change was restored. The earlier capture-warning seed also exited 1 with `AccessToModifiedClosure`.
- Regression rerun: the five skill-waiver cases added during review still failed against the two scratch variants recorded above.
- HEAD: e1e584b39c6008695ef89c08244500ca64d57f73
- Test project line delta: +970/−145 (net +825), measured with `git diff --numstat f579e13...e1e584b -- Source/WorkManager.Tests`. The default classifier excludes this repository's `Source/WorkManager.Tests` path and reports zero test lines.
- Pre-strategy, entry 2: `dotnet test Source/WorkManager.slnx` at `72815bc11d4b82799066825e3d6f1c138f222bcd` exited 0 with 165 passed, 0 failed, 0 skipped. The shared .NET 10 runner and assertion contracts put every existing fixture in the impacted set.
- Defect triage: the checks found no new code defect or acceptance deviation.

Pre-strategy evidence at `5a6462754d9067ecca198154a2c5495dc77856b2`:

- `dotnet test Source/WorkManager.slnx` exited 0 with 134 passed, 0 failed, 0 skipped. The shared target and test project put every existing fixture in scope.
- `dotnet test Source/WorkManager.slnx --collect "Code Coverage" --results-directory .asd/tmp/003-coverage` exited 0 with 134 passed, 0 failed, 0 skipped and a `.coverage` attachment. Uses Microsoft.CodeCoverage 18.13.0 from Microsoft.NET.Test.Sdk and the VSTest host.
- Both checks used the installed RimWorld 1.7 references and sibling Common 1.7.
- Line delta: tests +0/−0 (net 0); other +5295/−523 (net 4772)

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
