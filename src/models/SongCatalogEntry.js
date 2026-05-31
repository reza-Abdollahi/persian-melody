/**
 * @fileoverview SongCatalogEntry model representing a song in the catalog
 */

/**
 * Represents a single song entry in the catalog
 *
 * AIDEV-NOTE: This model enforces the contract specified in the technical spec.
 * See section 7.2 of technical-spec-nodejs-ask-sdk.md
 */
class SongCatalogEntry {
  /**
   * Creates a new SongCatalogEntry
   *
   * @param {Object} data - Raw catalog entry data
   * @param {string} data.id - Unique stable identifier
   * @param {string} data.title - Canonical display title
   * @param {string[]} data.aliases - Alternative names for matching
   * @param {string} data.audioUrl - HTTPS streamable URL
   * @param {boolean} data.isActive - Whether song is available for playback
   * @param {string} data.locale - Locale code (e.g., 'fa-IR')
   * @throws {Error} if required fields are missing or invalid
   */
  constructor(data) {
    this.validateRequired(data);
    this.id = data.id;
    this.title = data.title;
    this.aliases = Array.isArray(data.aliases) ? data.aliases : [];
    this.audioUrl = data.audioUrl;
    // Treat songs as active by default unless explicitly disabled.
    this.isActive = data.isActive !== false;
    this.locale = data.locale || "en-US";
  }

  /**
   * Validates that required fields are present
   *
   * @param {Object} data - Data to validate
   * @throws {Error} if required fields are missing
   * @private
   */
  validateRequired(data) {
    const required = ["id", "title", "audioUrl"];
    const missing = required.filter((field) => !data[field]);

    if (missing.length > 0) {
      throw new Error(
        `SongCatalogEntry missing required fields: ${missing.join(", ")}`,
      );
    }
  }

  /**
   * Returns all searchable names for this song (title + aliases)
   *
   * @returns {string[]} Array of names that can match this song
   */
  getAllSearchableNames() {
    return [this.title, ...this.aliases];
  }

  /**
   * Converts entry to plain object
   *
   * @returns {Object} Plain object representation
   */
  toJSON() {
    return {
      id: this.id,
      title: this.title,
      aliases: this.aliases,
      audioUrl: this.audioUrl,
      isActive: this.isActive,
      locale: this.locale,
    };
  }
}

module.exports = SongCatalogEntry;
