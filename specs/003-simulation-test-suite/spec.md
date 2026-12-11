# Feature Specification: Simulation Test Suite for Failure Modes

**Feature Branch**: `003-simulation-test-suite`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Plugin simulation test suite: local fixture-server test scenarios covering failure modes before running against a real Shopify preview — storefront password gate blocking the preview, missing/failed design source (Figma unavailable), per-finding evidence screenshot capture failure, page navigation timeout/failed pages, alias page paths, partial check-group failures, and report/state integrity under these degraded conditions"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - QA tester simulates a blocked storefront before touching the real one (Priority: P1)

A QA tester wants confidence that when the real Shopify preview is unreachable or gated (storefront password shown, wrong password, 401 from an unexpected path), the tool behaves predictably: it either recovers with the configured password, or fails that page with actionable guidance — never a hang, a silent skip, or a corrupted session. All of this must be provable on a local simulated storefront, without a real Shopify store.

**Why this priority**: The password gate is the most common first-run blocker (observed in audited sessions: pages "failed" with empty check results). Every other capability is unusable if the tool can't get past the gate or fail cleanly.

**Independent Test**: Serve a local fixture storefront with a password page and run the tool against it; verify recovery with a correct password, actionable failure with a wrong/missing password, and a clean session record in each case.

**Acceptance Scenarios**:

1. **Given** a fixture storefront that serves a password gate at `/password`, **When** the run uses the configured password, **Then** the gate is filled, the page is checked, and the session records the page as completed.
2. **Given** the same gated fixture, **When** the configured password is wrong, **Then** the page fails with a message naming the gate and how to fix the password — and no findings are fabricated for the gated content.
3. **Given** a gated fixture with no password configured, **When** the run executes, **Then** the page fails with guidance on where to configure the password, rather than timing out.
4. **Given** a fixture storefront that rejects with 401 at an unexpected path (not `/password`), **When** the run executes, **Then** the gate is still detected and handled.

### User Story 2 - Missing or failed design source degrades gracefully (Priority: P2)

When the Figma design source is missing, unreachable, or returns an error, the run must continue as standards-only advisory checks with the design source clearly marked in the session (never `none` when a Figma reference was given and failed — it must record the failure), and the report must not fabricate design parity findings.

**Why this priority**: Audited sessions show design source flipping between `figma`, `screenshot`, and `none` inconsistently; a silent fallback to "none" makes the team believe parity was checked when it wasn't.

**Independent Test**: Point the run at an invalid Figma reference against the fixture storefront; verify the session marks the design source as failed-with-fallback and the report contains no parity findings.

**Acceptance Scenarios**:

1. **Given** a Figma reference that cannot be loaded (unreachable or erroring), **When** the run executes, **Then** the session records the design source with the attempted reference and the fact that a fallback was used (or checks were skipped), and standard checks still run to completion.
2. **Given** no design source provided and no explicit opt-out, **When** the run is requested, **Then** the run refuses with guidance on the three options (Figma, design context file, or standards-only) — no silent standards-only fallback.
3. **Given** an explicit standards-only opt-out, **When** the run executes, **Then** it completes with checks and the report clearly labels the absence of design parity.

### User Story 3 - Evidence capture failure per finding never blocks or corrupts the session (Priority: P2)

Each finding normally carries a focused screenshot (element crop + annotated context). If capture fails for an individual finding (element detached, animation mid-flight, screenshot timeout), the finding must still appear with its computed-style evidence and a marker that the visual evidence is missing — one failed capture must not abort the page, the run, or the other findings.

**Why this priority**: Constitution III requires evidence per finding; the missing-evidence path must be explicit (`UNKNOWN`/`NEEDS_REVIEW`-style marker), not a dropped finding.

**Independent Test**: Run against a fixture page with an element that disappears when screenshotted; verify the finding survives with a missing-visual marker and sibling findings keep their screenshots.

**Acceptance Scenarios**:

1. **Given** a fixture page where one target element detaches on interaction, **When** evidence capture runs, **Then** that finding is still reported with computed-style evidence and an explicit missing-visual marker, and the run completes.
2. **Given** the same page, **When** the run finishes, **Then** sibling findings on stable elements retain their captured screenshots.

### User Story 4 - Page failures and alias paths leave a coherent session (Priority: P1)

When a page fails mid-run (navigation timeout, server error) or when multiple configured paths resolve to the same rendered page, the session state must stay coherent: one entry per page and viewport, failed pages recorded once with failure status, other pages unaffected, and the overall session status reflecting the failure without losing successful results.

**Why this priority**: Observed in the audit — sessions where alias paths ran the same page twice, and sessions where a single page failure left ambiguous state (`home:completed` + `home:failed` as two entries).

