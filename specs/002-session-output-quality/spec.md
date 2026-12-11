# Feature Specification: Session Output Quality — Dedupe, Spelling Accuracy, Severity Calibration

**Feature Branch**: `002-session-output-quality`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Session output quality fixes: dedupe duplicate page entries, spelling false positives on hyphenated words, severity calibration by delta thresholds. Design doc: docs/superpowers/specs/2026-12-11-session-output-quality-design.md"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - QA tester gets one entry per page and viewport (Priority: P1)

A QA tester runs a session where the page list contains multiple paths that resolve to the same rendered page (e.g., `/` and `/home` on a storefront preview). The final report and state file must show each page exactly once per viewport, and findings must appear once each. Today the same page runs twice, doubling every finding and making the retest workflow noisy (dev fixes a bug, retest still shows it "open" under a second duplicated ID).

**Why this priority**: Duplicate findings directly break the retest lifecycle — the core value proposition of the bug report. Every downstream consumer (report, retest, ClickUp handoff) inherits the corruption.

**Independent Test**: Run a session against a preview with page paths `['/', '/home']`; verify the state contains a single entry for that page per viewport and every finding ID is unique.

**Acceptance Scenarios**:

1. **Given** a session configured with page paths that normalize to the same page id, **When** the session completes, **Then** each page id appears exactly once per viewport in the session state, and no finding is duplicated.
2. **Given** a page result is recorded twice for the same page and viewport (e.g., re-recorded by another command), **When** the result is added to the session state, **Then** the existing entry is replaced in place rather than appended, so the state remains idempotent.

### User Story 2 - Spelling check flags only real typos (Priority: P2)

A QA tester reviews the typography findings. Hyphenated compound words such as "all-terrain", "TWO-WEEK", "CARRY-ON" and known storefront terms such as "rolltop" or "cinchgear" must NOT be reported as spelling errors, while genuine typos like "Colection" must still be caught. Reviewers currently drown in false positives and start ignoring the spelling section entirely.

**Why this priority**: False positives erode trust in the whole report; but unlike duplicates they don't corrupt state, so they rank second.

**Independent Test**: Run the spelling check against copy containing "all-terrain", "TWO-WEEK", "rolltop", "cinchgear", and "Colection"; only "Colection" is reported.

**Acceptance Scenarios**:

1. **Given** visible storefront copy containing hyphenated compounds whose parts are all valid words, **When** the spelling check runs, **Then** no finding is raised for those compounds.
2. **Given** copy containing a genuine misspelling joined by a hyphen to a valid word (e.g., "Colection-sale"), **When** the spelling check runs, **Then** the misspelled part is still flagged.
3. **Given** copy containing known brand/product terms added to the allow list, **When** the spelling check runs, **Then** those terms are not flagged.

### User Story 3 - Severity reflects real impact of small measurement deltas (Priority: P3)

A developer receives the bug report and triages by severity. Design-parity mismatches whose measured difference is within small absolute thresholds must be labeled minor, because they are sub-perceptual; only differences above the thresholds (or affecting layout structure) stay major. Today nearly every finding is major (212 of 231 in the audited session), including a 0.8px letter-spacing delta, so triage by severity is useless.

**Why this priority**: Calibration improves triage quality but does not block the core workflow.

**Independent Test**: Inspect a session report; findings with tiny deltas are minor, larger deltas major, and the distribution is no longer ~90% major.

**Acceptance Scenarios**:

1. **Given** a typography/padding measurement difference of at most 1px, **When** the finding is created, **Then** its severity is minor.
2. **Given** a margin/gap measurement difference of at most 2px, **When** the finding is created, **Then** its severity is minor.
3. **Given** any difference above those thresholds, **When** the finding is created, **Then** its severity is major (unchanged from today).
4. **Given** findings from other check groups (a11y, DOM/W3C, spelling), **When** severities are assigned, **Then** those groups keep their current severity rules.

### Edge Cases

- Page paths that differ only by trailing slash or case (`/Home` vs `/home`) normalize to the same page id — dedupe must treat them as one page.
- A word with leading/trailing hyphens or apostrophes ("—backpacks—") must be trimmed before checking.
- An all-uppercase hyphenated brand label ("TWO-WEEK") is skipped entirely as stylized text, but a mixed-case hyphenated word is checked part by part.
- A session where every page fails to load: dedupe still applies; the state lists each attempted page once with failed status.
- Threshold comparison on the boundary (exactly 1px / exactly 2px) resolves to minor (inclusive).
- Rounding artifacts in computed values (e.g., -3.2px vs -4px reported as 0.8 delta) must be treated as their absolute difference, not re-rounded.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST execute each distinct (page, viewport) combination at most once per session, regardless of how many configured page paths resolve to it.
- **FR-002**: The system MUST record at most one page entry per (page id, viewport) in the session state; a re-recorded result MUST replace the existing entry rather than append.
- **FR-003**: The system MUST keep findings unique — a finding recorded for the same page and element must not appear twice in the session state.
- **FR-004**: The spelling check MUST evaluate hyphenated words part by part; only parts that are themselves unknown words may be flagged.
- **FR-005**: The spelling check MUST NOT flag all-uppercase stylized labels (e.g., "TWO-WEEK") as spelling errors.
- **FR-006**: The spelling check MUST NOT flag terms on the storefront allow list, which includes at least the brand/product terms observed in the audited store ("rolltop", "cinchgear").
- **FR-007**: Design-parity findings MUST be assigned severity minor when the absolute measured difference is at most 1px for typography and padding properties.
- **FR-008**: Design-parity findings MUST be assigned severity minor when the absolute measured difference is at most 2px for margin/gap/section-spacing properties.
- **FR-009**: Findings from check groups other than design parity MUST retain their existing severity assignment rules.

### Key Entities

- **Session state**: The machine-readable record of a QA session — pages tested, findings, retest rounds, report references. This feature changes how page results are recorded (unique per page+viewport) and how finding severity is derived.
- **Finding**: A single issue reported to developers — identity, severity, expected/actual measurement, evidence. This feature changes identity stability (no duplicates) and severity derivation (delta thresholds).
- **Spelling check**: The advisory typography pass over visible storefront copy. This feature changes which words it flags (hyphen splitting, allow list).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a session whose page list contains alias paths to the same page, the report shows exactly one section per page and zero duplicated finding titles.
- **SC-002**: On the audited storefront home page, spelling findings drop from 10+ false positives to only genuine misspellings (e.g., "Colection"); hyphenated compounds and allow-listed brand terms produce zero findings.
- **SC-003**: In a re-run of the audited session, the share of findings labeled major no longer exceeds roughly half; sub-threshold deltas (≤1px/≤2px) are all minor.
- **SC-004**: A developer triaging by severity can distinguish "fix now" from "cosmetic" without opening evidence — verified by the QA tester spot-checking ten findings against their deltas.

## Assumptions

- Absolute delta thresholds (1px/2px) are acceptable stand-ins for perceptual impact; no per-section contextual tuning in this feature.
- The audited store's vocabulary (brand terms) is representative; the allow list will grow over time but starts from the observed terms.
- Existing report, state schema, and retest flow stay unchanged apart from the corrected content (fewer duplicates, corrected severities).
- Units are compared in pixels; non-pixel computed values keep current severity behavior.
