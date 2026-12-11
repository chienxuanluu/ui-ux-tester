# Data Model: Actions Check Group

**Feature**: 004-actions-check-group | **Date**: 2026-12-11

## ActionPlan

The tester-supplied file (`--actions <path>`).

| Field | Type | Rules |
|---|---|---|
| `version` | integer | MUST be `1` |
| `actions` | ActionDeclaration[] | MAY be empty; each entry validated below |

File-level: unknown keys rejected; JSON must parse; path must exist when referenced by a
command.

## ActionDeclaration

| Field | Type | Rules |
|---|---|---|
| `id` | string | unique within the plan; `^[a-z0-9][a-z0-9-]*$` |
| `page` | string | page path; normalized slashes; MUST be among the configured pages |
| `trigger` | string | non-empty CSS selector |
| `interaction` | `"click" \| "select"` | default `click` |
| `option` | string | required when `interaction = select`; forbidden otherwise |
| `by` | `"label" \| "value"` | default `label`; only with `select` |
| `expect` | Expectation | exactly one kind |
| `close` | CloseStep | optional |
| `focusReturn` | boolean | default false; only meaningful with `close` |

Validation at load time: duplicate ids rejected; `select` without `option` rejected;
`click` with `option`/`by` rejected; `focusReturn: true` without `close` rejected; regex in
`expect.text.matches` compiled once and rejected if invalid; `timeoutMs` in 200–30000.

## Expectation

Exactly one of:

- `{ visible: string }` — CSS selector that must become visible.
- `{ hidden: string }` — CSS selector that must become hidden.
- `{ text: { selector: string, matches: string } }` — element text must match the regex.

Common optional: `timeoutMs` (default 3000).

## CloseStep

`{ key: string }` (e.g. `"Escape"`) or `{ click: string }` (selector). Exactly one.
When present, the `expect.visible` target must become hidden after the step.

## ActionResult → CheckResult

The checker emits one `CheckResult` per action per applicable rule:

| Field | Value |
|---|---|
| `checkId` | `actions.trigger-missing \| actions.no-effect \| actions.close-failed \| actions.focus-return` |
| `status` | `pass`, `fail`, or `not_run` (interaction threw) |
| `expected` | the declared expectation / close / focus requirement |
| `actual` | observed state + reason (selector, state, elapsed ms, error message) |
| `evidence[0]` | `dom` entry: `{selector, componentKey: "action:<id>", property: "actions.<rule>.<id>", actionId, observed, elapsedMs, restoreFailed?}` |
| `evidence[1..]` | `screenshot` entries: `before` and `after` files written by the checker |
| `standardRef` | from the catalogue rule |
| `severity` | from the catalogue rule (focus-return is minor) |

`makeFinding` derives the finding ID from `selector`, `componentKey`, `property`,
viewport and state — so IDs are stable per action and rule, and distinct actions on the
same trigger do not collide.

## Session additions (additive)

```json
"actionPlan": { "path": "actions.json", "actionCount": 3 }
```

- Optional. Present when the run used a plan; used by retest to refuse or reproduce.
- `report.phaseCoverage.phase1` may include `"actions"` when the group ran.

## State transitions

Action findings follow the existing finding lifecycle unchanged:
`open → fixed → in_retest → qa_done | qa_rejected`. A retest re-executes the declared
action; absence of a plan is a refusal (exit 2), never a transition.

## Invariants

1. Every action declared for the current page produces at least one result (pass/fail/not_run).
2. Actions declared for other pages produce no results and no findings on this page.
3. After the actions group finishes, the page is at its pre-action URL with no open overlay
   left by a declared action (or `restoreFailed` is recorded when reloading failed).
4. No `actions.*` finding exists without screenshot evidence or an explicit missing-visual
   marker.
5. A session containing action results always passes `validateState` and the report contract.