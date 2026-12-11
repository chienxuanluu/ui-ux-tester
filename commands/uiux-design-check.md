---
description: Add or refresh section-level design parity in an existing UI/UX QA session.
argument-hint: "--session <id> --design-context <path> [--environment <name>] [--browser chrome --profile <name>]"
---

Run the deterministic design parity refresh. This is **read-only for the theme**: do not edit any
product/theme code.

Steps:
1. Require `--session <id>` and `--design-context <path>`. Ask if missing.
2. If `--environment <name>` is provided, the CLI reads `storefront_password` (or
   `SHOPIFY_STOREFRONT_PASSWORD`) from `shopify.theme.toml`. Never print the password.
3. Run exactly:
   ```bash
   uiux-test design:check $ARGUMENTS
   ```
4. If the CLI reports `Storefront password rejected (401)`, stop. Explain that the `password` key is
   often the Shopify CLI Theme Access token; ask the tester to add `storefront_password`, set
   `SHOPIFY_STOREFRONT_PASSWORD`, or use `--browser chrome --profile "<profile>"` with a profile
   already signed into the store. Do not retry with a guessed password.
5. If the CLI reports `section not found` or `unknown`, list the affected section/selector so the
   tester can fix the design context. Do not modify theme code.
6. Report the session ID, section scores, and the `report.html` path. Mention that the Design parity
   tab has target filters, text/heading diffs, section spacing, and live/design screenshots when the
   design context provides per-section images.