# Data Model — Simulation Test Suite

No product entities change. Test-only structures:

## Fixture server extension (`tests/fixtures/serve.ts`)

**New options** (backwards-compatible defaults preserve existing tests):

| Option | Type | Purpose |
|---|---|---|
| `gateBehavior` | `'normal' \| 'always-401' \| 'expire-after'` | Controls gate variant; default `normal` |
| `slowDelayMs` | `number` | Delay on new `/slow` route for timeout scenarios |
| `unlockTtlMs` | `number` | With `expire-after`: cookie expires after N ms so a later page re-gates |

**New route**: `/slow` — sleeps `slowDelayMs` then serves home.html.

## Fixture pages (`tests/fixtures/site/`)

- `unstable-element.html` (new) — contains a target element that removes itself shortly after load (for FR-005 evidence-capture failure). Must also contain a stable element with a known issue so sibling-evidence retention is assertable.

## Test scenario matrix (maps to requirements)

| Scenario file | Covers | Asserts |
|---|---|---|
| `degraded-design-source.test.ts` | FR-002, FR-003, FR-004 | invalid figma ref recorded in state with fallback flag; malformed design-context errors; `--no-design` labels absence of parity |
| `evidence-failure.test.ts` | FR-005, SC-003 | finding survives with missing-visual marker; sibling findings keep screenshots |
| `run-level-failures.test.ts` | FR-006, FR-007, FR-008, SC-004 | alias paths → 1 entry/page+viewport, no dup findings; timeout page recorded once; all-fail report valid |
| `group-failure.test.ts` | FR-009 | failing group appears as not_run with reason; other groups complete |
| `state-contract.test.ts` | FR-011, SC-002 | every degraded state validates against `validateState` |
| `password-gate-expiry.test.ts` | edge: gate re-appears | later page fails with gate guidance; earlier results preserved |

## Invariants asserted by the suite

1. `session.pages` has ≤1 entry per `(id, viewport.name)` (extends 002 invariant to run level).
2. Every `Finding` in a degraded state has either visual evidence or an explicit missing-visual marker (never silently bare).
3. `session.status === 'failed'` iff at least one page failed.
4. `validateState(state)` passes for every produced state (FR-011).
5. No network calls leave localhost (enforced by fixture-only URLs; optionally assert no external requests in one test).
