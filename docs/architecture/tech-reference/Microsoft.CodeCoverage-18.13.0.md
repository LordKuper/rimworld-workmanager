---
responsibility:
  owns: project reference for Microsoft Code Coverage 18.13.0
  excludes: test strategy and stack overview
  delegates_to: stack.html, sprint test plan
---

# Microsoft Code Coverage @ 18.13.0

## Canonical source
- https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-code-coverage
- Last verified: 2026-12-13.

## API surface used in project
- `dotnet test <solution> --collect "Code Coverage"` runs the specified tests using VSTest and writes a binary coverage result under the test-results directory. Test execution can modify fixture state and build outputs.

## Version-specific notes
- Version 18.13.0 is a transitive component of the chosen Microsoft.NET.Test.Sdk 18.13.0; validate discovery and the generated report in this project before relying on it.

## Deprecations and breaking changes from prior version
- The built-in collector differs from Coverlet and Microsoft.Testing.Platform collectors; do not assume interchangeability.

## Project conventions
- Coverage is verification evidence, not a substitute for meaningful assertions; keep test tools out of the shipped mod.

## Known issues and workarounds
- The generated `.coverage` file is binary; use a compatible converter if a human-readable report is required.
