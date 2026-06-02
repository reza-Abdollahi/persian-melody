/**
 * @fileoverview Search Song Intent Handler
 */

/**
 * Handles SearchSongIntent requests.
 *
 * AIDEV-NOTE: WI-001 introduces the keyword search contract and routing only.
 * Full catalog search and pagination response composition is implemented in
 * later work items (WI-002 onward).
 */
class SearchSongIntentHandler {
  /**
   * Checks if this handler can handle the request.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {boolean} True if request is SearchSongIntent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      handlerInput.requestEnvelope.request.intent.name === "SearchSongIntent"
    );
  }

  /**
   * Handles keyword-search requests for the WI-001 contract.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Alexa response
   */
  async handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const locale = request.locale || "en-US";
    const slots = request.intent.slots || {};
    const keywordValue = slots.keyword && slots.keyword.value;
    const keyword = keywordValue ? keywordValue.trim() : "";

    if (!keyword) {
      const promptMessages = {
        "en-US": "What keyword should I search for?",
        "fa-IR": "چه کلمه‌ای را جستجو کنم؟",
      };

      const prompt = promptMessages[locale] || promptMessages["en-US"];
      return handlerInput.responseBuilder.speak(prompt).reprompt(prompt).getResponse();
    }

    const searchAcceptedMessages = {
      "en-US": `Okay, looking for songs matching ${keyword}. This search flow is being prepared. For now, you can say next page to continue this prototype flow.`,
      "fa-IR": `باشه، دنبال آهنگ‌هایی با ${keyword} می‌گردم. این قابلیت در حال تکمیل است. فعلاً می‌توانید بگویید صفحه بعد.`,
    };

    const repromptMessages = {
      "en-US": "Say next page to continue, or say another keyword to search.",
      "fa-IR": "برای ادامه بگویید صفحه بعد، یا یک کلمه دیگر بگویید.",
    };

    const speech = searchAcceptedMessages[locale] || searchAcceptedMessages["en-US"];
    const reprompt = repromptMessages[locale] || repromptMessages["en-US"];

    return handlerInput.responseBuilder.speak(speech).reprompt(reprompt).getResponse();
  }
}

module.exports = SearchSongIntentHandler;