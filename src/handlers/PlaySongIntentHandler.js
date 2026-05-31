/**
 * @fileoverview Play Song Intent Handler
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles PlaySongIntent requests
 *
 * AIDEV-NOTE: Implements main request flow from technical spec section 4.2.
 * Captures slot, resolves catalog, and builds response or directive.
 */
class PlaySongIntentHandler extends RequestHandler {
  /**
   * Creates a new PlaySongIntentHandler
   *
   * @param {Object} options - Dependencies
   * @param {CatalogResolver} options.catalogResolver - Catalog resolver
   * @param {PlaybackService} options.playbackService - Playback service
   * @param {ResponseBuilder} options.responseBuilder - Response builder
   * @param {Telemetry} options.telemetry - Telemetry instance
   */
  constructor(options = {}) {
    super();
    this.catalogResolver = options.catalogResolver;
    this.playbackService = options.playbackService;
    this.responseBuilder = options.responseBuilder;
    this.telemetry = options.telemetry;
  }

  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaySongIntent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      handlerInput.requestEnvelope.request.intent.name === "PlaySongIntent"
    );
  }

  /**
   * Handles the PlaySongIntent request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Response to return to Alexa
   */
  async handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const requestId = handlerInput.requestEnvelope.requestId;
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";

    // Extract slot value
    const slots = request.intent.slots || {};
    const songTitleSlot = slots.songTitle;

    if (!songTitleSlot || !songTitleSlot.value) {
      // No song title provided
      if (this.telemetry) {
        this.telemetry.logOutcome(
          "request_failed",
          {
            requestId,
            intentName: "PlaySongIntent",
            locale,
            songTitleOriginal: "",
            songTitleNormalized: "",
            matchedSongId: null,
            latencyMs: 0,
          },
          {
            reason: "No song title provided in slot",
          },
        );
      }

      return this.responseBuilder.buildNotFoundResponse({
        requestedTitle: "a song",
        locale,
      });
    }

    const originalTitle = songTitleSlot.value;
    const startTime = Date.now();

    try {
      // Resolve song from catalog
      const resolution = await this.catalogResolver.resolve(
        originalTitle,
        locale,
      );

      if (resolution.match) {
        // Song found - build playback directive
        try {
          const directive = this.playbackService.buildPlayDirective({
            song: resolution.match,
            offset: 0,
          });

          if (this.telemetry) {
            this.telemetry.logOutcome(
              "playback_started",
              {
                requestId,
                intentName: "PlaySongIntent",
                locale,
                songTitleOriginal: originalTitle,
                songTitleNormalized:
                  this.catalogResolver.normalizeSongTitle(originalTitle),
                matchedSongId: resolution.match.id,
                latencyMs: Date.now() - startTime,
              },
              {
                matchedTitle: resolution.match.title,
              },
            );
          }

          return this.responseBuilder.buildSuccessResponse({
            directive,
            songTitle: resolution.match.title,
            locale,
          });
        } catch (dirError) {
          // URL validation or directive building failed
          if (this.telemetry) {
            this.telemetry.logError(
              "Playback directive generation failed",
              dirError,
              {
                requestId,
                songId: resolution.match.id,
                originalTitle,
              },
            );
          }

          return this.responseBuilder.buildErrorResponse({ locale });
        }
      } else {
        // Song not found
        if (this.telemetry) {
          this.telemetry.logOutcome("song_not_found", {
            requestId,
            intentName: "PlaySongIntent",
            locale,
            songTitleOriginal: originalTitle,
            songTitleNormalized:
              this.catalogResolver.normalizeSongTitle(originalTitle),
            matchedSongId: null,
            latencyMs: Date.now() - startTime,
          });
        }

        return this.responseBuilder.buildNotFoundResponse({
          requestedTitle: originalTitle,
          locale,
        });
      }
    } catch (error) {
      // Catalog resolution error
      if (this.telemetry) {
        this.telemetry.logError("Catalog resolution failed", error, {
          requestId,
          originalTitle,
          locale,
        });
      }

      return this.responseBuilder.buildErrorResponse({ locale });
    }
  }
}

module.exports = PlaySongIntentHandler;
