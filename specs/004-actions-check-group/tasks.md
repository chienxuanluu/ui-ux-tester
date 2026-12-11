# Tasks: Actions Check Group

**Input**: Design documents from `/specs/004-actions-check-group/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/action-plan.schema.json, quickstart.md

**Tests**: TDD per constitution — scenario tests are written before the checker behavior they cover; product code is changed only to make a failing scenario pass.

**Organization**: phases follow user-story priority; US1 and US2 are both P1 and together form the MVP.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Add four rules to `standards/catalogue.yaml` (group `actions`, phase 1, method `interaction`, evidence_type `[screenshot, dom]`): `actions.trigger-missing` (major, Shopify Theme Store requirements, https://shopify.dev/docs/storefronts/themes/store/requirements), `actions.no-effect` (major, same), `actions.close-failed` (major, WCAG 2.2 2.1.1, https://www.w3.org/TR/WCAG22/#keyboard), `actions.focus-return` (minor, WCAG 2.2 2.4.3, https://www.w3.org/TR/WCAG22/#focus-order). Run `npm test -- tests/unit/catalogue.test.ts` afterwards.
- [X] T002 [P] Create `tests/fixtures/site/actions.html` (quickview modal closed by Escape with focus returning; size `<select>` whose change updates `[data-price]`; add-to-cart opening `#cart-drawer` closed by `[data-close]`; menu toggle) and `tests/fixtures/site/actions-broken.html` (trigger with no effect; drawer whose close button does nothing; quickview that does not return focus; a trigger added only after 1.5 s for the hydration case). Add `/actions` and `/actions-broken` routes to `tests/fixtures/serve.ts` preserving existing route behavior (`npm test -- tests/integration` stays green).

---

## Phase 2: Foundational

- [X] T003 [P] Write `tests/unit/action-plan.test.ts` covering the data-model validation rules: version must be 1; duplicate `id` rejected; `id` matches `^[a-z0-9][a-z0-9-]*$`; unknown keys rejected; exactly one expectation kind (`visible`/`hidden`/`text`); `select` requires `option`, forbids it for `click`, `by` only with `select`; `focusReturn: true` requires `close`; invalid `matches` regex rejected; `timeoutMs` outside 200–30000 rejected; `page` not in the configured list rejected with a message naming the entry; `normalizePath` treats `/a/` and `/a` as equal.
- [X] T004 Implement `src/config/action-plan.ts`: zod schema mirroring `contracts/action-plan.schema.json`, `parseActionPlan(raw)`, `loadActionPlan(path)`, `normalizePath`, `assertPlanPages(plan, pages)`; make T003 pass. Export the inferred types.
- [X] T005 [P] Extend the report contract additively: add optional `actionPlan: {path: string; actionCount: number}` to `session` in `specs/001-shopify-theme-ui-qa/contracts/report.schema.json` and `src/report/schema.ts`, and add `actions` to the `report.phaseCoverage.phase1` enum in both. Extend `tests/unit/report-schema.test.ts` with a state containing `actionPlan` and `phase1: [... 'actions']` that must validate. Older states without the field must still validate.

**Checkpoint**: plan parser and contract changes green before any browser work.

---

## Phase 3: User Story 1 — Verify declared theme actions (Priority: P1) 🎯

**Goal**: Declared actions run and pass on a working page with before/after evidence.

**Independent Test**: `tests/integration/actions.test.ts` happy-path cases green against `/actions`.

- [X] T006 [US1] Write the happy-path half of `tests/integration/actions.test.ts`: plan with quickview (click + visible + Escape close + focusReturn), variant select by label and by value (text expectation), add-to-cart (visible + click close), menu (click + visible + Escape); assert one pass result per action per applicable rule, `before`/`after` screenshot files exist, and the resulting state passes `validateState`.
- [X] T007 [US1] Implement `src/checks/actions.ts` and register the group in `src/checks/index.ts` (runs after a11y and after design parity; per-action try/catch → `not_run`; options gain `actions?: ActionPlan` and `pagePath?: string`). Write before/after screenshots into `opts.evidenceDir`; evidence content uses `componentKey: "action:<id>"` and `property: "actions.<rule>.<id>"`. Make T006 pass.
- [X] T008 [US1] Wire `run`: add `--actions <path>` to `src/cli/index.ts`; in `src/cli/commands/run.ts` load and validate the plan (exit 2 before browser launch on missing/malformed/unknown page), imply the `actions` group, pass `actions` + `pagePath` into `runPageChecks`, and record `session.actionPlan` plus `phase1: [... , 'actions']`.

