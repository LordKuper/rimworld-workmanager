---
responsibility:
  owns: project reference for NUnit3TestAdapter 6.4.0
  excludes: test strategy and stack overview
  delegates_to: stack.html, sprint test plan
---

# NUnit3TestAdapter @ 6.4.0

## Canonical source
- https://www.nuget.org/packages/NUnit3TestAdapter/6.4.0
- Last verified: 2026-12-13.

## API surface used in project
- Discovers and runs NUnit tests through the specified test project via VSTest; running tests can mutate fixture state.

## Version-specific notes
- Its package targets modern .NET and supports NUnit 3 and later; verify the selected NUnit 5 combination with actual discovery and execution.

## Deprecations and breaking changes from prior version
- Review adapter release notes when migrating from 6.2.0.

## Project conventions
- Keep test and runner packages out of the mod payload.

## Known issues and workarounds
- Game-type signatures may require game assemblies before test fixtures run; validate discovery.
