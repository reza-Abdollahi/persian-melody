---
id: WI-002
title: Catalog Search API Contract
status: ready
date_created: 2026-06-02
date_target_start:
owner:
priority: p1
feature: Alexa Song Search with Paged Results
phase: Phase 1 - Search intent and query contract
---

# Work Item: WI-002 Catalog Search API Contract

## Overview

Define and implement the catalog search contract used by Alexa keyword search so the skill receives deterministic, ordered matches with enough metadata for paging and spoken response composition.

## Description

This work item establishes the service-level API contract between skill handlers and catalog providers for keyword search. The contract must return a stable order and predictable structure so pagination is correct and repeatable.

Core deliverables include:

1. **Search Contract Surface**
   - Define a function or method signature for keyword search.
   - Input includes a normalized keyword string.
   - Output includes ordered matches and total count.

2. **Deterministic Ordering Guarantee**
   - Ensure repeated calls with same keyword and unchanged catalog return equivalent ordered results.
   - Document ordering basis (for example title ascending, insertion order, or provider-defined stable field).

3. **Provider Integration**
   - Update provider abstraction and implementations (HTTP/S3 as applicable) to satisfy the contract.
   - Preserve backward compatibility for existing non-search operations.

4. **Error and Empty Handling**
   - Return empty result structure when no matches exist.
   - Surface provider failures with actionable, structured errors for handlers.

## Traceability

### Requirements

- [REQ-003: The skill shall query the configured catalog for songs matching the keyword.](../requirements.md#req-003)

### Acceptance Criteria

- [ACC-003: Execute catalog search](../acceptance-criteria.md#acc-003-execute-catalog-search-req-003)

## Acceptance Criteria

**AC-001: Search API contract exists and is documented**

- GIVEN the service layer codebase
- WHEN search capabilities are reviewed
- THEN a clear catalog search API contract is present
- AND input/output schema is documented in code or docs

**AC-002: Deterministic ordered results are returned**

- GIVEN a valid keyword and unchanged catalog source
- WHEN search is executed multiple times
- THEN ordered matches are returned consistently
- AND ordering behavior is explicitly defined

**AC-003: Total count and item list are available for paging**

- GIVEN a successful search response
- WHEN handlers consume the response
- THEN total result count is available
- AND item list supports page slicing without additional provider calls

**AC-004: Empty search returns structured no-match response**

- GIVEN a keyword with zero matches
- WHEN search is executed
- THEN no exception is thrown for normal no-match case
- AND contract returns zero total and empty list

**AC-005: Provider errors are surfaced predictably**

- GIVEN catalog provider failure conditions
- WHEN search execution fails
- THEN handlers receive structured error context
- AND telemetry can distinguish provider failure from zero-match outcomes

## Scope & Constraints

- **In Scope**: Search API contract and provider-level implementation alignment
- **Out of Scope**: Spoken response text generation and session pagination behavior
- **Constraints**: Preserve compatibility with existing catalog resolver and provider abstractions

## Dependencies

- Upstream: WI-001 Intent Model Updates (intent routing should provide keyword inputs)
- Downstream: WI-003 First-Page Response Composer, WI-004 Session Paging State Handler

## Inputs & Artifacts

- **Input**: `requirements.md`, `acceptance-criteria.md`, `plan.md`
- **Input**: Existing provider/service code in `src/providers/` and `src/services/`
- **Artifact**: Updated catalog service/provider contract definitions
- **Artifact**: Unit tests validating deterministic ordering and response structure
- **Artifact**: Developer notes describing contract semantics and failure behavior

## Deliverables

1. Catalog search API signature and typed response shape (or equivalent schema docs)
2. Provider implementation updates to support keyword search with deterministic ordering
3. Unit tests for normal, empty, and error responses
4. Documentation of ordering and result-count semantics
5. Compatibility verification with existing handlers/services

## Definition of Done

- [ ] Search contract implemented and documented
- [ ] Ordered deterministic results validated by tests
- [ ] Response includes list plus total count
- [ ] Empty-result path returns structured zero-match response
- [ ] Failure path returns structured error context
- [ ] Existing catalog flows remain functional
- [ ] Code review approved

## Notes & Open Questions

- Confirm canonical ordering field for deterministic results.
- Confirm whether keyword normalization (trim/lowercase/diacritics handling) belongs in service or handler layer.
- Confirm whether provider-side filtering is exact match, contains, or tokenized match.

## Related Artifacts

- [Feature: Alexa Song Search with Paged Results](../feature.md)
- [Plan: Alexa Song Search with Paged Results](../plan.md)
- [Requirements](../requirements.md)
- [Acceptance Criteria](../acceptance-criteria.md)
- [Solution Design](../solution-design.md)
