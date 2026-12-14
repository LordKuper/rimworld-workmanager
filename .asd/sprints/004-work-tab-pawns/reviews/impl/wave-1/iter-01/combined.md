[REVIEW-impl-combined]: CONCERNS

# Review — combined

- **Phase**: impl-review
- **Iteration**: wave-1/iter-01

## Findings

| # | Severity | Location | Description | Suggested fix |
|---|---|---|---|---|
| 1 | high | .asd/sprints/004-work-tab-pawns/test-plan.md:71 (AC-1, AC-2, AC-3, AC-4, AC-5) | The three `pass` results leave the required runtime matrix incomplete. The user confirmed both launches, schedule behavior, held and released pawns with retained preferences, and work on another map. The record leaves provider-specific pawn categories and filters, held-pawn staffing and shift thresholds, and off-map write prevention unverified. The assembly trace explains guest classification. The two added tests and existing injected-cache staffing tests cannot establish the remaining live observations. | Preserve the confirmed results, mark unresolved cases individually, and complete the existing matrix with the observed game and provider versions. Use the existing manual rows for live-only behavior. |
| 2 | medium | Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:351 (AC-2) | The new test only calls the whole-row predicate. A regression that always accepts a specific work type would make disabled cells respond to middle-click while the test stays green. The existing provider-limit and injected-cache tests do not exercise this branch either. | Extend the existing fixture with one editable and one disabled work type. Assert that the row is eligible and the two cells produce different eligibility results. Record a targeted fail-first mutation of the specific-work-type branch. |
| 3 | low | Source/WorkManager.Tests/ScheduleEligibilityTests.cs:11 and Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs:338 | Both new method names contain sprint acceptance IDs. The project rule on self-contained code forbids acceptance references in source and tests, and `code-style.md` §8 permits an ID in a test file name or path. The suffixed IDs couple permanent regression tests to one sprint's numbering. | Remove the ID suffixes from the method names. Keep the mapping in the test plan and preserve the original runner names in the historical mutation proof. |

## Coverage

Reviewed 10 manifest files. The manifest is [combined.manifest.json](combined.manifest.json).

```json
{"manifest_digest":"b40a9a3dca0fad0a99e2609ab8e4a99b9a70ae2b8fa9c219d68cdace4c1335f3","findings":["1","2","3"],
"files":[
{"i":"Source/WorkManager.Tests/ScheduleEligibilityTests.cs","s":"checked"},
{"i":"Source/WorkManager.Tests/WorkPriorityUpdaterTests.cs","s":"checked"},
{"i":"Source/WorkManager/Helpers/WorkTypePriorityHelper.cs","s":"checked"},
{"i":"Source/WorkManager/Patches/WidgetsWorkPatch.cs","s":"checked"},
{"i":"Source/WorkManager/Patches/WorkTabPatch.cs","s":"checked"},
{"i":"Source/WorkManager/PawnColumnWorkers/AutoWorkPriorities.cs","s":"checked"},
{"i":"Source/WorkManager/PawnColumnWorkers/AutoWorkSchedule.cs","s":"checked"},
{"i":"Source/WorkManager/ScheduleUpdater.cs","s":"checked"},
{"i":"Source/WorkManager/WorkPriorityUpdater.cs","s":"checked"},
{"i":".asd/sprints/004-work-tab-pawns/test-plan.md","s":"checked"}
],
"rules":[
{"i":"Draft correctness: AC completeness, contract soundness, ADR decision soundness [design-review]","s":"n/a","p":"outside phase gate"},
{"i":"Bugs [impl-review]","s":"pass"},
{"i":"Security [impl-review]","s":"pass"},
{"i":"Contracts and compatibility [impl-review]","s":"pass"},
{"i":"Best practices [impl-review]","s":"pass"},
{"i":"AC → code trace [impl-review]","s":"pass"},
{"i":"AC → check coverage [impl-review]","s":"finding","f":"1"},
{"i":"Test check-ladder adequacy [impl-review]","s":"finding","f":"2"},
{"i":"Test removal validity [impl-review]","s":"pass"},
{"i":"No-test decision honesty [impl-review]","s":"pass"},
{"i":"Fail-first regression proof [impl-review]","s":"pass"},
{"i":"Test meaningfulness and determinism [impl-review]","s":"pass"},
{"i":"Test edge cases [impl-review]","s":"finding","f":"2"},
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
{"i":".asd/project/custom-coding-rules.md","s":"finding","f":"3"}
],
"sections":[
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

CONCERNS: 3

## Next action

Complete the outstanding verification in the existing test plan and update the focused tests.

## Escalations

None.
