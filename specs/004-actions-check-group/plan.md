# Implementation Plan: Actions Check Group

**Branch**: `004-actions-check-group` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-actions-check-group/spec.md`

## Summary

Add an `actions` check group driven by a tester-supplied JSON action plan (`--actions`).
Each declared action (quickview, variant change, add-to-cart/cart drawer, menu) is exercised
on its page: resolve trigger → interact (click/select) → observe expectation → optional
close → optional focus-return. Results map to four catalogue rules
(`actions.trigger-missing`, `actions.no-effect`, `actions.close-failed`,
`actions.focus-return`) with before/after screenshots. The page is always reloaded to its
pre-action URL afterwards, so other groups, evidence capture and later actions see a clean
page. `run`, `check` and `retest` accept the plan; the session records its path and action
count; retest refuses action findings when no plan is available instead of reporting a
false pass.

## Technical Context

**Language/Version**: TypeScript 5.x on Node 22, ESM

**Primary Dependencies**: Playwright (chromium), zod, yaml; existing evidence helpers

**Storage**: JSON files under `output_uiux/sessions/<id>/` (state.json, evidence/)

**Testing**: Vitest (unit + integration), existing local fixture HTTP server

**Target Platform**: Claude Code plugin / CLI (`uiux-test`), macOS/Linux dev machines

**Project Type**: single project (CLI + checks library)

**Performance Goals**: each action bounded by its `timeoutMs` (default 3000 ms); one page
navigation per action is acceptable; no regression in full-suite runtime beyond ~10 s

**Constraints**: offline fixtures only; report/state contract changes are additive only;
actions run after all other groups; evidence screenshots must not be polluted by leftovers

**Scale/Scope**: plans of up to ~20 actions across pages; 4 new catalogue rules; 1 new
checker module; CLI wiring in 3 commands; 2 fixture pages; ~10 test files touched

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
|---|---|---|
| I. Named standards | Each of the 4 rules cites a named standard (Shopify Theme Store requirements, WCAG 2.2 2.1.1 / 2.4.3) with URL in the catalogue | PASS |
| II. Design parity honesty | Actions do not fabricate design values; no Figma involvement; plan is explicit tester input | PASS |
| III. Evidence & honesty | Every finding carries before/after screenshots, observed state, expected vs actual; missing trigger is a fail, never a pass; throwing interaction is `not_run`, not a guessed bug | PASS |
| IV. Living report & retest | Findings get stable IDs from the existing fingerprint scheme; retest re-runs the action or refuses; no false `qa_done` | PASS |
| V. Browser model | Automated interaction uses Playwright, consistent with the constitution's split (built-in browser is for exploration) | PASS |

No violations; Complexity Tracking not needed.

## Project Structure

### Documentation (this feature)

```text
specs/004-actions-check-group/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── action-plan.schema.json
└── tasks.md              # /speckit-tasks output
```

### Source Code (repository root)

```text
src/
├── checks/
│   ├── actions.ts            # new checker (plan execution, restoration)
│   └── index.ts              # register group, run last
├── config/
│   ├── action-plan.ts        # new: zod schema + loader + page matching
│   └── session-config.ts     # actions path option
├── browser/
│   └── evidence-capture.ts   # reused for finding evidence
├── report/
│   └── schema.ts             # additive session.actionPlan field
└── cli/
    ├── index.ts              # --actions on run/check/retest
    └── commands/
        ├── run.ts            # load plan, enable group, record metadata
        ├── check.ts          # evidenceDir + per-finding capture + group implication
        └── retest.ts         # plan lookup/override, refuse without plan

standards/
└── catalogue.yaml            # 4 new actions rules

tests/
├── fixtures/
│   ├── serve.ts              # /actions and /actions-broken routes
│   └── site/
│       ├── actions.html
│       └── actions-broken.html
├── unit/
│   └── action-plan.test.ts
└── integration/
    ├── actions.test.ts
    ├── actions-retest.test.ts
    └── actions-restoration.test.ts
```

**Structure Decision**: single-project layout already used by the repo; the checker follows
the existing `check<Group>(page, pageId, catalogue, opts)` signature and the plan parser
lives beside `session-config.ts`, matching the existing config style.

## Complexity Tracking

Not applicable — no constitution violations.