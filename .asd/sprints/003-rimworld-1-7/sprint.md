---
responsibility:
  owns: sprint scope, goal, acceptance criteria
  excludes: task breakdown, design decisions, code, audit findings
  delegates_to: plan.md, design docs, audit.md
---

# Sprint 003-rimworld-1-7

## Goal

Update Work Manager for RimWorld 1.7 while preserving its existing content and support for previous versions. Migrate the active project to .NET 10, update and verify dependencies and tools, adapt compatibility, and verify the result in builds, tests and an isolated game run.

## Acceptance

- AC-1: A 1.7 versioned payload contains the necessary resources and localizations; metadata advertises 1.7 with correct dependency and load ordering. Existing 1.1–1.6 content and shipped builds remain intact and selectable; preservation is verified against the base revision.
- AC-2: Production and test projects target .NET 10 and use compatible RimWorld 1.7 libraries and Common; both Debug and Release build successfully with production output in `1.7/Assemblies`.
- AC-3: All used game libraries, Harmony, NuGet packages, test frameworks, analyzers, coverage and development tools are inventoried and assessed for current compatible versions and licenses. Selected updates are verified together, and build-time dependencies are reconciled with actual versions and paths loaded at runtime; release output excludes unintended bundled dependencies.
- AC-4: Game and dependency API incompatibilities are resolved; tests, scripts and documentation are adapted. The full relevant test suite and configured quality checks pass, and coverage tooling is verified where used.
- AC-5: Localization XML, key coverage and placeholders are validated for the 1.7 payload, with existing fallback behavior preserved and any intentional differences documented.
- AC-6: An isolated RimWorld 1.7 run verifies startup and core mod behavior with required dependencies, then available optional integrations and their prerequisites. Record the game build, effective mod list, dependency versions, exercised scenarios and logs; investigate errors and document any unavailable optional integrations.
- AC-7: Provide an opt-in global minimum skill for skilled work and a configurable safety valve as requested in the issue. Apply the threshold consistently to automatic assignment paths, including dedicated-worker fallback; when disabled, preserve existing behavior. Verify boundaries, unskilled work, safety-valve cases and both dedicated modes. (issue #21)
- AC-8: Provide an awake-aware dedicated-worker option, disabled by default. When enabled, normal priority updates account for currently awake eligible pawns without rewriting player timetables; verify shift changes, sleeping and awake candidates, and no eligible awake pawn. Existing behavior remains the default. (issue #14)
- AC-9: Investigate and reproduce the reported unassigned-pawn problem using available evidence. Verify and correct any confirmed WorkManager defect, including whether unmanaged pawns incorrectly consume dedicated slots; add regression coverage. Distinguish a confirmed fix from the unverified historical cause; if the reported case cannot be resolved, stop for a scope decision before closing the issue. (issue #11)
- AC-10: Integrate with Schedule Everything so its disabled work-type options do not clutter the schedule selector, while enabled options and unrelated assignments remain available and saved shifts remain intact. Verify the actual mod's settings contract and behavior on 1.7; if its artifact or contract cannot be obtained, surface the limitation before declaring the criterion complete. (issue #10)
- AC-11: Resolve the existing ReSharper warning-level findings in production and test code without weakening test assertions or introducing unjustified suppressions; restore meaningful formatting and inspection checks and keep the configured zero-warning gate for both the intermediate and final builds.

## Out of scope

- Rebuilding or developing the 1.1–1.6 releases from the current source; their existing shipped content and binaries are preserved.
