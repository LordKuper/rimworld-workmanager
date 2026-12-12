---
responsibility:
  owns: workflow friction for this sprint
  excludes: code defects, review findings, manual actions and decisions
  delegates_to: test-plan.md, reviews/, manual-steps.md, decisions-log.md, retrospective.html
---

# Friction log — sprint 003-rimworld-1-7

## Summary

| ID | Phase | Problem | Refs |
|---|---|---|---|
| F-1 | audit | Scout dispatches could not read repository files | — |

## F-1 — Scout dispatches could not read repository files

- **Phase**: audit
- **Surface**: agent/provider tool — asd-scout
- **What happened**: Both scout dispatches reported no permitted file-reading tool; one aborted and the other returned only inherited, unverified research.
- **Impact**: The orchestrator repeated the scans directly before producing audit findings.
- **Refs**: —
