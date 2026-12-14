/**
 * @fileoverview Catalog resolver for song matching
 */

// eslint-disable-next-line no-unused-vars -- used only in the JSDoc type annotations below
const SongCatalogEntry = require("../models/SongCatalogEntry");

/**
 * Resolves a requested song title against a catalog
 *
 * AIDEV-NOTE: Implements matching strategy from section 8 of technical spec.
 * Uses deterministic matching with fallback rules for v1.
 */
class CatalogResolver {
  /**
   * Creates a new CatalogResolver
   *
   * @param {Object} options - Configuration
   * @param {Object} options.provider - Catalog provider instance
   * @param {Object} options.telemetry - Telemetry instance
   */
  constructor(options = {}) {
    this.provider = options.provider;
    this.telemetry = options.telemetry;
  }

  /**
   * Executes keyword search against the configured catalog provider.
   *
   * Contract:
   * - Input keyword is normalized (trim + lowercase)
   * - Output always includes deterministic ordered `items` and `total`
   * - Empty matches return `{ items: [], total: 0 }` without throwing
   *
   * AIDEV-NOTE: WI-002 search contract guarantees stable ordering by
   * canonical title ascending, then id ascending as a deterministic tie-breaker.
   *
   * @param {string} keyword - Raw keyword from intent slot
   * @param {string} locale - Locale used for provider filtering
   * @returns {Promise<Object>} Search result contract
   * @returns {string} returns.keyword - Normalized keyword
   * @returns {SongCatalogEntry[]} returns.items - Deterministically ordered matches
   * @returns {number} returns.total - Match count for paging
   * @returns {string} returns.ordering - Documented ordering basis
   * @returns {number} returns.latencyMs - Search latency in milliseconds
   * @throws {Error} Structured provider failure with error code/context
   */
  async searchByKeyword(keyword, locale = "en-US") {
    const startTime = Date.now();
    const normalizedKeyword = this.normalizeSongTitle(keyword || "");

    if (!normalizedKeyword) {
      return {
        keyword: normalizedKeyword,
        items: [],
        total: 0,
        ordering: "title_asc_then_id_asc",
        latencyMs: Date.now() - startTime,
      };
    }

    try {
      const providerResult = await this.executeProviderSearch(
        normalizedKeyword,
        locale,
      );
      const orderedItems = this.orderSearchResults(providerResult.items || []);
      const latencyMs = Date.now() - startTime;

      if (this.telemetry) {
        this.telemetry.recordLatency(latencyMs);
      }

      return {
        keyword: normalizedKeyword,
        items: orderedItems,
        total: orderedItems.length,
        ordering: "title_asc_then_id_asc",
        latencyMs,
      };
    } catch (error) {
      const structuredError = new Error(`Catalog search failed: ${error.message}`);
      structuredError.name = "CatalogSearchError";
      structuredError.code = "CATALOG_SEARCH_PROVIDER_FAILURE";
      structuredError.context = {
        operation: "searchByKeyword",
        keyword: normalizedKeyword,
        locale,
      };
      structuredError.cause = error;

      if (this.telemetry) {
        this.telemetry.logError("Catalog search failed", structuredError, {
          keyword: normalizedKeyword,
          locale,
          code: structuredError.code,
        });
      }

      throw structuredError;
    }
  }

  /**
   * Resolves a requested song title to a catalog entry
   *
   * @param {string} songTitle - User-requested song title
   * @param {string} locale - User locale for matching context
   * @returns {Promise<Object>} Resolution result
   * @returns {Object} result.match - Matched song entry or null
   * @returns {string} result.confidence - Confidence level
   * @throws {Error} if catalog cannot be accessed
   */
  async resolve(songTitle, locale = "en-US") {
    const startTime = Date.now();

    try {
      const catalog = await this.provider.getCatalog(locale);
      const normalized = this.normalizeSongTitle(songTitle);

      const match = this.findBestMatch(catalog, songTitle, normalized);
      const latencyMs = Date.now() - startTime;

      if (this.telemetry) {
        this.telemetry.recordLatency(latencyMs);
      }

      return {
        match,
        confidence: match ? "high" : "none",
        latencyMs,
      };
    } catch (error) {
      if (this.telemetry) {
        this.telemetry.logError("Catalog resolution failed", error, {
          songTitle,
          locale,
        });
      }
      throw error;
    }
  }

