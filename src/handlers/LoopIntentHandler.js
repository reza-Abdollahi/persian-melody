/**
 * @fileoverview Loop Intent Handler
 */

/**
 * Handles AMAZON.LoopOnIntent and AMAZON.LoopOffIntent
 */
class LoopIntentHandler {
  /**
   * Creates a new LoopIntentHandler
   *
   * @param {Object} options - Optional dependencies
   * @param {Object} options.catalogProvider - Catalog provider for current-song lookup
   * @param {Object} options.playbackService - Playback service for directive/token helpers
   */
  constructor(options = {}) {
    this.catalogProvider = options.catalogProvider;
    this.playbackService = options.playbackService;
  }

  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is loop on/off intent
   */
  canHandle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const intentName = request.intent && request.intent.name;

    return (
      request.type === "IntentRequest" &&
      (intentName === "AMAZON.LoopOnIntent" ||
        intentName === "AMAZON.LoopOffIntent")
    );
  }

  /**
   * Handles loop on/off requests by replaying current stream with updated loop token state
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Alexa response
   */
  async handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const context = handlerInput.requestEnvelope.context || {};
    const locale = request.locale || "en-US";
    const intentName = request.intent && request.intent.name;
    const loopEnabled = intentName === "AMAZON.LoopOnIntent";

    const audioContext = context.AudioPlayer || {};
    const token = audioContext.token;
    const offset = audioContext.offsetInMilliseconds || 0;

    if (!token || !this.playbackService || !this.catalogProvider) {
      return this._buildFallback(handlerInput, locale);
    }

    try {
      const songId = this.playbackService.extractSongIdFromToken(token);
      if (!songId) {
        return this._buildFallback(handlerInput, locale);
      }

      const catalog = await this.catalogProvider.getCatalog(locale);
      const song = Array.isArray(catalog)
        ? catalog.find((entry) => entry && entry.id === songId && entry.isActive)
        : null;

      if (!song) {
        return this._buildFallback(handlerInput, locale);
      }

      const directive = this.playbackService.buildPlayDirective({
        song,
        offset,
        loop: loopEnabled,
        playBehavior: "REPLACE_ALL",
      });

      const confirmMessages = {
        loopOn: { "en-US": "Looping on.", "fa-IR": "تکرار فعال شد." },
        loopOff: { "en-US": "Looping off.", "fa-IR": "تکرار غیرفعال شد." },
      };

      const msgKey = loopEnabled ? "loopOn" : "loopOff";
      const speakText = confirmMessages[msgKey][locale] || confirmMessages[msgKey]["en-US"];

      return handlerInput.responseBuilder
        .speak(speakText)
        .addDirective(directive)
        .getResponse();
    } catch (error) {
      console.error("LoopIntentHandler failed:", error);
      return this._buildFallback(handlerInput, locale);
    }
  }

  /**
   * Builds a graceful fallback when no current track is available
   *
   * @param {Object} handlerInput - Alexa handler input
   * @param {string} locale - Locale
   * @returns {Object} Fallback response
   */
  _buildFallback(handlerInput, locale) {
    const messages = {
      "en-US": "Nothing is playing right now. Ask me to play a song first.",
      "fa-IR": "در حال حاضر چیزی پخش نمی‌شود. ابتدا یک آهنگ را بخواهید.",
    };

    const text = messages[locale] || messages["en-US"];
    return handlerInput.responseBuilder.speak(text).getResponse();
  }
}

module.exports = LoopIntentHandler;
