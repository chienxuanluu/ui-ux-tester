# Validation Results — 001-shopify-theme-ui-qa

**Date**: 2026-12-09
**Command**: `npm run build && npm test && npm run lint`

## Build / Lint / Tests

- TypeScript build: **PASS** (`tsc -p tsconfig.json`, no errors)
- ESLint: **PASS** (0 errors, 0 warnings)
- Vitest: **12 files / 36 tests PASS**

| Suite | Tests | Result |
|---|---|---|
| unit/report-schema | 5 | PASS |
| unit/catalogue | 4 | PASS |
| unit/figma-adapter | 4 | PASS |
| unit/state-machine | 4 | PASS |
| unit/retest-matching | 3 | PASS |
| unit/concurrency | 3 | PASS |
| unit/no-secrets | 1 | PASS |
| integration/us1-fixture | 3 | PASS |
| integration/us2-design-parity | 1 | PASS |
| integration/us3-retest | 2 | PASS |
| integration/us4-parallel | 1 | PASS |
| integration/fallbacks | 5 | PASS |

## Quickstart scenario coverage

- **Scenario 1 (fixture QA)**: `us1-fixture` detects typography/spacing/DOM/a11y findings with evidence + standardRef; clean collection page yields no false positives; state validates against `contracts/report.schema.json`.
- **Scenario 2 (real Shopify preview)**: CLI `run --environment` implemented via `shopify theme dev`; not executed here (requires store auth). Fixture HTTP path exercised.
- **Scenario 3 (retest loop)**: `us3-retest` verifies `qa_done` for fixed page and `qa_rejected` (with reason/evidence) for still-broken page; history append-only; share prints local path only.
- **Scenario 4 (Figma fallback)**: `figma-adapter` + `us2-design-parity` verify fallback `NEEDS_REVIEW`, no fabricated values, design expected vs actual.
- **Scenario 5 (browser fallback)**: `fallbacks` verifies Playwright automation, Claude in Chrome read-only fallback, stop when none available.
- **Parallel / timing (SC-005)**: `us4-parallel` runs 3 pages (pdp 404 isolated), merges distinct findings, asserts parallel duration ≤ 150% single-page baseline + overhead.
- **SC-001 timing (3 pages ≤ 30min)**: fixture run completes in seconds; real-store timing to be recorded during actual theme QA.

## Invariants verified

- `output_uiux/` gitignored; test session artifacts not committed.
- No password/token in output (no-secrets test; `redactEnvironment`).
- Every finding has ≥1 evidence and standardRef (schema + checks).
- Only runner finalizes QA verdicts; `location_changed` requires `--confirm`.
- Phase 2 groups reported `not_run`.

## Pending / manual

- Real Shopify store preview run (requires `shopify.theme.toml` + auth).
- Graphify graph build (`graphify-out/`) — see implementation notes.