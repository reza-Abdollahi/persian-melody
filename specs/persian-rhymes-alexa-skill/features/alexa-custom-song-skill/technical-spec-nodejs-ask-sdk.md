---
title: Technical Spec - Node.js ASK SDK Implementation
date_created: 2026-05-31
last_updated: 2026-05-31
tags: [technical-spec, nodejs, ask-sdk, alexa, audio]
status: draft
---

# Technical Specification

## 1. Purpose

This specification translates feature, requirements, and acceptance criteria documents into an implementation-ready Node.js Alexa Skills Kit (ASK SDK v2) design for custom song playback.

Primary feature objective:

- Capture a requested song title.
- Resolve the title against a configured remote catalog.
- Play secure HTTPS audio when matched.
- Return clear not-found messaging when unmatched.
- Emit structured outcomes for observability.

## 2. Scope

In scope:

- Alexa custom skill backend using Node.js and ASK SDK.
- Intent handling and slot extraction.
- Catalog lookup abstraction with parameterized source configuration.
- AudioPlayer.Play directive generation.
- HTTPS URL validation prior to playback.
- Structured logging and metrics counters.

Out of scope:

- Speech recognition internals (platform-owned by Alexa).
- Content authoring/upload workflows.
- Alexa account linking and subscription billing.

## 3. Requirement Traceability

| Requirement | Implementation Element                                 | Verification                               |
| ----------- | ------------------------------------------------------ | ------------------------------------------ |
| REQ-001     | `PlaySongIntentHandler` extracts `songTitle` slot      | Unit test: slot capture and normalization  |
| REQ-002     | `CatalogResolver` performs lookup in configured source | Unit + integration test with mock catalog  |
| REQ-003     | `PlaybackService` builds `AudioPlayer.Play` directive  | Unit test: directive payload validation    |
| REQ-004     | `NotFoundResponseBuilder` creates retry-safe speech    | Unit test: response text + reprompt        |
| REQ-005     | `CatalogProviderFactory` reads environment config      | Integration test: alternate source config  |
| SEC-001     | `UrlPolicyValidator` enforces HTTPS and file extension | Unit test: reject non-HTTPS URLs           |
| OBS-001     | `Telemetry` emits outcome events and counters          | Unit test: log fields and metric increment |
| CON-001     | No custom ASR logic in code paths                      | Design review + code review checklist      |

## 4. Runtime Architecture

## 4.1 Logical Components

- `handlers/PlaySongIntentHandler.js`
  - Extract slot.
  - Call resolver.
  - Return directive or not-found response.
- `services/CatalogResolver.js`
  - Normalize title.
  - Query provider.
  - Score/select best match.
- `services/PlaybackService.js`
  - Validate URL policy.
  - Build token and offset.
  - Emit `AudioPlayer.Play` response.
- `services/ResponseBuilder.js`
  - Build localized spoken responses.
- `providers/CatalogProviderFactory.js`
  - Instantiate source adapter by configuration.
- `providers/httpCatalogProvider.js`
  - Read catalog JSON or endpoint feed.
- `telemetry/Telemetry.js`
  - Structured logs and metrics.
- `validators/UrlPolicyValidator.js`
  - Enforce security and playback compatibility.

## 4.2 Request Flow

1. User says utterance mapped to `PlaySongIntent`.
2. Alexa NLU resolves intent and slot value.
3. `PlaySongIntentHandler` receives `songTitle`.
4. `CatalogResolver` calls configured provider.
5. On match:
   - validate HTTPS URL.
   - send `AudioPlayer.Play` directive.
   - emit `playback_started` telemetry.
6. On no match:
   - return not-found prompt.
   - emit `song_not_found` telemetry.
7. On internal error:
   - return fallback apology.
   - emit `request_failed` telemetry.

## 5. Proposed Project Layout

```text
skill/
  src/
    index.js
    config/
      env.js
    handlers/
      LaunchRequestHandler.js
      PlaySongIntentHandler.js
      PlaybackControllerHandlers.js
      HelpIntentHandler.js
      CancelAndStopIntentHandler.js
      SessionEndedRequestHandler.js
      ErrorHandler.js
    services/
      CatalogResolver.js
      PlaybackService.js
      ResponseBuilder.js
    providers/
      CatalogProviderFactory.js
      httpCatalogProvider.js
      s3CatalogProvider.js
    validators/
      UrlPolicyValidator.js
    telemetry/
      Telemetry.js
    models/
      SongCatalogEntry.js
  test/
    unit/
      PlaySongIntentHandler.test.js
      CatalogResolver.test.js
      PlaybackService.test.js
      UrlPolicyValidator.test.js
    integration/
      play-song-flow.test.js
  package.json
```

## 6. Configuration Contract

Required environment variables:

| Name                    | Required    | Example                                | Purpose                            |
| ----------------------- | ----------- | -------------------------------------- | ---------------------------------- |
| `CATALOG_SOURCE_TYPE`   | yes         | `http` / `s3`                          | Select provider adapter            |
| `CATALOG_HTTP_URL`      | conditional | `https://cdn.example.com/catalog.json` | Catalog location for HTTP provider |
| `CATALOG_S3_BUCKET`     | conditional | `persian-rhymes-audio`                 | S3 bucket for catalog              |
| `CATALOG_S3_KEY`        | conditional | `catalog/catalog.json`                 | S3 object key                      |
| `PLAYBACK_TOKEN_PREFIX` | no          | `persian-rhymes`                       | Playback token namespace           |
| `DEFAULT_LOCALE`        | no          | `en-US`                                | Fallback locale                    |
| `LOG_LEVEL`             | no          | `info`                                 | Logging verbosity                  |