**Independent Test**: Configure paths `['/', '/home']` against a fixture where `/home` 404s (or times out); verify exactly two page entries (`home` completed or failed — one each of distinct URL), findings merged without duplicates, and a session-level failed status with all successful page results intact.

**Acceptance Scenarios**:

1. **Given** paths `['/', '/home']` where both render the same page, **When** the run completes, **Then** the session has one entry per (page, viewport) and no duplicated findings (regression of 002 fixes at the run level).
2. **Given** one page that times out on navigation, **When** the run completes, **Then** that page is recorded once with failed status and a reason, the other pages keep full results, and the session status is failed.
3. **Given** all pages failing, **When** the run completes, **Then** the session still produces a valid, readable report listing each failed page once.

### User Story 5 - Partial check-group failure is visible, not silent (Priority: P3)

If one check group errors mid-page (e.g., the accessibility engine fails to load), the remaining groups still run, and the session/report shows the failed group explicitly as not-run-with-reason, rather than the group vanishing from the phase coverage.

**Why this priority**: A silently vanished group would make the report claim more coverage than it delivered — a trust issue, but rarer than the above.

**Independent Test**: Simulate a group failure against the fixture storefront; verify the report lists the group with its failure reason and the other groups complete.

**Acceptance Scenarios**:

1. **Given** one check group that throws during execution, **When** the run completes, **Then** the session records that group as failed/not-run with a reason, and the remaining groups produce their normal results.

### Edge Cases

- Password gate appears only on some pages (session cookie expires mid-run): later pages fail with gate guidance, earlier results preserved.
- Fixture server dies mid-run: pages fail with connection errors recorded once each; no fabricated findings; process exits non-zero.
- Evidence directory is not writable: run still completes with computed-style evidence and missing-visual markers.
- A page that never finishes loading within the configured timeout: recorded as failed with the timeout named.
- Two viewports where only mobile fails (layout crash): desktop results intact, mobile recorded failed.
- Design context file provided but malformed: same treatment as Figma failure — recorded, standards checks continue.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The suite MUST simulate a gated storefront locally (password page, wrong-password rejection, 401 at unexpected path) and verify recovery or actionable failure for each gate variant, without any real Shopify store.
- **FR-002**: A failed or missing design source MUST be recorded in the session with the attempted reference and the fallback/skip taken; the run MUST NOT silently relabel it as if no design source was requested.
- **FR-003**: With no design source and no explicit opt-out, the run MUST refuse with guidance listing the available options.
- **FR-004**: An explicit standards-only opt-out MUST complete the run with the absence of design parity clearly labeled in the report.
- **FR-005**: A failed visual-evidence capture for one finding MUST NOT drop that finding, abort the page, or affect sibling findings; the finding MUST carry an explicit missing-visual marker in addition to its computed-style evidence.
- **FR-006**: A page that fails (timeout, connection error, server error) MUST be recorded exactly once per (page, viewport) with a failure reason; successful pages' results MUST be unaffected.
- **FR-007**: Alias page paths MUST yield one session entry per (page, viewport) and no duplicated findings (end-to-end regression of feature 002 at run level, not only unit level).
- **FR-008**: When all pages fail, the session MUST still produce a valid report listing each failed page once.
- **FR-009**: A check group that errors MUST appear in the session/report as not-run with a reason, while remaining groups complete normally.
- **FR-010**: All scenarios MUST run against local fixtures (simulated storefront) — no network dependency on Shopify, Figma, or any external service in the suite's happy path.
- **FR-011**: Each degraded-condition session produced by the suite MUST still satisfy the machine-readable state contract (schema-valid), so downstream retest tooling can consume it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All simulated failure scenarios (gate variants, design-source failures, evidence-capture failure, page failures, alias paths, group failure) pass as automated tests on a clean checkout with no external network access.
- **SC-002**: For every degraded scenario, the produced session state validates against the report schema — 100% of generated states in the suite are contract-valid.
- **SC-003**: In the evidence-capture-failure scenario, the affected finding is present with a missing-visual marker and 100% of sibling findings retain their screenshots.
- **SC-004**: In the page-failure scenarios, each failed page appears exactly once in the session, and no successful page loses any result.
- **SC-005**: After this suite lands, running the tool against a real Shopify preview for the first time (the Monarc T018 replay) encounters no failure mode that the suite did not already simulate.

## Assumptions

- The existing local fixture server and storefront fixtures (password pages, home/collection pages) are the base; new fixture pages are added as scenarios require rather than building new infrastructure.
- Simulating a "failing" check group or a disappearing element uses existing fixture techniques (scripted pages); no new mocking framework.
- The 002 fixes (dedupe, upsert, spelling, severity) are already merged; this suite locks them in at the end-to-end level.
- Network-isolation means no external service is required for the suite to pass; the developer machine still runs a local browser (Playwright/Chromium).
