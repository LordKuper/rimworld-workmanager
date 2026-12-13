---
responsibility:
  owns: project reference for Schedule Everything Workshop item 3486341728 as downloaded
  excludes: upstream implementation and application requirements
  delegates_to: stack.html, upstream Workshop page
---

# Schedule Everything @ 2025-06-27 Workshop build

## Canonical source
- https://steamcommunity.com/sharedfiles/filedetails/?id=3486341728
- Last verified: 2026-12-13.

## API surface used in project
- Package id `Mazo.Schedules`. Inspection of the downloaded `Schedules.dll` identified public static `MazoScheduleMod.MazoScheduleMod.Settings` and public `MazoScheduleModSettings.worktypeEnabled`, a dictionary mapping time-assignment def names to enabled flags. Reading those fields must not mutate upstream settings. Its own selector reads the dictionary when constructing its menu.

## Version-specific notes
- The inspected DLL SHA-256 is `0CDB5CC4E0445CCB36F4D3938A8DD62079DC0F7547618728207EC4D877A31F55`. Its metadata advertises RimWorld 1.5 and 1.6; loading and behavior under 1.7 remain to be verified.

## Deprecations and breaking changes from prior version
- No stable compatibility contract is published for these fields. Detect the exact optional provider and fail open when the provider or expected fields are unavailable.

## Project conventions
- Do not bundle the upstream DLL or modify existing saved shift assignments. Preserve unrelated time-assignment defs and re-read active settings when rendering.

## Known issues and workarounds
- The local Workshop installation did not contain this item; a copy was obtained anonymously using Valve SteamCMD for isolated verification. An absent, changed or incompatible provider must not break normal schedule selection.
