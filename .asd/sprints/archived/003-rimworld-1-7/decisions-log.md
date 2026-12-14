---
responsibility:
  owns: approved decisions for THIS sprint
  excludes: cross-sprint/durable decisions, sprint state, review notes
  delegates_to: docs/** + adr fold targets (durable design decisions), CHANGELOG.md (releases), .asd/project/stubs.md (standing open defects), .asd/project/retro-backlog.md (retro row dispositions), state.json (state), reviews/ (verdicts)
---

# Decisions Log

Per-sprint, append-only. Never edited or removed. Created at `scope`, rotated at phase entry (`.asd/rules/artifact-layout.md` "Decisions log"), archived with the sprint.

## Entry format

```markdown
## YYYY-MM-DD — <one-line summary>

- **Decision**: <what was decided> (≤3 sentences)
- **Rationale**: <why> (≤3 sentences)
- **Affected docs**: <links> (unrestricted)
```

A no-op skip, other zero-content decision, dispatch routing line or failed-dispatch reconstruction uses the one-line form instead:

```markdown
- YYYY-MM-DD — <phase> skipped: <reason>
- YYYY-MM-DD — route <taskIds>: <tier>, dispatch HEAD <sha>[; risk <declaration>]
- YYYY-MM-DD — reconstruction: landed <ids>; re-dispatched <ids>
- YYYY-MM-DD — stall: <agent> <dispatch ids>
- YYYY-MM-DD — cleanup checkpoint <sha>
- YYYY-MM-DD — cleanup: removed <paths/symbols>; reverted <ids or none>; verified <build, lint, tests @sha>
```

## Durability rule

A decision whose value must survive this sprint's archival is ALSO written into an existing persistent home — a `docs/` fold target, `CHANGELOG.md`, `.asd/project/stubs.md`, or `.asd/project/retro-backlog.md` (retro row dispositions). Never invent a new document type for this. This log records that the decision was made; the persistent home is what a later sprint can still read.

## Entries

<!-- entries appended below this line -->

- 2026-12-13 — plan.md accepted by user; proceed to implementation using the recorded isolated baseline and migration spike.
- 2026-12-13 — route Task 1: escalated, dispatch HEAD 576196399a66e41111ac8e0d99dd35943691df9f; risk change: broad-reasoning.
- 2026-12-13 — Task 1 committed b186d01 but returned FAILED: builds green, `dotnet format` reports a project-reference metadata warning, and ReSharper reported 446 warnings on both baseline and task with no differences. The diagnostic also occurs in the real worktree. A scratch 1.7 migration with SDK MSBuild selected produced 391 warning-level findings and one compiler warning in a test. Advisor recommends an explicit user decision on any quality-gate exception; Task 1 remains unticked.
- 2026-12-13 — scope amendment approved by user: resolve all existing analyzer warnings rather than waiving the quality gate. AC-11 added, covered by Task 8 (wave 2, tests) and Task 9 (wave 3, production); Task 1 is revalidated in wave 4 before the remaining planned work. AC-11 review iterations 0, fix rounds 0; audit remains enabled.
- 2026-12-13 — route Task 8: standard, dispatch HEAD c1aea20336cae9faef4cdd746487d76d0a69f41e.
- 2026-12-13 — AC-11 diagnosis: selecting the .NET SDK MSBuild explicitly reduced the 1.6 inspection baseline from 446 warnings to 18 (9 test, 9 production). Orchestrator updates the project commands and a small SDK-selecting wrapper under the user's approved tool and warning fixes; the zero-warning gate is unchanged.
- 2026-12-13 — Task 8 completed in 47793ee: no behavioral tests added or removed, no suppressions; 134/134 tests passed and SDK-based inspection reports no test warnings, nine production warnings remain. Both updated ReSharper commands ran successfully against an isolated copy using SDK MSBuild.
- 2026-12-13 — route Task 9: escalated, dispatch HEAD 4cdba4613661f2d1b9f47502e1b5c6a09a4ed84e; risk change: broad-reasoning.
- 2026-12-13 — Task 9 completed in 96477a3: both builds passed without warnings, `dotnet format` metadata warning resolved via a generated reference assembly, and configured inspection reported 0 warnings and 0 errors. Revalidated Task 1 from b186d01 against these combined-tree checks; 1.1–1.6 remain unchanged. Tests after Task 9 remain for impl-test.
- 2026-12-13 — route Task 2: standard, dispatch HEAD 8da5a005f84fe13e7ea8aa62941f32f8a4e5a9c9.
- 2026-12-13 — #11 source evidence: the issue's linked Player.log was retrieved and records duplicate loaded-object and thing IDs for Tauel during save loading (lines 6642–6654); linked save returned HTTP 404. This suggests a loading problem but does not establish cause or eliminate the independent dedicated-slot hypothesis. Local scratch copy: `.asd/tmp/003-issue-11-Player.log`.
- 2026-12-13 — Task 2 completed in 50d1e04: shared target inheritance and conditional .NET 10 test dependencies; 134/134 tests passed on net472 and in an isolated net10.0 spike. NUnit 5.0.0, adapter 6.4.0 and test SDK 18.13.0 package licenses were checked as MIT; retained FluentAssertions 7.2.2 is Apache-2.0. The net472 build, format and inspection gates passed; 1.7 game runtime remains unverified.
- 2026-12-13 — route Task 3: escalated, dispatch HEAD 739e3e6a7df8a97d56f8db9c9ab3c3a689c61766; risks change: cross-domain, change: broad-reasoning.
- 2026-12-13 — Task 3 completed in 1ec78da: net10.0, game 1.7.5028, Common 1.7.0.0, Harmony 3.0.0-rc.11, assembly 1.7.0.0; Debug and Release builds, format and ReSharper all passed with zero warnings/errors. Game directories 1.1–1.6 are unchanged. NuGet Harmony and installed Workshop Harmony 1.7 0Harmony DLL share SHA-256 `14F05294C3D35EA3E45B15E73DE5ADA2E5FFE61C6A867DCEFD07DADCEA517981`; the selected Common DLL hashes to `8FFF38F920B7CE2349C22DC080C13AEC7A57813500988D8082D70AD254D623C5`. Workshop Common is still 1.5/1.6; runtime identity is not yet verified.
- 2026-12-13 — dependency inventory: SDK 10.0.405, game bundled runtime 10.0.15-waylithclr.dev, ReSharper CLI 2026.3.1; Microsoft.CodeCoverage 18.13.0 is a transitive MIT-licensed test SDK component. Global AltCover 9.0.189 is not used by the repository; do not mutate the global installation. NUnit, adapter and test SDK are MIT; FluentAssertions 7.2.2 Apache-2.0 is retained for license compatibility. Common declares compile-only Harmony rc.7; compatibility with the actual rc.11 runtime awaits an in-game check. Rebuild Release last because Debug and Release share the target directory.
- 2026-12-13 — route Task 4: standard, dispatch HEAD 3010b8a0489c2f0177fcd1258ccdf23930d74902.
- 2026-12-13 — Task 4 no-op verified: no test caller adaptations needed; 134/134 tests passed against actual 1.7.5028 and sibling Common 1.7 assemblies at 3010b8a. Assembly hashes matched the intended inputs. The build left Debug output in the shared 1.7 directory; final packaging must rebuild Release.
- 2026-12-13 — route Task 5: escalated, dispatch HEAD 8a52a9426afbd0ece45ffcff0cb4141898c30275; risk change: broad-reasoning.
- 2026-12-13 — Task 5 completed in a15d05d: configurable skill threshold and safety valve, plus opt-in awake coverage at the normal update cadence. Debug/Release, format and inspection passed with zero warnings. Six keys and revised fallback tooltip added to the three 1.7 locales; XML, key and placeholder parity passed. Game behavior and regression tests remain pending.
- 2026-12-13 — route Task 6: escalated, dispatch HEAD ca8f3638af205515a9750c9355ef2e4550cffee1; risk change: broad-reasoning.
- 2026-12-13 — #10 provider obtained from Steam Workshop anonymously without changing subscriptions; item 3486341728 identifies `Mazo.Schedules`, `Schedules.dll` SHA-256 `0CDB5CC4E0445CCB36F4D3938A8DD62079DC0F7547618728207EC4D877A31F55`. SteamCMD bootstrap exited 1 after reporting download success; file identity and contents were verified. Metadata advertises 1.5/1.6; runtime compatibility remains unverified.
- 2026-12-13 — Task 6 completed in 1dd0a8b: the originally hypothesized direct selection of an unmanaged pawn was disproven by an existing scoring guard. Separate confirmed defects allowed unmanaged timetable slots to suppress day fallback and unmanaged pawns to skew score normalization; manual hourly coverage and double counting were also addressed. Both builds, format and inspection passed without warnings. Regression fixtures and game checks remain; the historical #11 cause is unresolved and issue closure requires a scope decision.
- 2026-12-13 — route Task 7: escalated, dispatch HEAD e37f004727481a724f837f95cb8b29609e73e36c; risk change: cross-domain.
- 2026-12-13 — factual project rule descriptions updated for the user-requested .NET 10 and NUnit 5 migration; prior net472/NUnit 4 references were obsolete. FluentAssertions 7.x and the zero-warning rule remain unchanged.
- 2026-12-13 — Task 7 code completed in 21fd008: optional provider settings read from the active package; disabled provider-owned defs hidden, unrelated defs and saved shifts preserved. Builds, format and inspection passed without warnings. Agent flagged live 1.7 UI and upstream patch verification; this remains explicitly required by AC-6 and AC-10 and is not considered resolved by compilation.
- 2026-12-13 — impl assessment passed adaptively: all Tasks complete, configured Release build and lint passed, SDK-based InspectCode reports 0 warnings/errors, and no sprint stubs exist. Runtime verification, issue #11 disposition and regression tests remain explicit later gates; no flagged choice was treated as verified.
- 2026-12-13 — route impl-test entry 1: standard, dispatch HEAD 5a6462754d9067ecca198154a2c5495dc77856b2.
- 2026-12-13 — route impl-test entry 1 authoring: standard, dispatch HEAD e4587921a8298a89454bc41afec76edae5f23cc0. Strategy proposes no removals.
- 2026-12-13 — route impl-test entry 1 test cleanup: standard, dispatch HEAD 8418b74. ReSharper on the final tests produced ten warnings; the required gate is zero warnings.
- 2026-12-13 — isolated RimWorld 1.7.5028 runtime: required Harmony/Common/WorkManager and the additional Workshop Schedule Everything were launched in separate save profiles. Harmony reported mod 3.0.5.0 and library 3.0.0.0-rc.11; Common and WorkManager reported 1.7.0.0. A new colony loaded; the Work tab's update changed priorities, settings and schedule tabs opened, awake checking was off by default and persisted when enabled. With skill minimum 20 loaded from the isolated profile, skilled assignments were absent with the safety valve off and returned after enabling it. The actual Schedule Everything selector removed Cook when disabled and restored it when enabled, while a previously set Cook shift and vanilla choices remained. Its metadata and game log mark the upstream mod incompatible with 1.7; this does not prove its overall game compatibility. Awake/sleep transition scenarios and user decisions on manual verification remain pending. The final committed release DLL SHA-256 ED9B33E1A18D40206E3FC601B584800A3E98989B819FEF4EB27160D6D8E2B490 was staged in the isolated game and loaded for the final threshold test. Startup reported a Vulkan loader warning; the game also reported persistent allocations at shutdown, with no WorkManager errors observed.
- 2026-12-13 — live awake scenario: cloned test save adjusted Unay's rest to 0.05 and timetable to Sleep; with regular schedule management and schedule-based dedication disabled, Unay slept while Russell and Cami were awake. Awake option on produced Research priority 2 for Unay and 1 for Cami; off produced 1 for Unay and 4 for Cami; switching on restored 2/1. This verifies the observed sleeping-versus-awake alternative in daily assignment; wake and no-awake live cases are still pending.
- 2026-12-13 — in the same live scenario, after Unay woke naturally, the regular update restored Research priority 1 to Unay and 4 to Cami while awake checking remained enabled. A second cloned test save set all three workers' rest to 0.05 and their 24-hour schedules to Sleep: after all three slept and normal updates ran, no one had Research dedicated priority 1 (values 2/4/4), and the all-Sleep timetables were preserved. Current-hour schedule-mode logic remains covered by the targeted automated cases rather than a separate live schedule-mode scenario.
- 2026-12-13 — AC-9 scope decision by user: close #11 with a comment that its historical case could not be reproduced. AC-9 review iterations naming the criterion: 0; fix rounds: 0. The issue was closed as not planned with comment https://github.com/LordKuper/rimworld-workmanager/issues/11#issuecomment-7666135444; no claim was made that the historical cause was fixed. Confirmed independent assignment fixes and regression coverage remain in this sprint.
- 2026-12-13 — User accepted all four manual-verification results (AC-6, AC-7, AC-8, AC-10), with the observed limitations recorded in test-plan.md; no claim that the third-party provider officially supports 1.7.
- 2026-12-13 — Additional available optional mods staged from installed Workshop files in the isolated game: PriorityMaster 1994006442 (`PriorityMod.dll` SHA-256 F806A90A3E69B96F5DAE7B69D3D842AE62EAAA2F8E1966FDBF51FC64F1440FFF), Vanilla Skills Expanded 3400246558 (`VSE.dll` SHA-256 17D120DC3454DE9CE283B58A0654F32FE82C68FC1B46DB452E86D30847ECBF34), and its required Vanilla Expanded Framework 2023507013 (`VEF.dll` SHA-256 02A6C361619A1817D6EA33F6F74D595FC1C1CB072D7BCE141B44D359C297D3A3). All metadata lists 1.7; the log confirms the command-line mod list plus Common and WorkManager initialization, with no WorkManager error through startup. Installed Workshop metadata contains no exact `fluffy.worktab`, `notfood.MoreThanCapable` or `void.MoreThanCapable` provider. This startup check does not by itself establish interactive behavior in these mods.
- 2026-12-13 — Two further providers were obtained anonymously from Steam Workshop and staged into the isolated game: Work Tab 1.7 Compatible 3823275757 (`mbesh.WorkTab`, DLL SHA-256 FBAA28562B1BB58AEC6C3DF20255ED075E4EE81C5EFD35C9CC1EEF9835DEF07C) and More Than Capable 3237083444 (`void.MoreThanCapable`, 1.6 assembly SHA-256 AFE807FBFEB6156822F055BEEC0D783DB548407B4BBDE558F9312BCCDF92C00F, metadata 1.5/1.6). An isolated launch with these, the other optional providers, Harmony and Common loaded WorkManager and logged More Than Capable's settings. Work Tab's changed package ID is a confirmed integration finding, so startup alone is not a compatibility pass.
- 2026-12-13 — impl-review wave-1/iter-01: combined CONCERNS, findings 1–7 routed to review-fix. Critical finding 2 verified: the single active shared target is net10.0, but the test project retains net472 package groups, assembly resolver and copy target plus a NETFRAMEWORK serialization alias; these were intermediate migration-only branches, and existing 1.1–1.6 shipped binaries are unchanged. Fix must preserve active assertions and the net10 test runtime.
- 2026-12-13 — impl-test: impacted set green (160 passed, 0 failed), 26 added/0 removed tests

- 2026-12-13 — route review-fix wave-1/iter-01: escalated, dispatch HEAD 00d6f6ceaba89d3ca6ea5d9dc039295e38e06de5; risk change: broad-reasoning.

- 2026-12-13 — route review-fix tester wave-1/iter-01: standard, dispatch HEAD 1374eb1234efe084060740c0f58bda3003a89af9.

- 2026-12-13 — Work Tab live review-fix verification: isolated RimWorld 1.7.5028, candidate Release SHA-256 `152A050D553B834417868CB7802726A26040E7C70A57A4F40DB4563F2DBC7BCA`, required dependencies and available optional packages together (full list and log `.asd/tmp/003-game-profile-fix/ui-stdout.log`). Loaded a scratch save with added mods, opened Work Tab scheduled priorities, changed Unay's Cook from 4 to 3, and triggered WorkManager's immediate update; Cook returned to 4. No error-level log entries occurred. Loading this copied save with added mods emitted missing think-node warnings. This establishes live priority update through Work Tab; hour-specific manual coverage is separately exercised by `ScheduledDedication_RespectsManualWorkTabPriorityOnlyForCoveredHour` with a test double, not established in this live scenario.

- 2026-12-13 — Review-fix #5 follow-up: a cold InspectCode cache with SolutionPersonal disabled reported 382 warnings (156 production, 226 tests), whereas the prior warm-cache run reported none. Retain the shared pessimistic analysis and fix the findings; enforce an isolated fresh cache so the gate cannot reuse the stale result. The agent's OutDir fix `a6d4f1a` preserves packaged output.

- 2026-12-13 — route review-fix cold analysis test findings: standard, dispatch HEAD d48bb4e50a0176a64c2de1ff0bd25c1279ec82d3.

- 2026-12-13 — After production null-safety corrections, isolated startup passed again on RimWorld 1.7.5028 with every available optional package and required dependencies together. Candidate Release SHA-256 `B3A7C9BBC94EEB93781B8C00B8FAEF9D87296BE27ED1A99C58E602AA4D6868B9`; log `.asd/tmp/003-game-profile-fix/final-stdout.log` records dependency identities, initialization and no error-level entries. This was startup only; the earlier Work Tab interaction used candidate `152A...`.

- 2026-12-13 — Adaptive bounded choice for review-fix #5: retain the project's FluentAssertions 7.2.2 standard and supply narrowly verified ReSharper external return contracts for the actually used overloads. A cold-cache trial annotating `Should(bool)` alone reduced test warnings from 226 to 175; upstream 7.2.2 source confirms that overload returns a new assertion object. This analysis metadata neither suppresses diagnostics nor promises non-null subjects; the tester verifies each further member against the actual library and runs a true-null negative control. Alternative: rewrite tests to NUnit assertions, which conflicts with the existing project rule and expands the diff.

- 2026-12-13 — impl fix for wave-1/iter-01: findings resolved. Orchestrator build and lint exited 0 with no build warnings; cold-cache inspection and artifact preservation verified by tester in 583107b. Packaged candidate B3A7C9BB is the identical isolated startup artifact.

- 2026-12-13 — route impl-test entry 2: standard, dispatch HEAD 2d3166c46bceb377d57ae8d6b3b0246337d401a1.
- 2026-12-13 — impl-test: impacted set green (166 passed), 1 added/0 removed tests

- 2026-12-13 — impl-review wave-1/iter-02: CONCERNS, route finding 1 to impl review-fix. The Work Tab 1.7 backend rejects values above its maximum while PriorityMaster may expose a higher one.

- 2026-12-13 — route review-fix wave-1/iter-02: escalated, dispatch HEAD db7e7ee9d4371d495eec303c4020e989d667362d; risk change: cross-domain.

- 2026-12-13 — route review-fix tester wave-1/iter-02: standard, dispatch HEAD 3db8f9f8f9e8da4f3c80ac4c6213dc4b022b4f5d.

- 2026-12-13 — Review-fix wave-1/iter-02 live verification: isolated RimWorld 1.7.5028 with required and all available optional mods, actual Work Tab fork configured `MaxPriority=4`, actual PriorityMaster `HighestPriority=9`. Release candidate SHA-256 `8DC958F31CAABACFDFA0857156020222DF4F7264D2E3D027DF3634455994C254`; log `.asd/tmp/003-game-profile-conflict/final.log` has no error-level entries. Work Manager UI showed dedicated and idle priority maximum 4. In a scratch colony, manually changed Unay/Cook from 4 to 3; immediate WorkManager update restored priority 4 in Work Tab, not zero. Loading a copied save with added mods generated missing think-node warnings. An earlier attempted minimal PriorityMaster settings XML was invalid and produced an upstream `DrawingTools.UpdateColors` error; the valid game-generated settings file was used for this final run.

- 2026-12-13 — impl fix for wave-1/iter-02: finding 1 resolved; build and lint exit 0, cold analyzer and 179 tests verified by tester; packed DLL is the exact 8DC958F3 live-tested artifact.

- 2026-12-13 — route impl-test entry 3: standard, dispatch HEAD c48cd3f70e0548ddc4c6b6f969c6e6d88b4cc8cf.
- 2026-12-13 — impl-test: impacted set green (179 passed), 0 added/0 removed tests

- 2026-12-13 — impl-review wave-1/iter-03: CONCERNS, route finding 1 to impl review-fix. Re-read the active backend priority limit after a runtime change.

- 2026-12-13 — route review-fix wave-1/iter-03: escalated, dispatch HEAD 057fb147f56d7f6c5ef9f83a2ea271fc48310db3; risk change: cross-domain.

- 2026-12-13 — route review-fix tester wave-1/iter-03: standard, dispatch HEAD 71f6a28b8154b03f733005600def38a11120a988.

- 2026-12-13 — impl fix for wave-1/iter-03: dynamic backend limits refresh before use; six regression cases passed, Release and format green, cold InspectCode clean. Advance to impl-test entry 4.
- 2026-12-13 — impl-test: impacted set green (185 passed), 0 added/0 removed tests

- 2026-12-13 — impl-review wave-1/iter-04: CONCERNS, one high finding routed to impl review-fix. Settings initialization can clamp a saved valid priority using the stale provider limit.
- 2026-12-13 — route review-fix wave-1/iter-04: escalated, dispatch HEAD fa704ea; risk change: cross-domain.

- 2026-12-13 — impl fix for wave-1/iter-04: read live priority limits before validation; UI and game-entry regression proofs and 187 tests pass. Release, format and cold InspectCode clean; final DLL BDE46394487E06D04FAD6F6E6D50143D833D42E7FA213F3FDFB0A9147498A48C initialized in isolated 1.7.5028 with available optional mods. Steam Fossilize independently logged a shader-cache ApplicationInfoFilter error. Advance to impl-test entry 5.
- 2026-12-13 — impl-test: impacted set green (187 passed), 0 added/0 removed tests

- 2026-12-13 — impl-review DoD met: wave-1/iter-05 combined APPROVE; full suite 187/187 and lint/build reused from e1e584b, with no executable, test or stub changes since that run. Preserve final release DLL BDE46394487E06D04FAD6F6E6D50143D833D42E7FA213F3FDFB0A9147498A48C. Advance to design-promote.

- 2026-12-13 — design-promote: migrated the project concept and requirements into docs/product, reconciling superseded fallback behavior; wrote current stack and historical ADR links to docs/architecture/stack.html. Preserved historical source documents and 1.6 references. No new subsystem or mockup publication. Prepared, bound and checked shared HTML assets; local links resolve.

- 2026-12-13 — cleanup checkpoint 24bae5e6e19dcca7d27685f91efa1db307135de1
- 2026-12-13 — cleanup: removed none; reverted none; verified n/a: no removals. Scanned changed production code and scripts for debugging output, scratch paths, unfinished markers and obsolete residue; no verified removable candidate.

- 2026-12-13 — retrospective.html written: 2 friction entries, 2 covered actions and 6 systemic proposals; nonempty-log branch. Upstream publication skipped: both ASD-side actions are covered by existing rules and no uncovered ASD proposal remains. HTML snapshot bound and checked.

- 2026-12-13 — PR publication: user explicitly requested creation and merge; full suite, review and isolated runtime evidence passed. Opened https://github.com/LordKuper/rimworld-workmanager/pull/25 as ready for review.

- 2026-12-14 — sprint closure: PR #25 merged at c4a1d233b85d2d773e2827451c6ace5e62a13e43; archived in the next sprint branch.
