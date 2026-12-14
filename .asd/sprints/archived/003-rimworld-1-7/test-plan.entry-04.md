## Risk → check decisions

| Change | Material risk | Chosen check | Decision | Reason |
|---|---|---|---|---|
| AC-6: dynamic priority limits | Changes in an optional backend can leave WorkManager's settings or assignment cache above the current limit | Keep the five backend and update cases and the isolated Work Tab settings scenario | keep | The cases exercise the bound vanilla and patched legacy PriorityMaster getter, the shared assignment update, the cache, zero priority, and absence of a usable backend. The actual Work Tab UI scenario covers its field binding. Fail-first evidence is in `test-plan.entry-03.md`. |
| AC-4, AC-6: settings outside an active save | A settings write from the main menu can modify the previous save's stale component | Keep the settings-write regression | keep | The actual write path verifies that the settings are normalized while the previous game's cache is untouched. |
| AC-1, AC-11: packaged release after the review fix | An isolated Debug build or cold analysis overwrites the approved Release artifact | Full suite, configured Release build/lint, and hash comparison across cold analysis | none | The archive separates Debug output from the workspace. Cold analysis checks the exact packaged DLL and XML copied from the tested revision. |
| AC-6: active limit before first settings validation | A stale startup limit can permanently reduce a saved priority before the active backend limit is known | Exercise the first settings window and loaded-game entry points and a later decrease | add | The settings-window fixture stops at the first rendering call, after the real initialization path. The game case verifies the active cache and the later window refresh. |

## Removed tests

| Test | Reason | In change scope |
|---|---|---|

## Added tests

| Test | Gap proof | Regression proof |
|---|---|---|
| `Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:FirstSettingsInitialization_PreservesPriorityUnderLiveBackendLimit` | `git grep -n -E 'DoWindowContents\|LoadedGame' 45cb644^ -- Source/WorkManager.Tests` finds no first-initialization coverage. The existing limit-change tests start with initialized priorities or call the updater directly. | `dotnet test Source/WorkManager.slnx --filter FullyQualifiedName~FirstSettingsInitialization_PreservesPriorityUnderLiveBackendLimit --logger "console;verbosity=normal"` → exit 1 with both settings files from `45cb644^`: `FirstSettingsInitialization_PreservesPriorityUnderLiveBackendLimit(False)` lost the saved dedicated priority and `(True)` cached 4 instead of 8. Also exit 1 for `(True)` when suppressing only the settings-window cache rebuild after the later decrease; runs: 2. |
