/**
 * @fileoverview S3 catalog provider for catalog stored in AWS S3
 */

const AWS = require("aws-sdk");
const SongCatalogEntry = require("../models/SongCatalogEntry");

/**
 * Catalog provider that fetches from AWS S3
 *
 * AIDEV-NOTE: Implements S3 provider from technical spec section 4.1.
 * Reads JSON catalog from S3 with credential management.
 */
class S3CatalogProvider {
  /**
   * Creates a new S3CatalogProvider
   *
   * @param {Object} options - Configuration
   * @param {string} options.bucket - S3 bucket name
   * @param {string} options.key - S3 object key
   * @param {string} options.region - AWS region (default: us-east-1)
   * @param {number} options.cacheTtl - Cache TTL in ms (default: 300000 / 5 min)
   */
  constructor(options = {}) {
    this.bucket = options.bucket;
    this.key = options.key;
    this.region = options.region || "us-east-1";
    this.cacheTtl = options.cacheTtl || 300000;
    this.cache = null;
    this.cacheExpiry = 0;

    // Initialize S3 client
    this.s3 = new AWS.S3({
      region: this.region,
    });
  }

  /**
   * Fetches the catalog from S3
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
      const params = {
        Bucket: this.bucket,
        Key: this.key,
      };

      const data = await this.s3.getObject(params).promise();
      const catalogData = JSON.parse(data.Body.toString());
      const rawEntries = this.extractEntries(catalogData);

      if (!Array.isArray(rawEntries)) {
        throw new Error("Catalog in S3 must be an array or an object with a songs array");
      }

      // Convert raw data to SongCatalogEntry instances
      const catalog = rawEntries
        .map((entry) => {
          try {
            return new SongCatalogEntry(entry);
          } catch (err) {
            // Log and skip invalid entries
            console.warn(
              "Skipping invalid S3 catalog entry:",
              entry,
              err.message,
            );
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
        `Failed to fetch catalog from S3 (${this.bucket}/${this.key}): ${error.message}`,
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

module.exports = S3CatalogProvider;
