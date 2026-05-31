/**
 * @fileoverview Unit tests for CatalogResolver
 */

const CatalogResolver = require("../../../src/services/CatalogResolver");
const SongCatalogEntry = require("../../../src/models/SongCatalogEntry");

describe("CatalogResolver", () => {
  let resolver;
  let mockProvider;
  let mockCatalog;

  beforeEach(() => {
    mockCatalog = [
      new SongCatalogEntry({
        id: "song-001",
        title: "Lalaei Setareh",
        aliases: ["lalaei", "setareh lullaby"],
        audioUrl: "https://example.com/lalaei.mp3",
        isActive: true,
        locale: "fa-IR",
      }),
      new SongCatalogEntry({
        id: "song-002",
        title: "Sleep Time",
        aliases: ["sleepy", "bedtime"],
        audioUrl: "https://example.com/sleeptime.mp3",
        isActive: true,
        locale: "en-US",
      }),
      new SongCatalogEntry({
        id: "song-003",
        title: "Old Song",
        aliases: [],
        audioUrl: "https://example.com/oldsong.mp3",
        isActive: false,
      }),
    ];

    mockProvider = {
      getCatalog: jest.fn().mockResolvedValue(mockCatalog),
    };

    resolver = new CatalogResolver({ provider: mockProvider });
  });

  describe("normalizeSongTitle", () => {
    it("should lowercase and trim the title", () => {
      const normalized = resolver.normalizeSongTitle("  LALAEI SETAREH  ");
      expect(normalized).toBe("lalaei setareh");
    });

    it("should remove leading articles", () => {
      expect(resolver.normalizeSongTitle("The Sleep Time")).toBe("sleep time");
      expect(resolver.normalizeSongTitle("A Lullaby")).toBe("lullaby");
      expect(resolver.normalizeSongTitle("Please Play Song")).toBe("play song");
    });
  });

  describe("resolve", () => {
    it("should return exact title match", async () => {
      const result = await resolver.resolve("Lalaei Setareh", "fa-IR");

      expect(result.match).toBeDefined();
      expect(result.match.id).toBe("song-001");
      expect(result.confidence).toBe("high");
    });

    it("should return alias match", async () => {
      const result = await resolver.resolve("lalaei", "fa-IR");

      expect(result.match).toBeDefined();
      expect(result.match.id).toBe("song-001");
    });

    it("should return contains match", async () => {
      const result = await resolver.resolve("lalaei setareh", "fa-IR");

      expect(result.match).toBeDefined();
      expect(result.match.id).toBe("song-001");
    });

    it("should return null when no match found", async () => {
      const result = await resolver.resolve("Nonexistent Song", "en-US");

      expect(result.match).toBeNull();
      expect(result.confidence).toBe("none");
    });

    it("should not match inactive songs", async () => {
      const result = await resolver.resolve("Old Song", "en-US");

      expect(result.match).toBeNull();
    });

    it("should include latency in result", async () => {
      const result = await resolver.resolve("Sleep Time", "en-US");

      expect(result.latencyMs).toBeDefined();
      expect(typeof result.latencyMs).toBe("number");
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it("should handle empty catalog", async () => {
      mockProvider.getCatalog.mockResolvedValue([]);

      const result = await resolver.resolve("Any Song", "en-US");

      expect(result.match).toBeNull();
    });

    it("should throw error when provider fails", async () => {
      mockProvider.getCatalog.mockRejectedValue(new Error("Provider error"));

      await expect(resolver.resolve("Any Song", "en-US")).rejects.toThrow();
    });
  });
});
