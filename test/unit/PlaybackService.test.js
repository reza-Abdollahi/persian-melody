/**
 * @fileoverview Unit tests for PlaybackService
 */

const PlaybackService = require("../../../src/services/PlaybackService");
const UrlPolicyValidator = require("../../../src/validators/UrlPolicyValidator");
const SongCatalogEntry = require("../../../src/models/SongCatalogEntry");

describe("PlaybackService", () => {
  let service;
  let validator;
  let mockTelemetry;

  beforeEach(() => {
    validator = new UrlPolicyValidator();
    mockTelemetry = {
      logError: jest.fn(),
    };

    service = new PlaybackService({
      urlValidator: validator,
      tokenPrefix: "test-skill",
      telemetry: mockTelemetry,
    });
  });

  describe("buildPlayDirective", () => {
    it("should build valid AudioPlayer.Play directive", () => {
      const song = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      const directive = service.buildPlayDirective({ song, offset: 0 });

      expect(directive.type).toBe("AudioPlayer.Play");
      expect(directive.playBehavior).toBe("REPLACE_ALL");
      expect(directive.audioItem.stream.token).toBe("test-skill:song-001");
      expect(directive.audioItem.stream.url).toBe(
        "https://example.com/song.mp3",
      );
      expect(directive.audioItem.stream.offsetInMilliseconds).toBe(0);
    });

    it("should set offset when provided", () => {
      const song = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      const directive = service.buildPlayDirective({ song, offset: 5000 });

      expect(directive.audioItem.stream.offsetInMilliseconds).toBe(5000);
    });

    it("should throw error for invalid HTTPS URL", () => {
      const song = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "http://example.com/song.mp3",
        isActive: true,
      });

      expect(() => {
        service.buildPlayDirective({ song });
      }).toThrow();
    });

    it("should throw error for missing audioUrl", () => {
      const song = { id: "song-001" };

      expect(() => {
        service.buildPlayDirective({ song });
      }).toThrow();
    });

    it("should throw error for missing song ID", () => {
      const song = new SongCatalogEntry({
        id: "", // Empty ID
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      expect(() => {
        service.buildPlayDirective({ song });
      }).toThrow();
    });
  });

  describe("buildPlaybackToken", () => {
    it("should generate token with prefix and song ID", () => {
      const token = service.buildPlaybackToken("song-123");

      expect(token).toBe("test-skill:song-123");
    });
  });

  describe("extractSongIdFromToken", () => {
    it("should extract song ID from valid token", () => {
      const songId = service.extractSongIdFromToken("test-skill:song-001");

      expect(songId).toBe("song-001");
    });

    it("should return null for invalid token", () => {
      expect(service.extractSongIdFromToken("invalid")).toBeNull();
      expect(service.extractSongIdFromToken(null)).toBeNull();
      expect(service.extractSongIdFromToken("")).toBeNull();
    });

    it("should handle tokens with multiple colons", () => {
      const songId = service.extractSongIdFromToken(
        "test:skill:song-001:extra",
      );

      expect(songId).toBe("skill");
    });
  });
});
