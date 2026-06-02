/**
 * @fileoverview Unit tests for SearchSongIntentHandler
 */

const SearchSongIntentHandler = require("../../src/handlers/SearchSongIntentHandler");

function makeHandlerInput({ keyword, locale = "en-US" } = {}) {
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
        })),
      };
      return builder;
    })(),
  };
}

describe("SearchSongIntentHandler", () => {
  let handler;

  beforeEach(() => {
    handler = new SearchSongIntentHandler();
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

  it("returns placeholder search response when keyword is provided", async () => {
    const input = makeHandlerInput({ keyword: "relax" });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/looking for songs matching relax/i);
    expect(response.reprompt).toMatch(/say next page/i);
  });
});