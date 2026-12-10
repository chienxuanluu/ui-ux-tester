# ui-ux-tester

Claude Code plugin + CLI for UI/UX QA of Shopify theme previews.

Phase 1 checks: **typography, spacing, DOM/W3C, a11y (WCAG 2.2 AA / Shopify Theme Store)**.
Phase 2 (deferred): actions, perfect pixel, performance (Lighthouse), browser matrix.

## Install as a Claude Code plugin

```bash
/plugin marketplace add chienxuanluu/ui-ux-tester
/plugin install ui-ux-tester@ui-ux-tester
```

Local development:

```bash
claude --plugin-dir .
# or
/plugin marketplace add /path/to/ui-ux-tester
```

> The repository is private; teammates need access before they can add/install it.

## CLI

```bash
npm install
npx playwright install chromium
npm run build

# Preflight: map theme template -> sections/settings/blocks and check inputs
# Also recommends --max-pages / --max-groups-per-page / --max-contexts for this machine.
node dist/cli/index.js preflight --theme-dir . --pages home --viewports desktop,mobile \
  --environment qa --figma-ref "https://www.figma.com/design/<file>/<frame>" \
  --design-context ./figma-home.json

# Run QA against a preview URL (standards-only; no design parity)
node dist/cli/index.js run --preview-url http://127.0.0.1:9292 --pages home,collection,pdp --language en --no-design

# Or use a Shopify theme environment (shopify.theme.toml)
node dist/cli/index.js run --environment qa --pages home,collection,pdp

# With --environment, the CLI runs `shopify theme dev` and uses its local
# http://127.0.0.1:<port> preview URL, never the password-protected
# myshopify.com/?preview_theme_id=... link.

# Discover every link theme dev prints, then choose one to test
node dist/cli/index.js links --environment qa
node dist/cli/index.js run --environment qa --pages / --link share

# Link kinds: local (recommended), share (storefront), editor (admin),
# gift-cards. --link also accepts a 1-based index or the exact URL.

# Figma design parity: record link + provide design context JSON (from Figma MCP or manual fallback)
node dist/cli/index.js run --preview-url http://127.0.0.1:9292 --pages home \
  --figma-ref "https://www.figma.com/design/<file>/<frame>" \
  --design-context output_uiux/sessions/<id>/design-context.json

# Watch the browser while it tests (headless by default)
node dist/cli/index.js run --environment qa --pages / --headed
node dist/cli/index.js run --environment qa --pages / --headed --browser chrome

# Reuse your logged-in Chrome profile (fixes /password redirects)
node dist/cli/index.js run --environment qa --pages / --browser chrome --profile "Profile 1" --headed

# Or a dedicated persistent Chrome profile directory
node dist/cli/index.js run --environment qa --pages / --browser chrome \
  --profile ~/.uiux-tester/chrome-profile --headed
```

`--profile` accepts a Chrome profile name (`Default`, `Profile 1`, …) or a path; it implies
`--browser chrome` unless `--browser chromium` is given. For a named profile, quit Chrome first so
Playwright can lock the profile. With `--environment`, the storefront password from
`shopify.theme.toml` is used in memory to pass a `/password` gate; it is never logged or written to
`output_uiux/`. If no password is available, the CLI stops with guidance instead of testing the
password page.

# Report / share / retest
node dist/cli/index.js report --session <id> --format html
node dist/cli/index.js share --session <id>
node dist/cli/index.js retest --session <id> [--findings id1,id2] [--confirm]
node dist/cli/index.js state --session <id> --validate
```

Reports and state live in `output_uiux/` **inside the target project where the test runs** (cwd),
not the plugin repo. Use `--output-dir <path>` to override. Add `output_uiux/` to the target
project's `.gitignore`. Sharing is **local + tunnel instructions**; the tool does not call external
services or post to ClickUp/Sheets.

## Workflow

1. `/uiux-test` skill orchestrates: parse input → ask if missing → availability check → run checks.
2. Subagents (`uiux-page-tester`) test pages/groups in parallel (default caps 3 pages / 2 groups / 6 contexts).
3. `uiux-report-writer` aggregates findings into a living report.
4. Dev fixes → `retest` → `qa_done` / `qa_rejected` with new evidence. `location_changed` requires tester confirmation.

## Browser policy (constitution v1.3.2)

- Built-in Claude browser: exploration / visual review / interaction.
- Playwright (Chromium or Chrome channel): automated checks and parallel runs.
- Claude in Chrome: **read-only fallback only** when built-in browser is unavailable.
- All fallbacks are read-only; external writes require explicit approval.

## Resources

- Figma Dev Mode MCP: optional; fallback screenshot/manual + `NEEDS_REVIEW`.
- Shopify Dev MCP: optional; missing MCP never blocks checks.
- ClickUp / Google Sheets: not integrated in v1 (team `/qa` workflow resources).

## Development

```bash
npm test       # Vitest unit + integration (fixture site, Playwright)
npm run build  # TypeScript → dist/
npm run lint
```

Specs and contracts: `specs/001-shopify-theme-ui-qa/`. Constitution: `.specify/memory/constitution.md`.