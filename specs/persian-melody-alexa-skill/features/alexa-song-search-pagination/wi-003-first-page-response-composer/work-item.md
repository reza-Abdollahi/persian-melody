---
id: WI-003
title: First-Page Response Composer
status: completed
date_created: 2026-06-02
date_target_start:
owner:
priority: p1
feature: Alexa Song Search with Paged Results
phase: Phase 2 - First-page spoken result delivery
---

# Work Item: WI-003 First-Page Response Composer

## Overview

Implement response composition logic that reads the first page of keyword search results (maximum five items) and asks for continuation only when additional unseen results remain.

## Description

This work item focuses on user-facing speech output for the initial search response. The composer must transform search results into concise spoken text with predictable structure and optional continuation prompt behavior.

Core deliverables include:

1. **First-Page Slice Logic**
   - Read up to five items from ordered search results.
   - Avoid over-long responses by enforcing hard page-size cap.

2. **Spoken Formatting**
   - Compose clear list output suitable for Alexa TTS.
   - Keep item phrasing consistent and concise.

3. **Conditional Continuation Prompt**
   - Ask user if they want next page only when more than five total matches exist.
   - Avoid continuation prompt when first page exhausts all results.

4. **Handler Integration**
   - Integrate composer into search intent flow and session response building.

## Traceability

### Requirements

- [REQ-004: The skill shall read the first page containing at most five matched songs.](../requirements.md#req-004)
- [REQ-005: The skill shall ask whether to continue only when more than five total matches exist.](../requirements.md#req-005)

### Acceptance Criteria

- [ACC-004: Return first page with max five items](../acceptance-criteria.md#acc-004-return-first-page-with-max-five-items-req-004)
- [ACC-005: Ask for continuation only when needed](../acceptance-criteria.md#acc-005-ask-for-continuation-only-when-needed-req-005)

## Acceptance Criteria

**AC-001: First response reads no more than five songs**

- GIVEN a search result with one or more matches
- WHEN first response is composed
- THEN output includes at most five songs
- AND songs are taken from the beginning of ordered results

**AC-002: Spoken list is clear and consistent**

- GIVEN first-page results
- WHEN speech text is generated
- THEN each item uses consistent formatting
- AND total response remains concise for voice UX

**AC-003: Continuation prompt appears only when needed**

- GIVEN first page has been generated
- WHEN unseen results remain
- THEN response includes a continuation prompt
- AND prompt clearly asks user if they want more

**AC-004: No continuation prompt when no remaining items**

- GIVEN total result count is five or fewer
- WHEN first response is generated
- THEN no continuation prompt is included
- AND response can close naturally or reprompt for new request

**AC-005: Integration preserves ordering and traceability**

- GIVEN the contract-compliant search response
- WHEN first-page composition runs
- THEN ordering from search response is preserved
- AND telemetry/debug context can identify first-page delivery outcome

## Scope & Constraints

- **In Scope**: First-page slicing, spoken response composition, conditional continuation prompt logic
- **Out of Scope**: Next-page follow-up handling (WI-004), stop/exhaustion/no-results branching (WI-005)
- **Constraints**: Maximum five results spoken in first page; preserve deterministic ordering from WI-002

## Dependencies

- Upstream: WI-002 Catalog Search API Contract
- Downstream: WI-004 Session Paging State Handler, WI-006 Observability and Validation

## Inputs & Artifacts

- **Input**: `requirements.md`, `acceptance-criteria.md`, `plan.md`
- **Input**: Search contract output from WI-002
- **Artifact**: Updated response composition logic in handlers/services
- **Artifact**: Unit/integration tests for first-page and continuation prompt behavior
- **Artifact**: Response wording notes for consistent voice UX

## Deliverables

1. First-page composer implementation with max-five slicing
2. Conditional continuation prompt logic based on remaining count
3. Handler integration for SearchSong first response flow
4. Tests covering no-overflow and conditional prompt behavior
5. Documentation of first-page output rules

## Definition of Done

- [x] First-page output limited to max five items
- [x] Spoken formatting is consistent and concise
- [x] Continuation prompt included only when unseen results remain
- [x] No continuation prompt when total <= five
- [x] Ordering preserved from search contract
- [x] Unit/integration tests added and passing
- [ ] Code review approved

## Notes & Open Questions

- Confirm final spoken item template (title only vs title plus metadata).
- Confirm phrasing for continuation prompt to align with broader skill tone.
- Confirm whether list numbering is required in spoken output.

## Related Artifacts

- [Feature: Alexa Song Search with Paged Results](../feature.md)
- [Plan: Alexa Song Search with Paged Results](../plan.md)
- [Requirements](../requirements.md)
- [Acceptance Criteria](../acceptance-criteria.md)
- [Solution Design](../solution-design.md)
