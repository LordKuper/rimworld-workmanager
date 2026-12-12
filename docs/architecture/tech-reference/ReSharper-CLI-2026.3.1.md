---
responsibility:
  owns: project reference for ReSharper CLI 2026.3.1
  excludes: test strategy and stack overview
  delegates_to: stack.html, commands.yaml
---

# ReSharper CLI @ 2026.3.1

## Canonical source
- https://www.nuget.org/packages/JetBrains.ReSharper.GlobalTools/2026.3.1
- Last verified: 2026-12-13.

## API surface used in project
- `jb cleanupcode <solution>` applies a cleanup profile to the specified solution and can modify source files; absent a profile it uses the full cleanup profile.
- `jb inspectcode <solution> -o=<path> --build` inspects the specified solution and writes the report at the specified path. Help on the locally installed tool identifies SARIF as the default output format.

## Version-specific notes
- The installed tool identifies itself as 2026.3.1; the package targets .NET 10.

## Deprecations and breaking changes from prior version
- Verify solution and analyzer compatibility following the target-framework change.

## Project conventions
- Follow configured cleanup and inspection commands and inspect reported warning and error severities.

## Known issues and workarounds
- Cleanup modifies files: protect shipped versioned output and inspect the resulting diff.
