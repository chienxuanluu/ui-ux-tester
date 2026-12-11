# Tasks: Simulation Test Suite for Failure Modes

**Input**: Design documents from `/specs/003-simulation-test-suite/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: This feature IS a test suite — every task produces or extends tests. Where a
scenario exposes a product defect, the fix task follows the failing scenario (TDD).

**Organization**: Phases follow user-story priority from spec.md; US4 (P1) and US1 (P1)
are the MVP.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Create git branch `003-simulation-test-suite` from `002-session-output-quality`
- [X] T002 Extend `tests/fixtures/serve.ts` with backwards-compatible options per data-model.md: `gateBehavior: 'normal' | 'always-401' | 'expire-after'`, `slowDelayMs`, `unlockTtlMs`, and a `/slow` route that sleeps `slowDelayMs` then serves home.html. Defaults MUST preserve every existing fixture test's behavior (run `npm test -- tests/integration` after the change).
- [X] T003 [P] Create `tests/fixtures/site/unstable-element.html`: a target element that removes itself shortly after load (trigger for FR-005) plus a stable element carrying a known issue (sibling-evidence assertion).

---

## Phase 2: Foundational

None — each scenario file is independent; fixture extensions (Phase 1) unblock all.

---

## Phase 3: User Story 4 — Page failures & alias paths at run level (Priority: P1) 🎯 MVP

**Goal**: Alias paths yield one entry per (page, viewport) at run level; failed pages recorded once; all-fail still produces a valid report.

**Independent Test**: `tests/integration/run-level-failures.test.ts` green.

- [X] T004 [US4] Write `tests/integration/run-level-failures.test.ts` covering FR-006/FR-007/FR-008: (a) `runCommand` against fixture with pages `['/', '/home']` → `session.pages` has one entry per (id, viewport) and zero duplicate finding titles; (b) pages `['/', '/pdp']` (`/pdp` 404s) → `home` keeps full results, `pdp` recorded exactly once with failed status, `session.status === 'failed'`; (c) all pages failing → report.html and report.md exist and list each failed page once. Save each produced state path for T013.
- [X] T005 [US4] Run T004; if a scenario fails, fix the root cause in `src/cli/commands/run.ts` or `src/orchestrator/session.ts` (reuse 002's upsert/dedupe; do not duplicate logic), then re-run until green.

**Checkpoint**: US4 green — run-level dedupe/failure coherence locked in.

---

## Phase 4: User Story 1 — Password gate variants (Priority: P1)

**Goal**: Gate variants behave predictably; gate re-appearing mid-run degrades cleanly.

**Independent Test**: `tests/integration/password-gate-expiry.test.ts` green; existing gate tests untouched and green.

- [X] T006 [US1] Write `tests/integration/password-gate-expiry.test.ts` using `gateBehavior: 'expire-after'` + `unlockTtlMs`: first page succeeds after unlock; second page re-serves the gate; assert second page fails with gate-naming guidance (FR-001 edge case) and first page's results remain in state.
- [X] T007 [US1] Run T006; if the mid-run gate re-appearance hangs or silently skips, fix in `src/browser/playwright-manager.ts` (`passStorefrontPassword`/`isStorefrontPasswordGate` call sites in `gotoPage`), re-run until green.

**Checkpoint**: US1 green — all gate variants (existing 3 + expiry) covered.

---

## Phase 5: User Story 2 — Degraded design source (Priority: P2)

**Goal**: Failed/missing design source recorded truthfully; no fabricated parity findings; opt-out labeled.

**Independent Test**: `tests/integration/degraded-design-source.test.ts` green.

- [X] T008 [P] [US2] Write `tests/integration/degraded-design-source.test.ts` covering FR-002/FR-003/FR-004: (a) invalid `--figma-ref` against fixture (offline) → state's `designSource` records the attempted ref and `fallbackUsed`/failed marker, standard checks still complete, zero `perfect-pixel.*` findings; (b) malformed `--design-context` JSON file → run errors clearly (no partial state pretending success); (c) `--no-design` → completes, report labels absence of parity. Save produced states for T013.
- [X] T009 [US2] Run T008; fix root causes in `src/design/figma-adapter.ts` or `src/cli/commands/run.ts` if the state mislabels the design source (FR-002 says a failed figma ref MUST NOT become `none` silently).

**Checkpoint**: US2 green.

---

## Phase 6: User Story 3 — Evidence capture failure (Priority: P2)

**Goal**: One failed capture never drops the finding, aborts the page, or loses sibling evidence.

**Independent Test**: `tests/integration/evidence-failure.test.ts` green.

- [X] T010 [P] [US3] Write `tests/integration/evidence-failure.test.ts` using `unstable-element.html` covering FR-005/SC-003: the unstable-element finding is present with computed-style evidence plus an explicit missing-visual marker; the stable sibling finding retains its captured screenshot; page status is `completed`.
- [X] T011 [US3] Run T010; expected defect: capture failure aborts page or drops finding. Fix in `src/browser/evidence-capture.ts` (per-finding try/catch + missing-visual marker evidence entry) and/or `src/cli/commands/run.ts` evidence loop, re-run until green. Save produced state for T013.

**Checkpoint**: US3 green — constitution III enforced under failure.

---

## Phase 7: User Story 5 — Partial check-group failure (Priority: P3)

**Goal**: An erroring group appears as not-run-with-reason; other groups complete.

**Independent Test**: `tests/integration/group-failure.test.ts` green.

- [X] T012 [US5] Write `tests/integration/group-failure.test.ts` covering FR-009: inject a catalogue/rule whose check throws (harness-level, e.g. call `runPageChecks` with a stub catalogue containing a throwing rule); assert a `not_run` result exists for that check with a reason in `actual`, and typography/dom-w3c/a11y results are still produced. Save produced state for T013.
- [X] T013 [US5] Run T012; expected defect: `runPageChecks` (`src/checks/index.ts:22-70`) has no per-group try/catch. Add per-group error isolation that emits a `not_run` result with the error message as reason; re-run until green.

**Checkpoint**: US5 green.

---

## Phase 8: Polish & Cross-Cutting

- [X] T014 Write `tests/integration/state-contract.test.ts` covering FR-011/SC-002: re-validate the states saved by T004/T008/T011/T012 scenarios (shared temp-dir convention documented in data-model.md) against `validateState` from `src/report/schema.ts`; assert 100% pass.
- [X] T015 Run full `npm test` with network disabled (SC-001) — all green, no external requests.
- [X] T016 Run `npm run build` (tsc) and `graphify update .`.
- [X] T017 Commit on `003-simulation-test-suite` (tests, fixtures, spec artifacts; never output_uiux/).

---

## Dependencies & Execution Order

- T001 → T002 → T003 (fixtures) block all scenarios.
- US4 (T004–T005) and US1 (T006–T007) are P1 — do first.
- US2 (T008–T009), US3 (T010–T011), US5 (T012–T013) are independent files → can run in parallel.
- T014 depends on T004, T008, T011, T012 having saved their states.
- T015–T017 last.

### Parallel Opportunities
- T003 with T002.
- T008, T010, T012 test-writing can be written in parallel (different files).
- T009, T011, T013 fixes touch different src files (`figma-adapter/run.ts`, `evidence-capture.ts`, `checks/index.ts`).

## Implementation Strategy

MVP = T001–T005 + T006–T007 (both P1 stories): gate + run-level coherence proven locally.
Then P2 (design source, evidence) and P3 (group), then the contract sweep. Every scenario
test is written before any product fix; a scenario that passes without a fix means the
behavior already worked — record that and move on.
