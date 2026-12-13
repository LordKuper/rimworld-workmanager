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
- `Harmony.GetPatchInfo(MethodBase)` reads registered patches for an explicitly supplied method and can return null. The resulting `Patches.Transpilers` collection exposes each `Patch.owner` and `Patch.PatchMethod`; inspecting these does not register or remove a patch. Verified against the installed 1.7 `0Harmony.dll` and https://github.com/pardeike/Harmony/blob/master/Documentation/examples/basics.cs.
- Tests can call `Harmony.Patch(MethodBase, ..., transpiler: HarmonyMethod)` to register a targeted transpiler and `Harmony.Unpatch(MethodBase, MethodInfo)` to remove that exact patch. These mutate only the process's patch registry and the named target; test teardown must remove patches it installs. Signatures verified against the installed 1.7 assembly.
- `AccessTools.StaticFieldRefAccess<F>(FieldInfo)` returns a reference delegate for the explicitly supplied static field. `AccessTools.MethodDelegate<T>(MethodInfo, instance: object)` binds a delegate to the supplied method and instance. Delegate creation does not change the provider's settings; invoking the bound member has that member's own read/write behavior. Signatures verified against the installed 1.7 assembly.

## Version-specific notes
- Workshop wrapper 3.0.5.0 and 0Harmony assembly version 3.0.0.0 are distinct; verify actual loaded path, hash and informational version against the compile-time reference.

## Deprecations and breaking changes from prior version
- Harmony 3 validates injection types; use the explicit assembly overload for patch registration and verify patches at runtime.

## Project conventions
- The `brrainz.harmony` mod supplies the runtime. Preserve compile-only dependency boundaries.

## Known issues and workarounds
- The latest stable NuGet 2.x is not necessarily the 1.7 runtime. Validate the selected prerelease against the installed Workshop payload.
