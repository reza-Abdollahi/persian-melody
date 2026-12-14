# Persian melody Alexa Skill

A Node.js Alexa skill for playing Persian melody and lullabies from a configured remote catalog. Built with AWS Lambda, ASK SDK v2, and secure HTTPS audio delivery.

## Features

- 🎵 **Custom Song Playback**: Request specific songs by voice and play from configured catalog
- 🔁 **Loop / Repeat**: Say "loop on" while a song is playing to repeat it continuously; say "loop off" to stop after the current track
- 🔒 **Secure Delivery**: HTTPS-only audio URLs with credential detection and extension validation
- 🌍 **Multi-Locale**: Built-in support for English (en-US) and Persian (fa-IR)
- 📊 **Observable**: Structured logging, metrics counters, and request tracing
- ⚡ **Flexible Sources**: HTTP endpoints or AWS S3 catalog storage with factory pattern
- 💾 **Caching**: 5-minute TTL on catalog fetches to minimize latency
- 🛡️ **Error Resilient**: Graceful error handling without exposing internal details

## Quick Start

### Prerequisites

- Node.js 22+
- npm or yarn
- AWS Account with Lambda + IAM permissions
- Alexa Developer Console account
- HTTPS-accessible song catalog (HTTP endpoint or S3 bucket)

### Installation

```bash
# Clone and install dependencies
git clone <repository>
cd persian-melody
npm install
```

### Local Testing

```bash
# Run all tests
npm test

# Run unit tests only
npm test:unit

# Run integration tests only
npm test:integration

# Run with coverage report
npm test:coverage

# Lint code
npm run lint
```

### Quick Deployment

```bash
# Set environment variables
export CATALOG_SOURCE_TYPE=http
export CATALOG_HTTP_URL=https://your-catalog-endpoint.com/catalog.json
export PLAYBACK_TOKEN_PREFIX=persian-melody
export DEFAULT_LOCALE=en-US
export LOG_LEVEL=info

# Deploy to AWS Lambda (requires AWS CLI configured)
npm run deploy
```

## Project Structure

```
src/
  ├── index.js                      # Skill entry point & Lambda handler
  ├── config/
  │   └── env.js                    # Environment configuration loader
  ├── models/
  │   └── SongCatalogEntry.js       # Catalog entry model
  ├── services/
  │   ├── CatalogResolver.js        # Song matching algorithm
  │   ├── PlaybackService.js        # Directive generation
  │   └── ResponseBuilder.js        # Localized responses
  ├── providers/
  │   ├── CatalogProviderFactory.js # Provider factory
  │   ├── httpCatalogProvider.js    # HTTP catalog fetching
  │   └── s3CatalogProvider.js      # S3 catalog fetching
  ├── validators/
  │   └── UrlPolicyValidator.js     # URL security validation
  ├── telemetry/
  │   └── Telemetry.js              # Structured logging & metrics
  └── handlers/
      ├── PlaySongIntentHandler.js  # Main playback handler
      ├── LaunchRequestHandler.js   # Skill launch
      ├── HelpIntentHandler.js      # Help guidance
      ├── LoopIntentHandler.js      # Loop on/off toggle
      ├── CancelAndStopIntentHandler.js
      ├── SessionEndedRequestHandler.js
      ├── PlaybackControllerHandlers.js  # Lifecycle: Started, NearlyFinished, Finished, Stopped, Failed
      └── ErrorHandler.js           # Error recovery

test/
  ├── unit/                         # Unit tests for services
  └── integration/                  # End-to-end flow tests

specs/
  └── persian-melody-alexa-skill/   # Technical specifications
      ├── requirements.md
      ├── feature.md
      ├── acceptance-criteria.md
      ├── technical-spec-nodejs-ask-sdk.md
      └── features/
          └── alexa-custom-song-skill/
```

## Documentation

- **[SETUP.md](./docs/SETUP.md)** - Detailed local development setup
- **[TESTING.md](./docs/TESTING.md)** - Testing strategy and test execution
- **[CONFIGURATION.md](./docs/CONFIGURATION.md)** - Environment variables and catalog formats
- **[DEPLOYMENT.md](./docs/DEPLOYMENT.md)** - AWS Lambda deployment guide
- **[INFRASTRUCTURE.md](./docs/INFRASTRUCTURE.md)** - AWS infrastructure setup (VPC, IAM, etc.)
- **[specs/](./specs/persian-melody-alexa-skill/)** - Technical specifications and design docs

## Architecture

### Request Flow

