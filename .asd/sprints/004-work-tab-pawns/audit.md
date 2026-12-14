---
responsibility:
  owns: brownfield findings for sprint scope
  excludes: requirements, decisions, plan and code
  delegates_to: sprint.md, plan.md, docs/
---

# Audit

## Scope reference

[sprint.md](./sprint.md); [research.md](./research.md).

## Touched areas

- `Source/WorkManager/WorkPriorityUpdater.cs`, `ScheduleUpdater.cs` and pawn column workers: selection, assignment and per-pawn controls.
- `Source/WorkManager/Compatibility/WorkTab.cs` and related patches: supported provider behavior.
- `Source/WorkManager.Tests/`: assignment and integration regression coverage; `docs/`: product and dependency contracts.

## Existing docs found

- `docs/product/concept.html`: continuously managed work and optional schedules, per-pawn opt-outs, exclusion of mechanoids, animals, prisoners and pawns that never work; delegates priority APIs to work-tab mods.
- `docs/product/requirements.html`: existing need restrictions and their precedence must remain effective during assignment.
- `docs/architecture/stack.html`: RimWorld 1.7 and Common dependencies and supported provider constraints.
- `docs/architecture/tech-reference/RimWorld-1.7.5028.md`: external game assembly and runtime version verification.
- `docs/architecture/tech-reference/WorkTab-5.1.1kx.md`: supported provider methods, package and API limitations.
- `docs/architecture/tech-reference/PriorityMaster-1.7.md` and `ScheduleEverything-2025-06-27.md`: priority backend and schedule-provider constraints.
- `README.md`: mod automates priorities and optionally daily schedules.

## Existing implementation found

- Priority `UpdateCache` enumerates spawned player-faction pawns with `EverWork`, skills and non-mech race (`WorkPriorityUpdater.cs:993-1009`), then refreshes its per-pawn cache and capable set.
- `ScheduleUpdater.cs:238-261` independently requires a spawned player-faction pawn with story, timetable, skills and non-mech race; colony counts are computed before schedule opt-outs.
- `PawnColumnWorkers/AutoWorkPriorities.cs:21-30` guards dead pawns and `EverWork`, while `AutoWorkSchedule.cs:21-34` guards death and global availability; these guards are not the updater selection predicates.
- Decompilation of the installed `D:/Games/Steam/steamapps/common/RimWorld/Assembly-CSharp.dll` shows vanilla `MainTabWindow_Work.Pawns` selects `MainTabWindow_PawnTable.Pawns` except babies; the base uses current-map `FreeColonists`. `MapPawns.FreeHumanlikesOfFaction` draws from `AllPawns`, so spawned-only updater selection can omit a displayed held pawn. Game version and actual editability in each held state still require runtime confirmation.
- `WorkPriorityUpdaterTests.cs:517-551` injects pawn caches; its assignment tests exercise eligibility and existing need/schedule logic without the actual map-selection path. Searches for `FreeColonists`, `MapPawns`, `AllPawnsSpawned`, `ScheduleUpdater`, `AutoWorkPriorities` and `AutoWorkSchedule` in `Source/WorkManager.Tests` found no matching selection or column tests. `ScheduleEverythingTests.cs` exercises provider visibility, not pawn selection.

## Gaps

- Establish the actual Work Tab provider row population and native editable states, and classify visible, managed, available and opted-out pawns separately. A difference in selection alone does not establish that a held pawn should count toward staffing.
- Verify and reconcile controls and updater coverage for confirmed editable cases without violating the product's non-working-pawn exclusions or needs rules.
- Add behavior-focused coverage for population, capabilities, map and lifecycle transitions, opt-outs and staffing where practical; runtime checks remain necessary for game and provider behavior.

## Risks

- A broadened candidate list can count unavailable pawns or mutate a pawn whose game state does not permit it; verify native behavior and separate availability from visibility.
- Third-party providers can alter rows and priority APIs; validate the installed supported integration and retain the existing provider limits.
- The configured default game path is absent, but the game exists at `D:/Games/Steam/steamapps/common/RimWorld`; set `RIMWORLD_DIR` for build and runtime checks. User-facing in-game verification may still be necessary.

## Documentation migration plan

The current persistent concept, requirements, stack and provider references already occupy their intended homes; no external documentation migration is identified. Update relevant existing documentation during promotion if verified behavior changes.
