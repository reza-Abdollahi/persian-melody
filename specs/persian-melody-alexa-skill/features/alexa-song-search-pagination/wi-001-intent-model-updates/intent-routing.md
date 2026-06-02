---
work_item: WI-001
title: Intent to Handler Mapping
date_created: 2026-06-02
last_updated: 2026-06-02
---

# Intent to Handler Mapping

## Registered Handlers

- `SearchSongIntent` -> `SearchSongIntentHandler`
- `NextPageIntent` -> `NextPageIntentHandler`
- Existing handlers remain registered:
  - `LaunchRequest` -> `LaunchRequestHandler`
  - `PlaySongIntent` -> `PlaySongIntentHandler`
  - `AMAZON.HelpIntent` -> `HelpIntentHandler`
  - `AMAZON.LoopOnIntent`/`AMAZON.LoopOffIntent` -> `LoopIntentHandler`
  - `AMAZON.CancelIntent`/`AMAZON.StopIntent` -> `CancelAndStopIntentHandler`
  - `SessionEndedRequest` -> `SessionEndedRequestHandler`
  - `AudioPlayer.*` -> `PlaybackControllerHandlers`

## Current Behavior of New Handlers

- `SearchSongIntentHandler`
  - Extracts `keyword` slot.
  - If missing/blank, prompts for keyword.
  - If provided, returns a placeholder response and reprompt suitable for iterative paging development.
- `NextPageIntentHandler`
  - Checks session attribute `searchPaging`.
  - If absent, asks user to initiate a search first.
  - If present, returns placeholder continuation response.

## Follow-up Work Items

- WI-002: catalog search API contract and search execution plumbing.
- WI-003: first-page response composition.
- WI-004: session paging state transitions.
