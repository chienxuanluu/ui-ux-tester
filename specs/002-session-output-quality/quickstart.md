# Quickstart — Session Output Quality

Validation guide for the three fixes. Prerequisites: Node 22, deps installed
(`npm ci`), `npm test` runnable.

## 1. Unit validation (primary gate)

```
npm test -- tests/unit/session.test.ts tests/unit/spelling.test.ts
npm test -- tests/unit/parity-severity.test.ts
```

Expected:
- `addPageResult` called twice with same (pageId, viewport) → state has one entry.
- spelling: "all-terrain", "TWO-WEEK", "rolltop", "cinchgear" → no finding;
  "Colection" and "Colection-sale" → finding on "Colection".
- severity: fontSize delta 0.8 → minor; letterSpacing delta 0.8 → minor;
  margin delta 2 → minor (inclusive); gap delta 2.1 → major; delta undefined →
  unchanged rule.

## 2. End-to-end regression (Monarc audit replay)

Prerequisite: Monarc preview or any storefront preview; page paths `['/', '/home']`.

```
node dist/cli.js run --preview-url <url> --pages /,/home --figma-ref <figma-url> ...
```

Expected in `output_uiux/sessions/<id>/state.json`:
- `session.pages` has exactly 1 `home` entry per viewport.
- No two findings with the same title.
- No finding for "all-terrain", "TWO-WEEK", "CARRY-ON", "rolltop", "cinchgear";
  "Colection" still present.
- Findings with |delta| ≤1px (typography/padding) or ≤2px (margin/gap) are `minor`.
- Spot-check (SC-004): pick 10 findings, verify each severity matches its delta
  per data-model.md rules without opening evidence.

## 3. Idempotence check (retest path)

Run the same command twice with the same `--session-id`; state remains
single-entry per (page, viewport).
