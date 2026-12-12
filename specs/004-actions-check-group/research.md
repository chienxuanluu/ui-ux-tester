# Research: Actions Check Group

**Feature**: 004-actions-check-group | **Date**: 2026-12-11

## R1. Action plan format and validation

- **Decision**: JSON with `version: 1` and an `actions` array; validated by a zod schema in
  `src/config/action-plan.ts`, mirrored by `contracts/action-plan.schema.json`. Objects are
  strict (unknown keys rejected) so a typo like `expects` fails at startup instead of
  producing a silently weaker check. `id` is unique, kebab-case. Exactly one expectation
  kind per action. `select` requires `option` and accepts `by: "label" | "value"` (default
  `label`). `timeoutMs` defaults to 3000, bounded to 200–30000.
- **Rationale**: The plan is the tester's contract with the tool; failing fast on a typo is
  the difference between "checked" and "thought it was checked".
- **Alternatives**: YAML (more comments, but the repo already uses JSON for design context);
  lenient parsing (rejected: silent typos).

## R2. Page matching

- **Decision**: Normalize both sides (leading slash, strip trailing slash) and compare
  `action.page` with the configured page paths. At startup, every plan page MUST appear in
  the run's page list; otherwise exit 2 naming the unknown page. Inside the checker, match
  against `opts.pagePath` when provided (run passes the configured path), else the pathname
  of `page.url()`.
- **Rationale**: A page typo that silently skips is exactly the false-all-clear failure the
  spec forbids (FR-003, FR-016).
- **Alternatives**: Matching slugified page ids — surprising for testers and loses
  `/product/tee` vs `/product/tee-alt` distinctions; matching full URL — preview host and
  locale vary.

## R3. Trigger resolution and interaction

- **Decision**: `page.locator(trigger).first()`; wait for `visible` up to `timeoutMs`
  (JS-hydrated triggers often appear late); require `isEnabled()`; hidden or disabled is
  reported as `actions.trigger-missing` with the specific state. Interaction: `click()` for
  click, `selectOption({label})` or `selectOption({value})` for select, each with the same
  timeout.
- **Rationale**: Matches real user capability; avoids the false "no effect" that would
  follow from clicking a disabled button.
- **Alternatives**: `page.$eval` (no auto-wait); evaluating in one browser round-trip
  (harder to report which step failed).

## R4. Expectation polling

- **Decision**: visible/hidden → `locator.waitFor({state, timeout})`. text → `page.waitForFunction`
  with the selector and regex source passed as arguments; the regex is compiled once in Node
  during plan validation to reject invalid patterns. Elapsed ms recorded for the finding.
- **Rationale**: Deterministic waiting instead of fixed sleeps; the recorded elapsed time is
  the evidence a developer needs to judge flakiness versus a real failure.
- **Alternatives**: Polling loop with `isVisible()` (more code, same result).

## R5. Restoration

- **Decision**: Snapshot `page.url()` before the interaction. In a `finally` block, reload
  that URL with `waitUntil: 'load'` and the action timeout, for every action (pass or fail),
  skipping silently if the page is closed. Reload failures are swallowed but the action
  result notes `restoreFailed: true`.
- **Rationale**: Conditional restoration cannot be trusted because themes mutate the DOM
  without URL changes. A clean page protects other groups, evidence capture and the next
  action (FR-010).
- **Alternatives**: `page.goBack()` (history-dependent), closing and reopening the page
  (heavier, loses cookies set by the theme).

## R6. Where actions run

- **Decision**: In `runPageChecks`, after a11y group checks and after design parity. The
  group only runs when `actions` is in the requested groups and a plan is provided. Each
  action is wrapped so a throwing interaction yields a `not_run` result with the error
  message, never a failed page (consistent with 003 group isolation).
- **Rationale**: DOM-mutating checks must be last; the existing per-group isolation already
  gives the failure shape.

## R7. Catalogue rules and standards

| Rule | Standard | URL | Severity |
|---|---|---|---|
| `actions.trigger-missing` | Shopify Theme Store theme requirements / WCAG 2.2 | https://shopify.dev/docs/storefronts/themes/store/requirements | major |
| `actions.no-effect` | Shopify Theme Store theme requirements / WCAG 2.2 | https://shopify.dev/docs/storefronts/themes/store/requirements | major |
| `actions.close-failed` | WCAG 2.2 2.1.1 | https://www.w3.org/TR/WCAG22/#keyboard | major |
| `actions.focus-return` | WCAG 2.2 2.4.3 | https://www.w3.org/TR/WCAG22/#focus-order | minor |

Method `interaction`; evidence types `[screenshot, dom]`. The contract already permits the
group and method, so only `catalogue.yaml` changes.

## R8. Evidence and finding identity

- **Decision**: The checker writes `<pageId>-<actionId>-<rule>-before.jpg` and `-after.jpg`
  into `opts.evidenceDir` and records two evidence entries: a screenshot entry per shot and
  a `dom` entry whose content carries `selector` (trigger), `componentKey` (`action:<id>`),
  `property` (`actions.<rule>.<actionId>`), observed state, elapsed ms. The `property` value
  keeps fingerprints unique per action/rule while the existing fingerprint function and ID
  format stay unchanged.
- **Rationale**: Reuses `makeFinding` unchanged; stable IDs for retest (constitution IV).

## R9. Retest without false green

- **Decision**: Persist `session.actionPlan: { path, actionCount }` when a run uses a plan
  (optional, additive to both zod and JSON schema). `retest` resolves the plan from
  `opts.actions` or the recorded path; if any target finding's checkId starts with
  `actions.` and no plan is available, print an actionable error and return 2 before
  launching the browser. When known, `retest` passes the plan, `evidenceDir`, and page path
  into `runPageChecks`.
- **Rationale**: Current retest derives `groups = [checkId.split('.')[0]]`; with no plan the
  actions group produces nothing and the finding would be marked `qa_done` (builder review
  finding #1, spec FR-012/SC-005).
- **Alternatives**: Refusing all action retests (too strict once the plan exists); schema
  silence (false green).

## R10. `check` command parity

- **Decision**: `check` gains the session `evidence/` directory, runs `captureFindingEvidence`
  for merged findings like `run`, and treats `--actions` as implying the `actions` group
  when the group flag omits it.
- **Rationale**: Without evidence, constitution III would force action findings to
  `unknown`; and a plan that silently does nothing is the anti-goal.

## R11. State contract changes (additive)

- `session.actionPlan?: { path: string; actionCount: number }` added to
  `src/report/schema.ts` and `contracts/report.schema.json` (both `additionalProperties:
  false`, so required).
- `report.phaseCoverage.phase1` enum gains `actions` in both places; `createSessionState`
  keeps its default and `run` appends `actions` when a plan was used.
- These are additive; older states remain valid because the new field is optional and the
  enum only widens.

## R12. Test fixtures

- **Decision**: `tests/fixtures/site/actions.html` (quickview modal closes with Escape and
  returns focus; size select changes a price node; add-to-cart opens a drawer closed by a
  button) and `actions-broken.html` (trigger without effect, drawer whose close does
  nothing, focus not returned). Routes `/actions` and `/actions-broken` in the fixture
  server. No Shopify or Figma traffic (SC-006).
- **Rationale**: Every failure mode in the spec is reproducible offline and fast.