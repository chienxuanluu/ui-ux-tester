# Implementation Plan: Session Output Quality — Dedupe, Spelling Accuracy, Severity Calibration

**Branch**: `002-session-output-quality` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-session-output-quality/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

Three data-quality fixes to the QA session pipeline, verified by audit of 10 Monarc sessions:
(1) dedupe page tasks by (pageId, url, viewport) and upsert page entries in session state —
today alias paths (`/` vs `/home`) run the same page twice and double every finding;
(2) spelling check splits hyphenated words part-by-part and extends the allow list —
"all-terrain"/"TWO-WEEK" are false positives today; (3) severity for design-parity findings
derives from absolute delta thresholds (≤1px typography/padding, ≤2px margin/gap → minor)
instead of hardcoded major.

## Technical Context

**Language/Version**: TypeScript (ESM, Node 22)

**Primary Dependencies**: Playwright, nspell + dictionary-en/dictionary-en-gb, zod (all existing)

**Storage**: Session state JSON (`output_uiux/sessions/<id>/state.json`, gitignored)

**Testing**: Vitest (`tests/unit/`), fixture-based

**Target Platform**: macOS / Node 22 CLI + [CC] plugin runtime

**Project Type**: CLI/plugin (Node)

**Performance Goals**: N/A (correctness fixes; no hot path)

**Constraints**: Finding IDs must stay stable across runs (retest loop depends on them). No schema change to state.

**Scale/Scope**: 3 targeted source files + unit tests; no new files except tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status |
|---|---|
| I. Standards mapping | OK — spelling/advisory stays `minor` + advisory label; parity findings keep design-context ref |
| II. Design parity, no fabrication | OK — thresholds only relabel severity, measurements unchanged |
| III. Evidence & honesty | **Improved** — this feature removes false positives and duplicates, directly serving the no-FP principle |
| IV. Living report / retest loop | OK — unique finding IDs and single page entry make state machine transitions reliable; no status lifecycle change |
| Dev process gates | Design doc approved (brainstorming, 2026-12-11); TDD applies |

No violations. No complexity table entries.

**Post-design re-check**: design touches only `addPageResult` upsert semantics (same schema),
tokenization (pure function), and severity mapping (pure function). Still no violations.

## Project Structure

### Documentation (this feature)

```text
specs/002-session-output-quality/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
└── tasks.md             # (/speckit-tasks output)
```

### Source Code (repository root)

```text
src/
├── cli/commands/run.ts            # task dedupe (L105-110)
├── orchestrator/session.ts        # addPageResult upsert (L44-56)
├── checks/spelling.ts             # hyphen split + ALLOW (L23, L118-136)
└── design/parity.ts               # severityFor(property, delta) (L201-204, L353, L397, L432, L465)

tests/unit/
├── session.test.ts                # (existing, extend) upsert + dedupe
├── spelling.test.ts               # (existing, extend) hyphen cases
└── parity-severity.test.ts        # new: severityFor mapping
```

**Structure Decision**: single-project layout (existing); no new directories.

## Complexity Tracking

No constitution violations to justify.
