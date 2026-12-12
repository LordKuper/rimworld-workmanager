# ASD Workflow: Audit

Owner: inline orchestrator; dispatches `asd-scout` for read-only scan summaries and `asd-advisor` for an escalation consult (`agent-protocol.md` "Relay").

## Entry

```json
{"requires": ["state.json phase advanced from scope"], "ops": ["context: agent-protocol.md 'Orchestrator phase entry'; agent bundles per 'Dispatch payload'", "append friction: F-N to <sprint>/friction-log.md per sprint-lifecycle.md 'Friction log'", "timing: a dispatch op around each ## Dispatch delegation (sprint-lifecycle.md 'Operation timing')"]}
```

## Inputs

```json
["state.json frozen workflow, documents.* and mockup_format", "sprint.md", "research (sprint-lifecycle.md 'Input sources')", "touched areas: source, every docs/ document bearing on them, other documentation, stubs", "docs/architecture/subsystems.md and touched <id>.md (subsystem_decomposition enabled)", "t_audit.md"]
```

## Steps

1. Read frozen `workflow` and `documents.*`. A false audit is a mechanical skip: go to step 5, whose write carries its record.
2. Audit per `## Rules`, writing every `t_audit.md` section to `audit.md`, plus a registry proposal beside them when decomposition is enabled and the registry is absent. When `git ls-files -- <touched areas>` counts more than `.asd/runtime.js` `AUDIT_BATCH_THRESHOLD_FILES`, follow a batched-read plan: grep the touched areas first, then read only the matched sections, never whole files in bulk. A scan may be delegated to `asd-scout` (a question plus paths; read-only, returns a `path:line`-cited summary); the orchestrator reads every section a summary cites that it relies on before it decides, and every artifact stays its own.
3. Resolve product/domain ambiguity from evidence. Route authority or preference gaps through step 3c.
3a. Registry migration (decomposition enabled): request explicit user confirmation per proposed subsystem [GATE hard: new subsystem]; write the registry (with any migrated diagram) and `<id>.md` of confirmed subsystems and backfill missing `<id>.md`, before the audit gate. Then, for a redundant legacy `docs/architecture/c4/` (`project.diagram_tool` other than `likec4`), request user decision [GATE hard: migration deletion] and on approval delete it, its `.gitignore` entries and `commands.yaml` `c4-build` inline; declined keeps it. Record each decision.
3b. Per unsettled `audit.md` "Contradictions" entry — canonical vs canonical, no canonical side, or an undeliverable or conflicting criterion — request user decision before the audit gate [GATE hard: audit contradiction]; record the answer in `decisions-log.md` and in that entry. An answer changing a sprint criterion goes through `sprint-lifecycle.md` "Scope amendment" with a new id, never an in-place edit, `plan` carrying its Task.
3c. Step 3's authority- or preference-only ambiguity → request user decision, the answer recorded in `decisions-log.md`; an audit check that could not run is a failure, put to the user after an escalation consult.
4. Apply `checkpoints.md` [GATE adaptive: audit]: in adaptive mode record valid evidence and advance; otherwise present the audit and await the applicable decision. Record actor, evidence and revision.
5. [GATE hard: document skip] Apply `sprint-lifecycle.md` "Per-sprint document skip" only on user request or within step 4's pending decision. No skip prompt on adaptive/mechanical exit. One ungated exit write: append `"audit"` to `skipped_phases` if skipped, set approved document skips to false, and log each skip. On collapse (`standard` only, `sprint-lifecycle.md` "Design/design-review/design-promote collapse"), set `phase="design-promote"`, append `["design", "design-review", "design-promote"]` and add decisions-log line "design/design-review/design-promote skipped (no documents enabled)". Otherwise set `phase="audit"`. Exit per `## Exit`.

## Rules

