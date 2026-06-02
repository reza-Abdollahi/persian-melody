/**
 * @fileoverview Next Page Intent Handler
 */

/**
 * Handles NextPageIntent requests.
 *
 * AIDEV-NOTE: WI-001 establishes routing/contract only. Real paging state
 * transitions and page composition are implemented in WI-003 and WI-004.
 */
class NextPageIntentHandler {
  /**
   * Checks if this handler can handle the request.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is NextPageIntent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      handlerInput.requestEnvelope.request.intent.name === "NextPageIntent"
    );
  }

  /**
   * Handles next-page requests against current session pagination contract.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Alexa response
   */
  async handle(handlerInput) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";
    const sessionAttributes = handlerInput.attributesManager
      ? handlerInput.attributesManager.getSessionAttributes() || {}
      : {};
    const pagingState = sessionAttributes.searchPaging;

    if (!pagingState || !pagingState.keyword) {
      const startSearchMessages = {
        "en-US": "There is no active search yet. Start by asking me to search for a keyword.",
        "fa-IR": "هنوز جستجویی فعال نیست. اول از من بخواهید با یک کلمه جستجو کنم.",
      };
      const repromptMessages = {
        "en-US": "What would you like to search for?",
        "fa-IR": "مایلید چه چیزی را جستجو کنم؟",
      };

      const speech = startSearchMessages[locale] || startSearchMessages["en-US"];
      const reprompt = repromptMessages[locale] || repromptMessages["en-US"];
      return handlerInput.responseBuilder.speak(speech).reprompt(reprompt).getResponse();
    }

    const continueMessages = {
      "en-US": `Continuing with the next page for ${pagingState.keyword}. Pagination responses are being completed in the next work items.`,
      "fa-IR": `در حال ادامه صفحه بعد برای ${pagingState.keyword} هستم. پاسخ‌های صفحه‌بندی در مراحل بعدی تکمیل می‌شود.`,
    };
    const repromptMessages = {
      "en-US": "Say continue to keep going, or say stop.",
      "fa-IR": "برای ادامه بگویید ادامه بده، یا بگویید توقف.",
    };

    const speech = continueMessages[locale] || continueMessages["en-US"];
    const reprompt = repromptMessages[locale] || repromptMessages["en-US"];
    return handlerInput.responseBuilder.speak(speech).reprompt(reprompt).getResponse();
  }
}

module.exports = NextPageIntentHandler;