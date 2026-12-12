---
responsibility:
  owns: brownfield findings for sprint scope
  excludes: requirements, decisions, plan, code
  delegates_to: persistent product and architecture docs, plan.md
---

# Audit

## Scope reference

[sprint.md](./sprint.md) and [research.md](./research.md).

## Touched areas

- `Source/WorkManager/`, `Source/WorkManager.Tests/`, `Source/Directory.Build.props`: build migration, assignment behavior, settings and tests.
- `About/`, `1.1/` through `1.6/`, new `1.7/`, `Common/`: versioned content, dependency metadata, preservation and localization.
- `README.md`, `design/`, `.asd/project/commands.yaml`: documentation and configured build/quality tools.

## Existing docs found

- `README.md` describes the mod, 1.6 and runtime dependencies.
- `design/product/concept.html` records the vision and current 1.1–1.6 range; `design/product/requirements.html` records the needs-filter product requirements, including absolute needs blocking.
- `design/architecture/stack.html` describes net472, RimWorld 1.6, Harmony, Common and the test stack. The eight files in `design/architecture/tech-reference/` cover RimWorld 1.6, .NET Framework 4.7.2, Common 1.6, Harmony 2.4.2, NUnit 4.6.1, NUnit3TestAdapter 6.2.0, Microsoft.NET.Test.Sdk 18.6.0 and FluentAssertions 7.2.2.
- `design/architecture/adr/adr-0001-instance-null-handling-contract.html`, `adr-0002-test-isolation-infrastructure.html`, `adr-0003-remove-vendored-harmony-2.3.6.html`, `adr-0004-tech-reference-coverage.html`, `adr-0005-localize-work-shift-labels.html`, `adr-0006-needs-filter-model-and-evaluation.html`, `adr-0007-needs-block-absolute-in-failsafe.html` and `adr-0008-needs-ui-summary-and-strings.html` record existing integration, testing, dependency, localization and needs contracts.
- `.asd/project/custom-common-rules.md` and `custom-coding-rules.md` describe the 1.6/net472 build and NUnit 4/FluentAssertions 7 constraints. User scope explicitly requests upgrading compatible dependencies and migrating to .NET 10; selected versions still require compatibility and license verification.

## Existing implementation found

- `Source/WorkManager/WorkManager.csproj` and `Source/WorkManager.Tests/WorkManager.Tests.csproj` target net472; production outputs to `1.6/Assemblies`. `Source/Directory.Build.props` expects the old Unity Managed path and Common 1.6. Runtime dependencies are compile-only in production.
- `About/About.xml` advertises 1.1–1.6, requires Harmony and declares Common for 1.6. `1.6/Languages/` contains English, Russian and ChineseSimplified.
- `WorkPriorityUpdater.cs:241-290` includes a day-level dedicated fallback deliberately bypassing the allowed-worker filter except needs. `PawnCache.cs:143-155` caches normal eligibility. This makes the fallback a separate enforcement point for a new threshold.
- `PawnCache.cs:256-261` recognizes only vanilla Work timetable slots; `WorkPriorityUpdater.cs:774-840` selects a day-wide union for scheduled hours. Current code does not test actual wakefulness in this selection.
- `WorkPriorityUpdater.cs:77-93,106-128,254-290,774-840` can select candidates before applying priorities only to managed pawns and work types. An unmanaged candidate consuming a slot is a hypothesis requiring a reproducer; the historical #11 cause is unverified.
- `Settings/Settings_Schedules.cs:288-316` enumerates all `TimeAssignmentDef` entries; `WorkShift.cs:44-61` persists def names. Schedule Everything's own settings contract has not been verified.
- `GetTargetWorkersCountTests.cs` covers target-count modes, `DedicatedWorkerSettingsTests.cs` covers settings, `WorkShiftTests.cs` covers shift data and boundary conditions, and `RimWorldAssemblyResolverFixture.cs` handles game assembly resolution. Searches of test files for `Wake`, `Awake`, `Sleeping`, `MinSkill`, `SkillThreshold`, `TimeAssignmentSelector`, `ScheduleEverything`, `IsAllowedWorker` and `AssignDedicated` found no matching tests.

## Gaps

- Migrate game references, test resolution, output location, assembly metadata and mod metadata to 1.7 without modifying earlier versioned directories. No 1.7 payload currently exists.
- Inventory and verify all package, analyzer, coverage and tool versions and licenses. Global tools currently include JetBrains ReSharper 2026.3.1 and AltCover 9.0.189; the project test dependencies are listed in its csproj. Installed Harmony reports mod version 3.0.5.0; its loaded assembly must be checked separately.
- Add and validate settings, localization and regression coverage for skill and wake behavior; preserve existing needs-filter guarantees.
- Establish whether #11 can be reproduced and whether the candidate defect explains it. The original reporter also observed another mod skipping the same pawn, so causation is not established.
- Schedule Everything Workshop item 3486341728 is absent locally; its 1.7 availability, settings API and behavior require investigation before its integration can be declared complete.
- The configured HTML mockup mode applies to this UI-bearing scope, but no accepted project design-system baseline exists at `docs/ux/`. The user explicitly authorized a sprint-specific exception: use existing game controls and validate the settings in game, without an HTML mockup.

## Risks

- Updating Harmony and game references may compile yet fail during actual patching or load; verify exact runtime assemblies, log and patch behavior in an isolated game profile.
- Reusing the 1.6 output path or overwriting prior assets would violate preservation; compare old version trees with the base commit.
- A safety valve or awake fallback must not override the existing absolute needs block. Test combinations and defaults.
- External-mod availability and historical reproduction may prevent verification of AC-9 or AC-10; do not close either issue as fixed without evidence or a scope decision.
- Tests use live game types and static state; discovery and runtime isolation under .NET 10 require verification. Debug and Release both write the same output directory, so each build must be verified before the other replaces its artifact.

## Documentation migration plan

The legacy `design/` tree is outside the current persistent `docs/` path map. Preserve historical information and migrate or reconcile relevant living facts during design promotion, avoiding duplicate authorities.

| # | Source | Format | Proposed target | Type | Notes |
|---|---|---|---|---|---|
| 1 | `design/product/concept.html` and `requirements.html` | HTML | `docs/product/` | migrated | Preserve needs requirements; update supported version facts. |
| 2 | `design/architecture/stack.html` and `tech-reference/` | HTML/Markdown | `docs/architecture/` | migrated | Reconcile active 1.7 stack and version-specific historic references. |
| 3 | `design/architecture/adr/adr-0001` through `adr-0008` | HTML | relevant persistent architecture documents | migrated | Preserve still-applicable decisions and history; apply current path map. |
