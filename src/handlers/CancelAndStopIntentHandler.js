/**
 * @fileoverview Cancel and Stop Intent Handler
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles AMAZON.CancelIntent and AMAZON.StopIntent
 */
class CancelAndStopIntentHandler extends RequestHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is Cancel or Stop intent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      (handlerInput.requestEnvelope.request.intent.name ===
        "AMAZON.CancelIntent" ||
        handlerInput.requestEnvelope.request.intent.name ===
          "AMAZON.StopIntent")
    );
  }

  /**
   * Handles the cancel/stop request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Goodbye response
   */
  handle(handlerInput) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";

    const goodbyeMessages = {
      "en-US": "Thank you for using Persian Rhymes. Goodbye!",
      "fa-IR": "با تشکر از استفاده‌ی شما. خداحافظ!",
    };

    const goodbyeText = goodbyeMessages[locale] || goodbyeMessages["en-US"];

    return handlerInput.responseBuilder
      .speak(goodbyeText)
      .withShouldEndSession(true)
      .getResponse();
  }
}

module.exports = CancelAndStopIntentHandler;
