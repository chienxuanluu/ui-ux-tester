# Quickstart Validation Guide: ui-ux-tester

Goal: prove the Phase 1 feature works end-to-end without implementing the full product yet.
This guide is a validation/run contract, not implementation code.

## Prerequisites

- Node.js 22 LTS and npm.
- Claude Code with the plugin loaded (dev: `claude --plugin-dir .`).
- Shopify CLI ≥ 5.2 (only needed for real theme preview validation).
- Playwright Chromium installed (`npx playwright install chromium`).
- Optional: Figma Dev Mode MCP, Shopify Dev MCP. Both have documented fallbacks.

## Setup

```bash
npm install
npx playwright install chromium
npm run build
```

For real Shopify preview, configure an environment in `shopify.theme.toml`:

```toml
[environments.qa]
store = "your-store.myshopify.com"
password = "storefront-password"
theme = "theme-id-or-name"
```

The password is read locally and must never appear in logs or `output_uiux/`.

## Validation scenario 1 — fixture site (no Shopify store required)

Use `tests/fixtures/` (static HTML with known typography, spacing, DOM/W3C, and a11y issues).

```bash
uiux-test run --preview-url http://localhost:<fixture-port>/home \
  --pages home --groups typography,spacing,dom-w3c,a11y --language en --no-design
```

Expected outcomes:

- Session state exists at `output_uiux/sessions/<id>/state.json` and validates against
  `contracts/report.schema.json`.
- At least one typography finding and one spacing finding appear, each with evidence and
  `standardRef`.
- A11y findings reference axe results; DOM/W3C findings reference html-validate/custom rules.
- No finding is created without evidence; missing evidence yields `unknown`/`NEEDS_REVIEW`.
- `uiux-test report --session <id> --format html` renders a report showing Phase 1 coverage and
  Phase 2 `not_run`.

## Validation scenario 2 — real Shopify theme preview

```bash
uiux-test run --environment qa --pages home,collection,pdp \
  --groups typography,spacing,dom-w3c,a11y --language en
```

Expected outcomes:

- `shopify theme dev` starts and a local, password-less URL is used.
- Three pages complete within the session timeout; a failed page does not abort the others.
- Report includes per-page status and evidence.

## Validation scenario 3 — retest loop

1. Dev fixes a reported issue and tells the tester.
2. Run:

```bash
uiux-test retest --session <id> --findings <finding-id>
```

Expected outcomes:

- Finding moves `fixed → in_retest → qa_done` when new evidence proves the fix.
- If still broken, it becomes `qa_rejected` with a reason and new evidence.
- History is append-only; the finding is never deleted.

## Validation scenario 4 — Figma fallback

Run with a Figma reference but without Figma MCP configured.

Expected outcomes:

- Tool uses screenshot/manual fallback and marks affected comparisons `NEEDS_REVIEW`.
- It does not fabricate design values and does not block other checks.

## Validation scenario 5 — browser fallback

Simulate built-in browser unavailability.

Expected outcomes:

- Tool uses Claude in Chrome or Playwright channel Chrome in read-only mode.
- If neither is available, browser-dependent work stops and the tester is notified.

## Sharing

```bash
uiux-test share --session <id>
```

Expected outcomes:

- Prints the local report path and tunnel instructions.
- Does not post to ClickUp/Sheets or any external service.

## Invariants to check in every scenario

- `output_uiux/` is gitignored.
- No password/token in output files or logs.
- Every finding has ≥1 evidence and a `standardRef`.
- Only the runner/agent sets `qa_done` or `qa_rejected`.
- Phase 2 groups (`actions`, `perfect-pixel`) are reported as `not_run` in v1.