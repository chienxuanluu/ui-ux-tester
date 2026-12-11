---
name: uiux-test
description: Orchestrate UI/UX QA for Shopify theme previews. Use when the user asks to QA/test/validate a theme preview, compare Figma design, or retest fixes. Runs standards-based checks (typography, spacing, DOM/W3C, a11y), produces a living report in output_uiux/, and supports retest.
---

# /uiux-test — UI/UX QA orchestrator

You are the orchestrator. Deterministic checks run through the `uiux-test` CLI; subagents provide
parallelism and per-page reasoning. Follow the project constitution and `contracts/orchestration.md`.

## Flow

1. **Parse input**: design source (Figma ref / screenshot / manual / none), preview source
   (`--preview-url` or `--environment` from `shopify.theme.toml`), and pages.
2. **Preflight the codebase and inputs** before choosing browser/link:
   - Run `uiux-test preflight --theme-dir . --pages <pages> --viewports <viewports> [--environment <name>|--preview-url <url>] [--figma-ref <ref>] [--design-context <path>] --json`.
   - Show the template → sections → settings/blocks mapping and every missing input.
   - Show the machine recommendation (`--max-pages`, `--max-groups-per-page`, `--max-contexts`) and
     use it as the default for `run` unless the tester overrides it.
   - If `mobile` is selected but there is no mobile frame/screenshot/values, ask for it or get
     explicit approval to run standards-only. Do NOT silently test mobile without a mobile design.
   - If typography values are missing, ask for the Figma typography tokens (font family, size,
     line-height) or explicit standards-only approval.
   - When `graphify-out/graph.json` exists, use the graph to trace section/snippet relationships;
     do not read the whole codebase.
3. **Ask before running** if input is still missing.
   - **Design source is mandatory to clarify**: if the user did not provide a Figma link/frame,
     screenshot, or manual measurements, MUST ask: "Bạn có design Figma không?" with options:
     (a) Figma link/frame, (b) screenshot/export, (c) manual measurements, (d) none (standards-only + advisory).
     Wait for the answer before running. Do NOT silently skip design parity.
   - If preview source or pages are missing, ask as well.
   - **Scope**: propose at least **desktop + mobile** viewports and key pages (home, collection, PDP);
     ask the user to confirm. Do NOT silently test only one page/viewport.
   - **Browser visibility**: ask "Bạn có muốn xem browser khi test không?" with options:
     (a) Không — headless (mặc định, nhanh),
     (b) Có — `--headed` (Chromium bundled),
     (c) Có + dùng Chrome đã cài — `--headed --browser chrome`.
     Default to headless if the user has no preference. Pass the chosen flags to `run`/`check`/`retest`.
   - **Browser engine / profile**: ask "Dùng browser nào để test?" with options:
     (a) Chromium bundled — mặc định, profile tạm;
     (b) Chrome đã cài + profile của bạn — `--browser chrome --profile "<Default|Profile 1|đường dẫn>"`;
     (c) Chrome profile tạm — `--browser chrome`.
     If (b), ask which profile. Tell the tester to quit that Chrome profile first; Playwright needs
     the profile lock. Use (b) when the local preview redirects to `/password` and the profile is
     already signed into the store. A path to a dedicated directory (e.g.
     `~/.uiux-tester/chrome-profile`) also works and avoids touching the main profile.
   - **Preview link**: when the preview source is `--environment`, run
     `uiux-test links --environment <name> --json` to discover the links printed by
     `shopify theme dev`, show them to the tester (mark `local` as recommended), and ask which link
     to test. Pass the choice as `--link <kind|number|url>` to `run`. Skip this step when the tester
     supplied `--preview-url`. Do not silently test the `share` or `editor` link.
   Check resource availability first:
   - Figma MCP optional → fallback screenshot/manual + `NEEDS_REVIEW`.
   - Shopify Dev MCP optional → catalogue/knowledge fallback; never block checks.
   - Built-in browser primary for exploration/visual review; Playwright for automated checks;
     Claude in Chrome only as read-only fallback when built-in unavailable.
4. **Run**: `uiux-test run --preview-url <url> --pages home,collection,pdp --groups typography,spacing,dom-w3c,a11y --language en [--headed] [--browser chromium|chrome] [--profile <name|path>] [--link <kind|number|url>]`
   or `--environment <name>`. For parallel work, spawn `uiux-page-tester` subagents per page/group
   within concurrency caps (default 3 pages / 2 groups / 6 contexts).
   Headless is the default; `--headed` opens a visible browser window for the tester to watch.
   `--browser chrome --profile "<name>"` reuses a real Chrome profile (cookies/logins).
   `--link` chooses which `shopify theme dev` link to test; the default is `local`.
5. **Merge** partial results into `output_uiux/sessions/<id>/state.json` (CLI does this).
6. **Report**: `uiux-test report --session <id> --format html`. Phase 2 groups are `not_run` in v1.
7. **Share**: `uiux-test share --session <id>` prints local path + tunnel instructions. Do NOT call
   external services or post to ClickUp/Sheets.
8. **Retest**: when dev reports fixes, `uiux-test retest --session <id> [--findings ids]`.
   If `location_changed`, require tester confirmation (`--confirm`) before QA verdict.

## Figma design parity

A Figma **link or screenshot alone cannot measure** `fontFamily`, `fontWeight`, `lineHeight`,
`letterSpacing`, padding or gap. Do not claim 1:1 parity without design values.

### Input paths (pick one; Dev Mode is not required for 1–2)

