---
responsibility:
  owns: project reference for Harmony 3.0.0-rc.11
  excludes: application requirements and build command configuration
  delegates_to: stack.html, commands.yaml
---

# Lib.Harmony @ 3.0.0-rc.11

## Canonical source
- https://github.com/pardeike/HarmonyRimWorld/releases/tag/v3.0.5.0
- Last verified: 2026-12-13.

## API surface used in project
- Harmony patching changes target methods in the running process; targets are explicit patch declarations. Compile against the matching 1.7 runtime and do not bundle it.

## Version-specific notes
- Workshop wrapper 3.0.5.0 and 0Harmony assembly version 3.0.0.0 are distinct; verify actual loaded path, hash and informational version against the compile-time reference.

## Deprecations and breaking changes from prior version
- Harmony 3 validates injection types; use the explicit assembly overload for patch registration and verify patches at runtime.

## Project conventions
- The `brrainz.harmony` mod supplies the runtime. Preserve compile-only dependency boundaries.

## Known issues and workarounds
- The latest stable NuGet 2.x is not necessarily the 1.7 runtime. Validate the selected prerelease against the installed Workshop payload.
