/**
 * @fileoverview Launch Request Handler
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles LaunchRequest - when skill is invoked without specific intent
 */
class LaunchRequestHandler extends RequestHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is LaunchRequest
   */
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === "LaunchRequest";
  }

  /**
   * Handles the LaunchRequest
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Welcome response
   */
  handle(handlerInput) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";

    const welcomeMessages = {
      "en-US":
        "Welcome to Persian Rhymes. You can ask me to play any of your uploaded songs. For example, say play Lullaby of Stars.",
      "fa-IR":
        "خوش آمدید به Persian Rhymes. می‌تواني‌د از من بخواهید هر یک از آهنگ‌های بارگذاری‌شده را پخش کنید.",
    };

    const welcomeText = welcomeMessages[locale] || welcomeMessages["en-US"];

    return handlerInput.responseBuilder
      .speak(welcomeText)
      .reprompt("Which song would you like to hear?")
      .getResponse();
  }
}

module.exports = LaunchRequestHandler;