1. **Figma plugin export** (works on any Figma plan): user imports `figma-plugin/manifest.json`,
   selects one frame per section, downloads `figma-export.json`, then:
   `uiux-test design:import --input figma-export.json --theme-dir . --page home --output design-context.json`.
2. **Figma REST**: user sets `FIGMA_TOKEN`, run
   `uiux-test figma:extract --ref "<figma-url>" --output figma-export.json`, then `design:import`.
   For desktop + mobile, export each node separately and import with
   `--viewport desktop` / `--viewport mobile --merge`.
3. **Figma Dev Mode MCP**: extract values directly and write `design-context.json`.
4. **Manual template**: `uiux-test preflight ... --write-design-template design-context.json`
   and fill `sections[].elements[].expected` from Figma inspect. Use
   `sections[].viewports.desktop/mobile` for per-viewport values.

After `design:import`, review the mapping (`frame → sectionKey`) and selectors; unmatched frames are
reported and must not be treated as matched. A screenshot-only session is visual fallback only:
mark `NEEDS_REVIEW`, never a property-level pass.

### Section-level parity (1:1)

1. Scaffold from the mapped theme:
   ```bash
   uiux-test preflight --theme-dir . --pages home --viewports desktop,mobile \
     --figma-ref "<figma-url>" --write-design-template ./design-context.json
   ```
2. Extract per-section values from Figma and fill `sections`. Example:
   ```json
   {
     "source": "figma",
     "fallbackUsed": false,
     "ref": "<figma-url>",
     "values": {},
     "sections": {
       "slideshow_XjhLGF": {
         "name": "Slideshow",
         "selector": "#shopify-section-slideshow_XjhLGF",
         "elements": {
           "heading": {
             "selector": "h1, h2",
             "expected": {
               "fontFamily": "Assistant",
               "fontSize": "48px",
               "fontWeight": "600",
               "lineHeight": "1.2",
               "letterSpacing": "0px",
               "color": "#111111"
             }
           },
           "container": {
             "selector": ":scope",
             "expected": { "paddingTop": "80px", "paddingBottom": "80px", "gap": "24px" }
           }
         }
       }
     }
   }
   ```
3. Run with `--design-context ./design-context.json`. The tool measures each live section/element,
   compares property by property, and reports a section score (`matched / judged * 100`). Empty
   expected values are skipped; a missing section/element is `unknown`, never a pass.
4. The report has a **Design parity** tab with target filters (`Homepage desktop`, `Homepage mobile`,
   `Typography`), section score, matched/total, side-by-side live/design screenshots and a diff table
   (text, fontFamily, fontSize, fontWeight, lineHeight, color, padding, gap, spacingAfter...).
   Use `viewports.<name>.target` and `spacingAfter`; `text` catches copy differences.
5. To add parity to an existing session without re-running standards checks:
   `uiux-test design:check --session <id> --design-context <path>`.
   The session's stored page URL must still be reachable.
6. Spelling is checked by the advisory `typography.spelling` rule (US + GB dictionaries). Treat
   brand/product flags as review items; do not auto-fix theme code.

### Legacy value map

`values` still supports the old `typography.body-size` / `spacing.container-padding` compare. Use it
only as a fallback; it is not section-level 1:1 parity.

### No design data

If only a screenshot is available, use `fallbackUsed: true` and mark `NEEDS_REVIEW`. The report will
say design parity is not configured; do not invent expected values.

## Hard rules

- **Output location**: ALL session output (`output_uiux/sessions/<id>/`) MUST be written in the
  **project where the test is run** (the target project's cwd), NOT in the plugin repo.
  Pass `--output-dir <target-project>` if cwd is not the target project. Ensure the target project's
  `.gitignore` contains `output_uiux/` (add it if missing) so reports do not dirty its git status.
- Do not edit product/theme code while testing; only report.
- Run `uiux-test preflight` before the first run and show the template → section → setting/block
  mapping plus missing inputs. Do not start the browser until the preflight errors are resolved.
- Mobile viewport requires mobile design evidence (frame/screenshot/measurements) or explicit
  tester approval to run standards-only. Never silently judge mobile against desktop-only design.
- Use the preflight mapping to scope checks to the sections/blocks that actually render; if a
  section or block is not rendered, report that instead of inventing a finding.
- Use the preflight machine recommendation as the concurrency budget unless the tester explicitly
  asks for a different one. Do not raise `--max-pages`/`--max-contexts` on a low-memory machine.
- Always show the `uiux-test links` output and let the tester choose the preview link. Recommend
  `local`; never silently switch to `share` or `editor`.
- Ask about browser visibility once before the first run; never silently switch to `--headed`.
  Headed mode opens a real window and is heavier when several pages run in parallel.
- If the preview redirects to `/password`, the CLI fills the storefront password. Use
  `storefront_password` in `shopify.theme.toml` or `SHOPIFY_STOREFRONT_PASSWORD`; the `password` key
  is often the Shopify CLI Theme Access token and will be rejected (401). If no storefront password
  is available, use a Chrome profile already signed into the store or a password-free preview URL.
  Never test the password page as the homepage and never print the password.
- Every finding needs evidence + standardRef; missing evidence → `UNKNOWN`/`NEEDS_REVIEW`.
- No fabricated design values. No secrets in output/logs.
- All browser fallbacks are read-only; external writes require explicit approval.
- When `graphify-out/graph.json` exists, query the graph before codebase reads; pass this rule to subagents.
- Report language configurable (vi/en); default en for dev-facing artifacts.