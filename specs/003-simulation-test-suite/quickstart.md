# Quickstart — Simulation Test Suite

## Prerequisites

- Node 22, `npm ci` done, Playwright Chromium installed (`npx playwright install chromium`).
- No network access needed — every scenario runs against the local fixture server.

## Run the simulation suite

```
npm test -- tests/integration
```

Expected: all integration tests green, including the six new scenario files listed in
`data-model.md` § Test scenario matrix.

## Run a single scenario

```
npm test -- tests/integration/run-level-failures.test.ts
npm test -- tests/integration/evidence-failure.test.ts
npm test -- tests/integration/degraded-design-source.test.ts
npm test -- tests/integration/group-failure.test.ts
npm test -- tests/integration/state-contract.test.ts
npm test -- tests/integration/password-gate-expiry.test.ts
```

## Network-isolation check

```
npm test -- tests/integration   # with wifi off / no proxy
```

Must pass identically — proves SC-001.

## Exit criteria before the real-store replay (SC-005)

1. Full suite green with network disabled.
2. Every degraded state in `state-contract.test.ts` validates (`validateState`).
3. Evidence-failure test shows the affected finding with a missing-visual marker and
   siblings with screenshots.
4. Alias-path test shows one entry per (page, viewport) and zero duplicate finding titles.

Then proceed to the Monarc T018 replay from feature 002's quickstart.
