---
responsibility:
  owns: task breakdown, task status, sprint-specific completion criteria
  excludes: requirements, design decisions, code, review findings, standing definition of done
  delegates_to: reviews/, persistent documentation
---

# Plan

## Overview

Migrate the active build to RimWorld 1.7 first, preserving existing versioned payloads. A shared target-framework property lets the production and test projects switch together without assigning test files to the production developer. Prepare the test project against that shared property before the switch; verify each intermediate build in an isolated copy using available 1.6 references. Then implement the accepted assignment and integration changes, update documentation, and verify against the actual game and loaded dependencies. The user expressly authorized existing game controls and in-game verification without HTML mockups or a new design-system baseline for this sprint.

## Definition of Done

Standing DoD applies (`sprint-lifecycle.md` "Plan file format").

Baseline build: `dotnet build Source/WorkManager.slnx -c Release` passed with zero warnings and errors in an isolated archive of commit `83064ef`, using copied 1.6 game references from the sibling Common test output and the sibling Common 1.6 assembly. The first attempt against the installed 1.7 layout failed because the 1.6 Unity Managed path no longer exists. The isolated copy protects shipped 1.6 outputs.

Migration spike: an isolated copy targeting net10.0, installed 1.7 game libraries, Common 1.7, Harmony 3.0.0-rc.11, NUnit 5.0.0, adapter 6.4.0 and test SDK 18.13.0 built with no errors and one test warning, `SYSLIB0050` in `IsInitializedTests.cs:62`. Task 2 must address that warning conditionally before the switch; this is compilation evidence, not proof of test or runtime behavior. The 1.6 references for interim checks are under `.asd/tmp/003-baseline-rimworld`, copied from the sibling Common test output; `RIMWORLD_DIR` must point there and `LORDKUPER_COMMON_DIR` to the sibling repository for both build and `dotnet format`. Recreate the scratch references from those paths if the session is interrupted.

