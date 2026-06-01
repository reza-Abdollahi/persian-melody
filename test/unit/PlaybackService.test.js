/**
 * @fileoverview Unit tests for PlaybackService
 */

const PlaybackService = require("../../src/services/PlaybackService");
const UrlPolicyValidator = require("../../src/validators/UrlPolicyValidator");
const SongCatalogEntry = require("../../src/models/SongCatalogEntry");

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
      expect(service.parsePlaybackToken(directive.audioItem.stream.token)).toEqual({
        songId: "song-001",
        loop: false,
      });
      expect(directive.audioItem.stream.expectedPreviousToken).toBeUndefined();
      expect(directive.audioItem.stream.url).toBe(
        "https://example.com/song.mp3",
      );
      expect(directive.audioItem.stream.offsetInMilliseconds).toBe(0);
    });

    it("should build enqueue directive with expected previous token", () => {
      const song = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      const directive = service.buildPlayDirective({
        song,
        playBehavior: "ENQUEUE",
        expectedPreviousToken: "some-token",
      });

      expect(directive.playBehavior).toBe("ENQUEUE");
      expect(directive.audioItem.stream.expectedPreviousToken).toBe("some-token");
    });

    it("should embed loop state in token when building directive", () => {
      const song = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      const directive = service.buildPlayDirective({ song, loop: true });

      expect(service.parsePlaybackToken(directive.audioItem.stream.token)).toEqual({
        songId: "song-001",
        loop: true,
      });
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
      const song = {
        id: "", // Empty ID
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
      };

      expect(() => {
        service.buildPlayDirective({ song });
      }).toThrow();
    });
  });

  describe("buildPlaybackToken", () => {
    it("should build token with loop state", () => {
      const token = service.buildPlaybackToken("song-123", { loop: true });

      expect(service.parsePlaybackToken(token)).toEqual({
        songId: "song-123",
        loop: true,
      });
    });

    it("should build token without loop state", () => {
      const tokenWithDefaultLoop = service.buildPlaybackToken("song-123");
      const tokenWithExplicitFalse = service.buildPlaybackToken("song-123", {
        loop: false,
      });

      expect(service.parsePlaybackToken(tokenWithDefaultLoop)).toEqual({
        songId: "song-123",
        loop: false,
      });
      expect(service.parsePlaybackToken(tokenWithExplicitFalse)).toEqual({
        songId: "song-123",
        loop: false,
      });
    });
  });

  describe("parsePlaybackToken", () => {
    it("should parse legacy colon-delimited token", () => {
      expect(service.parsePlaybackToken("persian-melody:song-456")).toEqual({
        songId: "song-456",
        loop: false,
      });
    });
  });

  describe("extractSongIdFromToken", () => {
    it("should extract song ID from legacy and structured tokens", () => {
      const songIdFromLegacy = service.extractSongIdFromToken(
        "test-skill:song-001",
      );
      const songIdFromStructured = service.extractSongIdFromToken(
        service.buildPlaybackToken("song-999", { loop: true }),
      );

      expect(songIdFromLegacy).toBe("song-001");
      expect(songIdFromStructured).toBe("song-999");
    });

    it("should return null for invalid token", () => {
      expect(service.extractSongIdFromToken("invalid")).toBeNull();
      expect(service.extractSongIdFromToken(null)).toBeNull();
      expect(service.extractSongIdFromToken("")).toBeNull();
    });

  });
});
