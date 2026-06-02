/**
 * @fileoverview Main entry point for Persian melody Alexa skill
 */

const { SkillBuilders } = require("ask-sdk-core");

// Configuration
const EnvConfig = require("./config/env");

// Models
const SongCatalogEntry = require("./models/SongCatalogEntry");

// Services
const CatalogResolver = require("./services/CatalogResolver");
const PlaybackService = require("./services/PlaybackService");
const ResponseBuilder = require("./services/ResponseBuilder");

// Providers
const CatalogProviderFactory = require("./providers/CatalogProviderFactory");

// Validators
const UrlPolicyValidator = require("./validators/UrlPolicyValidator");

// Telemetry
const Telemetry = require("./telemetry/Telemetry");

// Handlers
const PlaySongIntentHandler = require("./handlers/PlaySongIntentHandler");
const SearchSongIntentHandler = require("./handlers/SearchSongIntentHandler");
const NextPageIntentHandler = require("./handlers/NextPageIntentHandler");
const LaunchRequestHandler = require("./handlers/LaunchRequestHandler");
const HelpIntentHandler = require("./handlers/HelpIntentHandler");
const LoopIntentHandler = require("./handlers/LoopIntentHandler");
const CancelAndStopIntentHandler = require("./handlers/CancelAndStopIntentHandler");
const SessionEndedRequestHandler = require("./handlers/SessionEndedRequestHandler");
const ErrorHandler = require("./handlers/ErrorHandler");
const {
  PlaybackStartedHandler,
  PlaybackFinishedHandler,
  PlaybackFailedHandler,
  PlaybackStoppedHandler,
  PlaybackNearlyFinishedHandler,
} = require("./handlers/PlaybackControllerHandlers");

/**
 * Initializes the skill with all dependencies
 *
 * AIDEV-NOTE: Main skill initialization. Wires all components together.
 *
 * @returns {Function} Configured Alexa Lambda handler
 */
function createSkill() {
  // Load configuration
  const config = EnvConfig.load();

  // Initialize telemetry
  const telemetry = new Telemetry({
    logLevel: config.logLevel,
  });

  // Initialize validators
  const urlValidator = new UrlPolicyValidator({
    allowedExtensions: ["mp3", "m4a", "aac"],
  });

  // Initialize catalog provider
  const catalogProvider = CatalogProviderFactory.create(config);

  // Initialize services
  const catalogResolver = new CatalogResolver({
    provider: catalogProvider,
    telemetry,
  });

  const playbackService = new PlaybackService({
    urlValidator,
    tokenPrefix: config.playbackTokenPrefix,
    telemetry,
  });

  const responseBuilder = new ResponseBuilder({
    defaultLocale: config.defaultLocale,
  });

  // Initialize handlers with dependencies
  const playSongHandler = new PlaySongIntentHandler({
    catalogResolver,
    playbackService,
    responseBuilder,
    telemetry,
  });
  const searchSongHandler = new SearchSongIntentHandler({
    catalogResolver,
    telemetry,
  });
  const nextPageHandler = new NextPageIntentHandler({
    catalogResolver,
    telemetry,
  });

  const launchHandler = new LaunchRequestHandler();
  const helpHandler = new HelpIntentHandler();
  const loopHandler = new LoopIntentHandler({
    catalogProvider,
    playbackService,
  });
  const cancelStopHandler = new CancelAndStopIntentHandler({
    catalogProvider,
    playbackService,
    telemetry,
  });
  const sessionEndedHandler = new SessionEndedRequestHandler();
  const errorHandler = new ErrorHandler();

  const playbackStartedHandler = new PlaybackStartedHandler();
  const playbackNearlyFinishedHandler = new PlaybackNearlyFinishedHandler({
    catalogProvider,
    playbackService,
    telemetry,
  });
  const playbackFinishedHandler = new PlaybackFinishedHandler();
  const playbackFailedHandler = new PlaybackFailedHandler();
  const playbackStoppedHandler = new PlaybackStoppedHandler();

  // Build skill
  const skill = SkillBuilders.custom()
    .addRequestHandlers(
      launchHandler,
      searchSongHandler,
      nextPageHandler,
      playSongHandler,
      helpHandler,
      loopHandler,
      cancelStopHandler,
      sessionEndedHandler,
      playbackStartedHandler,
      playbackNearlyFinishedHandler,
      playbackFinishedHandler,
      playbackFailedHandler,
      playbackStoppedHandler,
    )
    .addErrorHandlers(errorHandler)
    .lambda();

  return skill;
}

// Create the skill when module loads
const skill = createSkill();

// Export for Lambda
module.exports.handler = skill;

// Export skill for testing
module.exports.skill = skill;
