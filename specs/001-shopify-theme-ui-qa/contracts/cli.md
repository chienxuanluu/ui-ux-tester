# CLI Contract: uiux-test

Deterministic core invoked by the Claude Code skill/subagents. All paths are project-relative
unless absolute. Runtime outputs live under `output_uiux/` and are never committed.

## Commands

### `uiux-test run`
Create a session and execute selected pages/check groups.

```
uiux-test run \
  --preview-url <url> | --environment <name> \
  --pages <home,collection,pdp,...> \
  [--link local|share|editor|gift-cards|1..n|url] \
  [--groups typography,spacing,dom-w3c,a11y] \
  [--viewports desktop,mobile] \
  [--language vi|en] \
  [--figma-ref <file/frame>] \
  [--max-pages 3] [--max-groups-per-page 2] [--max-contexts 6] \
  [--timeout-ms 600000] \
  [--headed] [--browser chromium|chrome] [--profile <name|path>] \
  [--config <path>]
```

- Requires either `--preview-url` or `--environment`. Missing input → exit 2 with a question payload.
- `--environment` reads `shopify.theme.toml`, starts `shopify theme dev`, and uses the local URL.
- `--link` selects which `shopify theme dev` link to test: `local` (default), `share`, `editor`,
  `gift-cards`, a 1-based index, or the exact URL. `local` is recommended for automated QA.
- Browser is headless Chromium by default. `--headed` opens a visible window so the tester can watch;
  `--browser chrome` uses installed Chrome. `--profile "<name>"` reuses a real Chrome profile
  (cookies/logins), which also avoids `/password` redirects on password-protected stores.
- `--profile` accepts `Default`, `Profile N`, or a directory path; it implies `--browser chrome`
  unless `--browser chromium` is given. The browser must not already be running with that profile.
- With `--environment`, the storefront password comes from `storefront_password` (preferred) or
  `SHOPIFY_STOREFRONT_PASSWORD`; the `password` key is often the CLI Theme Access token and is
  rejected by the storefront gate with 401. It is never logged or persisted.
- `check`, `retest` and `design:check` accept `--environment` to read the storefront password for a
  session whose preview source is a URL.
- Use `--pages /` for the homepage; `--pages home` maps to `/home`.
- Writes `output_uiux/sessions/<id>/state.json`, partial results, and evidence.
- Exit 0 when all selected pages complete; exit 3 when some pages fail but session state is saved.

### `uiux-test check`
Run one page or one check group inside an existing session (used by subagents).

```
uiux-test check --session <id> --page <pageId> [--group <group>] [--viewport <name>] [--headed] [--browser chromium|chrome] [--profile <name|path>]
```

- Writes a partial result file; orchestrator merges it into session state.
- Does not modify product/theme code. Read-only against the preview.

### `uiux-test retest`
Re-run findings after dev reports fixes.

```
uiux-test retest --session <id> [--findings <id,id,...>] [--headed] [--browser chromium|chrome] [--profile <name|path>]
```

- Recomputes evidence, matches stable finding IDs, appends history.
- Only this command (runner/agent) may set `qa_done` or `qa_rejected`.
- `qa_rejected` requires a reason and new evidence.
- If a finding is marked `location_changed` (selector changed), the runner must not finalize
  `qa_done`/`qa_rejected` until the tester confirms the match.

### `uiux-test figma:extract`
Fetch selected Figma frames through the REST API.

```
uiux-test figma:extract --ref "<figma-url>" [--output figma-export.json] [--json]
```

- Requires `FIGMA_TOKEN` in the environment; the token is never written to output.
- Works without Dev Mode. Writes a normalized Figma export (frames + text styles + spacing).
- Use the local `figma-plugin/` when a token or Dev Mode is unavailable.

### `uiux-test design:import`
Convert a Figma plugin/REST export into a section-level `design-context.json`.

