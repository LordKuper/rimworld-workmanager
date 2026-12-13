---
responsibility:
  owns: project reference for LordKuper.Common 1.7
  excludes: upstream implementation and stack overview
  delegates_to: stack.html, upstream project
---

# LordKuper.Common @ 1.7

## Canonical source
- https://github.com/LordKuper/rimworld-common/pull/9
- Last verified: 2026-12-13.

## API surface used in project
- Common supplies shared game helpers, UI controls and filtering; each helper operates on its supplied game or UI objects and may mutate those objects where its API specifies.
- `LordKuper.Common.UI.Tabs.DoTabs(Rect container, List<TabRecord> tabs)` draws the supplied tabs using `TabDrawer` and returns the contracted active-tab rectangle. The settings initialization fixture intercepts this call before drawing and removes its Harmony patch in `finally`; this fixture does not test rendering.

## Version-specific notes
- The sibling repository has a 1.7 assembly and the 1.7 update PR is merged. Match the build reference to the actual loaded mod assembly.

## Deprecations and breaking changes from prior version
- Revalidate public APIs and dependency versions against 1.7 rather than assuming the 1.6 surface is unchanged.

## Project conventions
- Consume the public surface as an external dependency, without copying its implementation or shipping its DLL.

## Known issues and workarounds
- A local build does not prove the installed Workshop runtime matches it; compare artifact identity and test in game.