  /**
   * Executes search using provider-native method when available, otherwise
   * falls back to resolver-side filtering over full catalog.
   *
   * @param {string} normalizedKeyword - Normalized keyword
   * @param {string} locale - Locale for filtering context
   * @returns {Promise<{items: SongCatalogEntry[]}>} Provider search payload
   * @private
   */
  async executeProviderSearch(normalizedKeyword, locale) {
    if (this.provider && typeof this.provider.searchCatalog === "function") {
      const result = await this.provider.searchCatalog(normalizedKeyword, locale);
      return {
        items: Array.isArray(result && result.items) ? result.items : [],
      };
    }

    const catalog = await this.provider.getCatalog(locale);
    return {
      items: this.filterCatalogByKeyword(catalog, normalizedKeyword),
    };
  }

  /**
   * Normalizes a song title for matching
   *
   * @param {string} title - Title to normalize
   * @returns {string} Normalized title
   * @private
   */
  normalizeSongTitle(title) {
    // Trim, lowercase, remove leading fillers
    let normalized = title.trim().toLowerCase();

    // Remove common leading articles
    const fillers = ["the ", "a ", "please "];
    fillers.forEach((filler) => {
      if (normalized.startsWith(filler)) {
        normalized = normalized.slice(filler.length).trim();
      }
    });

    return normalized;
  }

  /**
   * Filters active catalog entries by normalized keyword.
   *
   * @param {SongCatalogEntry[]} catalog - Source catalog entries
   * @param {string} normalizedKeyword - Normalized keyword
   * @returns {SongCatalogEntry[]} Matching catalog entries
   * @private
   */
  filterCatalogByKeyword(catalog, normalizedKeyword) {
    if (!Array.isArray(catalog) || !normalizedKeyword) {
      return [];
    }

    const queryTokens = normalizedKeyword.split(/\s+/).filter(Boolean);
    return catalog.filter((entry) => {
      if (!entry || entry.isActive === false) {
        return false;
      }

      const searchableValues = [entry.title, ...(entry.aliases || [])]
        .filter(Boolean)
        .map((value) => this.normalizeSongTitle(value));

      return queryTokens.every((token) =>
        searchableValues.some((value) => value.includes(token)),
      );
    });
  }

  /**
   * Applies deterministic ordering for paged search responses.
   *
   * @param {SongCatalogEntry[]} items - Unordered search results
   * @returns {SongCatalogEntry[]} Deterministically sorted results
   * @private
   */
  orderSearchResults(items) {
    return [...items].sort((left, right) => {
      const leftTitle = this.normalizeSongTitle(left.title || "");
      const rightTitle = this.normalizeSongTitle(right.title || "");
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
   * Finds the best matching song entry from catalog
   *
   * Matching strategy:
   * 1. Exact title match (normalized)
   * 2. Exact alias match
   * 3. Contains match (all query tokens in title)
   *
   * @param {SongCatalogEntry[]} catalog - Catalog entries
   * @param {string} originalTitle - Original user input
   * @param {string} normalizedTitle - Normalized query
   * @returns {SongCatalogEntry|null} Best matching entry or null
   * @private
   */
  findBestMatch(catalog, originalTitle, normalizedTitle) {
    if (!Array.isArray(catalog) || catalog.length === 0) {
      return null;
    }

    // Filter active songs
    const activeSongs = catalog.filter((entry) => entry && entry.isActive);

    // Try exact title match
    let best = activeSongs.find((entry) => {
      const entryTitle = this.normalizeSongTitle(entry.title);
      return entryTitle === normalizedTitle;
    });
    if (best) return best;

    // Try exact alias match
    best = activeSongs.find((entry) => {
      const aliases = Array.isArray(entry.aliases) ? entry.aliases : [];
      return aliases.some(
        (alias) => this.normalizeSongTitle(alias) === normalizedTitle,
      );
    });
    if (best) return best;

    // Try contains match
    const queryTokens = normalizedTitle.split(/\s+/).filter(Boolean);
    best = activeSongs.find((entry) => {
      const entryTokens = this.normalizeSongTitle(entry.title)
        .split(/\s+/)
        .filter(Boolean);
      return queryTokens.every((qt) =>
        entryTokens.some((et) => et.includes(qt) || qt.includes(et)),
      );
    });

    return best || null;
  }
}

module.exports = CatalogResolver;
