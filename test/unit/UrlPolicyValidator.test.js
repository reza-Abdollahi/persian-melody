/**
 * @fileoverview Unit tests for UrlPolicyValidator
 */

const UrlPolicyValidator = require("../../src/validators/UrlPolicyValidator");

describe("UrlPolicyValidator", () => {
  let validator;

  beforeEach(() => {
    validator = new UrlPolicyValidator({
      allowedExtensions: ["mp3", "m4a", "aac"],
    });
  });

  describe("validate", () => {
    it("should accept valid HTTPS mp3 URL", () => {
      const result = validator.validate("https://example.com/song.mp3");

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should accept valid HTTPS m4a URL", () => {
      const result = validator.validate(
        "https://cdn.example.com/audio/track.m4a",
      );

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject non-HTTPS HTTP URL", () => {
      const result = validator.validate("http://example.com/song.mp3");

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("URL must use HTTPS scheme");
    });

    it("should reject URL with disallowed extension", () => {
      const result = validator.validate("https://example.com/song.wav");

      expect(result.isValid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.stringContaining("File extension not allowed"),
      );
    });

    it("should reject URL with embedded credentials", () => {
      const result = validator.validate(
        "https://user:pass@example.com/song.mp3",
      );

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "URL must not contain embedded credentials",
      );
    });

    it("should reject null or empty URL", () => {
      const result1 = validator.validate(null);
      const result2 = validator.validate("");

      expect(result1.isValid).toBe(false);
      expect(result2.isValid).toBe(false);
    });

    it("should reject non-string URL", () => {
      const result = validator.validate(12345);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("URL must be a non-empty string");
    });

    it("should validate against allowlist if configured", () => {
      const restrictedValidator = new UrlPolicyValidator({
        allowedHosts: ["cdn.example.com"],
        allowedExtensions: ["mp3", "m4a", "aac"],
      });

      const validResult = restrictedValidator.validate(
        "https://cdn.example.com/song.mp3",
      );
      const invalidResult = restrictedValidator.validate(
        "https://other.com/song.mp3",
      );

      expect(validResult.isValid).toBe(true);
      expect(invalidResult.isValid).toBe(false);
      expect(invalidResult.errors).toContain(
        "URL host is not in approved allowlist",
      );
    });

    it("should be case-insensitive for file extensions", () => {
      const result1 = validator.validate("https://example.com/song.MP3");
      const result2 = validator.validate("https://example.com/song.M4A");

      expect(result1.isValid).toBe(true);
      expect(result2.isValid).toBe(true);
    });
  });
});
