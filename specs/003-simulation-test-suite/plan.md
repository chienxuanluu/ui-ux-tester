# Implementation Plan: Simulation Test Suite for Failure Modes

**Branch**: `003-simulation-test-suite` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-simulation-test-suite/spec.md`

## Summary

Close the simulation gaps before the first real Shopify-preview run: end-to-end
integration tests on the existing local fixture server covering password-gate
variants (already partly covered — extend only the gaps), missing/failed design
source, per-finding evidence-capture failure, page failure + alias paths at run
level, partial check-group failure, and contract-validity of every degraded
session produced. The suite must pass with no external network access.

## Technical Context

**Language/Version**: TypeScript (ESM, Node 22)

**Primary Dependencies**: Vitest, Playwright (chromium), existing fixture server (`tests/fixtures/serve.ts`)

**Storage**: Session state JSON (temp dirs per test)

**Testing**: Vitest — this feature *is* tests: new integration files under `tests/integration/`

**Target Platform**: macOS / Node 22

**Project Type**: CLI/plugin (Node)

**Performance Goals**: Suite runtime stays within the current integration suite's scale (~1–2 min); parallelism via Vitest workers.

**Constraints**: No external network (SC-001); every produced state must validate against `src/report/schema.ts` (FR-011). No new mocking frameworks.

**Scale/Scope**: ~5 new/extended integration test files, 1 fixture page, small fixture-server extensions (configurable gate behavior, slow endpoint). Product code changes only where tests expose real defects (expected: a few).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
|---|---|
| I. Standards mapping | OK — tests assert findings map to catalogue/refs; no new subjective criteria |
| II. Parity, no fabrication | OK — US2 scenarios assert no parity findings fabricated when design source fails |
| III. Evidence & honesty | Core of the suite: FR-005 enforces missing-visual marker instead of dropped/`UNKNOWN` findings |
| IV. Living report/retest | OK — FR-011 asserts schema-valid state so retest tooling keeps working under degradation |
| Dev process gates | Spec approved via speckit flow; TDD here means: scenario test written first, product fix only if scenario exposes a defect |

No violations.

**Post-design re-check**: design adds no new entities, no schema changes; new fixtures are test-only. Still no violations.

## Project Structure

### Documentation (this feature)

```text
specs/003-simulation-test-suite/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── tasks.md             # (/speckit-tasks output)
```

### Source Code (repository root)

```text
tests/
├── fixtures/
│   ├── serve.ts                 # extend: configurable gate, slow/timeout endpoint, gate-on-demand cookie
│   └── site/
│       ├── unstable-element.html  # new: element detaches on screenshot attempt
│       └── password.html          # existing (reused)
└── integration/
    ├── degraded-design-source.test.ts   # new: US2 scenarios (FR-002/003/004)
    ├── evidence-failure.test.ts         # new: US3 scenarios (FR-005)
    ├── run-level-failures.test.ts      # new: US4 e2e — alias paths + page failure via runCommand or runner-level harness (FR-006/007/008)
    ├── group-failure.test.ts           # new: US5 scenario (FR-009)
    ├── state-contract.test.ts          # new: FR-011 — every degraded scenario state validates against report schema
    └── password-gate*.test.ts          # existing — extend only for gate cookie expiry mid-run edge case

src/                                    # touched only if a scenario exposes a real defect; each fix follows TDD (failing scenario → fix → green)
```

**Structure Decision**: all new files under `tests/`; fixture server extended in place; product code changes minimal and defect-driven.

## Complexity Tracking

No constitution violations to justify.
