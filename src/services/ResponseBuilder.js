/**
 * @fileoverview Response builder for Alexa responses
 */

/**
 * Builds localized Alexa responses
 *
 * AIDEV-NOTE: Implements response contract from section 9 of technical spec.
 * Handles both success and not-found scenarios.
 */
class ResponseBuilder {
  /**
   * Creates a new ResponseBuilder
   *
   * @param {Object} options - Configuration
   * @param {string} options.defaultLocale - Default locale for response
   */
  constructor(options = {}) {
    this.defaultLocale = options.defaultLocale || "en-US";
    this.locales = {
      "en-US": {
        notFoundSpeech:
          "I could not find that song in your Persian melody library. Try saying, play {songName}.",
        notFoundReprompt: "Which song would you like to hear?",
        errorSpeech:
          "I had trouble starting that song. Please try again in a moment.",
        successSpeech: "Now playing {songName}.",
      },
      "fa-IR": {
        notFoundSpeech:
          "من نتوانستم این آهنگ را در کتابخانه فارسی شما پیدا کنم. سعی کنید بگویید: پخش {songName}.",
        notFoundReprompt: "کدام آهنگ را می‌خواهید بشنوید؟",
        errorSpeech:
          "مشکلی در شروع این آهنگ وجود داشت. لطفاً لحظاتی بعد دوباره سعی کنید.",
        successSpeech: "حالا {songName} را پخش می‌کنم.",
      },
    };
  }

  /**
   * Gets localized strings for a locale
   *
   * @param {string} locale - Locale code
   * @returns {Object} Localized strings
   * @private
   */
  getLocaleStrings(locale) {
    return this.locales[locale] || this.locales[this.defaultLocale];
  }

  /**
   * Builds a success response with AudioPlayer directive
   *
   * @param {Object} options - Response options
   * @param {Object} options.directive - AudioPlayer.Play directive
   * @param {string} options.songTitle - Song title for confirmation
   * @param {string} options.locale - User locale
   * @returns {Object} Alexa response object
   */
  buildSuccessResponse(options = {}) {
    const strings = this.getLocaleStrings(options.locale);
    const speechText = strings.successSpeech.replace(
      "{songName}",
      options.songTitle || "the song",
    );

    // Return ASK SDK response shape (not full top-level envelope).
    // NOTE: shouldEndSession must be OMITTED when an AudioPlayer directive is
    // present — Alexa rejects responses that include it alongside AudioPlayer.
    return {
      outputSpeech: {
        type: "PlainText",
        text: speechText,
      },
      directives: [options.directive],
    };
  }

  /**
   * Builds a not-found response
   *
   * @param {Object} options - Response options
   * @param {string} options.requestedTitle - Title that was not found
   * @param {string} options.locale - User locale
   * @returns {Object} Alexa response object
   */
  buildNotFoundResponse(options = {}) {
    const strings = this.getLocaleStrings(options.locale);
    const songName = options.requestedTitle || "that song";
    const speechText = strings.notFoundSpeech.replace("{songName}", songName);

    // Return ASK SDK response shape (not full top-level envelope).
    return {
      outputSpeech: {
        type: "PlainText",
        text: speechText,
      },
      reprompt: {
        outputSpeech: {
          type: "PlainText",
          text: strings.notFoundReprompt,
        },
      },
      shouldEndSession: false,
    };
  }

  /**
   * Builds an error response
   *
   * @param {Object} options - Response options
   * @param {string} options.locale - User locale
   * @returns {Object} Alexa response object
   */
  buildErrorResponse(options = {}) {
    const strings = this.getLocaleStrings(options.locale);

    // Return ASK SDK response shape (not full top-level envelope).
    return {
      outputSpeech: {
        type: "PlainText",
        text: strings.errorSpeech,
      },
      reprompt: {
        outputSpeech: {
          type: "PlainText",
          text: strings.notFoundReprompt,
        },
      },
      shouldEndSession: false,
    };
  }

  /**
   * Adds or updates localized strings for a locale
   *
   * @param {string} locale - Locale code
   * @param {Object} strings - Locale strings
   */
  addLocale(locale, strings) {
    this.locales[locale] = {
      ...this.getLocaleStrings(this.defaultLocale),
      ...strings,
    };
  }
}

module.exports = ResponseBuilder;
