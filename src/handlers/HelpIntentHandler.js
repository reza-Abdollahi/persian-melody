/**
 * @fileoverview Help Intent Handler
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles AMAZON.HelpIntent
 */
class HelpIntentHandler extends RequestHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is AMAZON.HelpIntent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      handlerInput.requestEnvelope.request.intent.name === "AMAZON.HelpIntent"
    );
  }

  /**
   * Handles the help request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Help response
   */
  handle(handlerInput) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";

    const helpMessages = {
      "en-US":
        "I can play any of your uploaded Persian songs. Just say play and the song name. For example, play Lullaby of Stars, or play Sleep Time.",
      "fa-IR":
        "من می‌تواني‌م هر یک از آهنگ‌های فارسی بارگذاری‌شده را پخش کنم. فقط بگویید: پخش و نام آهنگ.",
    };

    const helpText = helpMessages[locale] || helpMessages["en-US"];

    return handlerInput.responseBuilder
      .speak(helpText)
      .reprompt("Which song would you like to hear?")
      .getResponse();
  }
}

module.exports = HelpIntentHandler;
