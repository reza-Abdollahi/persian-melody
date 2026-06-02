/**
 * @fileoverview HTTP catalog provider for remote JSON catalog
 */

const axios = require("axios");
const SongCatalogEntry = require("../models/SongCatalogEntry");

/**
 * Catalog provider that fetches from HTTP/HTTPS endpoints
 *
 * AIDEV-NOTE: Implements HTTP provider from technical spec section 4.1.
 * Fetches and caches catalog JSON with timeout handling.
 */
class HttpCatalogProvider {
  /**
   * Creates a new HttpCatalogProvider
   *
   * @param {Object} options - Configuration
   * @param {string} options.catalogUrl - HTTPS URL to catalog JSON
   * @param {number} options.timeout - Request timeout in ms (default: 5000)
   * @param {number} options.cacheTtl - Cache TTL in ms (default: 300000 / 5 min)
   */
  constructor(options = {}) {
    this.catalogUrl = options.catalogUrl;
    this.timeout = options.timeout || 5000;
    this.cacheTtl = options.cacheTtl || 300000;
    this.cache = null;
    this.cacheExpiry = 0;
  }

  /**
   * Fetches the catalog from the HTTP endpoint
   *
   * @param {string} locale - Locale for filtering (optional)
   * @returns {Promise<SongCatalogEntry[]>} Array of catalog entries
   * @throws {Error} if fetch fails or response is invalid
   */
  async getCatalog(locale = null) {
    // Return cached catalog if valid
    if (this.cache && Date.now() < this.cacheExpiry) {
      return this.filterByLocale(this.cache, locale);
    }

    try {
      const response = await axios.get(this.catalogUrl, {
        timeout: this.timeout,
      });
      const rawEntries = this.extractEntries(response.data);

      if (!Array.isArray(rawEntries)) {
        throw new Error(
          "Catalog response must be an array or an object with a songs array",
        );
      }

      // Convert raw data to SongCatalogEntry instances
      const catalog = rawEntries
        .map((entry) => {
          try {
            return new SongCatalogEntry(entry);
          } catch (err) {
            // Log and skip invalid entries
            console.warn("Skipping invalid catalog entry:", entry, err.message);
            return null;
          }
        })
        .filter(Boolean);

      // Cache the catalog
      this.cache = catalog;
      this.cacheExpiry = Date.now() + this.cacheTtl;

      return this.filterByLocale(catalog, locale);
    } catch (error) {
      throw new Error(
        `Failed to fetch catalog from ${this.catalogUrl}: ${error.message}`,
      );
    }
  }

  /**
   * Searches the catalog by keyword and returns contract-compliant results.
   *
   * AIDEV-NOTE: WI-002 provider search contract returns deterministic ordering
   * and total count so handlers can page without re-querying provider state.
   *
   * @param {string} keyword - Raw or normalized keyword
   * @param {string|null} locale - Optional locale filter
   * @returns {Promise<Object>} Search contract payload
   * @returns {string} returns.keyword - Normalized keyword
   * @returns {SongCatalogEntry[]} returns.items - Deterministically ordered matches
   * @returns {number} returns.total - Match count
   * @returns {string} returns.ordering - Ordering basis used
   */
  async searchCatalog(keyword, locale = null) {
    const normalizedKeyword = this.normalizeKeyword(keyword);
    const catalog = await this.getCatalog(locale);
    const items = this.sortSearchResults(
      this.filterCatalogByKeyword(catalog, normalizedKeyword),
    );

    return {
      keyword: normalizedKeyword,
      items,
      total: items.length,
      ordering: "title_asc_then_id_asc",
    };
  }

  /**
   * Filters catalog by locale if specified
   *
   * @param {SongCatalogEntry[]} catalog - Full catalog
   * @param {string} locale - Locale to filter by (optional)
   * @returns {SongCatalogEntry[]} Filtered catalog
   * @private
   */
  filterByLocale(catalog, locale) {
    if (!locale) {
      return catalog;
    }

    const filtered = catalog.filter((entry) => entry.locale === locale);
    return filtered.length > 0 ? filtered : catalog;
  }

  /**
   * Extracts catalog entries from accepted payload shapes
   *
   * @param {Object|Object[]} payload - Parsed catalog payload
   * @returns {Object[]|null} Raw song entries
   * @private
   */
  extractEntries(payload) {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (payload && Array.isArray(payload.songs)) {
      return payload.songs;
    }

    return null;
  }

  /**
   * Normalizes keyword for matching semantics.
   *
   * @param {string} keyword - Raw keyword
   * @returns {string} Normalized keyword
   * @private
   */
  normalizeKeyword(keyword) {
    return String(keyword || "").trim().toLowerCase();
  }

  /**
   * Filters active catalog entries that contain all keyword tokens.
   *
   * @param {SongCatalogEntry[]} catalog - Source entries
   * @param {string} normalizedKeyword - Normalized keyword
   * @returns {SongCatalogEntry[]} Matching entries
   * @private
   */
  filterCatalogByKeyword(catalog, normalizedKeyword) {
    if (!normalizedKeyword) {
      return [];
    }

    const tokens = normalizedKeyword.split(/\s+/).filter(Boolean);
    return catalog.filter((entry) => {
      if (!entry || entry.isActive === false) {
        return false;
      }

      const searchable = [entry.title, ...(entry.aliases || [])]
        .filter(Boolean)
        .map((value) => String(value).trim().toLowerCase());

      return tokens.every((token) =>
        searchable.some((value) => value.includes(token)),
      );
    });
  }

  /**
   * Applies deterministic sort order to search results.
   *
   * @param {SongCatalogEntry[]} items - Matching entries
   * @returns {SongCatalogEntry[]} Stable ordered entries
   * @private
   */
  sortSearchResults(items) {
    return [...items].sort((left, right) => {
      const leftTitle = String(left.title || "").trim().toLowerCase();
      const rightTitle = String(right.title || "").trim().toLowerCase();
      const titleComparison = leftTitle.localeCompare(rightTitle, "en", {
        sensitivity: "base",
      });

      if (titleComparison !== 0) {
        return titleComparison;
      }

      return String(left.id || "").localeCompare(String(right.id || ""), "en", {
        sensitivity: "base",
      });
    });
  }

  /**
   * Clears the cached catalog
   */
  clearCache() {
    this.cache = null;
    this.cacheExpiry = 0;
  }
}

module.exports = HttpCatalogProvider;
