---
responsibility:
  owns: project reference for Microsoft.NET.Test.Sdk 18.13.0
  excludes: test strategy and stack overview
  delegates_to: stack.html, sprint test plan
---

# Microsoft.NET.Test.Sdk @ 18.13.0

## Canonical source
- https://www.nuget.org/packages/Microsoft.NET.Test.Sdk/18.13.0
- Last verified: 2026-12-13.

## API surface used in project
- Supplies the test host for the specified test project; discovery and execution act on its tests and local outputs.

## Version-specific notes
- Package supports modern .NET; verify runner and coverage integration together.

## Deprecations and breaking changes from prior version
- Validate the project's upgrade from 18.6.0 with real discovery and execution.

## Project conventions
- Test-only dependency; do not copy it into the mod release.

## Known issues and workarounds
- Coverage tooling must support the selected test platform and version.