```
uiux-test design:import --input <figma-export.json> [--output design-context.json] \
  [--theme-dir <path>] [--page home] [--viewport desktop|mobile] [--target <label>] \
  [--assets-dir <path>] [--merge] [--figma-ref <url>] [--json]
```

- Maps frame names to theme section types/ids; unmatched frames are reported and use a slug.
- Fills `sections[].elements[].expected` from the export only; never fabricates values.
- `--viewport` nests values under `sections[].viewports.<name>`; `--merge` combines a second
  viewport into an existing file.
- `--target` labels the report tab; `--assets-dir` matches per-section images named
  `<section-key>-<viewport>.png` (or the frame slug).
- Review selectors before running `run --design-context`.

### `uiux-test design:check`
Add or refresh section-level design parity in an existing session without re-running standards checks.

```
uiux-test design:check --session <id> --design-context <path> [--browser ...] [--profile ...]
```

- Re-navigates to the session's stored page URLs and runs `perfect-pixel.design.*` checks.
- Replaces previous design results/findings for each page + viewport; standards findings are kept.
- Rewrites `report.html` / `report.md`; use the Design parity tab to see scores/diffs.

### `uiux-test preflight`
Map the theme codebase and validate inputs before any browser work.

```
uiux-test preflight --theme-dir <path> --page home [--pages home,collection] \
  [--viewports desktop,mobile] [--environment <name> | --preview-url <url>] \
  [--figma-ref <ref>] [--design-context <path>] [--json]
```

- Maps `templates/<page>.json` → sections → settings/blocks, and reads `config/settings_schema.json`
  for typography/color tokens. Read-only; no storefront required.
- Reports missing preview/pages/viewports, missing design source, missing mobile design evidence,
  missing typography values, and a missing storefront password.
- Writes `output_uiux/preflight.json`; exit 2 when required input is missing.
- `--write-design-template <path>` writes a fillable section template (`sections[].elements[].expected`)
  for 1:1 design parity.
- Includes a machine-aware recommendation (`maxPages`, `maxGroupsPerPage`, `maxContexts`, headless)
  based on CPU cores and available memory; the skill uses it as the default run budget.
- Mobile viewport requires mobile design evidence or an explicit standards-only decision.

### `uiux-test links`
Discover the preview links printed by `shopify theme dev` so the orchestrator can ask the tester
which one to use.

```
uiux-test links --environment <name> [--json]
```

- Starts `shopify theme dev`, collects the local/share/editor/gift-card links, prints them, then
  stops the dev server.
- `--json` emits the link objects for the skill to render as choices.
- Does not run checks or write session state.

### `uiux-test report`
Render report from state.

```
uiux-test report --session <id> [--format html|markdown|json] [--language vi|en]
```

- Reads `state.json`; writes `report.html`, `report.md`, or prints JSON.
- Includes phase coverage: Phase 1 groups ran; Phase 2 `not_run` in v1.

### `uiux-test share`
Prepare a shareable artifact and print instructions. Does not push to external services.

```
uiux-test share --session <id>
```

- Copies/points to `report.html` and prints tunnel instructions (e.g. Golive/ngrok/localtunnel).
- No ClickUp/Sheets integration.

### `uiux-test state`
Validate or inspect session state.

```
uiux-test state --session <id> [--validate]
```

- `--validate` checks `state.json` against `contracts/report.schema.json`.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | Runtime error (browser/Shopify CLI/file system) |
| 2 | Invalid or missing input; prints what to ask the user |
| 3 | Partial failure; session state saved, some pages/groups failed |

## Invariants

- No password/token is written to any output file or log.
- Browser fallbacks (Claude in Chrome, Playwright channel Chrome) are read-only.
- External writes require explicit approval; v1 has no external write targets.
- Every finding has ≥1 evidence and a `standardRef`; otherwise status is `unknown`/`NEEDS_REVIEW`.
- `output_uiux/` must remain gitignored.