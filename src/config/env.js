/**
 * @fileoverview Environment configuration loader
 */

/**
 * Loads and validates environment configuration
 *
 * AIDEV-NOTE: Implements configuration contract from section 6 of technical spec.
 * Must validate required env vars before skill initialization.
 */
class EnvConfig {
  /**
   * Loads and validates environment configuration
   *
   * @returns {Object} Validated configuration
   * @throws {Error} if required configuration is missing or invalid
   */
  static load() {
    const catalogSourceType = process.env.CATALOG_SOURCE_TYPE || "http";

    // Validate source type
    if (!["http", "s3"].includes(catalogSourceType)) {
      throw new Error(
        `CATALOG_SOURCE_TYPE must be 'http' or 's3', got: ${catalogSourceType}`,
      );
    }

    // Validate source-specific configuration
    if (catalogSourceType === "http") {
      const catalogHttpUrl = process.env.CATALOG_HTTP_URL;
      if (!catalogHttpUrl) {
        throw new Error(
          'CATALOG_HTTP_URL is required when CATALOG_SOURCE_TYPE is "http"',
        );
      }
      if (!catalogHttpUrl.startsWith("https://")) {
        throw new Error("CATALOG_HTTP_URL must be HTTPS");
      }
    } else if (catalogSourceType === "s3") {
      const s3Bucket = process.env.CATALOG_S3_BUCKET;
      const s3Key = process.env.CATALOG_S3_KEY;
      if (!s3Bucket || !s3Key) {
        throw new Error(
          'Both CATALOG_S3_BUCKET and CATALOG_S3_KEY are required when CATALOG_SOURCE_TYPE is "s3"',
        );
      }
    }

    return {
      catalogSourceType,
      catalogHttpUrl: process.env.CATALOG_HTTP_URL,
      catalogS3Bucket: process.env.CATALOG_S3_BUCKET,
      catalogS3Key: process.env.CATALOG_S3_KEY,
      playbackTokenPrefix:
        process.env.PLAYBACK_TOKEN_PREFIX || "persian-rhymes",
      defaultLocale: process.env.DEFAULT_LOCALE || "en-US",
      logLevel: process.env.LOG_LEVEL || "info",
    };
  }
}

module.exports = EnvConfig;
