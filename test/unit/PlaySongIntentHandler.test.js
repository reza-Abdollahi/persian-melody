/**
 * @fileoverview Unit tests for PlaySongIntentHandler
 */

const PlaySongIntentHandler = require("../../../src/handlers/PlaySongIntentHandler");
const CatalogResolver = require("../../../src/services/CatalogResolver");
const PlaybackService = require("../../../src/services/PlaybackService");
const ResponseBuilder = require("../../../src/services/ResponseBuilder");
const Telemetry = require("../../../src/telemetry/Telemetry");
const UrlPolicyValidator = require("../../../src/validators/UrlPolicyValidator");
const SongCatalogEntry = require("../../../src/models/SongCatalogEntry");

describe("PlaySongIntentHandler", () => {
  let handler;
  let catalogResolver;
  let playbackService;
  let responseBuilder;
  let telemetry;
  let mockHandlerInput;

  beforeEach(() => {
    // Mock telemetry
    telemetry = new Telemetry({
      logger: { info: jest.fn(), error: jest.fn(), debug: jest.fn() },
    });

    // Initialize real services
    catalogResolver = new CatalogResolver({ telemetry });
    playbackService = new PlaybackService({
      urlValidator: new UrlPolicyValidator(),
      tokenPrefix: "test",
      telemetry,
    });
    responseBuilder = new ResponseBuilder();

    handler = new PlaySongIntentHandler({
      catalogResolver,
      playbackService,
      responseBuilder,
      telemetry,
    });

    // Mock handler input
    mockHandlerInput = {
      requestEnvelope: {
        requestId: "test-request-id",
        request: {
          type: "IntentRequest",
          intent: {
            name: "PlaySongIntent",
            slots: {},
          },
          locale: "en-US",
        },
      },
      responseBuilder: {
        speak: jest.fn().mockReturnThis(),
        reprompt: jest.fn().mockReturnThis(),
        withShouldEndSession: jest.fn().mockReturnThis(),
        getResponse: jest.fn().mockReturnValue({ version: "1.0" }),
      },
    };
  });

  describe("canHandle", () => {
    it("should return true for PlaySongIntent", () => {
      expect(handler.canHandle(mockHandlerInput)).toBe(true);
    });

    it("should return false for other intents", () => {
      mockHandlerInput.requestEnvelope.request.intent.name =
        "AMAZON.HelpIntent";
      expect(handler.canHandle(mockHandlerInput)).toBe(false);
    });

    it("should return false for non-IntentRequest", () => {
      mockHandlerInput.requestEnvelope.request.type = "LaunchRequest";
      expect(handler.canHandle(mockHandlerInput)).toBe(false);
    });
  });

  describe("handle", () => {
    it("should return not-found response when no song title is provided", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: null },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response).toBeDefined();
      expect(response.response.reprompt).toBeDefined();
    });

    it("should emit song_not_found telemetry when song is not in catalog", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "NonexistentSong" },
      };

      jest.spyOn(catalogResolver, "resolve").mockResolvedValue({
        match: null,
        confidence: "none",
      });

      await handler.handle(mockHandlerInput);

      expect(telemetry.logger.info).toHaveBeenCalledWith(
        "Outcome Event",
        expect.objectContaining({
          outcome: "song_not_found",
        }),
      );
    });

    it("should emit playback_started telemetry when song is found and playback starts", async () => {
      const mockSong = new SongCatalogEntry({
        id: "song-001",
        title: "Test Song",
        audioUrl: "https://example.com/song.mp3",
        isActive: true,
      });

      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Test Song" },
      };

      jest.spyOn(catalogResolver, "resolve").mockResolvedValue({
        match: mockSong,
        confidence: "high",
      });

      await handler.handle(mockHandlerInput);

      expect(telemetry.logger.info).toHaveBeenCalledWith(
        "Outcome Event",
        expect.objectContaining({
          outcome: "playback_started",
          matchedSongId: "song-001",
        }),
      );
    });

    it("should emit request_failed telemetry when catalog resolution throws error", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Test Song" },
      };

      jest
        .spyOn(catalogResolver, "resolve")
        .mockRejectedValue(new Error("Catalog fetch failed"));

      await handler.handle(mockHandlerInput);

      expect(telemetry.logger.error).toHaveBeenCalled();
    });
  });
});
