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
- `--properties:OutDir=<absolute-directory>` passes a global MSBuild output directory to the inspection build. The build writes assemblies there instead of the packaged release directory; without the property the project output path is used. See https://learn.microsoft.com/en-us/visualstudio/msbuild/common-msbuild-project-properties.
- `--caches-home=<directory>` selects the directory InspectCode writes its caches to. A new empty directory forces a cold analysis; without it InspectCode uses its normal cache. `--disable-settings-layers=SolutionPersonal` excludes the per-user solution layer while retaining shared project settings. Both options are documented by the installed command's help.
- ReSharper reads external annotation XML from `ExternalAnnotations` next to a project or solution and augments analysis of compiled library members without modifying the library. Member names use XML documentation IDs; annotate only contracts verified against that exact dependency version. Source: https://www.jetbrains.com/help/resharper/Code_Analysis__External_Annotations.html.
- InspectCode's SARIF results are post-processed by the configured PowerShell wrapper. `Get-Content -Raw` reads the named report, `ConvertFrom-Json` parses it, and filtering `runs[].results[].level` for `warning` or `error` gates the command's exit status. These operations read the report and do not modify source files. Sources: https://www.jetbrains.com/help/resharper/InspectCode.html and https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/convertfrom-json.

## Version-specific notes
- The installed tool identifies itself as 2026.3.1; the package targets .NET 10.

## Deprecations and breaking changes from prior version
- Verify solution and analyzer compatibility following the target-framework change.

## Project conventions
- Follow configured cleanup and inspection commands; inspection must return a nonzero exit for reported warning or error severities.

## Known issues and workarounds
- Cleanup modifies files: protect shipped versioned output and inspect the resulting diff.
