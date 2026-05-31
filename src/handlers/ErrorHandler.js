/**
 * @fileoverview Error Handler
 */

const { ErrorHandler: AskErrorHandler } = require("ask-sdk-core");

/**
 * Handles any errors that occur during request processing
 */
class ErrorHandler extends AskErrorHandler {
  /**
   * Checks if this handler can handle the request
   * Always returns true as a catch-all
   *
   * @returns {boolean} Always true
   */
  canHandle() {
    return true;
  }

  /**
   * Handles any error
   *
   * @param {Object} handlerInput - Alexa handler input
   * @param {Error} error - The error that occurred
   * @returns {Object} Error response
   */
  handle(handlerInput, error) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";
    const requestId = handlerInput.requestEnvelope.requestId;

    const errorMessages = {
      "en-US": "An unexpected error occurred. Please try again in a moment.",
      "fa-IR": "خطایی غیرمنتظره‌ای رخ داد. لطفاً بعداً دوباره تلاش کنید.",
    };

    const errorText = errorMessages[locale] || errorMessages["en-US"];

    console.error(`Error [${requestId}]:`, error);

    return handlerInput.responseBuilder
      .speak(errorText)
      .reprompt("Which song would you like to hear?")
      .getResponse();
  }
}

module.exports = ErrorHandler;