**Checkpoint**: a tester can add action coverage with one file (SC-001).

---

## Phase 4: User Story 2 — Actionable findings (Priority: P1)

**Goal**: Every failure mode yields its own finding with reason and evidence; errors are not-run, not page failures.

**Independent Test**: failure cases of `tests/integration/actions.test.ts` green against `/actions-broken`.

- [X] T009 [US2] Extend `tests/integration/actions.test.ts` with: missing trigger, hidden trigger at mobile width, disabled trigger, click with no effect (assert elapsed ms in `actual`), close-failed (after screenshot still shows drawer), focus-return failure, hydration-delayed trigger passing after waiting, and an interaction that throws → `not_run` with the error and page status `completed`. Each finding must carry screenshot evidence and the correct checkId.
- [X] T010 [US2] Fix/extend `src/checks/actions.ts` until T009 passes, keeping the pass path from T006 intact.

**Checkpoint**: MVP complete — actions are checked and explain their failures (SC-003).

---

## Phase 5: User Story 3 — No contamination (Priority: P2)

**Goal**: A broken action never affects later actions, other groups, or screenshots.

**Independent Test**: `tests/integration/actions-restoration.test.ts` green.

- [X] T011 [US3] Write `tests/integration/actions-restoration.test.ts`: after a failing close, a subsequent action and a marker DOM check see the clean page; an action that changes the URL (select triggering `history.pushState`/navigation) is followed by a reload of the pre-action URL; the final full-page screenshot after the group contains no drawer/modal residue; when reload fails, `restoreFailed: true` is recorded in evidence.
- [X] T012 [US3] Implement restoration in `src/checks/actions.ts`: snapshot `page.url()` before each action; always reload the snapshot URL in `finally` (skip when the page is closed); swallow reload errors but annotate the result. Make T011 pass.

**Checkpoint**: zero contamination (SC-004).

---

## Phase 6: User Story 4 — Retest without false green (Priority: P3)

**Goal**: Retest re-exercises actions with the plan, or refuses clearly.

**Independent Test**: `tests/integration/actions-retest.test.ts` green.

- [X] T013 [US4] Write `tests/integration/actions-retest.test.ts`: an `actions.*` finding retested with no plan prints a plan-missing error, returns 2, and leaves status/history unchanged; with `--actions` (and with the recorded `session.actionPlan.path`) the action is re-exercised and the verdict reflects reality (still-failing → `qa_rejected`, fixed fixture → `qa_done` with evidence).
- [X] T014 [US4] Wire retest and check: `src/cli/commands/retest.ts` resolves the plan from `opts.actions` or `state.session.actionPlan.path`, refuses action findings without one, and passes `actions`/`pagePath`/`evidenceDir` into `runPageChecks`; `src/cli/commands/check.ts` gains `evidenceDir`, captures per-finding evidence, and treats `--actions` as implying the group; add the options to `src/cli/index.ts`. Make T013 pass.

**Checkpoint**: SC-005 holds.

---

## Phase 7: Polish & Cross-Cutting

- [X] T015 Run `npm test` and `npm run test:coverage`; confirm no regression (baseline: 193 tests, 72.4% statements) and all new scenarios green; run `npm run build`.
- [X] T016 Run `graphify update .`; review `git status`; commit on `004-actions-check-group` (code, fixtures, tests, spec artifacts, design doc; never `output_uiux/`).

---

## Dependencies & Execution Order

- T001/T002 → T006 (fixture + rules needed).
- T003 → T004 → T006/T007.
- T005 independent [P], but T008 depends on it.
- T007 → T008; T006/T007 → T009/T010; T007 → T011/T012; T010 + T008 → T013/T014.
- T015→T016 last.

### Parallel Opportunities

- T002 ∥ T001; T003 ∥ T005.
- After US1: T009 (test file) and T011 (separate file) can be written in parallel; T013 after T008.
- T010, T012, T014 touch different files (`checks/actions.ts`, `retest.ts`/`check.ts`).

## Implementation Strategy

MVP = US1 + US2 (both P1): working actions with actionable failures. Then US3 restoration, then US4 retest. Every phase is independently demonstrable on the fixture site; the real-store replay (quickstart exit criteria) comes after T015.