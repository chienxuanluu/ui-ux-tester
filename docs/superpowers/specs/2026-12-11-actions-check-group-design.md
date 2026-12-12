# Actions check group — design

**Date**: 2026-12-11
**Status**: draft, awaiting approval
**Feature**: `specs/004-actions-check-group` (to be created via Spec Kit after approval)

## Intent

The plugin's original scope (`mo_ta_chung.md`) lists "Action: các action có nghĩa như
quickview, change variant, …". Today those are only covered by a manual checklist line in
the report (`src/report/i18n.ts`): cart drawer opens/closes, variant picker works, mobile
menu works. QA still has to click through them by hand, and the automated report has no
findings when they are broken.

This feature adds an automated `actions` check group: a tester declares the actions that
matter for a theme, and the plugin exercises each one on the preview, producing findings
and evidence in the same shape as every other group.

## Why config-driven

Interactive elements are theme-specific: a quickview trigger can be `<button>`, `<a>`, or
a `<div role="button">`, with any class or data attribute. Guessing selectors would produce
false positives, which is worse than no check for a tool whose output goes to developers.
The tester already names pages and design values in a JSON file; naming triggers is the
same kind of step, done once per theme.

## Goals

- `actions` becomes a real check group with catalogue rules, a checker, report coverage.
- Deterministic: same page + same action plan → same results.
- Failures name the action and the reason; evidence includes before/after screenshots.
- Works offline against the fixture site; no network dependency.
- Actions never corrupt other groups' results: they run last and restore page state.

## Non-goals (v1)

- Heuristic or automatic discovery of action triggers.
- Real cart persistence, checkout, payment, apps, or iframes.
- Visual assertions beyond visibility, text match, and attribute/count checks.
- Mobile-specific gesture emulation (the same plan runs at both viewports; responsive
  differences show up as missing triggers at mobile width).
- Generating the action plan automatically from Liquid files (preflight has no browser).

## Anti-goals

- A check that passes because the trigger was not found.
- A check that hangs the run when the theme's JS throws.
- Findings without evidence a developer can look at.

## Constraints

- Contract already allows this: `check-catalogue.schema.json` has `group: "actions"`,
  `method: "interaction"`. No schema change needed.
- `runPageChecks` executes groups on one page; actions mutate the DOM, so they must run
  after all other groups and must leave the page as they found it.
- The report/state contract (`report.schema.json`) must not change in v1; action metadata
  travels inside `CheckResult.evidence[0].content`, like DOM and parity checks do.
- Evidence capture for findings happens in `run.ts` after `runPageChecks`; an action that
  leaves a drawer open would pollute the page screenshot. Restoration is mandatory.

## The action plan

A JSON file passed with `--actions <path>` (run and check commands):

```json
{
  "version": 1,
  "actions": [
    {
      "id": "quickview",
      "page": "/collection",
      "trigger": "[data-quickview]",
      "expect": { "visible": ".quickview-modal", "timeoutMs": 3000 },
      "close": { "key": "Escape" },
      "focusReturn": true
    },
    {
      "id": "variant-change",
      "page": "/product/tee",
      "interaction": "select",
      "trigger": "form[action*='/cart/add'] select[name='Size']",
      "option": "M",
      "expect": { "text": { "selector": "[data-price]", "matches": "\\d" } }
    },
    {
      "id": "add-to-cart",
      "page": "/product/tee",
      "trigger": "form[action*='/cart/add'] button[type='submit']",
      "expect": { "visible": "#cart-drawer" },
      "close": { "click": "#cart-drawer [data-close]" }
    }
  ]
}
```

Rules:

- `id` unique per plan, lowercase kebab; used in finding IDs.
- `page` is the page path this action applies to, matched exactly against the configured
  `--pages` entries after normalizing slashes (`/product/tee` matches `/product/tee`, not
  the slugified pageId). At startup every plan `page` must be among the configured pages;
  a typo exits 2 instead of silently skipping (the "pass because not found" anti-goal).
- `interaction`: `click` (default) or `select`. `select` needs `option` and `by`
  (`label` default, or `value`): Shopify size selects carry `value=<variant id>` and
  `label="M"`, so the tester picks which one they mean.
- Exactly one expectation kind per action: `visible`, `hidden`, or `text`
  (`{selector, matches}` regex). `timeoutMs` defaults to 3000.
- `close` is optional: `{key: "Escape"}` or `{click: "<selector>"}`. When present, the
  target in `expect.visible` must become hidden within timeout.
- `focusReturn: true` asserts document.activeElement is (or is contained by) the trigger
  after `close`.
- Focus-visible rules from the a11y group already cover indicator styling; this group only
  checks focus return.

### Check IDs (catalogue, group `actions`, phase 1, method `interaction`)

| ID | Passes when | Severity |
|---|---|---|
| `actions.trigger-missing` | declared trigger exists on the matching page | major |
| `actions.no-effect` | expectation observed within timeout | major |
| `actions.close-failed` | close step hides the expected target | major |
| `actions.focus-return` | focus is back on the trigger after close | minor |

One result per declared action per rule that applies; a passing action yields a `pass`
result, a failing one a `fail` result with evidence, and an interaction that throws is
reported as `not_run` with the error message (same philosophy as group isolation in 003).

### Evidence per result

- `before.jpg` — viewport screenshot before interacting.
- `after.jpg` — viewport screenshot after the expectation is observed (or at timeout).
- DOM content: trigger selector, expect target, observed state, elapsed ms, action id.

Files go to the session `evidence/` directory via the existing evidence helper; names are
prefixed with the finding id by the existing capture stage, so the checker only records
paths it wrote itself.

## Execution order and restoration

