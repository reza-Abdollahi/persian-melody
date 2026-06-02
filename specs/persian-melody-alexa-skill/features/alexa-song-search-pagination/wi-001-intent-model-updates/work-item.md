---
id: WI-001
title: Intent Model Updates
status: ready
date_created: 2026-06-02
date_target_start:
owner:
priority: p1
feature: Alexa Song Search with Paged Results
phase: Phase 1 - Search intent and query contract
---

# Work Item: WI-001 Intent Model Updates

## Overview

Add SearchSong intent and NextPage intent to the Alexa interaction model with proper sample utterances, slots for keyword extraction, and intent routing. This foundational work item establishes the contract for keyword search requests and pagination continuation signals.

## Description

This work item defines and implements the Alexa interaction model updates required to support keyword-based song search and pagination navigation. The deliverable includes:

1. **SearchSong Intent** — A dedicated intent that captures user requests to search for songs by keyword
   - Slot: `keyword` (type: AMAZON.AlphaNumeric or custom)
   - Sample utterances for various ways users ask to search (e.g., "search for {keyword}", "find songs with {keyword}", "show me {keyword}")

2. **NextPage Intent** — An intent that captures user requests to hear the next page of results
   - No slots required
   - Sample utterances for continuation requests (e.g., "next", "next page", "show more", "continue")

3. **Interaction Model Schema Updates** — Integrate intents into the existing model and validate schema syntax

## Traceability

### Requirements

- [REQ-001: The skill shall provide a dedicated intent for keyword-based song search.](../requirements.md#req-001)
- [REQ-002: The skill shall extract and validate a non-empty keyword from the search request.](../requirements.md#req-002)

### Acceptance Criteria

- [ACC-001: Route keyword search intent](../acceptance-criteria.md#acc-001-route-keyword-search-intent-req-001)
- [ACC-002: Capture valid keyword](../acceptance-criteria.md#acc-002-capture-valid-keyword-req-002)

## Acceptance Criteria

**AC-001: SearchSong intent is defined**

- GIVEN the work item deliverable
- WHEN the interaction model schema is reviewed
- THEN the SearchSong intent is present with a keyword slot
- AND the slot type is appropriate for capturing multi-word song titles or themes

**AC-002: Sample utterances cover common search patterns**

- GIVEN the SearchSong intent definition
- WHEN sample utterances are reviewed
- THEN at least 10 diverse utterance patterns exist
- AND utterances include variations of "search", "find", "show", and "play"

**AC-003: NextPage intent is defined**

- GIVEN the work item deliverable
- WHEN the interaction model schema is reviewed
- THEN the NextPage intent is present with no required slots
- AND utterances include "next", "next page", "continue", "more"

**AC-004: Intent routing is configured**

- GIVEN the updated interaction model
- WHEN the model is validated
- THEN intents map to skill request handlers without conflicts
- AND the model is syntactically valid JSON/YAML

**AC-005: Intent contract is backward compatible**

- GIVEN existing intents in the skill (Launch, Help, Cancel, Stop, PlaybackController)
- WHEN new intents are added
- THEN no existing intent definitions are modified
- AND no existing utterance patterns are removed

## Scope & Constraints

- **In Scope**: Define intents in the Alexa interaction model; provide sample utterances
- **Out of Scope**: Handler implementation (see WI-003 for response logic); audio playback
- **Constraints**: Sample utterances must not overlap significantly with existing intents; keyword slot must be non-empty

## Dependencies

- No upstream work items
- Downstream: WI-002 (Catalog Search API Contract), WI-003 (First-Page Response Composer)

## Inputs & Artifacts

- **Input**: Feature requirements and acceptance criteria from feature.md and requirements.md
- **Input**: Existing interaction model schema (if available)
- **Artifact**: Updated `intent-schema.json` or equivalent model definition
- **Artifact**: Updated `interaction-model.json` with SearchSong and NextPage intents
- **Artifact**: Documentation of slot definitions and sample utterances

## Deliverables

1. Intent schema file with SearchSong and NextPage intent definitions
2. Sample utterances file or model configuration showing at least 10 unique utterance patterns per intent
3. Slot configuration for keyword extraction (type, validation rules if any)
4. Model validation report confirming no conflicts with existing intents
5. Brief handler stub mapping (routing points from intent → handler)

## Definition of Done

- [x] SearchSong intent added with keyword slot
- [x] NextPage intent added with no required slots
- [x] At least 10 sample utterances per intent
- [x] Interaction model schema is valid (JSON parse + contract validation; AWS console validation pending deployment step)
- [x] No conflicts with existing intents
- [x] Backward compatibility confirmed
- [x] Documentation updated with intent details
- [ ] Code review approved by tech lead

## Notes & Open Questions

- Should keyword slot be AMAZON.AlphaNumeric or a custom slot type?
- Are there any reserved/conflicting utterance patterns in the current model?
- Should NextPage intent also match "previous" or only forward pagination?

## Related Artifacts

- [Feature: Alexa Song Search with Paged Results](../feature.md)
- [Plan: Alexa Song Search with Paged Results](../plan.md)
- [Requirements](../requirements.md)
- [Acceptance Criteria](../acceptance-criteria.md)
- [Solution Design](../solution-design.md) (when available)
