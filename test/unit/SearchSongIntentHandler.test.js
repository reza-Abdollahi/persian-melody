/**
 * @fileoverview Unit tests for SearchSongIntentHandler
 */

const SearchSongIntentHandler = require("../../src/handlers/SearchSongIntentHandler");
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

function makeHandlerInput({ keyword, locale = "en-US", sessionAttributes = {} } = {}) {
  let currentSessionAttributes = { ...sessionAttributes };

  return {
    requestEnvelope: {
      request: {
        type: "IntentRequest",
        locale,
        intent: {
          name: "SearchSongIntent",
          slots: {
            keyword: {
              value: keyword,
            },
          },
        },
      },
    },
    attributesManager: {
      getSessionAttributes: jest.fn(() => currentSessionAttributes),
      setSessionAttributes: jest.fn((nextAttributes) => {
        currentSessionAttributes = nextAttributes;
      }),
    },
    responseBuilder: (() => {
      let spoken = "";
      let repromptText = "";
      const builder = {
        speak: jest.fn((text) => {
          spoken = text;
          return builder;
        }),
        reprompt: jest.fn((text) => {
          repromptText = text;
          return builder;
        }),
        getResponse: jest.fn(() => ({
          spoken,
          reprompt: repromptText,
          sessionAttributes: currentSessionAttributes,
        })),
      };
      return builder;
    })(),
  };
}

describe("SearchSongIntentHandler", () => {
  let handler;
  let catalogResolver;
  let telemetry;

  beforeEach(() => {
    catalogResolver = {
      searchByKeyword: jest.fn(),
      normalizeSongTitle: jest.fn((value) => String(value || "").trim().toLowerCase()),
    };
    telemetry = {
      logOutcome: jest.fn(),
      logError: jest.fn(),
    };

    handler = new SearchSongIntentHandler({
      catalogResolver,
      telemetry,
    });
  });

  it("canHandle returns true for SearchSongIntent", () => {
    const input = makeHandlerInput({ keyword: "lullaby" });
    expect(handler.canHandle(input)).toBe(true);
  });

  it("canHandle returns false for other intents", () => {
    const input = makeHandlerInput({ keyword: "lullaby" });
    input.requestEnvelope.request.intent.name = "PlaySongIntent";
    expect(handler.canHandle(input)).toBe(false);
  });

  it("asks for keyword when keyword slot is missing", async () => {
    const input = makeHandlerInput({ keyword: "" });
    delete input.requestEnvelope.request.intent.slots.keyword;

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/what keyword/i);
    expect(response.reprompt).toMatch(/what keyword/i);
  });

  it("asks for keyword when keyword slot is blank", async () => {
    const input = makeHandlerInput({ keyword: "   " });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/what keyword/i);
    expect(response.reprompt).toMatch(/what keyword/i);
  });

  it("returns first-page results and continuation prompt when more than five matches exist", async () => {
    const input = makeHandlerInput({ keyword: "relax" });
    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "relax",
      items: [
        makeSong("song-001", "Alpha Lullaby"),
        makeSong("song-002", "Breeze Melody"),
        makeSong("song-003", "Calm Night"),
        makeSong("song-004", "Dream Song"),
        makeSong("song-005", "Evening Tune"),
        makeSong("song-006", "Forest Echo"),
      ],
      total: 6,
      ordering: "title_asc_then_id_asc",
      latencyMs: 5,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toContain("I found 6 songs for relax");
    expect(response.spoken).toContain("1. Alpha Lullaby");
    expect(response.spoken).toContain("5. Evening Tune");
    expect(response.spoken).not.toContain("Forest Echo");
    expect(response.spoken).toMatch(/would you like to hear the next page/i);
    expect(response.reprompt).toMatch(/would you like to hear the next page/i);
    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        searchPaging: expect.objectContaining({
          keyword: "relax",
          offset: 5,
          pageSize: 5,
          total: 6,
          ordering: "title_asc_then_id_asc",
        }),
      }),
    );
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_received",
      expect.objectContaining({
        intentName: "SearchSongIntent",
        keyword: "relax",
      }),
    );
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_page_served",
      expect.objectContaining({
        intentName: "SearchSongIntent",
        keyword: "relax",
        hasMore: true,
      }),
    );
  });

  it("returns at most five songs without continuation prompt when total is five", async () => {
    const input = makeHandlerInput({ keyword: "sleep" });
    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "sleep",
      items: [
        makeSong("song-001", "Alpha"),
        makeSong("song-002", "Bravo"),
        makeSong("song-003", "Charlie"),
        makeSong("song-004", "Delta"),
        makeSong("song-005", "Echo"),
      ],
      total: 5,
      ordering: "title_asc_then_id_asc",
      latencyMs: 2,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toContain("I found 5 songs for sleep");
    expect(response.spoken).toContain("5. Echo");
    expect(response.spoken).not.toMatch(/next page/i);
    expect(response.reprompt).toMatch(/another keyword/i);
  });

  it("returns a clear no-results response and clears stale paging state", async () => {
    const input = makeHandlerInput({
      keyword: "nomatch",
      sessionAttributes: {
        searchPaging: {
          keyword: "old",
          offset: 5,
          pageSize: 5,
          total: 9,
          ordering: "title_asc_then_id_asc",
        },
        preservedAttribute: "keep-me",
      },
    });
    catalogResolver.searchByKeyword.mockResolvedValue({
      keyword: "nomatch",
      items: [],
      total: 0,
      ordering: "title_asc_then_id_asc",
      latencyMs: 3,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/could not find any songs/i);
    expect(response.reprompt).toMatch(/try another keyword/i);
    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        preservedAttribute: "keep-me",
        searchPaging: null,
      }),
    );
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_no_results",
      expect.objectContaining({
        intentName: "SearchSongIntent",
        keyword: "nomatch",
        total: 0,
      }),
    );
  });
});