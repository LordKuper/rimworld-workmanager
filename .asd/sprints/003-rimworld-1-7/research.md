---
responsibility:
  owns: staged-design research for sprint scope
  excludes: acceptance criteria, technical design, plan, code
  delegates_to: sprint.md, design docs, plan.md, decisions-log.md
---

# Research

## Requirements

- Raw scope: Update the mod for RimWorld 1.7 while preserving content and support for previous versions. Create 1.7 resources and localizations; update metadata and assembly version. Move the project to .NET 10 and RimWorld 1.7 libraries, with Debug and Release outputs in 1.7/Assemblies. Review and update all dependencies and tools, considering compatibility, licenses and actual runtime versions. Adapt APIs, tests, scripts and documentation. Verify both builds, tests, localizations and legacy directories; run the game in isolation with required and available optional dependencies.
- Problem: The mod needs to run on RimWorld 1.7 without losing support for earlier versions.
- Actors: Players installing the mod and maintainers building and testing it.
- Functional requirements: Preserve existing functionality and versioned content; deliver a working 1.7 mod; verify dependency compatibility and runtime behavior.
- Constraints: Retain earlier-version support and content; use .NET 10 and 1.7 game libraries; account for licenses and runtime dependency versions.
- Success criteria: Debug and Release builds, tests, localization and legacy preservation checks pass, and an isolated game run exercises required and available optional dependencies.
- Scope expansion: User requested inclusion of project issues #21 (global minimum skill), #14 (sleeping pawns and dedicated work), #11 (unassigned pawn investigation), and #10 (Schedule Everything integration). Investigate evidence and refine the desired behavior before acceptance criteria.

## Findings

- RimWorld 1.7 uses Waylith and .NET 10; its migration guidance calls for Assembly-CSharp, UnityStubs and Waylith references and Harmony 3. The installed build is 1.7.5028 rev893 and SDK 10.0.405 is available. Sources: https://rimworldwiki.com/wiki/Modding_Tutorials/RimWorld_1.7_Mod_Updates and local game Version.txt.
- Harmony's Workshop wrapper and loaded assembly have distinct versions; compile against a compatible runtime and verify the actual loaded artifact and patches. Source: https://github.com/pardeike/HarmonyRimWorld/blob/master/Harmony-provenance.json.
- Local sibling LordKuper.Common has a 1.7 assembly and declares 1.7 support; availability and compatibility of the artifact actually loaded by players still require verification. Source: D:/Projects/rimworld-common/About/About.xml.
- Inventory all installed packages, analyzers, coverage and tool versions, evaluate licenses and validate the selected test runner combination. FluentAssertions 8 licensing differs from 7.x. Sources: https://fluentassertions.com/documentation/#licensing and https://www.nuget.org/packages/coverlet.collector.
- Test an isolated required-dependency profile and then available optional integrations, capturing versions and logs. 1.7 provides a mod-list argument. Source: https://rimworldwiki.com/wiki/Modding_Tutorials/RimWorld_1.7_Mod_Updates.

## Approaches

- **Installed game references**: migrate the active projects to 1.7 using local game libraries while preserving prior versioned payloads. Pros: matches the game used in validation, few additional dependencies. Cons: builds require a game installation.
- **Pinned reference package**: compile against versioned reference assemblies and validate against the installed game. Pros: reproducible build-only environments. Cons: adds a separate compile-time dependency and runtime compatibility must still be checked. Source: https://www.nuget.org/packages/Krafs.Rimworld.Ref/1.7.5028.
- **Multiple build targets**: maintain active 1.6 and 1.7 builds. Pros: old versions remain rebuildable from current source. Cons: separate dependency and test matrices; frozen shipped versions alone do not require it.
- Recommended: installed game references, preserving shipped legacy content; require a multi-target build only if current-source rebuilds for older versions are part of the desired support.
- Chosen: installed game references and preserved shipped legacy builds; user confirmed that existing builds should be retained, rather than maintaining a 1.6 build target.

## Included issue research

- #21: A day-level dedicated-worker fallback deliberately bypasses the normal allowed-worker filter. An enabled minimum-skill threshold must also cover that fallback; preserve existing behavior when disabled. Source: https://github.com/LordKuper/rimworld-workmanager/issues/21 and `Source/WorkManager/WorkPriorityUpdater.cs`.
- #14: Existing timetable-aware selection is independent of automatic schedule management but selects day-wide priorities and does not check whether pawns are currently awake. Source: https://github.com/LordKuper/rimworld-workmanager/issues/14.
- #11: The original log was retrieved during implementation; it records duplicate loaded-object and thing IDs for Tauel during save loading, plus duplicate associated objects. This is evidence of a loading problem, not proof of its cause. The linked save returns HTTP 404; the reporter also says another mod skipped the same pawn. A separate code-backed candidate can let unmanaged pawns consume dedicated slots that are never applied. Reproduce it without claiming it is the historical cause. Source: https://github.com/LordKuper/rimworld-workmanager/issues/11 and its linked Player.log.
- #10: The selector enumerates every time assignment and existing shifts persist def names. During implementation the original Workshop item 3486341728 was downloaded anonymously using Valve-signed SteamCMD to `.asd/tmp/003-steamcmd/steamapps/workshop/content/294100/3486341728`; its package id is `Mazo.Schedules`, and `Schedules.dll` SHA-256 is `0CDB5CC4E0445CCB36F4D3938A8DD62079DC0F7547618728207EC4D877A31F55`. Its metadata advertises 1.5/1.6; 1.7 behavior and the settings contract still require verification. Source: https://github.com/LordKuper/rimworld-workmanager/issues/10 and https://steamcommunity.com/sharedfiles/filedetails/changelog/3486341728.
- #10 provider contract inspection: the downloaded assembly's `MazoScheduleMod.MazoScheduleMod.Settings` is a public static field; the settings object's public `worktypeEnabled` dictionary maps def names to enabled flags, and its own selector reads that dictionary. This identifies the concrete version inspected, not a guaranteed stable API; 1.7 runtime loading and live changes still require verification.

## Issue approaches

- **Targeted current coverage**: preserve existing scheduling and adjust automatic dedicated assignment to account for awake workers at its normal update cadence; apply the optional threshold consistently, investigate #11, and verify the external settings contract for #10. Pros: bounded change. Cons: coverage changes are not immediate between updates.
- **Shift replanning**: recalculate dedicated assignments on shift or awake-state changes. Pros: potentially faster coverage. Cons: broader behavioral changes, churn, and a larger interaction test matrix.
- Recommended: targeted current coverage, with an explicit limitation if an external artifact or historical reproduction is unavailable.
- Chosen: targeted current coverage at the normal priority-update cadence, controlled by a setting that defaults to off, as explicitly requested by the user. Existing behavior remains the default.
