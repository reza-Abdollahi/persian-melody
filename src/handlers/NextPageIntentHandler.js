/**
 * @fileoverview Next Page Intent Handler
 */

const SearchResponseComposer = require("../services/SearchResponseComposer");

/**
 * Handles NextPageIntent requests.
 *
 * AIDEV-NOTE: WI-004 implements real session-stateful pagination. It reads the
 * `searchPaging` session attribute written by WI-003 SearchSongIntentHandler,
 * re-queries the catalog with the same keyword, slices the next page at the
 * stored offset, and advances the offset before responding.
 */
class NextPageIntentHandler {
  /**
   * Creates a new NextPageIntentHandler.
   *
   * @param {Object} options - Dependencies
   * @param {CatalogResolver} options.catalogResolver - Catalog resolver service
   * @param {Telemetry} options.telemetry - Telemetry service
   * @param {SearchResponseComposer} options.searchResponseComposer - Response composer
   */
  constructor(options = {}) {
    this.catalogResolver = options.catalogResolver;
    this.telemetry = options.telemetry;
    this.searchResponseComposer =
      options.searchResponseComposer || new SearchResponseComposer();
  }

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
   * Clears active search paging state from session attributes.
   *
   * @param {Object} handlerInput - Alexa handler input
   */
  clearSearchPagingState(handlerInput) {
    const attributesManager = handlerInput.attributesManager;
    if (!attributesManager || typeof attributesManager.getSessionAttributes !== "function") {
      return;
    }

    const sessionAttributes = attributesManager.getSessionAttributes() || {};
    if (typeof attributesManager.setSessionAttributes === "function") {
      attributesManager.setSessionAttributes({
        ...sessionAttributes,
        searchPaging: null,
      });
    }
  }

  /**
   * Handles next-page requests using stored session paging state.
   *
   * Session state contract (written by WI-003):
   * - `searchPaging.keyword` - normalized keyword
   * - `searchPaging.offset`  - number of items already served
   * - `searchPaging.pageSize` - items per page (default 5)
   * - `searchPaging.total`   - full match count
   * - `searchPaging.ordering` - ordering basis from original search
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Alexa response
   */
  async handle(handlerInput) {
    const locale = handlerInput.requestEnvelope.request.locale || "en-US";
    const requestId = handlerInput.requestEnvelope.requestId;
    const sessionAttributes = handlerInput.attributesManager
      ? handlerInput.attributesManager.getSessionAttributes() || {}
      : {};
    const pagingState = sessionAttributes.searchPaging;

    if (!pagingState || !pagingState.keyword) {
      const messages = {
        "en-US": {
          speech: "There is no active search yet. Start by asking me to search for a keyword.",
          reprompt: "What would you like to search for?",
        },
        "fa-IR": {
          speech: "هنوز جستجویی فعال نیست. اول از من بخواهید با یک کلمه جستجو کنم.",
          reprompt: "مایلید چه چیزی را جستجو کنم؟",
        },
      };
      const m = messages[locale] || messages["en-US"];
      return handlerInput.responseBuilder.speak(m.speech).reprompt(m.reprompt).getResponse();
    }

    const { keyword, pageSize = 5, total, ordering } = pagingState;
    let { offset } = pagingState;
    offset = Number.isFinite(offset) ? offset : 0;

    if (Number.isFinite(total) && offset >= total) {
      this.clearSearchPagingState(handlerInput);
      const exhaustedResponse = this.searchResponseComposer.composeExhaustedResultsResponse({
        locale,
      });

      if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
        this.telemetry.logOutcome("search_exhausted", {
          requestId,
          intentName: "NextPageIntent",
          locale,
          keyword,
          total,
          offset,
        });
      }

      return handlerInput.responseBuilder
        .speak(exhaustedResponse.speech)
        .reprompt(exhaustedResponse.reprompt)
        .getResponse();
    }

    if (!this.catalogResolver || typeof this.catalogResolver.searchByKeyword !== "function") {
      const fallback = "Search is temporarily unavailable. Please try again shortly.";
      return handlerInput.responseBuilder.speak(fallback).reprompt(fallback).getResponse();
    }

    try {
      const searchResult = await this.catalogResolver.searchByKeyword(keyword, locale);

      // Slice the next page from the already-ordered result set
      const pageItems = searchResult.items.slice(offset, offset + pageSize);

      if (pageItems.length === 0) {
        this.clearSearchPagingState(handlerInput);
        const exhaustedResponse = this.searchResponseComposer.composeExhaustedResultsResponse({
          locale,
        });

        if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
          this.telemetry.logOutcome("search_exhausted", {
            requestId,
            intentName: "NextPageIntent",
            locale,
            keyword,
            total: total || searchResult.total || 0,
            offset,
          });
        }

        return handlerInput.responseBuilder
          .speak(exhaustedResponse.speech)
          .reprompt(exhaustedResponse.reprompt)
          .getResponse();
      }

      const newOffset = offset + pageItems.length;

      // Advance session paging state
      const nextSessionAttributes = {
        ...sessionAttributes,
        searchPaging: {
          ...pagingState,
          offset: newOffset,
        },
      };
      if (handlerInput.attributesManager && typeof handlerInput.attributesManager.setSessionAttributes === "function") {
        handlerInput.attributesManager.setSessionAttributes(nextSessionAttributes);
      }

      const hasMore = newOffset < (total || searchResult.total || 0);

      if (!hasMore) {
        this.clearSearchPagingState(handlerInput);
      }
      const composed = this.searchResponseComposer.composeNextPageResponse({
        keyword,
        pageItems,
        newOffset,
        total: total || searchResult.total || 0,
        locale,
      });

      if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
        this.telemetry.logOutcome("search_page_served", {
          requestId,
          intentName: "NextPageIntent",
          locale,
          keyword,
          ordering: ordering || searchResult.ordering || "title_asc_then_id_asc",
          servedCount: pageItems.length,
          total: total || searchResult.total || 0,
          hasMore,
          latencyMs: searchResult.latencyMs || 0,
        });

        if (hasMore) {
          this.telemetry.logOutcome("search_continued", {
            requestId,
            intentName: "NextPageIntent",
            locale,
            keyword,
            total: total || searchResult.total || 0,
            nextOffset: newOffset,
          });
        }
      }

      return handlerInput.responseBuilder
        .speak(composed.speech)
        .reprompt(composed.reprompt)
        .getResponse();
    } catch (error) {
      if (this.telemetry && typeof this.telemetry.logError === "function") {
        this.telemetry.logError("Next-page search failed", error, {
          requestId,
          locale,
          keyword,
          intentName: "NextPageIntent",
        });
      }

      const failureSpeech =
        "I had trouble loading the next page. Please try again in a moment.";
      return handlerInput.responseBuilder
        .speak(failureSpeech)
        .reprompt(failureSpeech)
        .getResponse();
    }
  }
}

module.exports = NextPageIntentHandler;