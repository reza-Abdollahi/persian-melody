/**
 * @fileoverview Session Ended Request Handler
 */

const { RequestHandler } = require("ask-sdk-core");

/**
 * Handles SessionEndedRequest
 */
class SessionEndedRequestHandler extends RequestHandler {
  /**
   * Checks if this handler can handle the request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is SessionEndedRequest
   */
  canHandle(handlerInput) {
    return handlerInput.requestEnvelope.request.type === "SessionEndedRequest";
  }

  /**
   * Handles the session ended request
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Object} Empty response (session already ended)
   */
  handle(handlerInput) {
    // Session has ended, clean up resources if needed
    const reason = handlerInput.requestEnvelope.request.reason;
    console.log(`Session ended. Reason: ${reason}`);

    return handlerInput.responseBuilder.getResponse();
  }
}

module.exports = SessionEndedRequestHandler;
