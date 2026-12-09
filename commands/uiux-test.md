---
description: Run UI/UX QA on a Shopify theme preview (standards checks, design parity, living report, retest).
argument-hint: "[preview-url | --environment name] [--pages home,collection,pdp] [--language vi|en]"
---

Invoke the `uiux-test` skill to orchestrate QA.

User input: $ARGUMENTS

Steps:
1. If no preview source or pages are provided, ask the user before running.
   If no design source is provided, MUST ask whether the user has Figma (link/screenshot/manual/none) before running.
2. Use the CLI (`uiux-test run/check/retest/report/share/state`) for deterministic work.
3. Spawn `uiux-page-tester` subagents for parallel pages/groups within concurrency caps.
4. Produce a living report in `output_uiux/` and share locally (no external writes).
5. For retest, require tester confirmation when `location_changed` is flagged.