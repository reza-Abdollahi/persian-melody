/**
 * @fileoverview Catalog resolver for song matching
 */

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

      const match = this.findBestMatch(catalog, songTitle, normalized, locale);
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
   * @param {string} locale - User locale
   * @returns {SongCatalogEntry|null} Best matching entry or null
   * @private
   */
  findBestMatch(catalog, originalTitle, normalizedTitle, locale) {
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