Technical evidence: [Ludeon's 1.7 primer](https://docs.google.com/document/d/e/2PACX-1vSykw5_DYaaw42nEznI9zmBZVT_Vgg2bxYq_v2XWvAsHC3QSKFuDK2OyiQ5WC9jvVRUcrjpFt7xLLF5/pub) documents the game references and isolated mod-list argument. [Schedule Everything's Workshop listing](https://steamcommunity.com/sharedfiles/filedetails/?id=3486341728) identifies the external provider; its real settings contract and availability remain to be verified. Test and runtime candidates have versioned references in `docs/architecture/tech-reference/`.

Require Debug and Release validation, localization parity and preservation checks against the base commit, and recorded isolated in-game scenarios and exact runtime dependency identities. If the historical #11 case or the #10 provider cannot be verified, do not claim the issue fixed; seek a scope decision before closure.

### Task 1: Prepare a safe shared build target
Material risk: change: broad-reasoning
- [x] For AC-1 and AC-2, move the production target framework into `Source/Directory.Build.props` with initial value `net472` and make production consume it. Redirect the interim production output away from `1.6/Assemblies`; verify the solution build and lint with available 1.6 references in an isolated copy. Preserve the existing test project target until Task 2.

### Task 2: Prepare test project for the target switch
Material risk: change: cross-domain
Test-only: Source/WorkManager.Tests/**
- [x] For AC-2 through AC-4, make the test project inherit the shared target and prepare framework-conditional test dependencies and assembly discovery/resolution for 1.7, while retaining a buildable net472 intermediate. Resolve the demonstrated `IsInitializedTests.cs:62` `SYSLIB0050` warning with a framework-appropriate equivalent; preserve assertions. Select compatible current versions with license evidence. Verify the net472 intermediate and identify any additional test caller requiring preparation before Task 3.

### Task 3: Migrate the active build and package
Material risk: change: cross-domain
Material risk: change: broad-reasoning
- [x] For AC-1 through AC-5, switch the shared target to `net10.0`; reference the installed RimWorld 1.7 game libraries and sibling Common 1.7, select Harmony matching its actual 1.7 runtime, update the assembly version, adapt production API and patch incompatibilities, and build Debug and Release to `1.7/Assemblies` without bundling game, Harmony or Common DLLs.
- [x] Inventory all used dependencies, analyzers and tools including AltCover and ReSharper; update each to the newest verified mutually compatible version or document why it must be retained. Record license and compile/runtime differences in evidence for the orchestrator's documentation update. The installed AltCover 9.0.189 predates the 9.1.2 package listed at research time; verify compatibility and actual use before choosing its update.

### Task 4: Adapt remaining test callers
Material risk: change: cross-domain
Test-only: Source/WorkManager.Tests/**
- [x] For AC-2 through AC-5, finish any compile-only test-project adaptations left by the migration without weakening assertions. If no adaptation remains, record the no-op. Behavior regression coverage for later tasks is owned by impl-test.

### Task 5: Enforce minimum skill and awake coverage
Material risk: change: broad-reasoning
- [x] For AC-7 and AC-8, add the configurable minimum skill and safety valve, defaulting to existing behavior. Enforce the threshold across every automatic assignment path: common work, dedicated day fallback and hourly selection, by-skill, passion, learning rate, leftover and idle paths; preserve the absolute needs block. Add an awake-aware dedicated-worker setting, off by default, evaluated only on ordinary updates without rewriting timetables. Identify the required new localization keys for the orchestrator.

### Task 6: Investigate unassigned pawns
Material risk: change: broad-reasoning
- [x] For AC-9, investigate the original report with available evidence and reproduce the unmanaged-candidate slot hypothesis in both dedicated modes. Fix confirmed WorkManager defects without attributing the original incident to an unverified cause; preserve legitimate manual coverage.

### Task 7: Integrate Schedule Everything
Material risk: change: cross-domain
- [x] For AC-10, obtain an authorized Schedule Everything artifact if available, verify package identity and settings contract, then filter only its disabled choices while preserving other mods' choices and saved shift data. If a settings accessor is unavailable, investigate the existing patched game selector only if it preserves those contracts. Do not invent a private API or mark the criterion verified without the real provider.

### Task 8: Resolve existing test inspection findings
Material risk: change: broad-reasoning
Test-only: Source/WorkManager.Tests/**
- [x] For AC-11, investigate and resolve warning-level ReSharper findings in test files using the recorded baseline SARIF, without weakening assertions or introducing unjustified suppressions. Confirm actual analyzer configuration and assembly resolution before editing; preserve test behavior and report remaining production findings separately.

### Task 9: Resolve existing production inspection findings
Material risk: change: broad-reasoning
- [x] For AC-11, investigate and resolve remaining warning-level ReSharper findings in production files after Task 8, preserving behavior and avoiding unjustified suppressions. Diagnose the dotnet format project-reference warning. Run configured build, lint and ReSharper inspection with the verified 1.6 references and reach the project's zero-warning gate.

Orchestrator action before Task 3: copy versioned resources and localizations to `1.7/` and update `About/About.xml` for 1.7 and dependency ordering. After Task 5 add the new keys to the three 1.7 locales. Validate XML parsing, key coverage and placeholder parity, and compare `1.1/` through `1.6/` with the base commit. Commit only these authorized product-resource paths, preserving existing contents.

Orchestrator action for AC-11 before Task 9: correct `.asd/project/commands.yaml` and add `scripts/run-resharper.ps1` so the configured cleanup and inspection select the SDK MSBuild matching `dotnet --version`, rather than the incompatible auto-selected Visual Studio toolset. Verify both tools support that option and verify both resulting commands on an isolated copy. The zero-warning gate remains in force.

Orchestrator action after implementation and before review: update the README and factual platform and test-stack descriptions in `.asd/project/custom-common-rules.md` and `custom-coding-rules.md` to reflect the user-requested .NET 10 and NUnit 5 migration; retain the existing assertion-license and quality requirements. Record the dependency and license inventory and verification evidence. Design-promote owns reconciliation of living product and architecture facts from legacy `design/` documents into current persistent paths, preserving history without conflicting duplicate authorities.

Orchestrator action at verification: execute isolated required-dependency and available optional-integration game profiles with `-mod` and a separate `-savedatafolder`; capture game version, effective mod list, assembly identities and paths, startup log and behavior evidence. Confirm visible UI, priorities and schedules, plus each available integration. The game CLI and dependency details are sourced in `docs/architecture/tech-reference/RimWorld-1.7.5028.md` and `Lib.Harmony-3.0.0-rc.11.md`. Verify both build configurations, then make the final shipped artifact the Release output and commit it. The tester selects and verifies the actual coverage command and records its result in `test-plan.md`; do not assume installed AltCover is already used by the project.

## Dependencies

| Wave | Tasks |
|---|---|
| 2 | Task 8 |
| 3 | Task 9 |
| 4 | Task 1 |
| 5 | Task 2 |
| 6 | Task 3 |
| 7 | Task 4 |
| 8 | Task 5 |
| 9 | Task 6 |
| 10 | Task 7 |

- Task 2 depends on Task 1's shared property and keeps net472 buildable. Task 3 switches both projects together; validate prepared test callers against the planned switch before dispatch and resolve any incompatibility without weakening tests. Task 4 is the immediate follow-up for any remaining compile-only test callers; arrange an intermediate compatible contract if the combined build would otherwise fail.
- Task 1 was already committed in its original wave but remains unticked because the pre-existing analyzer gate failed. Resolve test findings in Task 8 and production findings in Task 9 before revalidating Task 1. The first new wave is 2 because wave 1 was already dispatched.
- Tasks 5 and 6 are ordered because they both touch dedicated-worker assignment code; Task 7 follows the core changes. Each wave is verified on its combined tree; the developer's required build and lint must pass before its Task completes.

## Decision coverage

| Decision | Covered by |
|---|---|
| Preserve shipped 1.1–1.6 builds; active source targets 1.7 | AC-1, AC-2; Tasks 1–3 |
| Include issues #21, #14, #11 and #10 | AC-7–AC-10; Tasks 5–7 |
| Awake check is opt-in and runs at the normal update cadence | AC-8; Task 5 |
| Use existing game controls and test in game without an HTML mockup | AC-6–AC-8; Task 5 and orchestrator verification |
| Resolve all existing analyzer warnings instead of waiving the quality gate | AC-11; Tasks 8–9 |

## Out of scope

- Rebuilding previous releases from the current source; existing 1.1–1.6 assets and binaries remain intact.
