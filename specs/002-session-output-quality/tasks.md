# Tasks: Session Output Quality — Dedupe, Spelling Accuracy, Severity Calibration

**Input**: Design documents from `/specs/002-session-output-quality/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md

**Tests**: TDD required by constitution — every implementation task is preceded by a failing test task.

**Organization**: Tasks grouped by user story; each story is an independently testable increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: US1 (dedupe), US2 (spelling), US3 (severity)

---

## Phase 1: Setup

**Purpose**: No new infrastructure — existing TS/ESM project, Vitest, all deps present.

- [x] T001 Create git branch `002-session-output-quality` from main (repo is clean per git status)

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: None — the three stories touch disjoint code paths and need no shared foundation. Skip to user stories.

---

## Phase 3: User Story 1 — One entry per page & viewport (Priority: P1) 🎯 MVP

**Goal**: Session state contains exactly one `Page` entry per (id, viewport.name); findings never duplicated by alias paths.

**Independent Test**: Unit tests in `tests/unit/session.test.ts` + replay a run with pages `['/', '/home']` and inspect `state.json` (quickstart.md §2).

### Tests (write FIRST, must FAIL)

- [x] T002 [P] [US1] Failing unit tests in `tests/unit/session.test.ts` for `addPageResult` upsert: given a state already containing page `home`@desktop, adding another `home`@desktop result replaces the entry (no duplicate, findings merged, `updatedAt` bumped). Constraint quoted from data-model.md: "at most one `Page` per key `(id, viewport.name)`... replaces that entry in place (idempotent)".
- [x] T003 [P] [US1] Failing unit tests in `tests/unit/run.test.ts` (new file if absent) for task construction extracted from `src/cli/commands/run.ts`: extract the task-build loop (L105-110) into an exported pure function (e.g. `buildPageTasks(pagePaths, viewports, previewUrl)`) without behavior change, then test: given config pages `['/', '/home']` and one viewport, exactly one task is produced for pageId `home` (key: pageId+url+viewport.name). Constraint: "execute each distinct (page, viewport) combination at most once per session" (FR-001).

### Implementation

- [x] T004 [US1] Change `addPageResult` in `src/orchestrator/session.ts` (L44-56) from `push` to upsert keyed on `(page.id, page.viewport.name)`; replace preserves array position of first write; findings merge stays Map-by-id.
- [x] T005 [US1] In `src/cli/commands/run.ts`: extract the task-build loop (L105-110) into exported `buildPageTasks(pagePaths, viewports, previewUrl)`; dedupe tasks by key `pageId + '|' + url + '|' + viewport.name` (skip already-pushed keys).
- [x] T006 [US1] Run `npm test -- tests/unit/session.test.ts tests/unit/run.test.ts` — all green, no other unit tests broken (`npm test`).

**Checkpoint**: US1 done — one entry per page+viewport, idempotent state.

---

## Phase 4: User Story 2 — Spelling flags only real typos (Priority: P2)

**Goal**: Hyphenated compounds and allow-listed terms produce zero findings; genuine typos still flagged.

**Independent Test**: Unit tests in `tests/unit/spelling.test.ts` (mocked Page, existing pattern).

### Tests (write FIRST, must FAIL)

- [x] T007 [P] [US2] Extend `tests/unit/spelling.test.ts`: copy containing "all-terrain" → no finding; "TWO-WEEK" → no finding; "rolltop" → no finding; "cinchgear" → no finding; "Colection" → finding; "Colection-sale" → finding on "Colection" only. Constraint from data-model.md: "each part of length ≥3 (after trimming leading/trailing `-`/`'`) is checked individually. ALL-CAPS parts are skipped."

### Implementation

- [x] T008 [US2] In `src/checks/spelling.ts`: split each token on `-` after the existing regex match (L118-136); trim `-`/`'` per part; skip parts <3 chars and ALL-CAPS parts; flag unknown parts; issue key = lowercased part word. Keep suggestion lookup per part.
- [x] T009 [US2] Add `rolltop`, `cinchgear` to the `ALLOW` set in `src/checks/spelling.ts` (L23-64).
- [x] T010 [US2] Run `npm test -- tests/unit/spelling.test.ts` then full `npm test`.

