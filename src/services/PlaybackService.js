/**
 * @fileoverview Playback service for building audio directives
 */

/**
 * Manages playback directive generation and URL validation
 *
 * AIDEV-NOTE: Implements playback contract from section 9 of technical spec.
 * Validates URLs and builds AudioPlayer.Play directives.
 */
class PlaybackService {
  /**
   * Creates a new PlaybackService
   *
   * @param {Object} options - Configuration
   * @param {Object} options.urlValidator - UrlPolicyValidator instance
   * @param {string} options.tokenPrefix - Token prefix for playback tracking
   * @param {Object} options.telemetry - Telemetry instance
   */
  constructor(options = {}) {
    this.urlValidator = options.urlValidator;
    this.tokenPrefix = options.tokenPrefix || "persian-melody";
    this.telemetry = options.telemetry;
  }

  /**
   * Builds an AudioPlayer.Play directive for a song
   *
   * @param {Object} options - Directive options
   * @param {Object} options.song - SongCatalogEntry to play
   * @param {string} options.offset - Starting offset in milliseconds (default: 0)
   * @returns {Object} AudioPlayer.Play directive
   * @throws {Error} if URL fails validation
   */
  buildPlayDirective(options = {}) {
    const { song, offset = 0 } = options;

    if (!song || !song.audioUrl || !song.id) {
      throw new Error("Song must have audioUrl and id");
    }

    // Validate URL
    const validation = this.urlValidator.validate(song.audioUrl);
    if (!validation.isValid) {
      const errorMsg = `URL validation failed: ${validation.errors.join(", ")}`;
      if (this.telemetry) {
        this.telemetry.logError(
          "Playback URL validation failed",
          new Error(errorMsg),
          {
            songId: song.id,
            url: song.audioUrl,
          },
        );
      }
      throw new Error(errorMsg);
    }

    // Build token from prefix and song ID
    const token = `${this.tokenPrefix}:${song.id}`;

    return {
      type: "AudioPlayer.Play",
      playBehavior: "REPLACE_ALL",
      audioItem: {
        stream: {
          token,
          url: song.audioUrl,
          offsetInMilliseconds: parseInt(offset, 10) || 0,
        },
      },
    };
  }

  /**
   * Extracts song ID from a playback token
   *
   * @param {string} token - Playback token
   * @returns {string|null} Song ID or null if invalid format
   */
  extractSongIdFromToken(token) {
    if (!token || typeof token !== "string") {
      return null;
    }

    const parts = token.split(":");
    if (parts.length >= 2) {
      // Token format: prefix:songId[:extraParts]
      return parts[1];
    }

    return null;
  }

  /**
   * Builds a playback token for a song
   *
   * @param {string} songId - Song ID
   * @returns {string} Formatted playback token
   */
  buildPlaybackToken(songId) {
    return `${this.tokenPrefix}:${songId}`;
  }
}

module.exports = PlaybackService;
