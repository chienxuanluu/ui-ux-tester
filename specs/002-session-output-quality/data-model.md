# Data Model — Session Output Quality

No new entities. Three existing entities change derivation or invariants.

## Session state (`SessionState`)

**Unchanged fields**: schemaVersion, session metadata, concurrency, report, retestRounds.

**Changed invariant** — `session.pages`:
- BEFORE: array of `Page`, appended per completed task; duplicates possible.
- AFTER: at most one `Page` per key `(id, viewport.name)`. Recording a result for an
  existing key replaces that entry in place (idempotent). Order: first-write position
  preserved on replace.

**Validation rules** (map to FR-001/FR-002):
- After any run, `pages` contains no two entries with equal `id` AND equal `viewport.name`.
- Failed page attempts still recorded once (dedupe applies to attempts, not only successes).

## Finding (`Finding`)

**Changed derivation** — severity (design parity only):
- `severityFor(property, delta)`:
  - `fontSize`, `letterSpacing`, `lineHeight`, `paddingTop/Right/Bottom/Left`:
    `|delta| <= 1` → `minor`, else `major`
  - `marginTop/Right/Bottom/Left`, `gap`, `spacingAfter`: `|delta| <= 2` → `minor`, else `major`
  - `width`, `height`, `borderRadius`: `minor` (unchanged)
  - `delta === undefined` (not measured / non-numeric): unchanged current rule
  - properties outside design parity: unchanged rules (FR-009)

**Unchanged**: ID scheme `F-<page>-<checkId>-<hash>` (stability required for retest);
state transitions `open → fixed → in_retest → qa_done | qa_rejected` untouched.

**Unchanged invariant** — findings in state are unique by `id` (existing Map merge).
Task dedupe prevents the duplicate-source problem; the existing merge stays as defense.

## Spelling check (tokenization, internal to `checkSpelling`)

- Token regex keeps matching compounds; each token is then split on `-` and each part
  of length ≥3 (after trimming leading/trailing `-`/`'`) is checked individually.
- ALL-CAPS parts (`/^[A-Z0-9]{2,}$/`) are skipped (stylized labels).
- `ALLOW` set extended: `rolltop`, `cinchgear` (plus existing entries).
- A compound is flagged once per unknown part; issue key stays the lowercased part
  word, so finding IDs remain deterministic across runs.
