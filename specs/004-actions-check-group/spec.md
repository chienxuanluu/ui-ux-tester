# Feature Specification: Actions Check Group

**Feature Branch**: `004-actions-check-group`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Automated actions check group: config-driven JSON action plan (--actions) to verify interactive storefront behaviors — quickview, variant change, add-to-cart/cart drawer, mobile menu — with four catalogue rules (actions.trigger-missing, actions.no-effect, actions.close-failed, actions.focus-return), before/after evidence screenshots, page-state restoration by reloading the pre-action URL, run/check/retest wiring, and local fixture scenarios covering happy path and each failure mode. Design source: docs/superpowers/specs/2026-12-11-actions-check-group-design.md"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Verify declared theme actions automatically (Priority: P1)

A tester preparing a theme review declares the actions that matter for each page — quickview
opens, variant selection updates the price, add-to-cart opens the cart drawer, mobile menu
opens and closes. When the automated run executes, each declared action is exercised on the
page it belongs to, and the report shows these behaviors as checked with visual evidence
instead of leaving them on a manual checklist.

**Why this priority**: This is the missing third of the original QA scope (typo, spacing,
action). Without it, the most conversion-critical behaviors are never machine-checked.

**Independent Test**: Provide an action plan for a local fixture page where every declared
action works; run the review; confirm every action appears checked with before/after
evidence and no action findings.

**Acceptance Scenarios**:

1. **Given** a page with a working quickview trigger and a plan declaring it, **When** the review runs, **Then** the quickview action is reported as passing with visual evidence.
2. **Given** a plan declaring a variant selection by option label, **When** the review runs, **Then** choosing that option is performed and the expected result is observed.
3. **Given** a plan declaring add-to-cart with a cart drawer expectation and a close step, **When** the review runs, **Then** the drawer opens, closes, and focus returns to the trigger.

---

### User Story 2 - Get actionable findings when an action breaks (Priority: P1)

When a declared action does not behave as expected, the tester receives a finding that names
the action, explains what was observed instead, and shows before/after screenshots — the
same evidence quality as typography, spacing and accessibility findings.

**Why this priority**: An automated check that cannot explain a failure is not usable in a
developer handoff. The report is the product.

**Independent Test**: Run the plan against a fixture page with each failure mode in turn
(missing trigger, no visible change, drawer that will not close, focus not returned) and
confirm each produces its own finding with reason and evidence.

**Acceptance Scenarios**:

1. **Given** a plan action whose trigger does not exist on the page, **When** the review runs, **Then** a trigger-missing finding is reported with the action name and the missing selector.
2. **Given** a trigger that is clicked but nothing changes, **When** the review runs, **Then** a no-effect finding reports the expectation and the elapsed wait.
3. **Given** a drawer that opens but ignores the close step, **When** the review runs, **Then** a close-failed finding is reported with the drawer still visible in the after screenshot.
4. **Given** a drawer that closes but leaves focus elsewhere, **When** the review runs, **Then** a lower-severity focus-return finding is reported.
5. **Given** an action whose interaction throws (e.g. the element detaches), **When** the review runs, **Then** the action is reported as not run with the error reason, and the page is not marked failed.

---

### User Story 3 - Actions never corrupt the rest of the review (Priority: P2)

Because actions click and select on a live page, the tester trusts that after each action the
page is left exactly as it was, so other findings, screenshots and the next action describe
the real page and not a leftover drawer or changed variant.

**Why this priority**: Without restoration, one broken action would poison every subsequent
result — a silent quality regression across the whole report.

**Independent Test**: Run a plan whose drawer cannot be closed, followed by a marker check;
confirm later checks still see the clean page and the final page screenshot shows no drawer.

**Acceptance Scenarios**:

1. **Given** a failing close step, **When** the next action runs, **Then** it starts from the pre-action page state.
2. **Given** any completed action, **When** the review finishes, **Then** the page-level screenshot and other groups' findings show the unmodified page.
3. **Given** an action that changes the URL, **When** restoration happens, **Then** the page returns to the URL it had before that action.

---

### User Story 4 - Retest action findings without false green (Priority: P3)

After a developer fixes an action bug, the tester retests that finding. The retest either
re-exercises the declared action or clearly refuses when the action plan is unavailable —
it never records a pass because nothing was tested.

**Why this priority**: The retest lifecycle is the core of the QA loop; a false "QA done"
would ship a broken conversion path.

**Independent Test**: Retest an action finding with no plan (expect refusal, finding
unchanged) and with the recorded plan (expect a real re-run).

