/**
 * @fileoverview Structured logging and metrics telemetry
 */

/**
 * Handles structured logging and metrics emission for observability
 *
 * AIDEV-NOTE: Implements observability design from section 11 of technical spec.
 * All outcome events must include common dimensions for analysis.
 */
class Telemetry {
  /**
   * Creates a new Telemetry instance
   *
   * @param {Object} options - Configuration
   * @param {string} options.logLevel - Log level (info, warn, error, debug)
   * @param {Object} options.logger - Logger instance (defaults to console)
   * @param {Function} options.metricsEmitter - Metrics emission function
   */
  constructor(options = {}) {
    this.logLevel = options.logLevel || "info";
    this.logger = options.logger || console;
    this.metricsEmitter = options.metricsEmitter || null;
    this.metrics = {
      "skill.playback.started.count": 0,
      "skill.playback.not_found.count": 0,
      "skill.playback.failed.count": 0,
      "skill.search.received.count": 0,
      "skill.search.no_results.count": 0,
      "skill.search.page_served.count": 0,
      "skill.search.continued.count": 0,
      "skill.search.stopped_by_user.count": 0,
      "skill.search.exhausted.count": 0,
    };
  }

  /**
   * Logs a structured event with common dimensions
   *
   * @param {string} outcome - Outcome type (playback_started, song_not_found, request_failed)
   * @param {Object} context - Request context
   * @param {string} context.requestId - Request ID
   * @param {string} context.intentName - Intent name
   * @param {string} context.locale - User locale
   * @param {string} context.songTitleOriginal - Original user input
   * @param {string} context.songTitleNormalized - Normalized title
   * @param {string} context.matchedSongId - Matched song ID (if any)
   * @param {number} context.latencyMs - Request latency in ms
   * @param {Object} additionalFields - Optional additional fields
   */
  logOutcome(outcome, context, additionalFields = {}) {
    const event = {
      timestamp: new Date().toISOString(),
      outcome,
      requestId: context.requestId,
      intentName: context.intentName,
      locale: context.locale,
      songTitleOriginal: context.songTitleOriginal,
      songTitleNormalized: context.songTitleNormalized,
      matchedSongId: context.matchedSongId || null,
      latencyMs: context.latencyMs,
      ...additionalFields,
    };

    this.logger.info("Outcome Event", event);
    this.incrementCounter(outcome);
    this.emitMetrics();
  }

  /**
   * Logs an error with context
   *
   * @param {string} message - Error message
   * @param {Error} error - Error object
   * @param {Object} context - Additional context
   */
  logError(message, error, context = {}) {
    const event = {
      timestamp: new Date().toISOString(),
      level: "error",
      message,
      errorMessage: error?.message,
      errorStack: error?.stack,
      ...context,
    };

    this.logger.error("Error Event", event);
  }

  /**
   * Logs debug information
   *
   * @param {string} message - Debug message
   * @param {Object} data - Debug data
   */
  logDebug(message, data = {}) {
    if (this.logLevel === "debug") {
      this.logger.debug(message, data);
    }
  }

  /**
   * Records latency metric
   *
   * @param {number} latencyMs - Latency in milliseconds
   */
  recordLatency(latencyMs) {
    this.logger.debug("Latency recorded", { latencyMs });
  }

  /**
   * Increments a metric counter
   *
   * @param {string} outcome - Outcome type to increment
   * @private
   */
  incrementCounter(outcome) {
    const counterMap = {
      playback_started: "skill.playback.started.count",
      song_not_found: "skill.playback.not_found.count",
      request_failed: "skill.playback.failed.count",
      search_received: "skill.search.received.count",
      search_no_results: "skill.search.no_results.count",
      search_page_served: "skill.search.page_served.count",
      search_continued: "skill.search.continued.count",
      search_stopped_by_user: "skill.search.stopped_by_user.count",
      search_exhausted: "skill.search.exhausted.count",
    };

    const counter = counterMap[outcome];
    if (counter && Object.prototype.hasOwnProperty.call(this.metrics, counter)) {
      this.metrics[counter] += 1;
    }
  }

  /**
   * Emits current metrics
   *
   * @private
   */
  emitMetrics() {
    if (this.metricsEmitter) {
      this.metricsEmitter(this.metrics);
    }
  }

  /**
   * Gets current metric values
   *
   * @returns {Object} Current metrics
   */
  getMetrics() {
    return { ...this.metrics };
  }

  /**
   * Resets all metrics
   */
  resetMetrics() {
    Object.keys(this.metrics).forEach((key) => {
      this.metrics[key] = 0;
    });
  }
}

module.exports = Telemetry;
