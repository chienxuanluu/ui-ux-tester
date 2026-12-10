---
description: Run UI/UX QA on a Shopify theme preview (standards checks, design parity, living report, retest).
argument-hint: "[preview-url | --environment name] [--pages home,collection,pdp] [--language vi|en] [--headed] [--browser chromium|chrome] [--profile name|path] [--link local|share|...]"
---

Invoke the `uiux-test` skill to orchestrate QA.

User input: $ARGUMENTS

Steps:
1. Run preflight before choosing browser/link:
   `uiux-test preflight --theme-dir . --pages <pages> --viewports <viewports> [--environment <name>|--preview-url <url>] [--figma-ref <ref>] [--design-context <path>] --json`
   Show the template → sections → settings/blocks mapping and all missing inputs.
   Show the machine recommendation (`--max-pages`, `--max-groups-per-page`, `--max-contexts`) and
   use it for the run unless the tester overrides it.
   Do not proceed while preflight has errors. If mobile is selected without mobile design evidence,
   ask for a mobile frame/screenshot/measurements or explicit standards-only approval.
2. If no preview source or pages are provided, ask the user before running.
   If no design source is provided, MUST ask whether the user has Figma (link/screenshot/manual/none) before running.
   Ask whether the tester wants to watch the browser: (a) headless default, (b) `--headed`,
   or (c) `--headed --browser chrome`.
   Ask which browser engine: (a) Chromium default, (b) Chrome with a real profile
   (`--browser chrome --profile "<name>"`), or (c) Chrome temporary profile (`--browser chrome`).
   If the preview redirects to `/password`, the CLI fills the storefront password from
   `shopify.theme.toml`; if none is configured, ask for a logged-in Chrome profile or password-free URL.
   With `--environment`, run `uiux-test links --environment <name> --json`, show the links
   (recommend `local`), and ask which one to test; pass `--link <kind|number|url>` to `run`.
3. Use the CLI (`uiux-test run/check/retest/report/share/state`) for deterministic work.
4. Spawn `uiux-page-tester` subagents for parallel pages/groups within concurrency caps.
5. Produce a living report in `output_uiux/` **inside the target project where the test runs** (cwd),
   not the plugin repo. Add `output_uiux/` to the target project's `.gitignore` if missing.
   Share locally (no external writes).
6. For retest, require tester confirmation when `location_changed` is flagged.