**Acceptance Scenarios**:

1. **Given** an action finding and no recorded plan, **When** retest runs, **Then** it exits with a clear error and the finding status is unchanged.
2. **Given** an action finding and a recorded plan, **When** retest runs, **Then** the action is re-exercised and the finding status reflects the actual result.

---

### Edge Cases

- The trigger is hydrated by theme JavaScript and appears after load: the check waits up to the declared timeout before calling it missing.
- Several elements match the trigger selector: the first visible-and-enabled match is used.
- The trigger exists but is hidden or disabled (common at mobile width): this is a trigger-missing failure with the specific reason, not a pass.
- A variant select carries variant IDs as values and labels as visible text: the plan states which one to use.
- The plan names a page that is not in the run's page list: the run refuses at startup instead of silently skipping.
- The action plan file is missing or malformed: the run refuses before launching the browser.
- Add-to-cart on a real preview adds an item to the test store's cart: documented behavior, opt-in by declaring the action.
- An action mutates the page and the theme throws while restoring: the page is reloaded to remove the mutation.
- No plan is provided: the actions group produces no results and no findings (it is not an all-clear).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST accept a declared action plan covering quickview, variant change, add-to-cart/cart drawer, and menu open/close.
- **FR-002**: Each declared action MUST be matched to the page it belongs to; actions for other pages MUST NOT execute there.
- **FR-003**: A plan that references a page outside the configured page list MUST be rejected before any page is tested, with a message naming the offending entry.
- **FR-004**: For each action, the system MUST resolve the trigger, perform the interaction (click or selection), and observe the declared expectation within a bounded time.
- **FR-005**: A missing, hidden, or disabled trigger MUST produce a failure that names the action and the reason; it MUST NOT pass silently.
- **FR-006**: An interaction that produces no expected change MUST produce a finding stating the expectation and how long it waited.
- **FR-007**: When a close step is declared, the system MUST verify the target is no longer visible and MUST report a finding when it is not.
- **FR-008**: When focus return is declared, the system MUST verify focus is back on the trigger and report a lower-severity finding when it is not.
- **FR-009**: Every action finding MUST carry before/after visual evidence and the observed state; an interaction error MUST be recorded as not run with the error reason and MUST NOT fail the page.
- **FR-010**: After every action the system MUST restore the page to its pre-action state, including actions that changed the URL, so subsequent checks, actions, and screenshots describe the clean page.
- **FR-011**: The actions group MUST be available from the run, single-page check, and retest flows.
- **FR-012**: Retesting an action finding without an available plan MUST refuse with a clear message and leave the finding unchanged; retest MUST accept an explicit plan override.
- **FR-013**: The session MUST record enough information about the plan used (its location and action count) to support retest.
- **FR-014**: Throwing or hanging theme scripts MUST NOT hang the review: each action is bounded and reported.
- **FR-015**: All scenarios MUST be executable against local fixtures with no external services; the session produced MUST remain schema-valid for downstream tooling.
- **FR-016**: The group MUST report coverage honestly: an action not exercised (no plan, wrong page) MUST never appear as checked or passing.

### Key Entities

- **Action plan**: the tester's declaration of which interactions matter, for which pages, and what each should do.
- **Action declaration**: one interaction — trigger, interaction kind, expectation, optional close step, optional focus-return assertion, timeout.
- **Action result**: the outcome recorded per action and rule — pass, fail with reason, or not run with error.
- **Session plan record**: the plan location and action count stored with a session so retest can reproduce the action coverage.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A tester can add action coverage to an existing review by providing one plan file, with no code changes.
- **SC-002**: 100% of declared actions on a page are either checked or explicitly reported (fail/not run); none disappear silently.
- **SC-003**: Every action failure includes before/after screenshots and a reason a developer can act on without asking follow-up questions.
- **SC-004**: A review containing a broken action produces the same number of findings for every other group as the same review without actions (zero contamination).
- **SC-005**: Retesting an action finding either reflects the real current behavior or refuses; zero findings are marked done without being exercised.
- **SC-006**: The full actions test suite runs locally with no external network calls.

## Assumptions

- Testers can name element selectors for their theme; heuristics that guess selectors are explicitly out of scope for v1.
- The store under test is a development/preview store, so cart mutations from add-to-cart are acceptable; testers omit that action when they do not want them.
- Checkout, payment, apps, and iframes remain out of scope, consistent with the plugin's existing exclusions.
- Existing check/retest flows and the machine-readable report contract continue to be the integration points.