---
name: uiux-design-check
description: Add or refresh section-level design parity in an existing UI/UX QA session. Use when the user asks to update design parity, re-check Figma parity, or run design:check for a session.
---

# /uiux-design-check — refresh design parity

Run the deterministic design parity refresh for an existing session. This is **read-only for the
theme**: do not edit product/theme code.

## Flow

1. Require `--session <id>` and `--design-context <path>`. Ask if missing.
2. If `--environment <name>` is provided, the CLI reads `storefront_password` (or
   `SHOPIFY_STOREFRONT_PASSWORD`) from `shopify.theme.toml`. Never print the password.
3. Run exactly:
   ```bash
   uiux-test design:check $ARGUMENTS
   ```
4. If the CLI reports `Storefront password rejected (401)`, stop. Explain that `password` in
   `shopify.theme.toml` is often the Shopify CLI Theme Access token, not the storefront password.
   Ask for `storefront_password`, `SHOPIFY_STOREFRONT_PASSWORD`, or a Chrome profile already signed
   into the store. Do not retry with a guessed password.
5. If a section is `unknown` / `section not found`, list the affected section and selector so the
   tester can fix the design context. Do not modify theme code.
6. Report the session ID, section scores, and `report.html` path. Mention the Design parity tab:
   target filters, heading text, spacing A→B, live/design screenshots (when images are provided),
   and sourceFile.

## Notes

- `--environment` only provides the storefront password; it does not start `shopify theme dev`.
- The session's stored preview URL must still be reachable.
- Never commit `shopify.theme.toml` or `output_uiux/`.