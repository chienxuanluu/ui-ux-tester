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
  [--groups typography,spacing,dom-w3c,a11y] \
  [--viewports desktop,mobile] \
  [--language vi|en] \
  [--figma-ref <file/frame>] \
  [--max-pages 3] [--max-groups-per-page 2] [--max-contexts 6] \
  [--timeout-ms 600000] \
  [--config <path>]
```

- Requires either `--preview-url` or `--environment`. Missing input → exit 2 with a question payload.
- `--environment` reads `shopify.theme.toml`, starts `shopify theme dev`, and uses the local URL.
- Writes `output_uiux/sessions/<id>/state.json`, partial results, and evidence.
- Exit 0 when all selected pages complete; exit 3 when some pages fail but session state is saved.

### `uiux-test check`
Run one page or one check group inside an existing session (used by subagents).

```
uiux-test check --session <id> --page <pageId> [--group <group>] [--viewport <name>]
```

- Writes a partial result file; orchestrator merges it into session state.
- Does not modify product/theme code. Read-only against the preview.

### `uiux-test retest`
Re-run findings after dev reports fixes.

```
uiux-test retest --session <id> [--findings <id,id,...>]
```

- Recomputes evidence, matches stable finding IDs, appends history.
- Only this command (runner/agent) may set `qa_done` or `qa_rejected`.
- `qa_rejected` requires a reason and new evidence.
- If a finding is marked `location_changed` (selector changed), the runner must not finalize
  `qa_done`/`qa_rejected` until the tester confirms the match.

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