---
responsibility:
  owns: project reference for RimWorld 1.7.5028
  excludes: product requirements and build commands
  delegates_to: stack.html, commands.yaml
---

# RimWorld @ 1.7.5028

## Canonical source
- Official modder primer: https://docs.google.com/document/d/e/2PACX-1vSykw5_DYaaw42nEznI9zmBZVT_Vgg2bxYq_v2XWvAsHC3QSKFuDK2OyiQ5WC9jvVRUcrjpFt7xLLF5/pub
- Last verified: 2026-12-13.

## API surface used in project
- `Assembly-CSharp`, `UnityStubs`, and `Waylith` expose game and compatibility APIs; references alone mutate no game state. WorkManager's settings, scheduling and work-priority APIs operate on the active game.
- `-mod=<package IDs>` selects those mods plus Core and installed DLC, without changing the normal ModsConfig. `-savedatafolder=<path>` isolates game data; both need explicit paths and IDs for smoke tests.

## Version-specific notes
- RimWorld 1.7 uses Waylith and .NET 10. The locally installed game reports 1.7.5028 rev893.

## Deprecations and breaking changes from prior version
- Replace old Unity module references with 1.7 game references; validate patches and API calls on the actual runtime.

## Project conventions
- Game binaries are external compile-time references and must not be distributed in the mod payload.

## Known issues and workarounds
- Local game and optional mod versions can differ from compile-time inputs; capture actual loaded versions and paths in isolated runtime verification.
