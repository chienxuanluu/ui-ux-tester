# Research — Session Output Quality

Phase 0 consolidated findings. No NEEDS CLARIFICATION remained after the approved
design doc; research below verifies each decision against the actual code.

## R1: Duplicate pages — where duplication enters

**Decision**: Dedupe tasks at build time + upsert in `addPageResult`.

**Rationale**: Verified root cause. `src/cli/commands/run.ts:105-110` builds one task
per (pagePath × viewport); pageId is derived by normalizing the path
(`run.ts:108`), so `/` and `/home` both normalize to `home`. The audited session
`session-1796954459089` ran pages `['/home', '/']` (2 entries in state with identical
pageId/url/viewport) — confirming both paths produce tasks. `addPageResult`
(`src/orchestrator/session.ts:44-56`) then pushes a second `Page` entry and merges
findings by ID into `state.findings` (Map, dedup by id) — BUT finding IDs embed a hash
of content, and duplicate runs produce the same ID only when deterministic; the audited
state showed the same finding title under two different hashed IDs, so the Map dedupe
is insufficient. Two layers (task dedupe + upsert) defend both the run path and any
future caller (retest, design-check).

**Alternatives considered**:
- Dedupe only at report render: rejected — state stays corrupt for the retest loop
  (constitution IV).
- Dedupe by URL only (ignoring pageId): rejected — different pages can share a URL
  with different targets in theory; keying on (pageId, url, viewport.name) is precise.

## R2: Spelling — hyphenated word handling

**Decision**: Split tokens on `-`, check each part; keep ALL-CAPS skip; extend ALLOW.

**Rationale**: `src/checks/spelling.ts:118` regex `[\p{L}][\p{L}'-]{2,}` matches the
whole compound as one token; nspell has no compound support. Splitting on `-` and
checking parts ≥3 chars catches "Colection-sale" (flags "Colection") while passing
"all-terrain" (both parts valid). ALL-CAPS parts ("TWO-WEEK") are already skipped by
the `/^[A-Z0-9]{2,}$/` guard at L122 once split ("TWO", "WEEK" both match). Existing
unit test file `tests/unit/spelling.test.ts` mocks Playwright Page; same pattern extends.

**Alternatives considered**:
- Generic `WORD-WORD` allow pattern: rejected — hides real typos inside compounds.
- Switch to a spellcheck library with compound support (e.g., hunspell compounds):
  rejected — dependency churn for a problem one `split('-')` solves.

## R3: Severity — delta thresholds

**Decision**: `severityFor(property, delta)` — typography/padding ≤1px → minor,
margin/gap/spacingAfter ≤2px → minor, else major. `width`/`height`/`borderRadius`
keep current minor. Non-numeric or missing delta keeps current behavior (major, or
existing property rule).

**Rationale**: Verified all severity assignment sites in `src/design/parity.ts`:
`severityFor` at L201-204 takes only `property`; call sites L353 (element not found —
keep major, unknown status anyway), L397 (measured comparison — has `cmp.delta`
available), L432/L465 (spacingAfter — has `cmp.delta`). Element-level tolerance
(`NUMERIC_TOLERANCE` L30-47) already defines per-property pass thresholds; severity
thresholds are a coarser overlay on top (1px/2px), chosen in the approved design doc.
Delta values may be floats (e.g., 0.7999… from -3.2 vs -4 letterSpacing) — compare
with `Math.abs(delta)`, inclusive bounds.

**Alternatives considered**:
- Reuse `NUMERIC_TOLERANCE` as severity thresholds: rejected — those values are match
  tolerances (fontSize 0.5px); conflating them would relabel barely-passing items
  and change pass/fail semantics indirectly.
- Per-section contextual severity: rejected — no evidence needed yet (design doc).

## R4: Incidental finding — status literals in parity.ts

While researching R3, two suspicious status string literals were found in
`src/design/parity.ts` (L369 and L442) that look like misplaced secrets rather than
the intended `fail` status. Flagged to the user for confirmation. The implementation
plan replaces them with `'fail'` as part of this feature (they are on lines this
feature already touches for severity), and if they are real credentials the user
must rotate them. Recorded here so tasks.md carries it.
