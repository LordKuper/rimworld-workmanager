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

## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-6: dynamic priority limits | Changes in an optional backend can leave WorkManager's settings or assignment cache above the current limit | Keep the five backend and update cases and the isolated Work Tab settings scenario | keep | The cases exercise the bound vanilla and patched legacy PriorityMaster getter, the shared assignment update, the cache, zero priority, and absence of a usable backend. The actual Work Tab UI scenario covers its field binding. Fail-first evidence is in `test-plan.entry-03.md`. |
| AC-4, AC-6: settings outside an active save | A settings write from the main menu can modify the previous save's stale component | Keep the settings-write regression | keep | The actual write path verifies that the settings are normalized while the previous game's cache is untouched. |
| AC-1, AC-11: packaged release after the review fix | An isolated Debug build or cold analysis overwrites the approved Release artifact | Full suite, configured Release build/lint, and hash comparison across cold analysis | none | The archive separates Debug output from the workspace. Cold analysis checks the exact packaged DLL and XML copied from the tested revision. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|

## Suite run

- Command: `dotnet test Source/WorkManager.slnx --logger "console;verbosity=normal"`
- Scope: full
- Scope evidence: The settings writer, common priority update entry and backend initialization touch shared game state. The pre-strategy impacted set therefore includes every fixture. The full pre-strategy run from the checked commit's archive is reused for this gate because entry 4 made no test changes.
- Result: pass — exit 0, 185 passed, 0 failed, 0 skipped. The runner listed all six review-fix cases as passing.
- Lint / build: pass — `dotnet format Source/WorkManager.slnx --verify-no-changes` and `dotnet build Source/WorkManager.slnx -c Release` exited 0 in the same source copy. The build reported 0 warnings and 0 errors.
- ReSharper InspectCode: pass — `powershell -NoProfile -File scripts\run-resharper.ps1 -Command inspectcode` exited 0 with a fresh cache, shared settings, and SDK MSBuild 18.9 (.NET SDK 10.0.405). SARIF contained 0 warnings, 0 errors and 12 notes.
- Artifact preservation: the exact Release DLL and XML from the checked commit retained their SHA-256 values after cold InspectCode. DLL: `A918F4D85396EA1815D626F94A5058A56D0C39BB0C2DEFF9C3A7BBA52199BA32`; XML: `31E21CFDCE4084AC4A81EACC0DCC59B83E0B03D38DC84E10D2351133E7259666`. The workspace's packaged DLL hash also remained unchanged.
- Actual priority backends: RimWorld 1.7.5028, candidate DLL SHA-256 `8DC958F31CAABACFDFA0857156020222DF4F7264D2E3D027DF3634455994C254`, all available optional mods active. Work Tab had a limit of 4 and PriorityMaster a limit of 9. Work Manager's dedicated and idle settings stopped at 4. In the loaded colony, setting Unay's Cook priority manually from 4 to 3 and selecting Update automatic work assignments restored 4. The isolated log `.asd/tmp/003-game-profile-conflict/final.log` contained no ERROR. Loading the copied save with added mods produced missing think-node warnings.
- Actual same-session limit change: with the build at `71f6a28`, the installed Work Tab and PriorityMaster were active. Changing the Work Tab limit without restarting changed the Work Manager UI limit from 9 to 4 and back to 9. The focused update and cache cases verify normalization of an above-limit saved priority. Ordinary ticking and Update Now share the tested `WorkPriorityUpdater.Update()` entry.
- Final Release startup: the packaged DLL above initialized in isolated RimWorld 1.7.5028 with all available optional mods. The game log `.asd/tmp/003-game-profile-conflict/current-out.log` records the active list and contains no ERROR.
- ReSharper seeded violation: in scratch, removed the explicit guards for `lower.Pawn.jobs.curDriver` in `AwakeDedication_UsesCurrentStateOnEachAssignment`. The same configured command exited 1 with two `PossibleNullReferenceException` warnings on that access while the FluentAssertions return annotations were active. The source change was restored. The earlier capture-warning seed also exited 1 with `AccessToModifiedClosure`.
- Regression rerun: the five skill-waiver cases added during review still failed against the two scratch variants recorded above.
- HEAD: ac26d3ce3b791c835d1deee18f8898e5e65d996e
- Test project line delta: +901/−145 (net +756), measured with `git diff --numstat f579e13...ac26d3c -- Source/WorkManager.Tests`. The default classifier excludes this repository's `Source/WorkManager.Tests` path and reports zero test lines.
- Pre-strategy, entry 2: `dotnet test Source/WorkManager.slnx` at `72815bc11d4b82799066825e3d6f1c138f222bcd` exited 0 with 165 passed, 0 failed, 0 skipped. The shared .NET 10 runner and assertion contracts put every existing fixture in the impacted set.
- Defect triage: the checks found no new code defect or acceptance deviation.

Pre-strategy evidence at `5a6462754d9067ecca198154a2c5495dc77856b2`:

- `dotnet test Source/WorkManager.slnx` exited 0 with 134 passed, 0 failed, 0 skipped. The shared target and test project put every existing fixture in scope.
- `dotnet test Source/WorkManager.slnx --collect "Code Coverage" --results-directory .asd/tmp/003-coverage` exited 0 with 134 passed, 0 failed, 0 skipped and a `.coverage` attachment. Uses Microsoft.CodeCoverage 18.13.0 from Microsoft.NET.Test.Sdk and the VSTest host.
- Both checks used the installed RimWorld 1.7 references and sibling Common 1.7.
- Line delta: tests +0/−0 (net 0); other +5212/−519 (net 4693)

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
