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

## Storefront password gate

`password` in `shopify.theme.toml` is often the Shopify CLI Theme Access token, which the storefront
password page rejects (401). Add the actual storefront password separately:

```toml
[environments.demo]
store = "your-store.myshopify.com"
theme = "123456"
password = "shptka_..."          # CLI Theme Access token
storefront_password = "..."      # local preview password gate
```

Or set `SHOPIFY_STOREFRONT_PASSWORD` in the environment. `--environment <name>` on
`run`/`check`/`retest`/`design:check` reads `storefront_password` first, then `password`, and reports
a 401 as an actionable error.

## Design parity (1:1 by section)

A Figma link or screenshot alone cannot measure font family/weight, line-height or padding. Pick any
of these input paths — Dev Mode is not required.

### A. Figma plugin export (no Dev Mode, no token)

Use [`figma-plugin/`](figma-plugin/README.md): import the plugin in Figma, select one frame per
section, download `figma-export.json`, then:

```bash
node dist/cli/index.js design:import \
  --input ~/Downloads/figma-export.json \
  --theme-dir . --page home \
  --output ./design-context.json
```

For desktop + mobile, export each viewport separately and merge:

```bash
node dist/cli/index.js design:import --input figma-desktop.json \
  --viewport desktop --output ./design-context.json
node dist/cli/index.js design:import --input figma-mobile.json \
  --viewport mobile --output ./design-context.json --merge
```

### B. Figma REST (personal access token)

```bash
FIGMA_TOKEN=... node dist/cli/index.js figma:extract \
  --ref "https://www.figma.com/design/<file>/<name>?node-id=..." \
  --output ./figma-export.json

node dist/cli/index.js design:import --input ./figma-export.json \
  --theme-dir . --page home --output ./design-context.json
```

Use `--viewport desktop|mobile` (plus `--merge` for the second viewport) when you export
viewport-specific frames.

### C. Figma Dev Mode MCP

If Dev Mode MCP is available, the skill extracts values directly and writes `design-context.json`.

### D. Manual template

```bash
node dist/cli/index.js preflight --theme-dir . --pages home --viewports desktop,mobile \
  --figma-ref "https://www.figma.com/design/<file>/<frame>" \
  --write-design-template ./design-context.json
```

Fill `sections[].elements[].expected` from Figma, then run:

```bash
node dist/cli/index.js run --environment qa --pages / --design-context ./design-context.json
```

The report gets a **Design parity** tab with a score per section and a property-level diff table
(fontFamily, fontSize, fontWeight, lineHeight, color, padding, gap...). Empty expectations are
skipped; a missing section/element is `unknown`, never a pass.

Each section can also define:

- `target` / `viewports.<name>.target` — report tab label, e.g. `Homepage desktop`, `Homepage mobile`,
  `Typography`.
- `spacingAfter` / `viewports.<name>.spacingAfter` — expected vertical gap to the next Shopify
  section, e.g. `100px`; the report shows the live A→B distance and delta, plus a ruler screenshot
  with the measured line and expected/delta label.
- `elements.<key>.expected.text` — expected copy from Figma; a mismatch is a design-parity finding.
- `sourceFile` — read-only Liquid file that renders the section (filled by `design:import`/preflight).
- `screenshotPath` / `viewports.<name>.screenshotPath` — per-section Figma frame image. Live section
  screenshots are captured automatically and shown side-by-side; each diff row also has a focused
  context/element crop thumbnail.
- `--assets-dir` on `design:import` matches `<section-key>-desktop.png` / `<frame-slug>-mobile.png`.

Spelling is checked as an advisory `typography.spelling` rule using US + GB dictionaries; brand and
storefront terms are allowlisted and results say they may need review.

To add or refresh parity in an existing session **without re-running standards checks**:

```bash
node dist/cli/index.js design:check --session <session-id> \
  --design-context ./design-context.json
```

The session's stored page URLs must still be reachable (theme dev server or preview URL).

### Screenshot-only fallback

Without design values, the report marks `NEEDS_REVIEW` and does not claim 1:1 parity. A screenshot
can show side-by-side differences but cannot name `font-weight` or `font-family`.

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