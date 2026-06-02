/**
 * @fileoverview Search Song Intent Handler
 */

const SearchResponseComposer = require("../services/SearchResponseComposer");

/**
 * Handles SearchSongIntent requests.
 *
 * AIDEV-NOTE: WI-003 handles first-page response composition with max-five
 * spoken items and continuation prompts only when unseen results remain.
 */
class SearchSongIntentHandler {
  /**
   * Creates a new SearchSongIntentHandler.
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
   * @returns {boolean} True if request is SearchSongIntent
   */
  canHandle(handlerInput) {
    return (
      handlerInput.requestEnvelope.request.type === "IntentRequest" &&
      handlerInput.requestEnvelope.request.intent.name === "SearchSongIntent"
    );
  }

  /**
   * Handles keyword search by composing first-page spoken output.
   *
   * @param {Object} handlerInput - Alexa handler input
   * @returns {Promise<Object>} Alexa response
   */
  async handle(handlerInput) {
    const request = handlerInput.requestEnvelope.request;
    const requestId = handlerInput.requestEnvelope.requestId;
    const locale = request.locale || "en-US";
    const slots = request.intent.slots || {};
    const keywordValue = slots.keyword && slots.keyword.value;
    const keyword = keywordValue ? keywordValue.trim() : "";

    if (!keyword) {
      const missingKeywordResponse =
        this.searchResponseComposer.composeMissingKeywordResponse(locale);
      return handlerInput.responseBuilder
        .speak(missingKeywordResponse.speech)
        .reprompt(missingKeywordResponse.reprompt)
        .getResponse();
    }

    if (!this.catalogResolver || typeof this.catalogResolver.searchByKeyword !== "function") {
      const fallbackSpeech =
        "Search is temporarily unavailable. Please try again shortly.";
      return handlerInput.responseBuilder
        .speak(fallbackSpeech)
        .reprompt(fallbackSpeech)
        .getResponse();
    }

    const startedAt = Date.now();
    const normalizedKeyword = this.catalogResolver.normalizeSongTitle
      ? this.catalogResolver.normalizeSongTitle(keyword)
      : keyword.toLowerCase();

    if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
      this.telemetry.logOutcome("search_received", {
        requestId,
        intentName: "SearchSongIntent",
        locale,
        keyword: normalizedKeyword,
      });
    }

    try {
      const searchResult = await this.catalogResolver.searchByKeyword(keyword, locale);

      if (!searchResult.total) {
        const noResults = this.searchResponseComposer.composeNoResultsResponse({
          keyword: searchResult.keyword || normalizedKeyword,
          locale,
        });

        const attributesManager = handlerInput.attributesManager;
        if (attributesManager && typeof attributesManager.getSessionAttributes === "function") {
          const sessionAttributes = attributesManager.getSessionAttributes() || {};
          if (typeof attributesManager.setSessionAttributes === "function") {
            attributesManager.setSessionAttributes({
              ...sessionAttributes,
              searchPaging: null,
            });
          }
        }

        if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
          this.telemetry.logOutcome("search_no_results", {
            requestId,
            intentName: "SearchSongIntent",
            locale,
            keyword: searchResult.keyword || normalizedKeyword,
            total: 0,
            latencyMs: Date.now() - startedAt,
          });
        }

        return handlerInput.responseBuilder
          .speak(noResults.speech)
          .reprompt(noResults.reprompt)
          .getResponse();
      }

      const firstPage = this.searchResponseComposer.composeFirstPageResponse({
        keyword: searchResult.keyword || normalizedKeyword,
        items: searchResult.items,
        total: searchResult.total,
        locale,
      });

      // AIDEV-NOTE: Persist pagination context after first page so WI-004 can
      // continue from deterministic offset without re-reading spoken items.
      const attributesManager = handlerInput.attributesManager;
      if (attributesManager && typeof attributesManager.getSessionAttributes === "function") {
        const sessionAttributes = attributesManager.getSessionAttributes() || {};
        const nextSessionAttributes = {
          ...sessionAttributes,
          searchPaging: {
            keyword: searchResult.keyword || normalizedKeyword,
            offset: firstPage.nextOffset,
            pageSize: firstPage.pageSize,
            total: searchResult.total,
            ordering: searchResult.ordering || "title_asc_then_id_asc",
          },
        };

        if (typeof attributesManager.setSessionAttributes === "function") {
          attributesManager.setSessionAttributes(nextSessionAttributes);
        }
      }

      if (this.telemetry && typeof this.telemetry.logOutcome === "function") {
        this.telemetry.logOutcome("search_page_served", {
          requestId,
          intentName: "SearchSongIntent",
          locale,
          keyword: searchResult.keyword || normalizedKeyword,
          servedCount: firstPage.pageItems.length,
          total: searchResult.total,
          hasMore: firstPage.hasMore,
          latencyMs: Date.now() - startedAt,
        });
      }

      return handlerInput.responseBuilder
        .speak(firstPage.speech)
        .reprompt(firstPage.reprompt)
        .getResponse();
    } catch (error) {
      if (this.telemetry && typeof this.telemetry.logError === "function") {
        this.telemetry.logError("Keyword search failed", error, {
          requestId,
          locale,
          keyword: normalizedKeyword,
          intentName: "SearchSongIntent",
        });
      }

      const failureSpeech =
        "I had trouble searching right now. Please try another keyword in a moment.";
      return handlerInput.responseBuilder
        .speak(failureSpeech)
        .reprompt(failureSpeech)
        .getResponse();
    }
  }
}

module.exports = SearchSongIntentHandler;