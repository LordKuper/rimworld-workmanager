---
responsibility:
  owns: project reference for NUnit 5.0.0
  excludes: test strategy and stack overview
  delegates_to: stack.html, sprint test plan
---

# NUnit @ 5.0.0

## Canonical source
- https://www.nuget.org/packages/NUnit
- Last verified: 2026-12-13.

## API surface used in project
- Test attributes and fixtures select tests in the test assembly; tests may mutate isolated fixture state and must restore shared state.

## Version-specific notes
- Version 5 is the latest stable listed at verification; validate compatibility with the chosen adapter and tests.

## Deprecations and breaking changes from prior version
- Review migration from NUnit 4 before selecting this version; package compatibility does not prove test compatibility.

## Project conventions
- Keep tests isolated; do not silently change assertion semantics.

## Known issues and workarounds
- Game-dependent tests need the correct 1.7 assemblies at discovery and runtime.
