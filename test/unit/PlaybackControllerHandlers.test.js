/**
 * @fileoverview Unit tests for playback controller handlers
 */

const PlaybackControllerHandlers = require("../../src/handlers/PlaybackControllerHandlers");
const PlaybackService = require("../../src/services/PlaybackService");
const UrlPolicyValidator = require("../../src/validators/UrlPolicyValidator");
const SongCatalogEntry = require("../../src/models/SongCatalogEntry");

describe("PlaybackNearlyFinishedHandler", () => {
  let playbackService;
  let mockSong;
  let mockCatalogProvider;
  let telemetry;

  function makeNearlyFinishedInput(token) {
    const directives = [];
    const builder = {
      addDirective: jest.fn((directive) => {
        directives.push(directive);
        return builder;
      }),
      getResponse: jest.fn(() => ({ directives })),
    };

    return {
      requestEnvelope: {
        request: {
          type: "AudioPlayer.PlaybackNearlyFinished",
          token,
        },
      },
      responseBuilder: builder,
    };
  }

  beforeEach(() => {
    playbackService = new PlaybackService({
      urlValidator: new UrlPolicyValidator(),
      tokenPrefix: "test-skill",
    });

    mockSong = new SongCatalogEntry({
      id: "song-001",
      title: "Test Song",
      audioUrl: "https://cdn.example.com/song.mp3",
      isActive: true,
    });

    mockCatalogProvider = {
      getCatalog: jest.fn().mockResolvedValue([mockSong]),
    };

    telemetry = {
      logError: jest.fn(),
    };
  });

  it("canHandle returns true for AudioPlayer.PlaybackNearlyFinished", () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );

    const canHandle = handler.canHandle({
      requestEnvelope: {
        request: { type: "AudioPlayer.PlaybackNearlyFinished" },
      },
    });

    expect(canHandle).toBe(true);
  });

  it("canHandle returns false for other request types", () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );

    const canHandle = handler.canHandle({
      requestEnvelope: {
        request: { type: "AudioPlayer.PlaybackFinished" },
      },
    });

    expect(canHandle).toBe(false);
  });

  it("enqueues same song when loop enabled", async () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );
    const token = playbackService.buildPlaybackToken("song-001", {
      loop: true,
    });
    const input = makeNearlyFinishedInput(token);

    const response = await handler.handle(input);

    expect(response.directives).toHaveLength(1);
    expect(response.directives[0].type).toBe("AudioPlayer.Play");
    expect(response.directives[0].playBehavior).toBe("ENQUEUE");
    expect(response.directives[0].audioItem.stream.expectedPreviousToken).toBe(
      token,
    );
  });

  it("does nothing when loop disabled", async () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );
    const token = playbackService.buildPlaybackToken("song-001", {
      loop: false,
    });
    const input = makeNearlyFinishedInput(token);

    const response = await handler.handle(input);

    expect(response.directives).toEqual([]);
  });

  it("ignores unknown song ids", async () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );
    const token = playbackService.buildPlaybackToken("missing-song", {
      loop: true,
    });
    const input = makeNearlyFinishedInput(token);

    const response = await handler.handle(input);

    expect(response.directives).toEqual([]);
  });

  it("handles missing token gracefully", async () => {
    const handler = new PlaybackControllerHandlers.PlaybackNearlyFinishedHandler(
      {
        catalogProvider: mockCatalogProvider,
        playbackService,
        telemetry,
      },
    );
    const input = makeNearlyFinishedInput(undefined);

    const response = await handler.handle(input);

    expect(response.directives).toEqual([]);
  });
});