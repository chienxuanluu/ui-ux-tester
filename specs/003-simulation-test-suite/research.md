# Research — Simulation Test Suite

Phase 0 findings. All decisions verified against existing code.

## R1: What the existing suite already covers (do not duplicate)

**Decision**: Extend only gaps; reference existing tests for covered variants.

**Rationale**: Inventory (verified):
- `tests/integration/password-gate.test.ts` — correct password fills gate; wrong password gives actionable guidance; no password gives actionable guidance.
- `tests/integration/password-gate-root.test.ts` — 401 gate at unexpected path is detected and filled.
- `tests/integration/fallbacks.test.ts` — Figma fallback doesn't block; missing theme.toml errors clearly; browser fallbacks.
- `tests/integration/evidence-capture.test.ts` — happy-path element crop + context shot.
- `tests/integration/us1-fixture.test.ts`, `us2-design-parity.test.ts`, `us3-retest.test.ts`, `us4-parallel.test.ts` — happy paths incl. failing `/pdp` 404 page (partial failure at the runner level already partly covered).
- `tests/unit/cli-design-gate.test.ts` — missing design source refuses with exit 2 (FR-003 covered at unit level).

**Gaps to build**: run-level alias-path e2e (FR-007), evidence-capture failure (FR-005), gate re-appearing mid-run (edge), design-source failure recorded in state (FR-002 at state level), malformed design-context file (edge), group failure visibility (FR-009), all-pages-fail report (FR-008), state-contract sweep (FR-011).

**Alternatives considered**: rewrite password tests — rejected, they pass and cover the variants.

## R2: How to simulate each failure without new infrastructure

**Decision**: Fixture server extensions + scripted pages only.

**Rationale**:
- Slow endpoint: add `/slow` route with configurable delay → navigation-timeout scenario via small `timeoutMs`.
- Detaching element: a fixture page whose target element removes itself on `requestAnimationFrame`/interaction before screenshot — `captureFindingEvidence` (`src/browser/evidence-capture.ts:38`) already try/catches per finding? Verify in implementation; if capture aborts the page today, that's a real defect the scenario will expose (expected outcome per FR-005).
- Group failure: inject a catalogue with a rule whose check function throws — `runPageChecks` currently has no per-group try/catch; scenario likely exposes a defect (fix = catch per group, emit not_run-with-reason result; constitution III requires the reason visible).
- Gate re-appearing mid-run: fixture sets a short-lived unlock cookie so a later page re-serves the gate.
- Design-source failure: invalid `--figma-ref` against fixture (no network) exercises `loadFigmaDesign` fallback path; malformed `--design-context` file exercises JSON parse error path.

**Alternatives considered**: Playwright route interception instead of server changes — partially used, but server-side state (cookie expiry) is simpler with fixture server flags.

## R3: Run-level scenarios — unit harness vs full runCommand

**Decision**: Use the real `runCommand` (dist) against the fixture server for FR-006/007/008; fall back to the runner harness (`mapWithConcurrency` + `addPageResult`, as `us4-parallel.test.ts` does) only if runCommand requires Shopify-specific setup.

**Rationale**: FR-007 is explicitly "end-to-end regression of feature 002 at run level". `runCommand` accepts `--preview-url` (works with fixture) and `--no-design`; output dir is configurable (`opts.outputDir`). us4-parallel already demonstrates the harness pattern; runCommand exercises the full path incl. task dedupe + report rendering + state save.

**Alternatives considered**: only unit tests — rejected; spec demands run-level coverage.

## R4: State-contract sweep (FR-011)

**Decision**: One dedicated test iterates degraded scenarios (or imports the states they produce via a shared temp-dir convention) and validates each against `validateState` from `src/report/schema.ts`.

**Rationale**: `src/report/schema.ts` exports `validateState` (stateSchema at L78, validateState at L118) — exact tool for FR-011. To avoid brittle coupling, each degraded-scenario test saves its state under a known temp path and the sweep test re-validates; alternatively the sweep re-runs compact variants. Choose shared temp path in implementation.

**Alternatives considered**: validating inside each test — duplicate assertions everywhere; a single sweep keeps it explicit and cheap.
