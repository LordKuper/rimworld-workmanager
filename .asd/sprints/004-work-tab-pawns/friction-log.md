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

## F-1 — Scout could not read its inputs

- **Phase**: audit
- **Surface**: agent — `asd-scout`
- **What happened**: Scout reported its policy denied command execution and no permitted file-reading tool was exposed, preventing it from reading its context or assigned paths.
- **Impact**: The optional audit scan was interrupted; the orchestrator performed the scan inline.
- **Refs**: —
