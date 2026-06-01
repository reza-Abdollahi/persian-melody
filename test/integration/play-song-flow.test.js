/**
 * @fileoverview Integration test for play-song-flow
 */

const PlaySongIntentHandler = require("../../src/handlers/PlaySongIntentHandler");
const CatalogResolver = require("../../src/services/CatalogResolver");
const PlaybackService = require("../../src/services/PlaybackService");
const ResponseBuilder = require("../../src/services/ResponseBuilder");
const Telemetry = require("../../src/telemetry/Telemetry");
const UrlPolicyValidator = require("../../src/validators/UrlPolicyValidator");
const SongCatalogEntry = require("../../src/models/SongCatalogEntry");
const {
  PlaybackNearlyFinishedHandler,
} = require("../../src/handlers/PlaybackControllerHandlers");

describe("Play Song Flow Integration", () => {
  let handler;
  let catalogResolver;
  let playbackService;
  let responseBuilder;
  let telemetry;
  let mockProvider;
  let mockHandlerInput;

  beforeEach(() => {
    // Mock catalog provider with sample songs
    const mockCatalog = [
      new SongCatalogEntry({
        id: "lullaby-001",
        title: "Lalaei Setareh",
        aliases: ["lalaei", "setareh", "star lullaby"],
        audioUrl: "https://cdn.example.com/audio/lalaei-setareh.mp3",
        isActive: true,
        locale: "fa-IR",
      }),
      new SongCatalogEntry({
        id: "lullaby-002",
        title: "Sleep Time",
        aliases: ["sleepy", "bedtime", "sleeping"],
        audioUrl: "https://cdn.example.com/audio/sleep-time.m4a",
        isActive: true,
        locale: "en-US",
      }),
    ];

    mockProvider = {
      getCatalog: jest.fn().mockResolvedValue(mockCatalog),
    };

    // Initialize telemetry with mock logger
    telemetry = new Telemetry({
      logger: {
        info: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
      },
    });

    // Initialize services
    catalogResolver = new CatalogResolver({
      provider: mockProvider,
      telemetry,
    });

    playbackService = new PlaybackService({
      urlValidator: new UrlPolicyValidator(),
      tokenPrefix: "persian-melody",
      telemetry,
    });

    responseBuilder = new ResponseBuilder({
      defaultLocale: "en-US",
    });

    // Initialize handler
    handler = new PlaySongIntentHandler({
      catalogResolver,
      playbackService,
      responseBuilder,
      telemetry,
    });

    // Create mock handler input
    mockHandlerInput = {
      requestEnvelope: {
        requestId: "amzn1.ask.request.integration-test",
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

  describe("Happy path: User requests song that exists", () => {
    it("should return playback directive and emit playback_started telemetry", async () => {
      // User requests "Sleep Time"
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Sleep Time" },
      };

      const response = await handler.handle(mockHandlerInput);

      // Verify response structure
      expect(response).toBeDefined();
      expect(response.directives).toBeDefined();
      expect(response.directives.length).toBeGreaterThan(0);

      // Verify directive is AudioPlayer.Play
      const directive = response.directives[0];
      expect(directive.type).toBe("AudioPlayer.Play");
      expect(directive.audioItem.stream.url).toBe(
        "https://cdn.example.com/audio/sleep-time.m4a",
      );

      // Verify telemetry
      expect(telemetry.logger.info).toHaveBeenCalledWith(
        "Outcome Event",
        expect.objectContaining({
          outcome: "playback_started",
          matchedSongId: "lullaby-002",
        }),
      );
    });
  });

  describe("Sad path: User requests song that does not exist", () => {
    it("should return not-found response and emit song_not_found telemetry", async () => {
      // User requests non-existent song
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Nonexistent Song Name" },
      };

      const response = await handler.handle(mockHandlerInput);

      // Verify response structure (no directive)
      expect(response).toBeDefined();
      expect(response.directives || []).toEqual([]);

      // Verify reprompt is included for not-found
      expect(response.reprompt).toBeDefined();

      // Verify telemetry
      expect(telemetry.logger.info).toHaveBeenCalledWith(
        "Outcome Event",
        expect.objectContaining({
          outcome: "song_not_found",
          matchedSongId: null,
        }),
      );
    });
  });

  describe("Error path: Catalog provider fails", () => {
    it("should return error response and emit request_failed telemetry", async () => {
      mockProvider.getCatalog.mockRejectedValueOnce(
        new Error("Failed to fetch catalog"),
      );

      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Any Song" },
      };

      const response = await handler.handle(mockHandlerInput);

      // Verify error response
      expect(response).toBeDefined();
      expect(response.directives || []).toEqual([]);

      // Verify telemetry error was logged
      expect(telemetry.logger.error).toHaveBeenCalled();
    });
  });

  describe("Matching: Exact title match", () => {
    it("should match exact title case-insensitively", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "SLEEP TIME" },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response.directives[0].type).toBe("AudioPlayer.Play");
      expect(response.directives[0].audioItem.stream.url).toContain(
        "sleep-time",
      );
    });
  });

  describe("Matching: Alias match", () => {
    it("should match alias from catalog entry", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "sleepy" },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response.directives[0].type).toBe("AudioPlayer.Play");
      expect(response.directives[0].audioItem.stream.url).toContain(
        "sleep-time",
      );
    });
  });

  describe("Matching: Partial/contains match", () => {
    it("should match when query tokens are subset of title", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "sleep" },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response.directives[0].type).toBe("AudioPlayer.Play");
      expect(response.directives[0].audioItem.stream.url).toContain(
        "sleep-time",
      );
    });
  });

  describe("Security: URL validation in playback directive", () => {
    it("should reject insecure HTTP URLs", async () => {
      // Mock catalog with HTTP URL
      const badCatalog = [
        new SongCatalogEntry({
          id: "bad-song",
          title: "Bad Song",
          audioUrl: "http://example.com/song.mp3", // Insecure!
          isActive: true,
        }),
      ];

      mockProvider.getCatalog.mockResolvedValueOnce(badCatalog);

      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Bad Song" },
      };

      const response = await handler.handle(mockHandlerInput);

      // Should fail and return error response
      expect(response.directives || []).toEqual([]);
    });
  });

  describe("Observability: Telemetry includes all required dimensions", () => {
    it("should include all required fields in outcome telemetry", async () => {
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Sleep Time" },
      };

      await handler.handle(mockHandlerInput);

      expect(telemetry.logger.info).toHaveBeenCalledWith(
        "Outcome Event",
        expect.objectContaining({
          timestamp: expect.any(String),
          outcome: "playback_started",
          requestId: expect.stringContaining("amzn1"),
          intentName: "PlaySongIntent",
          locale: "en-US",
          songTitleOriginal: "Sleep Time",
          songTitleNormalized: "sleep time",
          matchedSongId: "lullaby-002",
          latencyMs: expect.any(Number),
        }),
      );
    });
  });

  describe("Locale support: Different locales", () => {
    it("should handle Persian locale (fa-IR) requests", async () => {
      mockHandlerInput.requestEnvelope.request.locale = "fa-IR";
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Lalaei Setareh" },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response.directives[0].type).toBe("AudioPlayer.Play");
    });

    it("should handle English locale (en-US) requests", async () => {
      mockHandlerInput.requestEnvelope.request.locale = "en-US";
      mockHandlerInput.requestEnvelope.request.intent.slots = {
        songTitle: { value: "Sleep Time" },
      };

      const response = await handler.handle(mockHandlerInput);

      expect(response.directives[0].type).toBe("AudioPlayer.Play");
    });
  });

  describe("Loop-enabled playback produces re-enqueue on NearlyFinished", () => {
    it("should enqueue same song with expectedPreviousToken", async () => {
      const nearlyFinishedHandler = new PlaybackNearlyFinishedHandler({
        catalogProvider: mockProvider,
        playbackService,
        telemetry,
      });

      const token = playbackService.buildPlaybackToken("lullaby-001", {
        loop: true,
      });

      const directives = [];
      const handlerInput = {
        requestEnvelope: {
          request: {
            type: "AudioPlayer.PlaybackNearlyFinished",
            token,
          },
        },
        responseBuilder: {
          addDirective: jest.fn((directive) => {
            directives.push(directive);
            return handlerInput.responseBuilder;
          }),
          getResponse: jest.fn(() => ({ directives })),
        },
      };

      const response = await nearlyFinishedHandler.handle(handlerInput);

      expect(response.directives).toHaveLength(1);
      expect(response.directives[0].type).toBe("AudioPlayer.Play");
      expect(response.directives[0].playBehavior).toBe("ENQUEUE");
      expect(response.directives[0].audioItem.stream.expectedPreviousToken).toBe(
        token,
      );
    });
  });
});
