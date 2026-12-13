---
responsibility:
  owns: project reference for .NET 10
  excludes: architecture decisions and build command configuration
  delegates_to: stack.html, commands.yaml
---

# .NET @ 10

## Canonical source
- https://learn.microsoft.com/en-us/dotnet/core/whats-new/dotnet-10/overview
- Last verified: 2026-12-13.

## API surface used in project
- `net10.0` targets the runtime for the active mod and test projects. `dotnet build` builds the specified solution and writes project outputs; `dotnet test` runs tests for the specified solution. Both mutate local build outputs.

## Version-specific notes
- The game supplies its own .NET runtime; use the installed 1.7 game libraries when building.

## Deprecations and breaking changes from prior version
- This replaces the active net472 target; existing 1.1–1.6 binaries remain preserved.

## Project conventions
- Keep nullable enabled and both configurations warning-clean. Do not copy framework or game dependencies to the release payload.

## Known issues and workarounds
- Legacy test discovery and assembly-resolution behavior must be verified anew on .NET 10.