```
User Voice Request
    ↓
Alexa NLU (Intent: PlaySongIntent, Slot: songTitle)
    ↓
PlaySongIntentHandler.handle()
    ├── Extract songTitle from slot
    ├── Call CatalogResolver.resolve()
    │   ├── Fetch catalog from provider (HTTP or S3)
    │   ├── Match title (exact → alias → contains)
    │   └── Return best match or null
    └── If match:
        ├── Call PlaybackService.buildPlayDirective()
        │   ├── Validate URL (HTTPS, extension, credentials)
        │   └── Build AudioPlayer.Play directive
        ├── Return success response with directive
        └── Emit playback_started telemetry
    └── Else:
        ├── Return not-found response with reprompt
        └── Emit song_not_found telemetry
```

### Loop / Repeat Lifecycle

Loop mode is coordinated between Lambda and Alexa through a sequence of API calls. It does **not** replay audio locally on the device — Alexa calls Lambda once per cycle.

```
1. User says "loop on" while song is playing
       ↓
2. Alexa sends AMAZON.LoopOnIntent to Lambda
       ↓
3. LoopIntentHandler reads current token + offset from AudioPlayer context
       ↓
4. Handler re-issues REPLACE_ALL AudioPlayer.Play directive for the same
   song at the same offset, with a new token encoding { loop: true }
       ↓
5. Song continues playing (Alexa fetches audio directly from S3/CDN)
       ↓
6. Near the end of the song, Alexa sends AudioPlayer.PlaybackNearlyFinished
       ↓
7. PlaybackNearlyFinishedHandler parses token, sees loop=true, fetches
   song from catalog, responds with ENQUEUE directive (offset 0,
   expectedPreviousToken = current token)
       ↓
8. Alexa seamlessly starts the next copy after the current track ends
       ↓
9. Repeat from step 6 until user says "loop off" or "stop"
```

**Important:** `AMAZON.LoopOnIntent` does not make Alexa repeat the song locally without calling Lambda again. Lambda is invoked for each loop toggle and approximately once per completed track cycle via `PlaybackNearlyFinished`.

**Cost profile:**
- Audio streams directly from S3/CDN — Lambda is not in the audio path.
- Lambda is invoked once for `LoopOnIntent` / `LoopOffIntent` toggles.
- Lambda is invoked roughly once per completed track cycle via `PlaybackNearlyFinished`.
- Catalog or metadata is fetched from the provider on each `PlaybackNearlyFinished` invocation to rehydrate the song URL.
- The dominant recurring cost is audio delivery from S3/CDN, not Lambda compute.

### Configuration Hierarchy

```
Environment Variables (highest priority)
    ↓
Default values in env.js
    ↓
Hardcoded fallbacks (e.g., DEFAULT_LOCALE='en-US')
```

## Security Considerations

- **HTTPS Enforcement**: All audio URLs must use HTTPS scheme
- **Credential Detection**: URLs with embedded user:pass@ rejected
- **Extension Allowlist**: Only mp3, m4a, aac files permitted by default
- **Host Allowlist**: Optional approved host filtering
- **Secrets Management**: Use AWS Secrets Manager or Parameter Store for sensitive config

## Observability

### Structured Logging

Every request emits a structured outcome event with:

- `requestId`: Unique request identifier
- `intentName`: Intent that was handled
- `locale`: User's locale
- `songTitleOriginal`: User's spoken input
- `songTitleNormalized`: Normalized for matching
- `matchedSongId`: Matched song ID (if found)
- `outcome`: One of `playback_started`, `song_not_found`, `request_failed`
- `latencyMs`: Catalog resolution latency

### Metrics

Counter metrics tracked:

- `skill.playback.started.count`
- `skill.playback.not_found.count`
- `skill.playback.failed.count`

## Catalog Format

Catalogs are JSON arrays of song entries:

```json
[
  {
    "id": "lullaby-001",
    "title": "Lalaei Setareh",
    "aliases": ["lalaei", "setareh lullaby"],
    "audioUrl": "https://cdn.example.com/audio/lalaei-setareh.mp3",
    "isActive": true,
    "locale": "fa-IR"
  },
  {
    "id": "lullaby-002",
    "title": "Sleep Time",
    "aliases": ["sleepy", "bedtime"],
    "audioUrl": "https://cdn.example.com/audio/sleep-time.m4a",
    "isActive": true,
    "locale": "en-US"
  }
]
```

See [CONFIGURATION.md](./docs/CONFIGURATION.md) for complete catalog schema.

## Support

For issues, feature requests, or questions:

1. Check [TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) (if available)
2. Review [specs/](./specs/) technical documentation
3. Check test cases in [test/](./test/) for usage examples
4. Open an issue on the repository

## License

[MIT](./LICENSE) © 2026 Reza Abdollahi

This project is licensed under the MIT License — see the [LICENSE](./LICENSE) file for the full text.

> **Note:** the sample catalog in this repository contains audio URLs from third-party sites, which are used only as illustrative examples. Any audio, music, or lyrics referenced from third parties remain the property of their respective owners and are **not** covered by this project's MIT License.
