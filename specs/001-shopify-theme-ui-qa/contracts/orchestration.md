# Orchestration Contract: skill + subagents

The product is a Claude Code plugin. The skill is the orchestrator; deterministic work is done by
the `uiux-test` CLI. Subagents provide parallelism and per-page reasoning.

## Skill flow (`skills/uiux-test/SKILL.md`)

1. Parse user input: design source (Figma/screenshot/manual/none), preview source (URL or
   `shopify.theme.toml` environment), and desired pages.
2. If input is missing, ask before running. Offer alternatives when Figma MCP or Shopify Dev MCP
   is unavailable (constitution: availability check first, no silent failure).
3. Create session config and call `uiux-test run` (or spawn subagents that call `uiux-test check`).
4. Spawn page/check-group subagents within configured concurrency caps.
5. Merge partial results into `output_uiux/sessions/<id>/state.json`.
6. Call `uiux-test report`; optionally `uiux-test share`.
7. For retest requests, call `uiux-test retest` and regenerate the report.

## Subagent contract

Each subagent receives:

- Session ID and its assigned page/check group.
- The graphify rule (query `graphify-out/graph.json` before codebase reads when it exists).
- The relevant catalogue rules and standard references.
- Output schema (`contracts/report.schema.json`) and language (`vi`/`en`).
- Browser policy: built-in browser for exploration/visual review; Playwright for automated checks;
  Claude in Chrome only as read-only fallback when built-in browser is unavailable.
- Hard rules: do not edit product/theme code; do not fabricate design values; missing evidence →
  `UNKNOWN`/`NEEDS_REVIEW`; no external writes without approval.

Each subagent writes a partial result file and evidence, then returns a short summary. It does not
write the final session state directly; the orchestrator merges to avoid races.

## Concurrency defaults

| Setting | Default | Max |
|---|---|---|
| maxPages | 3 | 8 |
| maxGroupsPerPage | 2 | 4 |
| maxContexts | 6 | 12 |

Caps are configurable per session. A failed page/group must not abort the whole session.

## Fallback policy

| Missing resource | Fallback |
|---|---|
| Figma MCP | Export screenshot / manual measurements; mark `NEEDS_REVIEW` |
| Shopify Dev MCP | Use catalogue + existing knowledge; do not block checks |
| Built-in browser | Claude in Chrome read-only, or Playwright channel Chrome |
| Both browser fallbacks unavailable | Stop browser-dependent work and report to tester |

ClickUp and Google Sheets are not integrated in v1. Report sharing is local + tunnel instructions.