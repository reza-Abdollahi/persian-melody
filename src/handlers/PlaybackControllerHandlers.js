/**
 * @fileoverview Playback Controller Handlers
 */

/**
 * Handles AudioPlayer.PlaybackStarted event
 */
class PlaybackStartedHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaybackStarted
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type ===
      "AudioPlayer.PlaybackStarted"
    );
  }

  /**
   * Handles playback started event
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Empty response
   */
  handle(handlerInput) {
    const token = handlerInput.requestEnvelope.request.token;
    console.log(`Playback started for token: ${token}`);
    return handlerInput.responseBuilder.getResponse();
  }
}

/**
 * Handles AudioPlayer.PlaybackFinished event
 */
class PlaybackFinishedHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaybackFinished
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type ===
      "AudioPlayer.PlaybackFinished"
    );
  }

  /**
   * Handles playback finished event
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Empty response
   */
  handle(handlerInput) {
    const token = handlerInput.requestEnvelope.request.token;
    console.log(`Playback finished for token: ${token}`);
    return handlerInput.responseBuilder.getResponse();
  }
}

/**
 * Handles AudioPlayer.PlaybackFailed event
 */
class PlaybackFailedHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaybackFailed
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "AudioPlayer.PlaybackFailed"
    );
  }

  /**
   * Handles playback failed event
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Empty response
   */
  handle(handlerInput) {
    const error = handlerInput.requestEnvelope.request.error;
    const token = handlerInput.requestEnvelope.request.token;
    console.error(`Playback failed for token: ${token}`, error);
    return handlerInput.responseBuilder.getResponse();
  }
}

/**
 * Handles AudioPlayer.PlaybackStopped event
 */
class PlaybackStoppedHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaybackStopped
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type ===
      "AudioPlayer.PlaybackStopped"
    );
  }

  /**
   * Handles playback stopped event
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Empty response
   */
  handle(handlerInput) {
    const token = handlerInput.requestEnvelope.request.token;
    const offsetInMilliseconds =
      handlerInput.requestEnvelope.request.offsetInMilliseconds;
    console.log(
      `Playback stopped for token: ${token} at offset: ${offsetInMilliseconds}`,
    );
    return handlerInput.responseBuilder.getResponse();
  }
}

/**
 * Handles AudioPlayer.PlaybackNearlyFinished event
 */
class PlaybackNearlyFinishedHandler {
  /**
   * Creates a new PlaybackNearlyFinishedHandler
   *
   * @param {Object} options - Dependencies
   * @param {Object} options.catalogProvider - Catalog provider
   * @param {Object} options.playbackService - Playback service
   * @param {Object} options.telemetry - Telemetry logger
   */
  constructor(options = {}) {
    this.catalogProvider = options.catalogProvider;
    this.playbackService = options.playbackService;
    this.telemetry = options.telemetry;
  }

  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is PlaybackNearlyFinished
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type ===
      "AudioPlayer.PlaybackNearlyFinished"
    );
  }

  /**
   * Enqueues next playback copy while current stream is still active
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Response
   */
  async handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const token = request.token;

    if (!token || !this.playbackService || !this.catalogProvider) {
      return handlerInput.responseBuilder.getResponse();
    }

    const { songId, loop } = this.playbackService.parsePlaybackToken(token);
    if (!songId || !loop) {
      return handlerInput.responseBuilder.getResponse();
    }

    try {
      const catalog = await this.catalogProvider.getCatalog();
      const song = Array.isArray(catalog)
        ? catalog.find((entry) => entry && entry.id === songId && entry.isActive)
        : null;

      if (!song) {
        if (this.telemetry) {
          this.telemetry.logError("Loop requeue: song not found", null, {
            songId,
          });
        }
        return handlerInput.responseBuilder.getResponse();
      }

      const directive = this.playbackService.buildPlayDirective({
        song,
        offset: 0,
        loop: true,
        playBehavior: "ENQUEUE",
        expectedPreviousToken: token,
      });

      return handlerInput.responseBuilder.addDirective(directive).getResponse();
    } catch (err) {
      if (this.telemetry) {
        this.telemetry.logError("Loop requeue error", err, { songId });
      }
      return handlerInput.responseBuilder.getResponse();
    }
  }
}

module.exports = {
  PlaybackStartedHandler,
  PlaybackFinishedHandler,
  PlaybackFailedHandler,
  PlaybackStoppedHandler,
  PlaybackNearlyFinishedHandler,
};
