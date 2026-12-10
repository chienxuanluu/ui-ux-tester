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

When the user provides a Figma link/frame:
1. Pass it as `--figma-ref <url>` so the session records the design source.
2. If Figma MCP is available, extract design values for the selected frame/viewport — **typography AND
   spacing/color tokens, not just one value** — and write
   `output_uiux/sessions/<id>/design-context.json`:
   ```json
   { "source": "figma", "values": { "typography.body-size": "16px", "spacing.container-padding": "16px" }, "fallbackUsed": false, "ref": "<figma-url>", "screenshotPath": "<path-to-figma-frame-export.png>" }
   ```
   Export the Figma frame as PNG and set `screenshotPath` so the report shows **live vs design side-by-side**.
   Then run the CLI with `--design-context <path>`.
3. If Figma MCP is unavailable, use fallback (export screenshot / manual measurements), set
   `"fallbackUsed": true, "needsReview": true`, and still pass `--design-context`. Never fabricate values.
4. Without design values, typography/spacing fall back to minimum standards + `advisory` (no design parity).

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
- If the preview redirects to `/password`, the CLI fills the storefront password from
  `shopify.theme.toml` in memory. If no password is configured, stop and ask the tester to use a
  logged-in Chrome profile (`--browser chrome --profile "<name>"`) or a password-free preview URL.
  Never test the password page as the homepage and never print the password.
- Every finding needs evidence + standardRef; missing evidence → `UNKNOWN`/`NEEDS_REVIEW`.
- No fabricated design values. No secrets in output/logs.
- All browser fallbacks are read-only; external writes require explicit approval.
- When `graphify-out/graph.json` exists, query the graph before codebase reads; pass this rule to subagents.
- Report language configurable (vi/en); default en for dev-facing artifacts.