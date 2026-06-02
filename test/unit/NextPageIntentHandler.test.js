/**
 * @fileoverview Unit tests for NextPageIntentHandler (WI-004)
 */

const NextPageIntentHandler = require("../../src/handlers/NextPageIntentHandler");
const SongCatalogEntry = require("../../src/models/SongCatalogEntry");

function makeSong(id, title) {
  return new SongCatalogEntry({
    id,
    title,
    audioUrl: `https://example.com/${id}.mp3`,
    isActive: true,
    locale: "en-US",
  });
}

function makeHandlerInput({ locale = "en-US", searchPaging = null } = {}) {
  let currentSessionAttributes = searchPaging ? { searchPaging } : {};

  return {
    requestEnvelope: {
      request: {
        type: "IntentRequest",
        locale,
        intent: { name: "NextPageIntent" },
      },
    },
    attributesManager: {
      getSessionAttributes: jest.fn(() => ({ ...currentSessionAttributes })),
      setSessionAttributes: jest.fn((next) => {
        currentSessionAttributes = next;
      }),
    },
    responseBuilder: (() => {
      let spoken = "";
      let repromptText = "";
      const builder = {
        speak: jest.fn((text) => { spoken = text; return builder; }),
        reprompt: jest.fn((text) => { repromptText = text; return builder; }),
        getResponse: jest.fn(() => ({ spoken, reprompt: repromptText })),
      };
      return builder;
    })(),
  };
}

describe("NextPageIntentHandler", () => {
  let handler;
  let catalogResolver;
  let telemetry;

  beforeEach(() => {
    catalogResolver = {
      searchByKeyword: jest.fn(),
      normalizeSongTitle: jest.fn((v) => String(v || "").trim().toLowerCase()),
    };
    telemetry = {
      logOutcome: jest.fn(),
      logError: jest.fn(),
    };
    handler = new NextPageIntentHandler({ catalogResolver, telemetry });
  });

  it("canHandle returns true for NextPageIntent", () => {
    expect(handler.canHandle(makeHandlerInput())).toBe(true);
  });

  it("canHandle returns false for other intents", () => {
    const input = makeHandlerInput();
    input.requestEnvelope.request.intent.name = "AMAZON.HelpIntent";
    expect(handler.canHandle(input)).toBe(false);
  });

  it("responds with guidance when there is no active paged search", async () => {
    const input = makeHandlerInput({ searchPaging: null });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/start by asking me to search/i);
    expect(response.reprompt).toMatch(/what would you like to search/i);
    expect(catalogResolver.searchByKeyword).not.toHaveBeenCalled();
  });

  it("responds with guidance when paging state is missing keyword", async () => {
    const input = makeHandlerInput({ searchPaging: { offset: 5, total: 10, pageSize: 5 } });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/start by asking me to search/i);
    expect(catalogResolver.searchByKeyword).not.toHaveBeenCalled();
  });

  it("announces completion and clears paging state when results are already exhausted", async () => {
    const input = makeHandlerInput({
      searchPaging: {
        keyword: "relax",
        offset: 8,
        pageSize: 5,
        total: 8,
        ordering: "title_asc_then_id_asc",
      },
    });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/all( the)? results|complete|no more/i);
    expect(response.spoken).not.toMatch(/next page/i);
    expect(catalogResolver.searchByKeyword).not.toHaveBeenCalled();
    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        searchPaging: null,
      }),
    );
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_exhausted",
      expect.objectContaining({
        intentName: "NextPageIntent",
        keyword: "relax",
        total: 8,
      }),
    );
  });

  it("returns next-page results and continuation prompt when more items remain", async () => {
    // Total 8, first page consumed offset 0-4, next page at offset 5 → 3 more items, none remaining after
    const input = makeHandlerInput({
      searchPaging: {
        keyword: "relax",
        offset: 5,
        pageSize: 5,
        total: 8,
        ordering: "title_asc_then_id_asc",
      },
    });

    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "relax",
      items: [
        makeSong("song-001", "Alpha"),
        makeSong("song-002", "Bravo"),
        makeSong("song-003", "Charlie"),
        makeSong("song-004", "Delta"),
        makeSong("song-005", "Echo"),
        makeSong("song-006", "Foxtrot"),
        makeSong("song-007", "Golf"),
        makeSong("song-008", "Hotel"),
      ],
      total: 8,
      ordering: "title_asc_then_id_asc",
      latencyMs: 4,
    });

    const response = await handler.handle(input);

    // Should return items 6-8 (Foxtrot, Golf, Hotel)
    expect(response.spoken).toContain("1. Foxtrot");
    expect(response.spoken).toContain("3. Hotel");
    expect(response.spoken).not.toContain("Alpha");
    // No more items after this → no continuation prompt
    expect(response.spoken).not.toMatch(/next page/i);
    expect(response.reprompt).toMatch(/another keyword/i);

    // Offset should advance from 5 to 8
    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        searchPaging: expect.objectContaining({
          keyword: "relax",
          offset: 8,
          total: 8,
        }),
      }),
    );
  });

  it("returns next-page results with continuation when further items remain", async () => {
    // 12 total, first page consumed offset 0-4, next slice offset 5-9 → 5 more, 2 remaining
    const input = makeHandlerInput({
      searchPaging: {
        keyword: "night",
        offset: 5,
        pageSize: 5,
        total: 12,
        ordering: "title_asc_then_id_asc",
      },
    });

    const allItems = Array.from({ length: 12 }, (_, i) =>
      makeSong(`song-${String(i + 1).padStart(3, "0")}`, `Song ${i + 1}`),
    );
    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "night",
      items: allItems,
      total: 12,
      ordering: "title_asc_then_id_asc",
      latencyMs: 3,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toContain("1. Song 6");
    expect(response.spoken).toContain("5. Song 10");
    // "Song 1" through "Song 5" (first page) must not appear; use word boundary to avoid
    // matching "Song 10", "Song 11", etc. as false positives
    expect(response.spoken).not.toMatch(/\bSong [1-5]\b/);
    expect(response.spoken).not.toContain("Song 11");
    expect(response.spoken).toMatch(/would you like to hear the next page/i);
    expect(response.reprompt).toMatch(/would you like to hear the next page/i);

    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        searchPaging: expect.objectContaining({ offset: 10, total: 12 }),
      }),
    );
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_continued",
      expect.objectContaining({
        intentName: "NextPageIntent",
        keyword: "night",
        nextOffset: 10,
      }),
    );
  });

  it("emits page_served telemetry on successful next-page delivery", async () => {
    const input = makeHandlerInput({
      searchPaging: {
        keyword: "calm",
        offset: 5,
        pageSize: 5,
        total: 7,
        ordering: "title_asc_then_id_asc",
      },
    });

    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "calm",
      items: Array.from({ length: 7 }, (_, i) =>
        makeSong(`s-${i + 1}`, `Calm ${i + 1}`),
      ),
      total: 7,
      ordering: "title_asc_then_id_asc",
      latencyMs: 2,
    });

    await handler.handle(input);

    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_page_served",
      expect.objectContaining({
        intentName: "NextPageIntent",
        keyword: "calm",
        hasMore: false,
      }),
    );
  });

  it("returns error response when catalog search fails", async () => {
    const input = makeHandlerInput({
      searchPaging: {
        keyword: "calm",
        offset: 5,
        pageSize: 5,
        total: 10,
        ordering: "title_asc_then_id_asc",
      },
    });

    catalogResolver.searchByKeyword.mockRejectedValue(new Error("network timeout"));

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/trouble|unavailable/i);
    expect(telemetry.logError).toHaveBeenCalled();
  });
});