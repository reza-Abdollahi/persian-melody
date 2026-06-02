/**
 * @fileoverview Cancel and Stop Intent Handler
 */

/**
 * Handles AMAZON.CancelIntent and AMAZON.StopIntent
 */
class CancelAndStopIntentHandler {
  /**
   * Creates a new CancelAndStopIntentHandler
   *
   * @param {Object} options - Optional dependencies
   * @param {Object} options.catalogProvider - Catalog provider for resume lookup
   * @param {Object} options.playbackService - Playback service for directive/token helpers
   * @param {Object} options.telemetry - Telemetry service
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
   * @returns {boolean} True if request is Cancel or Stop intent
   */
  canHandle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const intentName = request.intent && request.intent.name;

    return (
      request.type === "IntentRequest" &&
      (intentName === "AMAZON.CancelIntent" ||
        intentName === "AMAZON.StopIntent" ||
        intentName === "AMAZON.PauseIntent" ||
        intentName === "AMAZON.ResumeIntent")
    );
  }

  /**
   * Clears active search paging state from session attributes.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object|null} Previous paging state before clearing, or null
   */
  clearSearchPagingState(handlerInput) {
    const attributesManager = handlerInput.attributesManager;
    if (!attributesManager || typeof attributesManager.getSessionAttributes !== "function") {
      return null;
    }

    const sessionAttributes = attributesManager.getSessionAttributes() || {};
    const previousPagingState =
      sessionAttributes.searchPaging && sessionAttributes.searchPaging.keyword
        ? { ...sessionAttributes.searchPaging }
        : null;

    if (typeof attributesManager.setSessionAttributes === "function") {
      attributesManager.setSessionAttributes({
        ...sessionAttributes,
        searchPaging: null,
      });
    }

    return previousPagingState;
  }

  /**
  * Handles cancel/stop/pause/resume requests.
  *
  * WI-005 behavior: if an active paged-search context exists and the user
  * issues cancel or stop, the paging state is cleared immediately.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Goodbye response
   */
  handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const requestId = handlerInput.requestEnvelope.requestId;
    const context = handlerInput.requestEnvelope.context || {};
    const locale = request.locale || "en-US";
    const intentName = request.intent && request.intent.name;

    if (intentName === "AMAZON.ResumeIntent") {
      return this.handleResumeIntent(handlerInput, context, locale);
    }

    const shouldHandlePagingStop =
      intentName === "AMAZON.CancelIntent" || intentName === "AMAZON.StopIntent";
    const previousPagingState = shouldHandlePagingStop
      ? this.clearSearchPagingState(handlerInput)
      : null;

    if (
      previousPagingState
      && (intentName === "AMAZON.CancelIntent" || intentName === "AMAZON.StopIntent")
    ) {
      const pagingStopMessages = {
        "en-US": "Okay, I stopped the search paging.",
        "fa-IR": "باشه، صفحه‌بندی جستجو را متوقف کردم.",
      };

      const pagingStopText = pagingStopMessages[locale] || pagingStopMessages["en-US"];

      if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
        this.telemetry.logOutcome("search_stopped_by_user", {
          requestId,
          intentName,
          locale,
          keyword: previousPagingState.keyword,
          offset: previousPagingState.offset,
          total: previousPagingState.total,
        });
      }

      return handlerInput.responseBuilder
        .speak(pagingStopText)
        .withShouldEndSession(true)
        .getResponse();
    }

    // During audio playback Alexa can route "stop" to AMAZON.PauseIntent.
    // Return AudioPlayer.Stop so playback halts reliably.
    if (intentName === "AMAZON.PauseIntent" || intentName === "AMAZON.StopIntent") {
      const stopMessages = {
        "en-US": "Stopping playback.",
        "fa-IR": "پخش را متوقف می‌کنم.",
      };

      const stopText = stopMessages[locale] || stopMessages["en-US"];

      return handlerInput.responseBuilder
        .speak(stopText)
        .addAudioPlayerStopDirective()
        .getResponse();
    }

    const goodbyeMessages = {
      "en-US": "Thank you for using Persian melody. Goodbye!",
      "fa-IR": "با تشکر از استفاده‌ی شما. خداحافظ!",
    };

    const goodbyeText = goodbyeMessages[locale] || goodbyeMessages["en-US"];

    return handlerInput.responseBuilder
      .speak(goodbyeText)
      .withShouldEndSession(true)
      .getResponse();
  }

  /**
   * Handles AMAZON.ResumeIntent by resuming the current AudioPlayer token
   *
   * @param {Object} handlerInput - Alexa handler input
   * @param {Object} context - Request context
   * @param {string} locale - Locale
   * @returns {Promise<Object>|Object} Resume response
   */
  async handleResumeIntent(handlerInput, context, locale) {
    try {
      const audioContext = context.AudioPlayer || {};
      const token = audioContext.token;
      const offset = audioContext.offsetInMilliseconds || 0;

      if (!token || !this.playbackService || !this.catalogProvider) {
        return this.buildResumeFallback(handlerInput, locale);
      }

      const songId = this.playbackService.extractSongIdFromToken(token);
      if (!songId) {
        return this.buildResumeFallback(handlerInput, locale);
      }

      const catalog = await this.catalogProvider.getCatalog(locale);
      const song = Array.isArray(catalog)
        ? catalog.find((entry) => entry && entry.id === songId && entry.isActive)
        : null;

      if (!song) {
        return this.buildResumeFallback(handlerInput, locale);
      }

      const directive = this.playbackService.buildPlayDirective({
        song,
        offset,
      });

      const resumeMessages = {
        "en-US": `Resuming ${song.title}.`,
        "fa-IR": `ادامهٔ پخش ${song.title}.`,
      };

      const resumeText = resumeMessages[locale] || resumeMessages["en-US"];

      return handlerInput.responseBuilder
        .speak(resumeText)
        .addDirective(directive)
        .getResponse();
    } catch (error) {
      console.error("Resume intent failed:", error);
      return this.buildResumeFallback(handlerInput, locale);
    }
  }

  /**
   * Builds a graceful fallback when resume cannot be fulfilled
   *
   * @param {Object} handlerInput - Alexa handler input
   * @param {string} locale - Locale
   * @returns {Object} Fallback response
   */
  buildResumeFallback(handlerInput, locale) {
    const fallbackMessages = {
      "en-US": "I could not resume that track. Please say play and the song name.",
      "fa-IR": "نتوانستم این آهنگ را ادامه دهم. لطفاً بگویید پخش و نام آهنگ.",
    };

    const fallbackText = fallbackMessages[locale] || fallbackMessages["en-US"];

    return handlerInput.responseBuilder
      .speak(fallbackText)
      .reprompt("Which song would you like to hear?")
      .withShouldEndSession(false)
      .getResponse();
  }
}

module.exports = CancelAndStopIntentHandler;
