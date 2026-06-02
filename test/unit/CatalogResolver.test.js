/**
 * @fileoverview Unit tests for CatalogResolver
 */

const CatalogResolver = require("../../src/services/CatalogResolver");
const SongCatalogEntry = require("../../src/models/SongCatalogEntry");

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

  describe("searchByKeyword", () => {
    it("returns ordered contract payload with total for paging", async () => {
      mockProvider.searchCatalog = jest.fn().mockResolvedValue({
        items: [
          mockCatalog[1],
          mockCatalog[0],
        ],
      });

      const result = await resolver.searchByKeyword("  LALAEI  ", "fa-IR");

      expect(result.keyword).toBe("lalaei");
      expect(result.total).toBe(2);
      expect(result.ordering).toBe("title_asc_then_id_asc");
      expect(result.items.map((item) => item.id)).toEqual(["song-001", "song-002"]);
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
    });

    it("returns empty contract payload when keyword is blank", async () => {
      const result = await resolver.searchByKeyword("   ", "en-US");

      expect(result).toMatchObject({
        keyword: "",
        items: [],
        total: 0,
        ordering: "title_asc_then_id_asc",
      });
      expect(mockProvider.getCatalog).not.toHaveBeenCalled();
    });

    it("falls back to catalog filtering when provider lacks searchCatalog", async () => {
      delete mockProvider.searchCatalog;

      const result = await resolver.searchByKeyword("sleep", "en-US");

      expect(result.total).toBe(1);
      expect(result.items[0].id).toBe("song-002");
    });

    it("throws structured error for provider failures", async () => {
      mockProvider.searchCatalog = jest.fn().mockRejectedValue(new Error("upstream timeout"));

      await expect(resolver.searchByKeyword("sleep", "en-US")).rejects.toMatchObject({
        name: "CatalogSearchError",
        code: "CATALOG_SEARCH_PROVIDER_FAILURE",
        context: {
          operation: "searchByKeyword",
          keyword: "sleep",
          locale: "en-US",
        },
      });
    });

    it("returns deterministic order for repeated identical searches", async () => {
      mockProvider.searchCatalog = jest.fn().mockResolvedValue({
        items: [
          mockCatalog[1],
          mockCatalog[0],
        ],
      });

      const first = await resolver.searchByKeyword("song", "en-US");
      const second = await resolver.searchByKeyword("song", "en-US");

      expect(first.items.map((item) => item.id)).toEqual(second.items.map((item) => item.id));
    });
  });
});
