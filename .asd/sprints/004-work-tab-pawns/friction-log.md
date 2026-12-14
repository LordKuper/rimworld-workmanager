---
responsibility:
  owns: workflow friction for this sprint
  excludes: code defects, review findings, manual actions and decisions
  delegates_to: retrospective.html
---

# Friction log — sprint 004-work-tab-pawns

## Summary

| ID | Phase | Problem | Refs |
|---|---|---|---|
| F-1 | audit | Scout could not access a permitted file-reading tool | — |
| F-2 | impl-test | Computer-use kernel cannot initialize | — |
| F-3 | impl-test | An incorrectly quoted smoke command loaded the normal game profile | — |

## F-1 — Scout could not read its inputs

- **Phase**: audit
- **Surface**: agent — `asd-scout`
- **What happened**: Scout reported its policy denied command execution and no permitted file-reading tool was exposed, preventing it from reading its context or assigned paths.
- **Impact**: The optional audit scan was interrupted; the orchestrator performed the scan inline.
- **Refs**: —

## F-2 — Computer-use kernel cannot initialize

- **Phase**: impl-test
- **Surface**: provider tool — `node_repl` and `cua_repl`
- **What happened**: Both computer-use entry points failed with `failed to write kernel assets: The system cannot find the path specified`, including after kernel reset.
- **Impact**: Visual game interactions could not be performed; isolated startup and save-loading attempts do not satisfy the manual verification rows.
- **Refs**: —

## F-3 — Smoke command initially used the normal game profile

- **Phase**: impl-test
- **Surface**: agent — orchestrator command construction
- **What happened**: A redirected Windows shell launch passed single quotes literally; the game did not recognize the isolated profile or mod arguments and began loading the normal profile. The process was stopped without opening a save; subsequent launches used double quotes and confirmed the isolated path in the log.
- **Impact**: The game initialized the normal profile and its normal mod list briefly; only startup was observed. No interaction with the profile or its saves was performed.
- **Refs**: —
