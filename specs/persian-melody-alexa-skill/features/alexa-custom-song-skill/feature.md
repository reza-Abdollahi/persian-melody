---
status: Ready
date_created: 2026-05-31
last_updated: 2026-05-31
---

# Feature: Alexa Custom Song Playback

## Overview

Allow users to request a specific Persian rhyme or lullaby by voice and have the Alexa skill play the matching uploaded song from a configured remote source.

## Background

Parents want reliable playback of curated songs that may not exist in mainstream music services. The product needs a simple, predictable Alexa experience where a spoken request results in playback of the intended uploaded track.

## Feature Details

- The user invokes the skill and asks to play a specific song, for example a sleep lullaby from Persian melody.
- The skill interprets the request and resolves the target song from a configured catalog of uploaded assets.
- The skill supports parameterized source configuration so song assets can be resolved from approved remote storage endpoints.
- When a song is found, the skill starts playback.
- When a song is not found, the skill responds with a clear not-found message and prompt for retry.
- Voice recognition engine behavior remains outside this feature because it is platform-managed by Alexa.

## References

- https://developer.amazon.com/docs/custom-skills/audioplayer-interface-reference.html
- https://developer.amazon.com/docs/custom-skills/audio-streaming.html
- ../product-overview.md
- ../product-glossary.md
