/**
 * @fileoverview Unit tests for catalog provider search contract behavior
 */

jest.mock("axios", () => ({
  get: jest.fn(),
}));

const mockS3GetObjectPromise = jest.fn();
const mockS3GetObject = jest.fn(() => ({
  promise: mockS3GetObjectPromise,
}));

jest.mock("aws-sdk", () => ({
  S3: jest.fn(() => ({
    getObject: mockS3GetObject,
  })),
}));

const axios = require("axios");
const HttpCatalogProvider = require("../../src/providers/httpCatalogProvider");
const S3CatalogProvider = require("../../src/providers/s3CatalogProvider");

describe("Catalog search providers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("HttpCatalogProvider.searchCatalog", () => {
    it("returns deterministic ordered items with total", async () => {
      // Purpose: validates WI-002 success contract for HTTP provider.
      axios.get.mockResolvedValue({
        data: {
          songs: [
            {
              id: "song-2",
              title: "Zzz Song",
              aliases: ["sleep song"],
              audioUrl: "https://example.com/2.mp3",
              isActive: true,
              locale: "en-US",
            },
            {
              id: "song-1",
              title: "Alpha Lullaby",
              aliases: ["sleep song"],
              audioUrl: "https://example.com/1.mp3",
              isActive: true,
              locale: "en-US",
            },
          ],
        },
      });

      const provider = new HttpCatalogProvider({
        catalogUrl: "https://catalog.example.com/songs.json",
        cacheTtl: 1,
      });

      const result = await provider.searchCatalog("sleep song", "en-US");

      expect(result.ordering).toBe("title_asc_then_id_asc");
      expect(result.total).toBe(2);
      expect(result.items.map((item) => item.id)).toEqual(["song-1", "song-2"]);
    });

    it("returns empty structured response for zero matches", async () => {
      // Purpose: no-match search should not throw and should be page-safe.
      axios.get.mockResolvedValue({
        data: {
          songs: [
            {
              id: "song-1",
              title: "Calm Night",
              aliases: [],
              audioUrl: "https://example.com/1.mp3",
              isActive: true,
              locale: "en-US",
            },
          ],
        },
      });

      const provider = new HttpCatalogProvider({
        catalogUrl: "https://catalog.example.com/songs.json",
      });

      const result = await provider.searchCatalog("nonexistent", "en-US");

      expect(result).toMatchObject({
        items: [],
        total: 0,
        ordering: "title_asc_then_id_asc",
      });
    });

    it("surfaces provider errors on fetch failure", async () => {
      // Purpose: provider failures should be distinguishable from zero-match outcomes.
      axios.get.mockRejectedValue(new Error("network timeout"));

      const provider = new HttpCatalogProvider({
        catalogUrl: "https://catalog.example.com/songs.json",
      });

      await expect(provider.searchCatalog("sleep", "en-US")).rejects.toThrow(
        /Failed to fetch catalog/,
      );
    });
  });

  describe("S3CatalogProvider.searchCatalog", () => {
    it("returns deterministic ordered items with total", async () => {
      // Purpose: validates WI-002 success contract for S3 provider.
      mockS3GetObjectPromise.mockResolvedValue({
        Body: Buffer.from(JSON.stringify({
          songs: [
            {
              id: "song-20",
              title: "Zzz Song",
              aliases: ["sleep song"],
              audioUrl: "https://example.com/20.mp3",
              isActive: true,
              locale: "en-US",
            },
            {
              id: "song-10",
              title: "Alpha Lullaby",
              aliases: ["sleep song"],
              audioUrl: "https://example.com/10.mp3",
              isActive: true,
              locale: "en-US",
            },
          ],
        })),
      });

      const provider = new S3CatalogProvider({
        bucket: "catalog-bucket",
        key: "songs.json",
      });

      const result = await provider.searchCatalog("sleep song", "en-US");

      expect(result.total).toBe(2);
      expect(result.ordering).toBe("title_asc_then_id_asc");
      expect(result.items.map((item) => item.id)).toEqual(["song-10", "song-20"]);
    });

    it("surfaces provider errors when S3 read fails", async () => {
      // Purpose: ensures error path is explicit and actionable for handlers.
      mockS3GetObjectPromise.mockRejectedValue(new Error("access denied"));

      const provider = new S3CatalogProvider({
        bucket: "catalog-bucket",
        key: "songs.json",
      });

      await expect(provider.searchCatalog("sleep", "en-US")).rejects.toThrow(
        /Failed to fetch catalog from S3/,
      );
    });
  });
});
