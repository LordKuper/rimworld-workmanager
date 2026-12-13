---
responsibility:
  owns: approved decisions for this sprint
  excludes: durable decisions, state, review notes
  delegates_to: docs/**, state.json, reviews/
---

# Decisions Log

## Entries

- 2026-12-12 — workflow choice: lite, explicitly selected by user.
- 2026-12-12 — approach choice: use installed game references for the 1.7 project and preserve shipped 1.1–1.6 builds; user explicitly chose frozen legacy builds rather than rebuilding 1.6 from current source.
- 2026-12-12 — issue intake: user chose to include project issues #21, #14, #11 and #10 in this sprint; acceptance criteria to be refined after investigation.
- 2026-12-12 — missing stub registry: stubs-due failed ENOENT; git history contained no registry and no TODO(sprint-) or accepted-debt markers were found in Source or .asd/project. User authorized creating an empty registry from the template; these checks do not prove historical debts never existed.
- 2026-12-12 — stub intake: recreated registry checked with `stubs-due`; no due entries.
- 2026-12-12 — issue approach: user chose awake-aware dedicated coverage at the normal priority-update cadence, controlled by a setting defaulting off. Preserve existing behavior with the setting disabled.
- 2026-12-13 — scope accepted by user: AC-1 through AC-10, each with 0 prior review iterations and 0 fix rounds. Issue dispositions: #21 include AC-7; #14 include AC-8; #11 include AC-9; #10 include AC-10. No open PRs, retrospective candidates or due stubs. Scope proceeds to audit.
- 2026-12-13 — user explicitly authorized a sprint-specific exception to HTML mockup authoring: retain existing game controls and validate the changed settings in game. The missing design-system baseline and the orchestrator's initial mistaken non-UI classification were disclosed; config remains unchanged.
- 2026-12-13 — audit accepted adaptively: source and tests scanned, gaps and verification risks recorded in audit.md; no unresolved criterion contradiction identified. The #10 artifact and #11 historical reproduction remain verification risks, not assumed resolved.
