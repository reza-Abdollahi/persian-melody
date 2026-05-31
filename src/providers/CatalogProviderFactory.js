/**
 * @fileoverview Catalog provider factory for creating provider instances
 */

const HttpCatalogProvider = require("./httpCatalogProvider");
const S3CatalogProvider = require("./s3CatalogProvider");

/**
 * Factory for creating catalog provider instances
 *
 * AIDEV-NOTE: Implements provider factory pattern from technical spec section 4.1.
 * Instantiates provider based on CATALOG_SOURCE_TYPE environment configuration.
 */
class CatalogProviderFactory {
  /**
   * Creates a catalog provider based on configuration
   *
   * @param {Object} config - Configuration object
   * @param {string} config.catalogSourceType - Type of provider ('http' or 's3')
   * @param {string} config.catalogHttpUrl - HTTP catalog URL (required if sourceType is 'http')
   * @param {string} config.catalogS3Bucket - S3 bucket name (required if sourceType is 's3')
   * @param {string} config.catalogS3Key - S3 object key (required if sourceType is 's3')
   * @returns {Object} Catalog provider instance
   * @throws {Error} if configuration is invalid or source type is unsupported
   */
  static create(config) {
    if (!config || !config.catalogSourceType) {
      throw new Error("catalogSourceType is required in configuration");
    }

    const sourceType = config.catalogSourceType.toLowerCase();

    if (sourceType === "http") {
      if (!config.catalogHttpUrl) {
        throw new Error(
          'catalogHttpUrl is required when catalogSourceType is "http"',
        );
      }
      return new HttpCatalogProvider({
        catalogUrl: config.catalogHttpUrl,
      });
    }

    if (sourceType === "s3") {
      if (!config.catalogS3Bucket || !config.catalogS3Key) {
        throw new Error(
          'Both catalogS3Bucket and catalogS3Key are required when catalogSourceType is "s3"',
        );
      }
      return new S3CatalogProvider({
        bucket: config.catalogS3Bucket,
        key: config.catalogS3Key,
      });
    }

    throw new Error(
      `Unsupported catalogSourceType: ${sourceType}. Must be 'http' or 's3'`,
    );
  }
}

module.exports = CatalogProviderFactory;
