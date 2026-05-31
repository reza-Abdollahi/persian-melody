/**
 * @fileoverview Playback Controller Handlers
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles AudioPlayer.PlaybackStarted event
 */
class PlaybackStartedHandler extends RequestHandler {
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
class PlaybackFinishedHandler extends RequestHandler {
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
class PlaybackFailedHandler extends RequestHandler {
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
class PlaybackStoppedHandler extends RequestHandler {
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

module.exports = {
  PlaybackStartedHandler,
  PlaybackFinishedHandler,
  PlaybackFailedHandler,
  PlaybackStoppedHandler,
};
