---
responsibility:
  owns: project reference for the inspected PriorityMaster RimWorld 1.7 build
  excludes: upstream implementation and application requirements
  delegates_to: stack.html, upstream Workshop page
---

# PriorityMaster @ RimWorld 1.7 build

## Canonical source
- https://steamcommunity.com/sharedfiles/filedetails/?id=1994006442
- Last verified: 2026-12-13.

## API surface used in project
- Package ID `Lauriichan.PriorityMaster`. `PriorityMod.Core.PriorityMaster.settings` and its `GetMaxPriority()` report the maximum for PriorityMaster's priority backend. Outside multiplayer the getter can synchronize the UI buffer and the stored maximum; call it only when the optional package is loaded.
- The inspected `PriorityMod.PatchesV7.Compat.FluffyWorkTabPatches.Apply` recognizes `Fluffy.WorkTab`, `arof.fluffy.worktab`, and `arof.fluffy.worktab.continued`, but not `mbesh.WorkTab`. The inspected Work Tab continuation clamps out-of-range values to zero. Consequently, its separate backend limit must govern writes to that continuation.

## Version-specific notes
- Inspected `1.7/Assemblies/PriorityMod.dll` SHA-256: `F806A90A3E69B96F5DAE7B69D3D842AE62EAAA2F8E1966FDBF51FC64F1440FFF`.

## Deprecations and breaking changes from prior version
- No stable reflection contract is published; version-specific compatibility must be verified against the actual loaded assembly.

## Project conventions
- This optional package is supplied by the player, never bundled. Preserve its vanilla priority backend support and recognize the actual limit of a separately active Work Tab backend.

## Known issues and workarounds
- A future fork can change its package ID or patch support; do not infer compatibility solely from another fork's ID.
