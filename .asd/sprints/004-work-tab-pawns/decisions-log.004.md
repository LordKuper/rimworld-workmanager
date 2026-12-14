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

- 2026-12-14 — route Task 1: escalated, dispatch HEAD c1286a627179024d5de6becf442f039e7ebe4b1c; risk change: broad-reasoning
- 2026-12-14 — route Task 2: escalated, dispatch HEAD 0805172ccd83b70fccaf8bda2b0fc54ab5ce7e14; risk change: broad-reasoning
- 2026-12-14 — impl assessment: both tasks completed, no flagged decisions or sprint stubs. Combined Release build and format passed; ReSharper inspection reported zero warnings or errors. Regression and runtime verification remain required in impl-test.
- 2026-12-14 — route impl-test entry 1: standard, dispatch HEAD a73eb281bd2250530057f08cc9644fa0c93c9cd7
- 2026-12-14 — route impl-test entry 1 authoring: standard, dispatch HEAD 0faa8be
- 2026-12-14 — impl-test: impacted suite passed 83/83 at 26864ee; two new tests have isolated mutation proof. Three runtime verification rows remain pending in test-plan.md. Computer-use initialization failed with a host kernel-assets path error, so the isolated vanilla and Work Tab launchers and copies of an existing save were prepared for user verification; their mod DLL matches the tested Release DLL (SHA-256 1fc995f948ce6ba4f5abdf3490e4af566f5fa77417816e046008d7d64733d484).
- 2026-12-14 — user clarified that guests are pawns originating in another faction and temporarily controlled by the player. Verify their current game faction and actual table membership before concluding whether a defect exists; previous wording based only on original faction was insufficient.
- 2026-12-14 — route guest triage: standard, dispatch HEAD e9a99436810f15d7361bf93e9860b9a922b2d44d
- 2026-12-14 — guest triage: the inspected vanilla refugee and royal hospitality quests transfer temporarily joined pawns to the player faction while retaining their original affiliation separately; eligible guests are included in the Work roster. Common checks free colonist before extra-faction guest classification, so a Guest-only rule can exclude them; default rules allow Colonist. Updated pending runtime matrix in test-plan.md; no guest-specific roster defect established.
- 2026-12-14 — isolated runtime attempt: `004-autostart-vanilla.log` and `004-autostart-worktab.log` show RimWorld 1.7.5028, the intended mod lists, WorkManager initialization and the start of loading an isolated copy of `Autostart.rws`. No game/mod error was logged after initialization during the observed interval; a Fossilize graphics-cache error appeared in both. No UI, actual pawn writes or completed save-load verification was observed. Prior empty profiles showed missing assets; launchers now use copies of previously working profiles. See F-2 and F-3 for tool and launch issues.
- 2026-12-14 — user reported the launched vanilla test build works. The message did not enumerate which pawn categories or lifecycle cases were exercised, and Work Tab was not in that launch; no broader manual-matrix result is inferred.
- 2026-12-14 — user reported the launched Work Tab test build works. Awaiting clarification whether schedule, held/released pawn and cross-map cases were exercised before recording results for those manual rows.
- 2026-12-14 — manual verification: user reported the vanilla and Work Tab builds work, and explicitly confirmed schedule, held/released pawns with retained preferences and another-map behavior all passed. Pawn categories and individual filter configurations were not enumerated.
- 2026-12-14 — impl-test: impacted set green (83 passed), 2/0 tests
- 2026-12-14 — impl-review wave-1/iter-01: combined CONCERNS, findings 1–3 routed to review-fix. Preserve user-confirmed runtime observations and identify any remaining unverified matrix cases; extend specific-work-type regression and remove forbidden AC suffixes from test method names.
- 2026-12-14 — route review-fix wave-1/iter-01: standard, dispatch HEAD 05fa7c87ca6cf75d3d19a6e2e6a65e1b58b32e22
- 2026-12-14 — user explicitly confirmed passing checks of quest guests, a slave and child, and a held pawn excluded from worker count and the shift threshold.
- 2026-12-14 — review-fix wave-1/iter-01: findings 2 and 3 fixed in 4572cf1; targeted mutation failed as expected, impacted suite 83/83 at 4572cf1, combined Release build, format and ReSharper clean. Finding 1 remains pending confirmation of the Guest-only/Colonist-only filter checks and off-map behavior; prior user observations are retained in test-plan.md.
- 2026-12-14 — user confirmed the Guest-only and Colonist-only quest-guest filters and absence of assignments after a pawn leaves the map both work. Review finding 1's outstanding user-confirmed cases are recorded in test-plan.md.
- 2026-12-14 — impl fix for wave-1/iter-01: findings resolved
- 2026-12-14 — route impl-test entry 2: standard, dispatch HEAD e3f5d242bcb0218804afff4f226eb94bf844812b
- 2026-12-14 — impl-test entry 2: reused impacted suite pass at 4572cf10a8e9a8e33f9eff2f4b2d64e606f5b78b; no code, test, runner or stub changes since that run. Pre-strategy rerun also passed 83/83 at e3f5d242bcb0218804afff4f226eb94bf844812b.
- 2026-12-14 — impl-test: impacted set green (83 passed), 0/0 tests
- 2026-12-14 — route impl-review wave-1/iter-03 suite: runner, dispatch HEAD 1f75993ea340b7f7bc08ad7307419974ac943532
- 2026-12-14 — impl-review green handoff: combined APPROVE in wave-1/iter-03; external review disabled. Terminal full suite passed 189/189 at 1f75993ea340b7f7bc08ad7307419974ac943532.
- 2026-12-14 — route combined.md finding 1: standard, dispatch HEAD 4f5702c45f87f38f964880170bd284a8c84f486c
- 2026-12-14 — impl-review wave-1/iter-02: combined CONCERNS, finding 1 remains outside the in-place tester's Manual verification write grant; route to orchestrator-owned review-fix.
- 2026-12-14 — impl fix for wave-1/iter-02: findings resolved
- 2026-12-14 — impl-test entry 3: prose-only manual-evidence fix; checked test-plan consumers and selected the six impacted fixtures. No code, tests, runner or stubs changed. Impacted test run passed 83/83 at 67d4db5; Release build, format and ReSharper passed.
- 2026-12-14 — impl-test: impacted set green (83 passed), 0/0 tests
