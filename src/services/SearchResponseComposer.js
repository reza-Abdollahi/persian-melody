/**
 * @fileoverview Composer for keyword-search spoken responses
 */

/**
 * Composes first-page spoken responses for keyword search.
 *
 * AIDEV-NOTE: WI-003 centralizes first-page slicing and continuation prompt
 * logic so handlers can stay focused on request/session orchestration.
 */
class SearchResponseComposer {
  /**
   * Creates a new SearchResponseComposer.
   *
   * @param {Object} options - Composer options
   * @param {number} options.pageSize - Maximum page size for spoken items
   */
  constructor(options = {}) {
    this.pageSize = options.pageSize || 5;
    this.messages = {
      "en-US": {
        missingKeyword: "What keyword should I search for?",
        noResults:
          "I could not find any songs for {keyword}. Please try another keyword.",
        noResultsReprompt: "Try another keyword to search for songs.",
        exhaustedResults: "That is all the results for this search.",
        exhaustedReprompt: "You can say another keyword to search again.",
        firstPageLead: "I found {total} songs for {keyword}.",
        listLead: "Here are the first {count}:",
        continuationPrompt: "Would you like to hear the next page?",
        donePrompt: "You can say another keyword to search again.",
      },
      "fa-IR": {
        missingKeyword: "چه کلمه‌ای را جستجو کنم؟",
        noResults:
          "برای {keyword} آهنگی پیدا نکردم. لطفاً یک کلمه دیگر امتحان کنید.",
        noResultsReprompt: "یک کلمه دیگر برای جستجو بگویید.",
        exhaustedResults: "نتایج این جستجو تمام شد.",
        exhaustedReprompt: "اگر خواستید، یک کلمه دیگر برای جستجو بگویید.",
        firstPageLead: "برای {keyword} تعداد {total} آهنگ پیدا کردم.",
        listLead: "پنج مورد اول این‌ها هستند:",
        continuationPrompt: "مایلید صفحه بعد را هم بشنوید؟",
        donePrompt: "اگر خواستید، یک کلمه دیگر برای جستجو بگویید.",
      },
    };
  }

  /**
   * Returns localized message bundle.
   *
   * @param {string} locale - Locale code
   * @returns {Object} Localized messages
   * @private
   */
  getLocaleMessages(locale) {
    return this.messages[locale] || this.messages["en-US"];
  }

  /**
   * Composes a prompt for missing keyword slot values.
   *
   * @param {string} locale - Locale code
   * @returns {{speech: string, reprompt: string}} Missing-keyword prompt
   */
  composeMissingKeywordResponse(locale = "en-US") {
    const messages = this.getLocaleMessages(locale);
    return {
      speech: messages.missingKeyword,
      reprompt: messages.missingKeyword,
    };
  }

  /**
   * Composes a no-results speech payload.
   *
   * @param {Object} options - Composer options
   * @param {string} options.keyword - Normalized keyword
   * @param {string} options.locale - Locale code
   * @returns {{speech: string, reprompt: string, hasMore: boolean, pageItems: Object[]}}
   *   No-results response payload
   */
  composeNoResultsResponse(options = {}) {
    const locale = options.locale || "en-US";
    const keyword = options.keyword || "that keyword";
    const messages = this.getLocaleMessages(locale);

    return {
      speech: messages.noResults.replace("{keyword}", keyword),
      reprompt: messages.noResultsReprompt,
      hasMore: false,
      pageItems: [],
      pageSize: this.pageSize,
      nextOffset: 0,
    };
  }

  /**
   * Composes an explicit exhausted-results response for terminal paging paths.
   *
   * @param {Object} options - Composer options
   * @param {string} options.locale - Locale code
   * @returns {{speech: string, reprompt: string, hasMore: boolean}}
   *   Exhausted-results response payload
   */
  composeExhaustedResultsResponse(options = {}) {
    const locale = options.locale || "en-US";
    const messages = this.getLocaleMessages(locale);

    return {
      speech: messages.exhaustedResults,
      reprompt: messages.exhaustedReprompt,
      hasMore: false,
    };
  }

  /**
   * Composes next-page (continuation) spoken output from a pre-computed slice.
   *
   * AIDEV-NOTE: WI-004 re-uses the same numbered-list format as the first page
   * so the listener hears a consistent voice experience across all pages.
   *
   * @param {Object} options - Composer options
   * @param {string} options.keyword - Normalized keyword
   * @param {Object[]} options.pageItems - Ordered slice of items for this page
   * @param {number} options.newOffset - Offset after consuming this page
   * @param {number} options.total - Total match count
   * @param {string} options.locale - Locale code
   * @returns {{speech: string, reprompt: string, hasMore: boolean, pageItems: Object[], nextOffset: number}}
   *   Next-page response payload
   */
  composeNextPageResponse(options = {}) {
    const locale = options.locale || "en-US";
    const pageItems = Array.isArray(options.pageItems) ? options.pageItems : [];
    const newOffset = Number.isFinite(options.newOffset)
      ? options.newOffset
      : pageItems.length;
    const total = Number.isFinite(options.total) ? options.total : newOffset;
    const messages = this.getLocaleMessages(locale);
    const hasMore = newOffset < total;

    const listItems =
      pageItems.map((item, index) => `${index + 1}. ${item.title}`).join(". ") +
      ". ";

    const speechParts = [listItems];
    if (hasMore) {
      speechParts.push(messages.continuationPrompt);
    } else {
      speechParts.push(messages.donePrompt);
    }

    return {
      speech: speechParts.filter(Boolean).join(" "),
      reprompt: hasMore ? messages.continuationPrompt : messages.donePrompt,
      hasMore,
      pageItems,
      nextOffset: newOffset,
    };
  }

  /**
   * Composes first-page spoken output and conditional continuation prompt.
   *
   * @param {Object} options - Composer options
   * @param {string} options.keyword - Normalized keyword
   * @param {Object[]} options.items - Ordered search result items
   * @param {number} options.total - Total match count
   * @param {string} options.locale - Locale code
   * @returns {{speech: string, reprompt: string, hasMore: boolean, pageItems: Object[], pageSize: number, nextOffset: number}}
   *   First-page response payload
   */
  composeFirstPageResponse(options = {}) {
    const locale = options.locale || "en-US";
    const keyword = options.keyword || "that keyword";
    const items = Array.isArray(options.items) ? options.items : [];
    const total = Number.isFinite(options.total) ? options.total : items.length;
    const messages = this.getLocaleMessages(locale);
    const pageItems = items.slice(0, this.pageSize);
    const hasMore = total > pageItems.length;

    const listItems =
      pageItems.map((item, index) => `${index + 1}. ${item.title}`).join(". ") +
      ". ";

    const lead = messages.firstPageLead
      .replace("{total}", String(total))
      .replace("{keyword}", keyword);
    const listLead = messages.listLead.replace(
      "{count}",
      String(pageItems.length),
    );

    const speechParts = [lead, listLead, listItems];
    if (hasMore) {
      speechParts.push(messages.continuationPrompt);
    } else {
      speechParts.push(messages.donePrompt);
    }

    return {
      speech: speechParts.filter(Boolean).join(" "),
      reprompt: hasMore ? messages.continuationPrompt : messages.donePrompt,
      hasMore,
      pageItems,
      pageSize: this.pageSize,
      nextOffset: pageItems.length,
    };
  }
}

module.exports = SearchResponseComposer;
