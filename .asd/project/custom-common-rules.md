---
responsibility:
  owns: project-owner custom rules read by all agents in all phases
  excludes: phase-specific rules (design-only, coding-only)
  delegates_to: custom-design-rules.md (design/design-review), custom-coding-rules.md (impl/impl-review), .asd/rules/ (workflow rules)
---

# Custom Common Rules

## What this project is

WorkManager is a RimWorld mod that automatically assigns pawn work priorities and work schedules. It is a downstream consumer of the shared `LordKuper.Common` library (`d:\Projects\rimworld-common`). Rules here are inherited from that parent library and adapted to WorkManager's actual setup; where WorkManager diverges, the WorkManager wording wins.

## Project layout

- All source lives under `Source/`: the solution `Source/WorkManager.slnx`, the shared `Source/Directory.Build.props`, and one folder per project.
- **Production**: `Source/WorkManager/` (`WorkManager.csproj`). Target framework `net10.0`. `Nullable enable`, `GenerateDocumentationFile`. References RimWorld `Assembly-CSharp`, `UnityStubs` and `Waylith` (via `$(RimWorldManagedDir)`), `Lib.Harmony` 3.0.0-rc.11 (compile-only, `PrivateAssets=all`), and `LordKuper.Common.dll` (compile-only reference, `Private=False`, resolved via `$(LordKuperCommonAssembliesDir)`). Both configurations output to `1.7/Assemblies/`; build Release last for packaging.
- **Tests**: `Source/WorkManager.Tests/` (`WorkManager.Tests.csproj`). NUnit 5.x + NUnit3TestAdapter + Microsoft.NET.Test.Sdk + **FluentAssertions 7.x**, `net10.0`, `Nullable enable`. FluentAssertions remains the assertion standard; see custom-coding-rules.md.

## Upstream dependency

- `LordKuper.Common` is an upstream integration contract, not editable from here. Consume its public surface; do not fork or reimplement what it already provides. Common is resolved at compile time from `$(LordKuperCommonDir)\1.7\Assemblies` (defaults to `..\..\rimworld-common`, overridable via `LORDKUPER_COMMON_DIR`).
- RimWorld build requires `RIMWORLD_DIR` pointing at the RimWorld 1.7 installation root; `RimWorldManagedDir` resolves to that root.

## Mod versioning

- The mod version uses `<X.Y>.<A>.<B>`. `<X.Y>` always matches the current supported RimWorld version (for example, `1.7` for RimWorld 1.7); `<A>` is the mod's major version and `<B>` its minor version.
- Every sprint changes the mod version. Increment the mod's major version when the sprint adds or removes user-facing features. If the sprint only fixes bugs or makes small changes without changing the feature set, increment the mod's minor version.
