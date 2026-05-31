/**
 * @fileoverview URL policy validator for secure audio delivery
 */

/**
 * Validates URLs against security policies before allowing playback
 *
 * AIDEV-NOTE: Implements security requirements from section 10 of technical spec.
 * All HTTPS URLs must pass validation before emission in AudioPlayer directive.
 */
class UrlPolicyValidator {
  /**
   * Creates a new UrlPolicyValidator
   *
   * @param {Object} options - Configuration options
   * @param {string[]} options.allowedHosts - Approved host allowlist (optional)
   * @param {string[]} options.allowedExtensions - Allowed file extensions
   */
  constructor(options = {}) {
    this.allowedHosts = options.allowedHosts || null;
    this.allowedExtensions = options.allowedExtensions || ["mp3", "m4a", "aac"];
  }

  /**
   * Validates a URL for playback compliance
   *
   * @param {string} url - URL to validate
   * @returns {Object} Validation result
   * @returns {boolean} result.isValid - Whether URL passes all checks
   * @returns {string[]} result.errors - Array of validation errors
   */
  validate(url) {
    const errors = [];

    if (!url || typeof url !== "string") {
      return {
        isValid: false,
        errors: ["URL must be a non-empty string"],
      };
    }

    // Check HTTPS scheme
    if (!url.startsWith("https://")) {
      errors.push("URL must use HTTPS scheme");
    }

    // Check for embedded credentials
    if (this.containsCredentials(url)) {
      errors.push("URL must not contain embedded credentials");
    }

    // Check allowed hosts if configured
    if (this.allowedHosts && !this.isHostAllowed(url)) {
      errors.push("URL host is not in approved allowlist");
    }

    // Check file extension
    if (!this.isExtensionAllowed(url)) {
      errors.push(
        `File extension not allowed. Allowed: ${this.allowedExtensions.join(", ")}`,
      );
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Checks if URL contains embedded credentials
   *
   * @param {string} url - URL to check
   * @returns {boolean} True if credentials are detected
   * @private
   */
  containsCredentials(url) {
    // Check for user:pass@ pattern in URL
    try {
      const urlObj = new URL(url);
      return Boolean(urlObj.username || urlObj.password);
    } catch {
      return false;
    }
  }

  /**
   * Checks if host is in allowlist
   *
   * @param {string} url - URL to check
   * @returns {boolean} True if host is allowed
   * @private
   */
  isHostAllowed(url) {
    try {
      const urlObj = new URL(url);
      return this.allowedHosts.includes(urlObj.hostname);
    } catch {
      return false;
    }
  }

  /**
   * Checks if file extension is allowed
   *
   * @param {string} url - URL to check
   * @returns {boolean} True if extension is allowed
   * @private
   */
  isExtensionAllowed(url) {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      const ext = pathname.split(".").pop();
      return this.allowedExtensions.includes(ext);
    } catch {
      return false;
    }
  }
}

module.exports = UrlPolicyValidator;