- Scans: existing source in touched areas; existing docs in **any format/location** (MD, RST, Confluence/Notion exports, HTML, Wiki, text-extractable PDF, READMEs outside ASD layout); **every** persistent doc in `docs/` bearing on a touched area, never a sample, each listed in `audit.md` "Existing docs found". Also stubs, gaps, risks and migration needs.
- Before reporting a missing check or bound, search `tests/` for the concern's key names. In `audit.md`, cite the matching test and what it establishes, or record the searched names and the absence of a matching test. A search that cannot run follows step 3c.
- **Contradictions**: a canonical ASD document is a persistent doc at its `artifact-layout.md` path-map location, and under `self_hosting` also a `.asd/rules/` doc. Canonical beats non-canonical, no gate. A sprint criterion deliberately changing a canonical document is a planned change, not a contradiction. Canonical vs canonical, or no canonical side, is a user decision (step 3b). `audit.md` "Contradictions" records each with both sources and the winner or the user's answer.
- **Criterion check**: check every `AC-N` for deliverability as stated — the host, runtime and contract facts it relies on hold — and for consistency with every other criterion. An undeliverable or conflicting criterion is a "Contradictions" entry with no canonical side.
- Material product/domain ambiguity is identified only with evidence, each marked as resolvable from a source or settled only by authority or preference.
- Prepare, bind and check any HTML draft written here per `artifact-layout.md` "HTML shell wrapping".
- An absent optional section in `audit.md` (`t_audit.md`) means an empty finding set for that check — the check ran and found nothing — never that the check was skipped. An optional section with no findings is omitted entirely, never a placeholder row signalling "none". A check that could not run at all is a failure (step 3c), not a silently-omitted section.
- Output `audit.md` — findings (touched areas, existing docs/code, gaps, risks) plus **Documentation migration plan** listing found external docs to promote into ASD format. Where sprint scope directly overlaps found content, the orchestrator may pre-formulate reverse-engineered/migrated drafts in `<sprint>/design/` (prd.html / adr.html) — **only for documents whose frozen `documents.*` flag is enabled**; a disabled document's finding stays migration-plan text — with `provenance` + `source` frontmatter; these flow through design and design-review like any draft. Migration items not covered by drafts wait for design-promote.
- **Subsystem registry** (decomposition enabled; `artifact-layout.md` "Subsystem registry"): read `docs/architecture/subsystems.md` and each touched subsystem's `<id>.md` to locate the code in scope. When the registry is absent, propose it — per subsystem: id, purpose, key paths — from an existing C4 registry under `docs/architecture/c4/` (likec4 model or mermaid `subsystems.yaml`), else from code, and write the registry and the `<id>.md` of each subsystem only once confirmed (step 3a). Migrating from a mermaid `subsystems.yaml` with `project.diagram_tool: mermaid`, that write also carries its diagram — the confirmed subsystems and their relations — into the registry's `## Diagram` (`t_subsystems.md`). A registered subsystem without its `<id>.md` gets it backfilled, no gate (nothing is added).

## Dispatch

```json
[{"agent": "asd-scout", "when": "a touched-area scan, step 2", "payload": ["inputs.context", "question and paths"], "signals": ["COMPLETED", "ABORT"]}, {"agent": "asd-advisor", "when": "escalation consult before a user escalation (agent-protocol.md 'Relay')", "payload": ["turn_budget", "inputs.context", "question, options, context paths"], "signals": []}]
```

## Exit

```json
{"writes": ["<sprint>/audit.md", "state.json (step 5 write)", "decisions-log.md", "registry and <id>.md (step 3a)"], "next": [{"if": "design-block collapse", "next": "plan"}, {"if": "lite", "next": "plan"}, {"if": "otherwise", "next": "design"}]}
```

## Return

```
PHASE: audit | SPRINT: <NNN-slug> | STATUS: <complete|blocked|aborted> | NEXT: <design | plan>
```

## References

- `.asd/rules/checkpoints.md`
- `.asd/rules/sprint-lifecycle.md`
- `t_audit.md`