Inside `runPageChecks`, the actions group runs after typography/spacing/dom-w3c/a11y and
after design parity. For each action (in plan order) on a matching page:

1. Snapshot the pre-action URL. Screenshot "before".
2. Resolve the trigger, waiting up to `timeoutMs` for JS-hydrated elements; require it to
   be visible and enabled. Several matches → `.first()`. Not found, hidden, or disabled →
   `actions.trigger-missing` fail with the specific reason, continue.
3. Perform the interaction (click or select) with a bounded timeout.
4. Poll the expectation until timeout. Record elapsed ms.
5. If `close` is declared, perform it and poll for hidden; then (if requested) check focus.
6. Screenshot "after".
7. Always reload the pre-action URL and wait for load, whether or not the action mutated
   the page. This makes the next action, evidence capture, and the page-level screenshot
   see a known-clean page; a conditional reload cannot be trusted because a theme's JS may
   mutate the DOM without changing the URL.

The reload guarantee matters: a theme whose drawer cannot be closed must not leave the
drawer open for the next action, evidence capture, or the page-level screenshot. The cost
is one navigation per action, which the run's page budget already tolerates.

Actions can change the URL (variant selects often do). Reloading the snapshot URL, not
`page.url()` at failure time, is what restores the state other groups measured.

### Real-store side effects

An add-to-cart action on a real preview issues a real `POST /cart/add`. The cart lives in
the test browser session, but it creates an abandoned cart in the store admin. v1 accepts
this (the store under test is a dev/preview store, and real behavior is the point) and
documents it; an opt-in `blockNetwork` per action is deferred to a follow-up. Testers who
do not want cart mutations simply omit the add-to-cart action.

### Retest

`retest` currently re-runs a finding's group from its checkId prefix, which for
`actions.*` findings would run the checker with no plan, produce nothing, and wrongly
record `qa_done`. v1 fixes this three ways:

- the session records the plan path and action count in optional state metadata
  (`session.actionPlan`), a small additive schema change;
- `retest` accepts `--actions <path>` to override the recorded plan;
- when an `actions.*` finding is retested with no plan available, `retest` refuses with a
  clear message and a non-zero exit instead of reporting a green verdict.

## CLI and config

- `--actions <path>` on `run`, `check`, and `retest`; validated at startup (schema error
  exits 2 with a message naming the offending field).
- If the file is missing or malformed, the run refuses before launching the browser.
- `--groups actions` alone is allowed; actions still run last. When `--actions` is passed
  but the group flag omits `actions`, the group is still enabled for that invocation.
- The session records `session.actionPlan: { path, actionCount }` (optional field added to
  the report contract) so retest can refuse rather than false-green.
- `check` gains an `evidenceDir` (session evidence folder) and captures per-finding
  evidence like `run` does; without it action findings would have no visual evidence and
  would be downgraded to `unknown`.

## Fixture and tests

- `tests/fixtures/site/actions.html` — quickview modal (Escape closes, focus returns),
  variant select that changes a price node, add-to-cart button opening a drawer with a
  close button.
- `tests/fixtures/site/actions-broken.html` — quickview trigger without modal, drawer
  whose close button does nothing, focus not returned.
- Integration tests (`tests/integration/actions.test.ts`):
  - happy path: all four rules pass, one result per action, evidence files exist;
  - each failure mode yields the right checkId with evidence and does not affect other
    groups' results on the same page;
  - trigger missing is a fail, never a silent pass (covers not found, hidden, disabled);
  - a plan page that is not among `--pages` exits 2 before any browser launch;
  - after every action the page is reloaded to the pre-action URL, including after a
    failing close, so a subsequent marker check still passes;
  - `select` works by label and by value;
  - resulting session state passes `validateState`/contract;
  - retest of an `actions.*` finding without a plan exits non-zero and leaves the finding
    unchanged; with the recorded/overridden plan it re-runs the action.
- Unit tests: plan schema validation (zod), page-path matching, and finding-ID stability
  for action ids.

## Approaches considered

1. **Config-driven plan (chosen)** — deterministic, CI-friendly, no false positives once
   the tester fills selectors. Cost: one configuration step per theme.
2. **Heuristic discovery** — zero config, but text/ARIA patterns differ per theme and
   language; false positives would undermine trust. Rejected for v1.
3. **Hybrid (heuristics propose, config confirms)** — best long-term, but two builds;
   deferred to a follow-up once the plan format and checks are proven.

## Decisions left to the builder

- Exact zod schema shapes and file names.
- Polling helper (reuse or extract from existing waits).
- Whether the before/after screenshots are clipped or full viewport (default: viewport).
- Where the plan parser lives (`src/config/action-plan.ts` recommended).

## Builder review resolutions (2026-12-11)

| Question | Resolution |
|---|---|
| Retest of action findings | Persist `session.actionPlan` (additive schema field), `retest --actions` override, refuse without a plan |
| Real cart/server effects | Accept real `POST /cart/add` on preview stores; document; `blockNetwork` deferred |
| Page matching | Exact normalized path against `--pages`; unknown plan page exits 2 |
| Restoration | Snapshot pre-action URL; always reload after each action; actions run after design parity |
| Trigger presence | Wait up to `timeoutMs`; require visible+enabled; first match; hidden/disabled = trigger-missing with reason |
| `select` semantics | `by: "label" \| "value"`, default label |
| `check` wiring | Gains `evidenceDir` + per-finding capture; `--actions` implies the actions group |

## Rollout

1. Spec Kit: specify → plan → tasks for `004-actions-check-group`.
2. Implement with TDD: schema/plan unit tests, fixture, checker, then CLI wiring.
3. Re-run the simulation suite (003) plus new action tests; coverage must not regress.
4. Try on Monarc preview with one real quickview/variant plan before calling it done.