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
   * Clears the cached catalog
   */
  clearCache() {
    this.cache = null;
    this.cacheExpiry = 0;
  }
}

module.exports = HttpCatalogProvider;
