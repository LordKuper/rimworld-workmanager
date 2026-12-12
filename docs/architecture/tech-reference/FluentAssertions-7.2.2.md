---
responsibility:
  owns: project reference for FluentAssertions 7.2.2
  excludes: test strategy and stack overview
  delegates_to: stack.html, sprint test plan
---

# FluentAssertions @ 7.2.2

## Canonical source
- https://www.nuget.org/packages/FluentAssertions/7.2.2
- Last verified: 2026-12-13.

## API surface used in project
- `.Should()` assertions evaluate explicit test subjects; assertions themselves do not intentionally mutate application state.

## Version-specific notes
- The package targets .NET 6 and .NET Framework 4.7; compatibility with the chosen .NET 10 test stack needs a real run.

## Deprecations and breaking changes from prior version
- Version 8 uses different licensing; evaluate licenses before replacing the current 7.x pin.

## Project conventions
- Keep assertions in tests and maintain existing intended coverage.

## Known issues and workarounds
- An upgrade or replacement requires a verified compatible license and test adaptation.
