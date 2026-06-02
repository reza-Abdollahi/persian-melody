/**
 * @fileoverview Unit tests for NextPageIntentHandler
 */

const NextPageIntentHandler = require("../../src/handlers/NextPageIntentHandler");

function makeHandlerInput({ locale = "en-US" } = {}) {
  return {
    requestEnvelope: {
      request: {
        type: "IntentRequest",
        locale,
        intent: {
          name: "NextPageIntent",
        },
      },
    },
    attributesManager: {
      getSessionAttributes: jest.fn(() => ({})),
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

describe("NextPageIntentHandler", () => {
  let handler;

  beforeEach(() => {
    handler = new NextPageIntentHandler();
  });

  it("canHandle returns true for NextPageIntent", () => {
    const input = makeHandlerInput();
    expect(handler.canHandle(input)).toBe(true);
  });

  it("canHandle returns false for other intents", () => {
    const input = makeHandlerInput();
    input.requestEnvelope.request.intent.name = "AMAZON.HelpIntent";
    expect(handler.canHandle(input)).toBe(false);
  });

  it("responds with guidance when there is no active paged search", async () => {
    const input = makeHandlerInput();
    input.attributesManager.getSessionAttributes.mockReturnValue({});

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/start by asking me to search/i);
    expect(response.reprompt).toMatch(/what would you like to search/i);
  });

  it("returns placeholder continuation response when paging context exists", async () => {
    const input = makeHandlerInput();
    input.attributesManager.getSessionAttributes.mockReturnValue({
      searchPaging: {
        keyword: "lullaby",
        offset: 5,
      },
    });

    const response = await handler.handle(input);

    expect(response.spoken).toMatch(/next page for lullaby/i);
    expect(response.reprompt).toMatch(/continue/i);
  });
});