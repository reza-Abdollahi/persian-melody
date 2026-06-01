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
    const {
      song,
      offset = 0,
      loop = false,
      playBehavior = "REPLACE_ALL",
      expectedPreviousToken,
    } = options;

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

    const token = this.buildPlaybackToken(song.id, { loop });
    const stream = {
      token,
      url: song.audioUrl,
      offsetInMilliseconds: parseInt(offset, 10) || 0,
    };

    if (expectedPreviousToken) {
      stream.expectedPreviousToken = expectedPreviousToken;
    }

    return {
      type: "AudioPlayer.Play",
      playBehavior,
      audioItem: {
        stream,
      },
    };
  }

  /**
   * Parses playback token into structured metadata.
   * Supports both new base64 JSON token and legacy prefix:songId format.
   *
   * @param {string} token - Playback token
   * @returns {{songId: string|null, loop: boolean}} Parsed token data
   */
  parsePlaybackToken(token) {
    if (!token || typeof token !== "string") {
      return { songId: null, loop: false };
    }

    try {
      const decoded = Buffer.from(token, "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed && parsed.songId) {
        return {
          songId: parsed.songId,
          loop: !!parsed.loop,
        };
      }
    } catch (error) {
      // Fall back to legacy token parsing when base64 JSON parse fails.
    }

    const parts = token.split(":");
    return {
      songId: parts[1] || null,
      loop: false,
    };
  }

  /**
   * Extracts song ID from a playback token
   *
   * @param {string} token - Playback token
   * @returns {string|null} Song ID or null if invalid format
   */
  extractSongIdFromToken(token) {
    return this.parsePlaybackToken(token).songId;
  }

  /**
   * Builds a playback token for a song
   *
   * @param {string} songId - Song ID
   * @param {Object} meta - Optional playback metadata
   * @param {boolean} meta.loop - Whether playback should loop
   * @returns {string} Encoded playback token
   */
  buildPlaybackToken(songId, meta = {}) {
    const payload = {
      prefix: this.tokenPrefix,
      songId,
      loop: !!meta.loop,
    };

    return Buffer.from(JSON.stringify(payload)).toString("base64");
  }
}

module.exports = PlaybackService;