Validation rules:

- `CATALOG_SOURCE_TYPE` must be one of `http`, `s3`.
- If `http`, `CATALOG_HTTP_URL` must be HTTPS.
- If `s3`, both bucket and key are required.

## 7. Data Contracts

## 7.1 Input Slot Contract

Intent slot:

| Slot        | Type                 | Required | Notes                    |
| ----------- | -------------------- | -------- | ------------------------ |
| `songTitle` | `AMAZON.SearchQuery` | yes      | Free-form phrase capture |

Normalization:

- Trim whitespace.
- Lowercase for matching (retain original for logs).
- Remove leading filler tokens (`the`, `a`, `please`) where locale-appropriate.

## 7.2 Catalog Entry Contract

```json
{
  "id": "song-001",
  "title": "Lalaei Setareh",
  "aliases": ["lalaei", "setareh lullaby"],
  "audioUrl": "https://cdn.example.com/audio/lalaei-setareh.mp3",
  "isActive": true,
  "locale": "fa-IR"
}
```

Required fields:

- `id`: unique stable identifier.
- `title`: canonical display title.
- `audioUrl`: HTTPS streamable URL.
- `isActive`: must be `true` to play.

## 8. Matching Strategy (Initial)

Match order:

1. Exact title equality (normalized).
2. Exact alias equality.
3. Contains match where query tokens are subset of title tokens.

Tie-breakers:

- Prefer exact title over alias.
- Prefer shortest edit distance.
- Prefer active and locale-matching entries.

If confidence is below threshold (for v1 use deterministic rules only), return not-found.

## 9. Response and Directive Contract

## 9.1 Success Response

Response should include:

- Short spoken confirmation.
- `AudioPlayer.Play` directive (`REPLACE_ALL`).
- Token generated from prefix + song ID.

Example directive payload:

```json
{
  "type": "AudioPlayer.Play",
  "playBehavior": "REPLACE_ALL",
  "audioItem": {
    "stream": {
      "token": "persian-rhymes:song-001",
      "url": "https://cdn.example.com/audio/lalaei-setareh.mp3",
      "offsetInMilliseconds": 0
    }
  }
}
```

## 9.2 Not Found Response

Speech template:

- "I could not find that song in your Persian Rhymes library. Try saying, play [song name]."

Reprompt template:

- "Which song would you like to hear?"

No `AudioPlayer` directive is included.

## 9.3 Error Response

Speech template:

- "I had trouble starting that song. Please try again in a moment."

Should avoid exposing internal details.

## 10. Security Requirements

Enforce before emitting directive:

- URL scheme must be HTTPS.
- URL must not include embedded credentials.
- URL host must be in approved allowlist if configured.
- Reject unsupported extensions if policy enabled (`mp3`, `m4a`, `aac` only by default).

Transport and endpoint:

- Skill endpoint must remain HTTPS with valid certificate chain.

## 11. Observability Design

## 11.1 Structured Log Events

Common dimensions:

- `requestId`
- `intentName`
- `locale`
- `songTitleOriginal`
- `songTitleNormalized`
- `matchedSongId`
- `outcome`
- `latencyMs`

Outcome values:

- `playback_started`
- `song_not_found`
- `request_failed`

## 11.2 Metrics

Counters:

- `skill.playback.started.count`
- `skill.playback.not_found.count`
- `skill.playback.failed.count`

Timer:

- `skill.playback.resolve.latency_ms`

## 12. Error Handling Rules

- Missing `songTitle` slot: prompt user to repeat title.
- Catalog unavailable: return generic failure message; emit failed metric.
- URL policy failure: treat as failed request and do not attempt playback.
- Unexpected exception: handled by global `ErrorHandler` with safe response.

## 13. Initial Testing Plan

Unit tests:

- Slot parsing and normalization.
- Provider selection from config.
- Match ranking rules.
- URL policy rejection of HTTP URLs.
- Directive payload correctness.

Integration tests:

- End-to-end success flow with mock catalog.
- Not-found flow.
- Config swap from `http` to `s3` without code change.

Manual certification checks:

- Invocation and play utterances recognized.
- Audio starts on supported devices.
- Stop/cancel behavior consistent.

## 14. Delivery Milestones

1. Scaffold ASK SDK project and handlers.
2. Implement catalog provider and resolver.
3. Implement playback and security validation.
4. Add telemetry hooks.
5. Complete tests and acceptance walkthrough.

## 15. Open Decisions

- Whether to start with `http` or `s3` as default catalog source.
- Locale strategy for bilingual utterances (`en-US` + `fa-IR`).
- Future disambiguation UX for near matches.

## 16. References

- feature.md
- requirements.md
- acceptance-criteria.md
- solution-design.md
- https://developer.amazon.com/docs/custom-skills/audio-streaming.html
- https://developer.amazon.com/docs/custom-skills/audioplayer-interface-reference.html