**Checkpoint**: US2 done — false positives gone, "Colection" still caught.

---

## Phase 5: User Story 3 — Severity by delta thresholds (Priority: P3)

**Goal**: Design-parity findings ≤1px (typography/padding) or ≤2px (margin/gap/spacing) are minor; others stay major.

**Independent Test**: Unit tests for `severityFor` mapping in `tests/unit/parity-severity.test.ts` + quickstart.md §2 spot-check.

### Tests (write FIRST, must FAIL)

- [x] T011 [P] [US3] New `tests/unit/parity-severity.test.ts`: cases — fontSize delta 0.8 → minor; letterSpacing delta 0.8 → minor; lineHeight delta 1 → minor (inclusive); padding delta 1.1 → major; margin delta 2 → minor (inclusive); gap delta 2.1 → major; spacingAfter delta 2 → minor; delta undefined → current property rule; width/height/borderRadius → minor (unchanged). Export `severityFor` for testability (see T012). Constraints quoted from data-model.md §Finding.

### Implementation

- [x] T012 [US3] In `src/design/parity.ts`: change `severityFor(property)` (L201-204) to `severityFor(property, delta?)` and export it. Rules: `fontSize|letterSpacing|lineHeight|paddingTop/Right/Bottom/Left`: `|delta| <= 1` → minor; `marginTop/Right/Bottom/Left|gap|spacingAfter`: `|delta| <= 2` → minor; `width|height|borderRadius` → minor; delta undefined → existing behavior (major except width/height/borderRadius).
- [x] T013 [US3] Pass `cmp.delta` at call sites L397 (element comparison) and L465 (spacingAfter comparison) in `src/design/parity.ts`; leave L353 (element not found, unknown status) and L432 (next section not found) on current behavior.
- [x] T014 [US3] ~~Fix the two anomalous status literals~~ **NOT APPLICABLE**: byte-level dump (`od -c`) proved lines 390/463 contain the normal `'pass' : 'fail'` literals; the 'SI_SECRET_PASSWORD_*' strings appeared only in corrupted tool output (suspected injection/noise) and never existed in the file. Nothing to fix; no credential rotation needed.
- [x] T015 [US3] Run `npm test` — all green.

**Checkpoint**: US3 done — severity distribution no longer ~90% major.

---

## Phase 6: Polish & Cross-Cutting

- [x] T016 Run quickstart.md §1 (unit validation) and §3 (idempotence: same run twice with same `--session-id`).
- [x] T017 Run `graphify update .` to refresh the knowledge graph (constitution: after significant code change).
- [ ] T018 E2E regression replay on a preview with pages `['/', '/home']` per quickstart.md §2; spot-check 10 findings' severity vs delta (SC-004).
- [ ] T019 Commit changes on branch `002-session-output-quality` (include specs/, docs/superpowers/specs/, .specify/feature.json; never commit output_uiux/).

---

## Dependencies & Execution Order

### Phase Dependencies
- Phase 1 (branch) → blocks everything.
- No Foundational phase — stories are code-disjoint.
- US1 → US2 → US3 sequentially, or US2/US3 in parallel after US1 (different files).

### User Story Dependencies
- US1: none after branch.
- US2: independent of US1 (different files) but sequenced after by priority.
- US3: independent; note T014 touches parity.ts lines adjacent to T013.

### Parallel Opportunities
- T002 + T003 + T007 + T011 (all test tasks, different files) can be written together.
- US2 and US3 implementation can run in parallel (spelling.ts vs parity.ts).

## Implementation Strategy

MVP = Phase 1 + US1 (fixes the state corruption that breaks retest). Then US2, then US3, each verified before moving on. TDD throughout: test task fails first, then implement.
