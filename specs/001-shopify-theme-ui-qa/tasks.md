---
description: "Task list for ui-ux-tester — QA UI/UX theme Shopify"
---

# Tasks: ui-ux-tester — QA UI/UX theme Shopify

**Input**: Design documents from `/specs/001-shopify-theme-ui-qa/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included because the project constitution mandates TDD for code. Write tests FIRST,
ensure they FAIL, then implement.

**Organization**: Tasks are grouped by user story (US1–US4) so each story is independently
implementable and testable. Phase 2 (actions, perfect pixel, performance/browser matrix) is
intentionally deferred and NOT part of these tasks.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1, US2, US3, US4 (user story phases only)
- Every task includes an exact file path

## Path Conventions

Single project per plan.md: plugin assets at repo root (`.claude-plugin/`, `skills/`, `commands/`,
`agents/`), deterministic core in `src/`, tests in `tests/`, catalogue in `standards/`,
runtime output in `output_uiux/` (gitignored).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [ ] T001 Create project structure per plan.md: `src/{cli,config,browser,checks,design,report,orchestrator,standards,types}/`, `tests/{unit,integration,fixtures}/`, `standards/`, `skills/uiux-test/`, `commands/`, `agents/`, `.claude-plugin/`
- [ ] T002 Initialize `package.json` (name `ui-ux-tester`, version 0.1.0, type module, Node 22, bin `uiux-test` → `dist/cli/index.js`, scripts build/test/lint/format)
- [ ] T003 [P] Configure `tsconfig.json` (ESM, strict, target ES2022, outDir `dist`, rootDir `src`)
- [ ] T004 [P] Configure `eslint.config.js` and `.prettierrc` for TypeScript/ESM
- [ ] T005 [P] Configure `vitest.config.ts` (unit + integration projects, coverage optional)
- [ ] T006 Install dependencies in `package.json`: playwright, @axe-core/playwright, html-validate, smol-toml, execa, zod, commander; dev: typescript, tsx, vitest, @types/node, eslint, prettier; run `npm install` and `npx playwright install chromium`
- [ ] T007 [P] Create `.claude-plugin/plugin.json` (name ui-ux-tester, description, version 0.1.0, author, license, keywords)
- [ ] T008 [P] Create fixture site `tests/fixtures/site/{home,collection,pdp}.html` with known typography/spacing/DOM/a11y issues and `tests/fixtures/serve.ts` static server

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T009 [P] Define domain types in `src/types/domain.ts` per data-model.md: Session status enum `created|running|completed|failed`; Page status `pending|running|completed|failed`; Finding status `open|fixed|in_retest|qa_done|qa_rejected`; severity `blocker|major|minor`; Evidence type `screenshot|dom|computed|axe|manual`; HistoryEntry actor `agent|runner|tester`
- [ ] T010 [P] Implement catalogue loader/validator in `src/standards/catalogue-loader.ts` against `contracts/check-catalogue.schema.json`; required rule fields: id, group, phase, title, standard, standard_url, severity, method, evidence_type, applicability
- [ ] T011 [P] Create `standards/catalogue.yaml` with required `version` field and Phase 1 rules (typography, spacing, dom-w3c, a11y) + Phase 2 placeholders; each rule has standard_url/severity; enumerate minimum thresholds (contrast ≥4.5:1 normal / ≥3:1 large, touch target ≥24px, focus visible, keyboard operable, alt/label required, heading order); default tolerances spacing ±2px, font-size ±0.5px, line-height ±0.05, color ΔE00 ≤2.0; non-catalogue heuristics `advisory: true`
- [ ] T012 [P] Implement report/state schema validation in `src/report/schema.ts` against `contracts/report.schema.json`; enforce Finding `evidence` minItems 1, `standardRef` minLength 1, ID pattern `^F-[a-z0-9-]+-[a-z0-9.-]+-[a-f0-9]{8}$`, HistoryEntry `to: qa_rejected` requires `reason`
- [ ] T013 Implement atomic state store in `src/report/state-store.ts` (read/write `output_uiux/sessions/<id>/state.json`, append-only history, no password/token fields)
- [ ] T014 [P] Implement session config parser in `src/config/session-config.ts` (pages, viewports desktop 1440/mobile 390, language vi|en, concurrency, designSource, previewSource)
- [ ] T015 [P] Implement `shopify.theme.toml` parser in `src/config/theme-toml.ts` using smol-toml; read store/password/theme; NEVER log or persist password
- [ ] T016 Implement Playwright manager in `src/browser/playwright-manager.ts` (headless Chromium default, channel Chrome option, browser pool, maxContexts cap, page timeout)
- [ ] T017 [P] Implement browser fallback policy in `src/browser/fallback-policy.ts` (built-in browser primary; Claude in Chrome read-only fallback; Playwright channel Chrome allowed; stop and report if none available)
- [ ] T018 [P] Implement evidence capture in `src/browser/evidence.ts` (screenshot/dom/computed/axe/manual; store under `output_uiux/sessions/<id>/evidence/`; record viewport/state/source)
- [ ] T019 Implement CLI skeleton in `src/cli/index.ts` with commander commands run/check/retest/report/share/state and exit codes 0 success, 1 runtime error, 2 invalid input, 3 partial failure per contracts/cli.md
- [ ] T020 [P] Implement session lifecycle in `src/orchestrator/session.ts` (create/run/complete/fail; status transitions; tools metadata)
- [ ] T021 [P] Implement concurrency config in `src/orchestrator/concurrency.ts` (defaults maxPages 3, maxGroupsPerPage 2, maxContexts 6; per-session override; caps maxPages≤8, maxGroupsPerPage≤4, maxContexts≤12)
- [ ] T022 Implement partial-result merge in `src/orchestrator/merge.ts` (merge page/group results into state; stable finding IDs; no duplicates; no lost findings)
- [ ] T023 [P] Create orchestrator skill skeleton `skills/uiux-test/SKILL.md` per contracts/orchestration.md (parse input, ask missing, availability check, spawn subagents, merge, report, retest)
- [ ] T024 [P] Create `commands/uiux-test.md`, `agents/uiux-page-tester.md`, `agents/uiux-report-writer.md` skeletons with required context (graphify rule, catalogue, output schema, language, browser policy, no code edits)

**Checkpoint**: Foundation ready — user story implementation can begin

---

## Phase 3: User Story 1 — QA một trang theo checklist chuẩn (Priority: P1) 🎯 MVP

**Goal**: Run Phase 1 checks (typography, spacing, DOM/W3C, a11y) on one preview page and produce
findings with evidence, severity, standardRef, plus a basic report.

**Independent Test**: Run fixture `home` page; expect at least one typography and one spacing
finding, DOM/W3C and a11y findings, each with evidence and standardRef; no finding without evidence;
report shows Phase 1 ran and Phase 2 not_run.

### Tests for User Story 1 ⚠️ (write FIRST, ensure FAIL)

- [ ] T025 [P] [US1] Contract test for report schema in `tests/unit/report-schema.test.ts` (sample state validates; Finding evidence minItems 1; standardRef required; ID pattern; qa_rejected requires reason)
- [ ] T026 [P] [US1] Unit test for catalogue loader in `tests/unit/catalogue.test.ts` (Phase 1 rules present; standard_url required; advisory flag; invalid rule rejected)
- [ ] T027 [P] [US1] Integration test for fixture QA run in `tests/integration/us1-fixture.test.ts` (run home fixture; typography+spacing+dom+a11y findings with evidence/standardRef; clean page yields pass, no false positives)

### Implementation for User Story 1

- [ ] T028 [P] [US1] Implement typography check in `src/checks/typography.ts` (computed font/size/weight/line-height/letter-spacing/color; with design compare expected; without design fail per WCAG/Shopify minimums, heuristic advisory)
- [ ] T029 [P] [US1] Implement spacing check in `src/checks/spacing.ts` (padding/margin/gap/alignment; design compare when available; without design minimum standards + advisory)
- [ ] T030 [P] [US1] Implement DOM/W3C check in `src/checks/dom-w3c.ts` (html-validate + custom audits: empty href, heading hierarchy, semantic landmarks, alt text, form labels)
- [ ] T031 [P] [US1] Implement a11y check in `src/checks/a11y.ts` (@axe-core/playwright WCAG 2.2 AA + Shopify keyboard/focus/contrast custom rules; manual checklist items use method manual)
- [ ] T032 [US1] Implement check runner in `src/checks/index.ts` (execute selected groups; produce CheckResult; fail requires evidence else unknown/NEEDS_REVIEW)
- [ ] T033 [US1] Implement finding generation + stable ID in `src/report/findings.ts` (ID `F-<pageSlug>-<checkId>-<fingerprint8>`; fingerprint from normalize(selector)+componentKey+property+viewport+state; evidence required)
- [ ] T034 [US1] Implement severity rubric in `src/report/severity.ts` (catalogue default; override rubric: blocker=chặn mua hàng/checkout hoặc a11y nghiêm trọng, major=ảnh hưởng UX chính/WCAG AA, minor=cosmetic; override MUST record reason + evidence in history)
- [ ] T035 [US1] Implement basic HTML report renderer in `src/report/render-html.ts` (findings list, severity/status summary, phaseCoverage Phase 1 ran / Phase 2 not_run, language vi/en)
- [ ] T036 [P] [US1] Implement Markdown report renderer in `src/report/render-md.ts`
- [ ] T037 [US1] Implement `uiux-test run` in `src/cli/commands/run.ts` (preview-url or environment; pages/groups/viewports/language; start theme dev when environment; write state/evidence; exit 0 or 3)
- [ ] T038 [US1] Implement `uiux-test check` in `src/cli/commands/check.ts` (one page/group; write partial result; read-only against preview)
- [ ] T039 [US1] Implement `uiux-test report` in `src/cli/commands/report.ts` (format html|markdown|json; language vi|en)
- [ ] T040 [US1] Wire US1 into `skills/uiux-test/SKILL.md` (parse input, ask missing, run checks, render report; no external writes)

**Checkpoint**: US1 fully functional and testable independently (MVP)

---

## Phase 4: User Story 2 — Đối chiếu thiết kế Figma (Priority: P2)

**Goal**: Compare preview against Figma design (typography/spacing/color/layout) with optional
Figma MCP and documented fallback; report design mismatches with expected vs actual.

**Independent Test**: Provide a Figma frame (or fallback screenshot) and a fixture with known
spacing mismatch; finding shows design expected vs actual; when MCP unavailable, fallback is used
and affected comparisons marked NEEDS_REVIEW; no fabricated design values.

### Tests for User Story 2 ⚠️

- [ ] T041 [P] [US2] Unit test for Figma adapter/fallback in `tests/unit/figma-adapter.test.ts` (MCP unavailable → screenshot/manual fallback; NEEDS_REVIEW; fallbackUsed true; no fabricated values)
- [ ] T042 [P] [US2] Integration test for design parity in `tests/integration/us2-design-parity.test.ts` (fixture spacing mismatch; finding expected vs actual; same viewport/DPR/state)

### Implementation for User Story 2

- [ ] T043 [P] [US2] Implement Figma MCP adapter in `src/design/figma-adapter.ts` (read selected frame/node design context when available; optional dependency)
- [ ] T044 [P] [US2] Implement design fallback in `src/design/fallback.ts` (export screenshot/manual measurements; mark NEEDS_REVIEW; record source and limits)
- [ ] T045 [US2] Implement design comparison in `src/design/compare.ts` (typography/spacing/color/layout; same viewport/DPR/state; tolerance; no pixel-diff in v1)
- [ ] T046 [US2] Integrate design compare into `src/checks/typography.ts` and `src/checks/spacing.ts` (use design expected when available; else standards+advisory per FR-006/007)
- [ ] T047 [US2] Update designSource handling in `src/orchestrator/session.ts` (kind figma|screenshot|manual|none; fallbackUsed)
- [ ] T048 [US2] Extend `src/report/render-html.ts` to show design expected vs actual and NEEDS_REVIEW badge
- [ ] T049 [US2] Wire Figma input into `skills/uiux-test/SKILL.md` (ask for Figma ref; availability check; fallback; no blocking other checks)
- [ ] T050 [US2] Add design-compare rules to `standards/catalogue.yaml` (method computed-style/bounding-box; standard_ref; default tolerances spacing ±2px, font-size ±0.5px, line-height ±0.05, color ΔE00 ≤2.0; per-rule override)

**Checkpoint**: US1 and US2 both work independently

---

## Phase 5: User Story 3 — Report sống và vòng retest (Priority: P3)

**Goal**: Living report state machine, history, retest loop with new evidence, and local share
instructions. Only runner/agent finalizes QA; location_changed requires tester confirm.

**Independent Test**: Create a finding, mark fixed, retest after fixture fix → qa_done with new
evidence; if still broken → qa_rejected with reason; history append-only; share prints path +
tunnel instructions without external calls.

### Tests for User Story 3 ⚠️

- [ ] T051 [P] [US3] Unit test for state machine in `tests/unit/state-machine.test.ts` (open→fixed→in_retest→qa_done/qa_rejected; only runner finalizes; qa_rejected requires reason; history append-only)
- [ ] T052 [P] [US3] Unit test for retest matching in `tests/unit/retest-matching.test.ts` (stable ID match; selector changed → similarity fallback + location_changed; no auto QA without tester confirm)
- [ ] T053 [P] [US3] Integration test for retest loop in `tests/integration/us3-retest.test.ts` (fix fixture → qa_done new evidence; still broken → qa_rejected reason; share prints instructions only)

### Implementation for User Story 3

- [ ] T054 [US3] Implement finding state machine + history in `src/report/state-machine.ts` (actors agent|runner|tester; reason required for qa_rejected; append-only)
- [ ] T055 [US3] Implement retest matching in `src/report/retest-matching.ts` (recompute ID; similarity fallback: same pageId/checkId/componentKey/property/viewport/state, selector token Jaccard ≥0.6 → candidate + `location_changed`; tester confirm gate before QA verdict)
- [ ] T056 [US3] Implement `uiux-test retest` in `src/cli/commands/retest.ts` (re-run findings; new evidence; update state; location_changed requires confirm before qa_done/qa_rejected)
- [ ] T057 [US3] Implement `uiux-test share` in `src/cli/commands/share.ts` (print HTML path + tunnel instructions; MUST NOT spawn tunnel or call external services)
- [ ] T058 [US3] Implement `uiux-test state` in `src/cli/commands/state.ts` (validate state against contracts/report.schema.json)
- [ ] T059 [US3] Extend `src/report/render-html.ts` to show finding history and retest rounds/evidence
- [ ] T060 [US3] Persist RetestRound in `src/report/state-store.ts` (results verdict qa_done|qa_rejected, evidence minItems 1, reason required for rejected)
- [ ] T061 [US3] Wire retest flow into `skills/uiux-test/SKILL.md` (dev reports fixed → runner retest → confirm location_changed → regenerate report)

**Checkpoint**: US1–US3 independently functional

---

## Phase 6: User Story 4 — Test song song nhiều trang và nhóm check (Priority: P4)

**Goal**: Parallel page/check-group execution via subagents with configurable concurrency caps,
failure isolation, and merged report without duplicates.

**Independent Test**: Select 3 fixture pages (one fails); all selected pages attempted; failed page
does not abort others; merged report contains distinct findings per page; concurrency caps respected.

### Tests for User Story 4 ⚠️

- [ ] T062 [P] [US4] Unit test for concurrency caps in `tests/unit/concurrency.test.ts` (defaults 3/2/6; override; caps enforced)
- [ ] T063 [P] [US4] Integration test for parallel pages in `tests/integration/us4-parallel.test.ts` (3 pages, one fails; others complete; merged report no duplicates; same component on two pages → distinct IDs; assert 4-page parallel duration ≤150% single-page baseline per SC-005)

### Implementation for User Story 4

- [ ] T064 [US4] Implement parallel runner in `src/orchestrator/runner.ts` (spawn page/group tasks; respect caps; isolate failures; partial results)
- [ ] T065 [US4] Implement subagent handoff in `skills/uiux-test/SKILL.md` (spawn uiux-page-tester per page/group; pass session ID, catalogue, schema, language, browser policy, graphify rule)
- [ ] T066 [P] [US4] Complete `agents/uiux-page-tester.md` prompt (no code edits; evidence rules; UNKNOWN when missing evidence; read-only fallbacks)
- [ ] T067 [P] [US4] Complete `agents/uiux-report-writer.md` prompt (aggregate partials; render report; phase coverage; no external writes)
- [ ] T068 [US4] Implement merge dedup in `src/orchestrator/merge.ts` (same component on two pages → distinct pageSlug IDs; no lost findings)
- [ ] T069 [US4] Add per-page failure handling in `src/orchestrator/session.ts` (failed page recorded; session continues; exit 3)
- [ ] T070 [US4] Add concurrency flags to `src/cli/commands/run.ts` (--max-pages, --max-groups-per-page, --max-contexts)
- [ ] T071 [US4] Update `commands/uiux-test.md` to document parallel usage and caps

**Checkpoint**: All user stories independently functional

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements affecting multiple stories

- [ ] T072 [P] Write `README.md` (prerequisites, install, plugin load `claude --plugin-dir .`, quickstart, workflow, resource/browser policy, output_uiux gitignored)
- [ ] T073 [P] Add CI workflow `.github/workflows/ci.yml` (npm ci, npx playwright install chromium, npm run build, npm test)
- [ ] T074 [P] Implement vi/en report i18n in `src/report/i18n.ts` (language config; default en for dev artifacts; vi for internal)
- [ ] T075 [P] Add fallback/error-path tests `tests/integration/fallbacks.test.ts` (Figma missing, browser fallback, Shopify env missing, tunnel not ready)
- [ ] T076 Security hardening + test `tests/unit/no-secrets.test.ts` (no password/token in output_uiux or logs; theme-toml password never persisted)
- [ ] T077 [P] Run quickstart.md validation scenarios and record results in `specs/001-shopify-theme-ui-qa/validation-results.md` (include SC-001 3-page ≤30min timing and SC-005 parallel ratio evidence)
- [ ] T078 [P] Build graphify graph (`/graphify .`) and commit `graphify-out/` per constitution; ensure hooks no-op when graph absent
- [ ] T079 Code cleanup/refactor in `src/` and `tests/`; lint/format pass; remove dead code
- [ ] T080 [P] Update `CLAUDE.md`/`.specify/memory/constitution.md` if implementation reveals drift (governance amendment via /speckit-constitution)
- [ ] T081 Final verification: `npm test`, `npm run build`, quickstart scenarios; record evidence + timing (SC-001/SC-005) in `specs/001-shopify-theme-ui-qa/validation-results.md`
- [ ] T082 [P] Implement optional Shopify Dev MCP lookup in `src/design/shopify-dev-mcp.ts` and wire availability check into `skills/uiux-test/SKILL.md` (FR-021 SHOULD; missing MCP MUST NOT block checks)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3–6)**: All depend on Foundational completion
  - US1 (P1) is MVP; US2/US3/US4 can proceed in parallel after foundation if staffed
  - US2 integrates with US1 checks but is independently testable via fallback
  - US3 depends on US1 findings/state but adds retest/share independently
  - US4 depends on US1 runner/merge but adds parallel orchestration independently
- **Polish (Phase 7)**: Depends on desired stories complete

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Models/types before services; services before CLI/commands; core before integration
- Story complete before moving to next priority (unless parallel team)

### Parallel Opportunities

- Setup tasks marked [P] can run in parallel
- Foundational tasks marked [P] can run in parallel
- After foundation, US1–US4 can be staffed in parallel
- Tests within a story marked [P] can run in parallel
- Different files within a story marked [P] can run in parallel

---

## Parallel Example: User Story 1

```bash
# Tests first (parallel):
Task: "Contract test for report schema in tests/unit/report-schema.test.ts"
Task: "Unit test for catalogue loader in tests/unit/catalogue.test.ts"
Task: "Integration test for fixture QA run in tests/integration/us1-fixture.test.ts"

# Then checks (parallel, different files):
Task: "Implement typography check in src/checks/typography.ts"
Task: "Implement spacing check in src/checks/spacing.ts"
Task: "Implement DOM/W3C check in src/checks/dom-w3c.ts"
Task: "Implement a11y check in src/checks/a11y.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: US1
4. **STOP and VALIDATE**: run fixture + quickstart scenario 1
5. Demo MVP if ready

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. US1 → test independently → MVP
3. US2 → design parity → test independently
4. US3 → living report/retest → test independently
5. US4 → parallel orchestration → test independently
6. Polish → CI/docs/security/validation

### Parallel Team Strategy

After foundation:
- Developer A: US1 (MVP)
- Developer B: US2 (Figma)
- Developer C: US3 (retest/share)
- Developer D: US4 (parallel)
Stories integrate independently; merge via state store.

---

## Notes

- [P] = different files, no dependencies on incomplete tasks
- [Story] label maps task to user story for traceability
- Tests included per constitution TDD requirement; verify FAIL before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Phase 2 scope (actions, perfect pixel, performance/browser matrix) is deferred; do NOT implement here
- output_uiux/ is runtime output and MUST remain gitignored
- No external writes (ClickUp/Sheets/tunnel) without approval; v1 share is local + instructions