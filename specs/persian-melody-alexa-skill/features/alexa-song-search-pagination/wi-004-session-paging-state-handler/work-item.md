---
id: WI-004
title: Session Paging State Handler
status: implemented-awaiting-review
date_created: 2026-06-02
date_target_start:
owner:
priority: p1
feature: Alexa Song Search with Paged Results
phase: Phase 3 - Session pagination progression and termination
---

# Work Item: WI-004 Session Paging State Handler

## Overview

Implement session-stateful pagination so users can request additional pages and receive the next up-to-five songs in correct order without repeats.

## Description

This work item provides the state management and continuation mechanics required after first-page delivery. It stores paging context in session attributes and serves subsequent pages on next-page intent requests.

Core deliverables include:

1. **Session Paging Context Model**
   - Persist active keyword, current offset/index, and total count.
   - Optionally persist lightweight result references needed for continuation.

2. **Next-Page Resolution Logic**
   - On next-page request, compute next slice using stored state.
   - Return up to five new items without repeating prior output.

3. **State Advancement Rules**
   - Increment offset after each served page.
   - Keep ordering consistent with original deterministic result set.

4. **Lifecycle Safety**
   - Detect missing/invalid session paging state and return graceful guidance.

## Traceability

### Requirements

- [REQ-006: The skill shall return the next page of up to five songs when the user requests continuation.](../requirements.md#req-006)
- [REQ-007: The skill shall maintain paging state for the active session to continue from the correct offset.](../requirements.md#req-007)

### Acceptance Criteria

- [ACC-006: Return next page on user request](../acceptance-criteria.md#acc-006-return-next-page-on-user-request-req-006)
- [ACC-007: Maintain session paging state](../acceptance-criteria.md#acc-007-maintain-session-paging-state-req-007)

## Acceptance Criteria

**AC-001: Session attributes store pagination context**

- GIVEN first-page search response completed
- WHEN session state is inspected
- THEN keyword and current offset are persisted
- AND state is sufficient to compute next page

**AC-002: Next-page request returns next up-to-five items**

- GIVEN an active paged search with remaining items
- WHEN user invokes next-page intent
- THEN response returns next set of up to five songs
- AND no items from previous pages are repeated

**AC-003: Ordering remains stable across pages**

- GIVEN multi-page results for a keyword
- WHEN pages are served sequentially
- THEN all pages follow a single deterministic ordering
- AND page boundaries do not change item order

**AC-004: Offset advances correctly after each response**

- GIVEN a page is served
- WHEN state is written back to session
- THEN offset reflects newly consumed item count
- AND future next-page requests continue correctly

**AC-005: Invalid/missing pagination state is handled gracefully**

- GIVEN user requests next page without active search context
- WHEN handler processes request
- THEN user receives a clear guidance response
- AND flow avoids unhandled exceptions

## Scope & Constraints

- **In Scope**: Session attribute schema, next-page slicing, offset progression, invalid-state handling
- **Out of Scope**: Stop/cancel and no-results/exhaustion final messaging logic (WI-005)
- **Constraints**: Must operate within Alexa session attribute limits and existing handler architecture

## Dependencies

- Upstream: WI-002 Catalog Search API Contract, WI-003 First-Page Response Composer
- Downstream: WI-005 Termination and Edge Cases, WI-006 Observability and Validation

## Inputs & Artifacts

- **Input**: `requirements.md`, `acceptance-criteria.md`, `plan.md`
- **Input**: Existing `PlaybackControllerHandlers` and session state patterns
- **Artifact**: Paging state model and handler updates
- **Artifact**: Unit/integration tests for multi-page progression and state integrity
- **Artifact**: Session-state behavior documentation

## Deliverables

1. Session paging state schema and persistence logic
2. Next-page handler logic returning next up-to-five results
3. Offset advancement and ordering safeguards
4. Graceful invalid-state response handling
5. Automated tests for sequential paging and state transitions

## Definition of Done

- [x] Paging state persisted after first-page response
- [x] Next-page requests return non-overlapping next results
- [x] Ordering remains deterministic across pages
- [x] Offset updates correctly after each page
- [x] Missing/invalid state path handled gracefully
- [x] Unit/integration tests added and passing
- [ ] Code review approved

## Notes & Open Questions

- Decide whether full results or resumable query-only state should be stored in session.
- Confirm fallback strategy if provider data changes between page requests.
- Confirm how long paging context remains valid within a session lifecycle.

## Related Artifacts

- [Feature: Alexa Song Search with Paged Results](../feature.md)
- [Plan: Alexa Song Search with Paged Results](../plan.md)
- [Requirements](../requirements.md)
- [Acceptance Criteria](../acceptance-criteria.md)
- [Solution Design](../solution-design.md)
