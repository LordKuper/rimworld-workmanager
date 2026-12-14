[REVIEW-impl-combined]: CONCERNS

# Review — combined

- **Phase**: impl-review
- **Iteration**: wave-1/iter-02

## Findings

| # | Severity | Location | Description | Suggested fix |
|---|---|---|---|---|
| 1 | medium | .asd/sprints/004-work-tab-pawns/test-plan.md:65 (AC-1, AC-5) | The work row is marked `pass` while the trace at line 55 still says live quest row, control and write observations are open in both providers. The schedule result explicitly leaves the individual categories and switches unenumerated. The matrix omits the actual game build and provider version required by the plan. A reader cannot tell which observations were confirmed for each configuration or which remain limited to the trace or the aggregate report. | Record RimWorld 1.7.5028 rev893 and Work Tab 5.1.1kx (`mbesh.WorkTab`), verified from the isolated launch and installed mod metadata. Keep the specific user-confirmed cases, label aggregate results as such, and identify any provider-specific or schedule subcases for which the recorded confirmations give no detail. Update the stale statement at line 55 to match those limits. |

## Coverage

Reviewed four manifest files. The [manifest](combined.manifest.json) defines the scope. The renamed schedule test remains in the impacted run. The amended priority test distinguishes editable and disabled cells, and the targeted mutation failed on the disabled-cell assertion. The recorded impacted run passed all 83 tests. The newly recorded guest, filter, held-pawn and cross-map confirmations match the decisions log.

```json
{"manifest_digest":"045defb78af8b361d9fe385ccd0026b4848d200482064f997dba4e92237e0835","findings":["1"],"files":[
{"i":"Source/WorkManager.Tests/ScheduleEligibilityTests.cs","s":"checked"},
{"i":"Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs","s":"checked"},
{"i":".asd/sprints/004-work-tab-pawns/test-plan.md","s":"checked"},
{"i":".asd/sprints/004-work-tab-pawns/test-plan.entry-01.md","s":"checked"}
],"rules":[
{"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
{"i":"Bugs [impl-review]","s":"pass"},
{"i":"Security [impl-review]","s":"pass"},
{"i":"Contracts and compatibility [impl-review]","s":"pass"},
{"i":"Best practices [impl-review]","s":"pass"},
{"i":"AC → code trace [impl-review]","s":"pass"},
{"i":"AC → check coverage [impl-review]","s":"finding","f":"1"},
{"i":"Test check-ladder adequacy [impl-review]","s":"pass"},
{"i":"Test removal validity [impl-review]","s":"pass"},
{"i":"No-test decision honesty [impl-review]","s":"pass"},
{"i":"Fail-first regression proof [impl-review]","s":"pass"},
{"i":"Test meaningfulness and determinism [impl-review]","s":"pass"},
{"i":"Test edge cases [impl-review]","s":"pass"},
{"i":"Manual verification necessity [impl-review]","s":"finding","f":"1"},
{"i":"SSoT [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Template adherence [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Framework mode [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Custom rules consistency [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"UI conformance [design-review — `n/a: outside phase gate` without a UX spec, design-system draft or mockup in scope; impl-review — conditional on a UI surface in scope]","s":"n/a","p":"no UI surface in scope"},
{"i":"Over-engineering checklist [design-review, impl-review] — critical, undroppable","s":"pass"},
{"i":"Structure / cohesion checklist [design-review, impl-review] — critical, undroppable","s":"pass"},
{"i":"Complexity-vs-value tradeoff [design-review, impl-review]","s":"pass"},
{"i":"Duplication and reuse [design-review, impl-review]","s":"pass"},
{"i":"Documentation economy [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Runtime token cost [design-review, impl-review]","s":"pass"},
{"i":"Change-size proportionality [design-review, impl-review]","s":"pass"},
{"i":"Test-suite cost and check-ladder cost [impl-review]","s":"pass"},
{"i":"Perf budget compliance [impl-review]","s":"n/a","p":"no budgets defined"},
{"i":"Perf anti-patterns [impl-review]","s":"pass"},
{"i":"Algorithmic complexity [impl-review]","s":"pass"},
{"i":"Regression detection [impl-review]","s":"pass"},
{"i":"Hot path identification [impl-review]","s":"pass"},
{"i":"Overall quality","s":"pass"},
{"i":".asd/project/custom-common-rules.md","s":"pass"},
{"i":".asd/project/custom-coding-rules.md","s":"pass"}
],"sections":[
{"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
{"i":"Bugs [impl-review]","s":"reviewed"},
{"i":"Security [impl-review]","s":"reviewed"},
{"i":"Contracts and compatibility [impl-review]","s":"reviewed"},
{"i":"Best practices [impl-review]","s":"reviewed"},
{"i":"AC → code trace [impl-review]","s":"reviewed"},
{"i":"AC → check coverage [impl-review]","s":"reviewed"},
{"i":"Test check-ladder adequacy [impl-review]","s":"reviewed"},
{"i":"Test removal validity [impl-review]","s":"reviewed"},
{"i":"No-test decision honesty [impl-review]","s":"reviewed"},
{"i":"Fail-first regression proof [impl-review]","s":"reviewed"},
{"i":"Test meaningfulness and determinism [impl-review]","s":"reviewed"},
{"i":"Test edge cases [impl-review]","s":"reviewed"},
{"i":"Manual verification necessity [impl-review]","s":"reviewed"},
{"i":"SSoT [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Template adherence [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"HTML shell wrapping [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Provenance [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Traceability [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Persistent actuality [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"In-code doc comments [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Stub resolution [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Framework mode [impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Custom rules consistency [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"UI conformance [design-review — `n/a: outside phase gate` without a UX spec, design-system draft or mockup in scope; impl-review — conditional on a UI surface in scope]","s":"n/a","p":"no UI surface in scope"},
{"i":"Over-engineering checklist [design-review, impl-review] — critical, undroppable","s":"reviewed"},
{"i":"Structure / cohesion checklist [design-review, impl-review] — critical, undroppable","s":"reviewed"},
{"i":"Complexity-vs-value tradeoff [design-review, impl-review]","s":"reviewed"},
{"i":"Duplication and reuse [design-review, impl-review]","s":"reviewed"},
{"i":"Documentation economy [design-review, impl-review]","s":"n/a","p":"no documentation file in scope"},
{"i":"Runtime token cost [design-review, impl-review]","s":"reviewed"},
{"i":"Change-size proportionality [design-review, impl-review]","s":"reviewed"},
{"i":"Test-suite cost and check-ladder cost [impl-review]","s":"reviewed"},
{"i":"Perf budget compliance [impl-review]","s":"n/a","p":"no budgets defined"},
{"i":"Perf anti-patterns [impl-review]","s":"reviewed"},
{"i":"Algorithmic complexity [impl-review]","s":"reviewed"},
{"i":"Regression detection [impl-review]","s":"reviewed"},
{"i":"Hot path identification [impl-review]","s":"reviewed"},
{"i":"Overall quality","s":"reviewed"}
]}
```

## Verdict

CONCERNS: 1

## Next action

Correct the manual-verification record using the available evidence.

## Escalations

None.
