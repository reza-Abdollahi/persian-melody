/**
 * @fileoverview Unit tests for LoopIntentHandler
 */

const LoopIntentHandler = require("../../src/handlers/LoopIntentHandler");
const PlaybackService = require("../../src/services/PlaybackService");
const UrlPolicyValidator = require("../../src/validators/UrlPolicyValidator");

function makeHandlerInput({ intentName, token, offset, locale = "en-US" }) {
  return {
    requestEnvelope: {
      request: {
        type: "IntentRequest",
        locale,
        intent: { name: intentName },
      },
      context: {
        AudioPlayer: token ? { token, offsetInMilliseconds: offset || 0 } : {},
      },
    },
    responseBuilder: (() => {
      const directives = [];
      let speakText = null;
      const builder = {
        speak: jest.fn((text) => {
          speakText = text;
          return builder;
        }),
        addDirective: jest.fn((directive) => {
          directives.push(directive);
          return builder;
        }),
        getResponse: jest.fn(() => ({ spoken: speakText, directives })),
      };
      return builder;
    })(),
  };
}

describe("LoopIntentHandler", () => {
  let playbackService;
  let mockCatalog;
  let mockCatalogProvider;
  let handler;

  beforeEach(() => {
    playbackService = new PlaybackService({
      urlValidator: new UrlPolicyValidator(),
      tokenPrefix: "test-skill",
    });

    mockCatalog = [
      {
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://cdn.example.com/song.mp3",
        isActive: true,
      },
    ];

    mockCatalogProvider = {
      getCatalog: jest.fn().mockResolvedValue(mockCatalog),
    };

    handler = new LoopIntentHandler({
      catalogProvider: mockCatalogProvider,
      playbackService,
    });
  });

  it("canHandle returns true for AMAZON.LoopOnIntent", () => {
    const input = makeHandlerInput({ intentName: "AMAZON.LoopOnIntent" });

    expect(handler.canHandle(input)).toBe(true);
  });

  it("canHandle returns true for AMAZON.LoopOffIntent", () => {
    const input = makeHandlerInput({ intentName: "AMAZON.LoopOffIntent" });

    expect(handler.canHandle(input)).toBe(true);
  });

  it("canHandle returns false for other intents", () => {
    const input = makeHandlerInput({ intentName: "AMAZON.StopIntent" });

    expect(handler.canHandle(input)).toBe(false);
  });

  it("LoopOnIntent reissues current stream with loop enabled", async () => {
    const token = playbackService.buildPlaybackToken("song-001", { loop: false });
    const input = makeHandlerInput({
      intentName: "AMAZON.LoopOnIntent",
      token,
      offset: 3210,
    });

    const response = await handler.handle(input);

    expect(response.directives).toHaveLength(1);
    expect(response.directives[0].playBehavior).toBe("REPLACE_ALL");
    expect(response.directives[0].audioItem.stream.offsetInMilliseconds).toBe(3210);
    expect(
      playbackService.parsePlaybackToken(response.directives[0].audioItem.stream.token),
    ).toEqual({ songId: "song-001", loop: true });
  });

  it("LoopOffIntent reissues current stream with loop disabled", async () => {
    const token = playbackService.buildPlaybackToken("song-001", { loop: true });
    const input = makeHandlerInput({
      intentName: "AMAZON.LoopOffIntent",
      token,
      offset: 6543,
    });

    const response = await handler.handle(input);

    expect(response.directives).toHaveLength(1);
    expect(response.directives[0].playBehavior).toBe("REPLACE_ALL");
    expect(response.directives[0].audioItem.stream.offsetInMilliseconds).toBe(6543);
    expect(
      playbackService.parsePlaybackToken(response.directives[0].audioItem.stream.token),
    ).toEqual({ songId: "song-001", loop: false });
  });

  it("Loop intents fall back when no token in AudioPlayer context", async () => {
    const input = makeHandlerInput({ intentName: "AMAZON.LoopOnIntent" });

    const response = await handler.handle(input);

    expect(response.spoken).toBe(
      "Nothing is playing right now. Ask me to play a song first.",
    );
    expect(response.directives).toEqual([]);
  });

  it("Loop intents fall back when song not found in catalog", async () => {
    mockCatalogProvider.getCatalog.mockResolvedValueOnce([]);
    const token = playbackService.buildPlaybackToken("missing-song", { loop: false });
    const input = makeHandlerInput({
      intentName: "AMAZON.LoopOffIntent",
      token,
      offset: 999,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toBe(
      "Nothing is playing right now. Ask me to play a song first.",
    );
    expect(response.directives).toEqual([]);
  });

  it("Loop intents fall back gracefully when catalog provider throws", async () => {
    mockCatalogProvider.getCatalog.mockRejectedValueOnce(new Error("Network error"));
    const token = playbackService.buildPlaybackToken("song-001", { loop: false });
    const input = makeHandlerInput({
      intentName: "AMAZON.LoopOnIntent",
      token,
      offset: 0,
    });

    const response = await handler.handle(input);

    expect(response.spoken).toBe(
      "Nothing is playing right now. Ask me to play a song first.",
    );
    expect(response.directives).toEqual([]);
  });
});
