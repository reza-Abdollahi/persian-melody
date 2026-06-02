/**
 * @fileoverview Unit tests for CancelAndStopIntentHandler (WI-005)
 */

const CancelAndStopIntentHandler = require("../../src/handlers/CancelAndStopIntentHandler");

function makeHandlerInput({
  intentName = "AMAZON.StopIntent",
  locale = "en-US",
  sessionAttributes = {},
} = {}) {
  let currentSessionAttributes = { ...sessionAttributes };

  return {
    requestEnvelope: {
      request: {
        type: "IntentRequest",
        locale,
        intent: {
          name: intentName,
        },
      },
      context: {},
    },
    attributesManager: {
      getSessionAttributes: jest.fn(() => ({ ...currentSessionAttributes })),
      setSessionAttributes: jest.fn((next) => {
        currentSessionAttributes = next;
      }),
    },
    responseBuilder: (() => {
      let spoken = "";
      let shouldEndSession;
      let hasAudioStop = false;
      const directives = [];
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
        addAudioPlayerStopDirective: jest.fn(() => {
          hasAudioStop = true;
          directives.push({ type: "AudioPlayer.Stop" });
          return builder;
        }),
        addDirective: jest.fn((directive) => {
          directives.push(directive);
          return builder;
        }),
        withShouldEndSession: jest.fn((value) => {
          shouldEndSession = value;
          return builder;
        }),
        getResponse: jest.fn(() => ({
          spoken,
          reprompt: repromptText,
          shouldEndSession,
          hasAudioStop,
          directives,
        })),
      };
      return builder;
    })(),
  };
}

describe("CancelAndStopIntentHandler", () => {
  let handler;
  let telemetry;

  beforeEach(() => {
    telemetry = {
      logOutcome: jest.fn(),
      logError: jest.fn(),
    };

    handler = new CancelAndStopIntentHandler({ telemetry });
  });

  it("canHandle returns true for cancel and stop intents", () => {
    expect(handler.canHandle(makeHandlerInput({ intentName: "AMAZON.CancelIntent" }))).toBe(true);
    expect(handler.canHandle(makeHandlerInput({ intentName: "AMAZON.StopIntent" }))).toBe(true);
  });

  it("clears active paging state on stop intent", () => {
    const input = makeHandlerInput({
      intentName: "AMAZON.StopIntent",
      sessionAttributes: {
        searchPaging: {
          keyword: "relax",
          offset: 5,
          pageSize: 5,
          total: 12,
        },
        preservedAttribute: "keep-me",
      },
    });

    const response = handler.handle(input);

    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        preservedAttribute: "keep-me",
        searchPaging: null,
      }),
    );
    expect(response.spoken).toMatch(/stop|cancel|done/i);
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_stopped_by_user",
      expect.objectContaining({
        intentName: "AMAZON.StopIntent",
        keyword: "relax",
      }),
    );
  });

  it("clears active paging state on cancel intent and ends the session", () => {
    const input = makeHandlerInput({
      intentName: "AMAZON.CancelIntent",
      sessionAttributes: {
        searchPaging: {
          keyword: "relax",
          offset: 10,
          pageSize: 5,
          total: 12,
        },
      },
    });

    const response = handler.handle(input);

    expect(input.attributesManager.setSessionAttributes).toHaveBeenCalledWith(
      expect.objectContaining({
        searchPaging: null,
      }),
    );
    expect(response.shouldEndSession).toBe(true);
    expect(telemetry.logOutcome).toHaveBeenCalledWith(
      "search_stopped_by_user",
      expect.objectContaining({
        intentName: "AMAZON.CancelIntent",
        keyword: "relax",
      }),
    );
  });

  it("preserves existing playback stop behavior when no paging state exists", () => {
    const input = makeHandlerInput({
      intentName: "AMAZON.StopIntent",
      sessionAttributes: {},
    });

    const response = handler.handle(input);

    expect(response.hasAudioStop).toBe(true);
    expect(response.spoken).toMatch(/stopping playback/i);
  });
});
