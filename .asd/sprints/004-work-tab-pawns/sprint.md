---
responsibility:
  owns: sprint scope, goal, top-level acceptance criteria
  excludes: task breakdown, design decisions, code, audit findings
  delegates_to: plan.md, design/, audit.md
---

# Sprint 004-work-tab-pawns

## Goal

Check that WorkManager appropriately covers pawns shown in the player's work tab, and correct confirmed discrepancies in automatic work priorities and schedules.

## Acceptance

- AC-1: Establish, with evidence from the relevant RimWorld 1.7 game behavior and supported Work Tab integration, which pawns appear in the work and schedule tabs and whether each can be edited. Include the relevant pawn categories and temporary held, map and lifecycle states; document any remaining verification limits.
- AC-2: Compare automatic work-priority eligibility and its per-pawn control against the verified work-tab behavior; correct confirmed omissions or misleading controls while respecting actual work capability and the player's opt-outs.
- AC-3: Compare automatic scheduling eligibility and its per-pawn control against the verified schedule-tab behavior; correct confirmed omissions or misleading controls while respecting timetable capability and the player's opt-outs.
- AC-4: Ensure any newly covered pawn participates appropriately in staffing and scheduling calculations according to actual availability, and transitions into and out of eligible states are handled correctly.
- AC-5: Verify the affected behavior with meaningful automated checks and, where game runtime or provider integration cannot be established automatically, document and perform the necessary in-game checks.

## Out of scope

- Review of an existing PR: no open project PR was found.
- Unrelated work-assignment features or provider-specific rules without evidence they are needed.
