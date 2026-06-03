# Testing Guide

Complete guide for running tests locally, interpreting results, and writing new tests.

## Overview

The Persian melody Alexa Skill uses **Jest** for unit and integration testing with comprehensive coverage of:

- **Unit Tests**: Individual component behavior
- **Integration Tests**: End-to-end request flows
- **Mocking**: Catalog providers, telemetry, handlers

## Quick Start

### Run All Tests

```bash
npm test
```

Expected output:

```
PASS  test/unit/UrlPolicyValidator.test.js
PASS  test/unit/CatalogResolver.test.js
PASS  test/unit/PlaybackService.test.js
PASS  test/unit/PlaySongIntentHandler.test.js
PASS  test/unit/LoopIntentHandler.test.js
PASS  test/unit/PlaybackControllerHandlers.test.js
PASS  test/integration/play-song-flow.test.js

Test Suites: 7 passed, 7 total
Tests:       62 passed, 62 total
```

### Run Specific Test Suite

```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Specific test file
npm test -- PlaySongIntentHandler.test.js

# Tests matching pattern
npm test -- --testNamePattern="should match exact title"
```

### Watch Mode (auto-rerun on file changes)

```bash
npm test -- --watch
```

### Coverage Report

```bash
npm run test:coverage
```

Generates coverage report in `coverage/`:

```
coverage/
├── lcov-report/
│   └── index.html          # Open in browser for visual report
└── lcov.info               # LCOV format for CI/CD
```

## Test Structure

### Unit Tests

Located in `test/unit/`, test individual components in isolation:

```
test/unit/
├── PlaySongIntentHandler.test.js    # Handler logic
├── CatalogResolver.test.js          # Song matching
├── PlaybackService.test.js          # Directive building
└── UrlPolicyValidator.test.js       # URL validation
```

#### Example: Testing CatalogResolver

```javascript
describe("CatalogResolver", () => {
  let resolver;
  let mockProvider;

  beforeEach(() => {
    mockProvider = {
      getCatalog: jest.fn().mockResolvedValue([
        /* mock catalog */
      ]),
    };
    resolver = new CatalogResolver({ provider: mockProvider });
  });

  describe("normalizeSongTitle", () => {
    it("should lowercase and trim the title", () => {
      const normalized = resolver.normalizeSongTitle("  LALAEI SETAREH  ");
      expect(normalized).toBe("lalaei setareh");
    });
  });

  describe("resolve", () => {
    it("should return exact title match", async () => {
      const result = await resolver.resolve("Lalaei Setareh", "fa-IR");
      expect(result.match).toBeDefined();
      expect(result.confidence).toBe("high");
    });

    it("should return null when no match found", async () => {
      const result = await resolver.resolve("Nonexistent", "en-US");
      expect(result.match).toBeNull();
    });
  });
});
```

### Integration Tests

Located in `test/integration/`, test end-to-end flows:

```
test/integration/
└── play-song-flow.test.js          # Complete request lifecycle
```

#### Test Scenarios

1. **Happy Path** - User requests song that exists → playback directive
2. **Sad Path** - User requests song that doesn't exist → not-found response
3. **Error Path** - Catalog fetch fails → error response
4. **Matching** - Various title matching strategies
5. **Security** - URL validation enforcement
6. **Observability** - Telemetry event emission
7. **Locale** - Multi-language support

#### Example: Integration Test

```javascript
describe("Play Song Flow Integration", () => {
  it("should return playback directive when song is found", async () => {
    mockHandlerInput.requestEnvelope.request.intent.slots = {
      songTitle: { value: "Sleep Time" },
    };

    const response = await handler.handle(mockHandlerInput);

    expect(response.response.directives).toBeDefined();
    expect(response.response.directives[0].type).toBe("AudioPlayer.Play");
  });

  it("should emit playback_started telemetry", async () => {
    // ... setup ...
    await handler.handle(mockHandlerInput);

    expect(telemetry.logger.info).toHaveBeenCalledWith(
      "Outcome Event",
      expect.objectContaining({
        outcome: "playback_started",
      }),
    );
  });
});
```

## Test Execution Details

### Setup Phase

Each test file has setup logic:

```javascript
beforeEach(() => {
  // Create fresh instances before each test
  resolver = new CatalogResolver({ provider: mockProvider });
  validator = new UrlPolicyValidator();
});

afterEach(() => {
  // Cleanup after each test
  jest.clearAllMocks();
});
```

### Assertions

Common assertion patterns:

```javascript
// Equality
expect(value).toBe(expectedValue);
expect(value).toEqual(expectedValue);

// Truthiness
expect(value).toBeDefined();
expect(value).toBeNull();
expect(value).toBeTruthy();

// Arrays/Objects
expect(array).toContain(item);
expect(array).toHaveLength(3);
expect(object).toHaveProperty("key");

// Functions
expect(fn).toHaveBeenCalled();
expect(fn).toHaveBeenCalledWith(arg);
expect(fn).toThrow();

// Async
expect(promise).resolves.toEqual(value);
expect(promise).rejects.toThrow();
```

## Running Tests in Different Scenarios

### Continuous Integration (CI)

For CI/CD pipelines (GitHub Actions, GitLab CI, etc.):

```bash
# Run tests once with coverage
npm run test:coverage

# Fail on low coverage
npm test -- --coverage --collectCoverageFrom='src/**/*.js' \
  --coverageThreshold='{"global":{"branches":80,"functions":80}}'
```

### During Development

For interactive development:

```bash
# Watch mode - auto-rerun on changes
npm test -- --watch

# Debug specific test
node --inspect-brk node_modules/.bin/jest --runInBand test/unit/CatalogResolver.test.js
```

### Pre-commit Checks

Add to `.husky/pre-commit` or `package.json` scripts:

```json
{
  "scripts": {
    "precommit": "npm run lint && npm run test:unit"
  }
}
```

## Writing New Tests

### Test File Template

Create `test/unit/MyComponent.test.js`:

```javascript
/**
 * @fileoverview Unit tests for MyComponent
 */

const MyComponent = require("../../../src/path/MyComponent");

describe("MyComponent", () => {
  let component;
  let mockDependency;

  beforeEach(() => {
    mockDependency = {
      method: jest.fn().mockResolvedValue({
        /* mock response */
      }),
    };
    component = new MyComponent({ dependency: mockDependency });
  });

  describe("methodName", () => {
    it("should do something when condition is met", () => {
      // Arrange
      const input = "test input";

      // Act
      const result = component.methodName(input);

      // Assert
      expect(result).toBe("expected output");
    });

    it("should handle error gracefully", async () => {
      mockDependency.method.mockRejectedValue(new Error("Test error"));

      await expect(component.method()).rejects.toThrow();
    });
  });
});
```

### Mocking Strategies

#### Mock a Module

```javascript
jest.mock("../../../src/providers/httpCatalogProvider");
const HttpCatalogProvider = require("../../../src/providers/httpCatalogProvider");

HttpCatalogProvider.mockImplementation(() => ({
  getCatalog: jest.fn().mockResolvedValue([
    /* mock data */
  ]),
}));
```

#### Mock a Function

```javascript
const mockFunction = jest.fn();
mockFunction.mockReturnValue("returned value");
mockFunction.mockResolvedValue({ data: "async result" });
mockFunction.mockRejectedValue(new Error("async error"));
```

#### Mock Environment Variables

```javascript
beforeEach(() => {
  process.env.CATALOG_SOURCE_TYPE = "http";
  process.env.CATALOG_HTTP_URL = "https://example.com/catalog.json";
});

afterEach(() => {
  delete process.env.CATALOG_SOURCE_TYPE;
  delete process.env.CATALOG_HTTP_URL;
});
```

## Debugging Tests

### Print Debug Info

```javascript
it("should debug output", () => {
  const value = component.getValue();
  console.log("DEBUG:", value); // visible with npm test -- --verbose
  expect(value).toBe("expected");
});
```

### Run Single Test

```bash
npm test -- --testNamePattern="should debug output"
```

### Interactive Debugger

```bash
node --inspect-brk node_modules/.bin/jest --runInBand test/unit/CatalogResolver.test.js
```

Then open `chrome://inspect` in Chrome DevTools.

### Verbose Output

```bash
npm test -- --verbose
```

## Test Coverage

### Current Coverage

Run coverage report:

```bash
npm run test:coverage
```

View HTML report:

```bash
open coverage/lcov-report/index.html  # macOS
xdg-open coverage/lcov-report/index.html  # Linux
start coverage/lcov-report/index.html  # Windows
```

### Coverage Thresholds

Required minimums (enforce in `package.json` or Jest config):

```json
{
  "jest": {
    "collectCoverageFrom": ["src/**/*.js"],
    "coverageThreshold": {
      "global": {
        "branches": 80,
        "functions": 80,
        "lines": 80,
        "statements": 80
      }
    }
  }
}
```

### Improving Coverage

Identify gaps:

```bash
npm run test:coverage | grep "not covered"
```

Add tests for uncovered paths:

- Edge cases (null, empty, invalid input)
- Error conditions
- Boundary values
- Different code branches

## Test Troubleshooting

### Issue: Tests Timeout

**Symptom:**

```
Jest did not exit one second after the test run has completed
```

**Solution:**

```javascript
// Ensure all promises are resolved
await jest.runAllTimersAsync();

// Or increase timeout
jest.setTimeout(10000);

// Or close resources
afterEach(() => {
  jest.clearAllTimers();
});
```

### Issue: Mock Not Working

**Symptom:**

```
TypeError: provider.getCatalog is not a function
```

**Solution:**

```javascript
// Verify mock is set before component instantiation
jest.mock("../providers/httpCatalogProvider");
const provider = require("../providers/httpCatalogProvider");
provider.mockImplementation(() => ({
  getCatalog: jest.fn(),
}));

// THEN create component
const component = new MyClass({ provider });
```

### Issue: Async Test Not Completing

**Symptom:**

```
Error: timeout - Async callback was not invoked
```

**Solution:**

```javascript
// Use async/await
it("should wait for async operation", async () => {
  const result = await myAsyncFunction();
  expect(result).toBeDefined();
});

// Or return promise
it("should wait for promise", () => {
  return myAsyncFunction().then((result) => {
    expect(result).toBeDefined();
  });
});
```

## Continuous Integration

### GitHub Actions Example

Create `.github/workflows/test.yml`:

```yaml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: "22"
      - run: npm ci
      - run: npm run lint
      - run: npm run test:coverage
      - uses: codecov/codecov-action@v3
```

## Loop Mode Verification

Loop mode involves multiple Lambda invocations coordinated with Alexa's AudioPlayer lifecycle. This section describes what to verify and what Lambda logs to expect when testing loop behavior.

### How Loop Mode Works

Loop does **not** replay audio locally on the Alexa device without calling Lambda. The sequence for each loop cycle is:

1. User says "loop on" → Lambda handles `AMAZON.LoopOnIntent`
2. Lambda re-issues the current stream with an updated token encoding `{ loop: true }`
3. Song plays normally (audio streams from S3/CDN, not through Lambda)
4. Near end of track → Alexa sends `AudioPlayer.PlaybackNearlyFinished` to Lambda
5. Lambda enqueues the same song again with `ENQUEUE` + `expectedPreviousToken`
6. Next copy starts seamlessly after the current track ends
7. Repeat from step 4 until user says "loop off" or "stop"

### Expected Lambda Invocations

| User Action / Event             | Lambda Invocation        | Response Directive                        |
| ------------------------------- | ------------------------ | ----------------------------------------- |
| "play [song]"                   | `PlaySongIntent`         | `AudioPlayer.Play` (`REPLACE_ALL`)        |
| "loop on"                       | `AMAZON.LoopOnIntent`    | `AudioPlayer.Play` (`REPLACE_ALL`, same offset, loop token) |
| `AudioPlayer.PlaybackNearlyFinished` | System event        | `AudioPlayer.Play` (`ENQUEUE`, offset 0)  |
| "loop off"                      | `AMAZON.LoopOffIntent`   | `AudioPlayer.Play` (`REPLACE_ALL`, same offset, no-loop token) |
| `AudioPlayer.PlaybackNearlyFinished` (after loop off) | System event | Empty response (no directive) |
| "stop"                          | `AMAZON.StopIntent`      | `AudioPlayer.Stop`                        |

### Running Loop Tests

```bash
# All loop-related tests
npm test -- test/unit/LoopIntentHandler.test.js test/unit/PlaybackControllerHandlers.test.js test/integration/play-song-flow.test.js

# Loop intent handler only
npm test -- test/unit/LoopIntentHandler.test.js

# PlaybackNearlyFinished handler only
npm test -- test/unit/PlaybackControllerHandlers.test.js

# Full primary validation (as used during feature development)
npm test -- test/unit/PlaybackService.test.js test/unit/LoopIntentHandler.test.js test/unit/PlaybackControllerHandlers.test.js test/integration/play-song-flow.test.js
```

### What to Look For in Logs

When loop mode is active, CloudWatch logs should show:

```
# On LoopOnIntent:
Playback started for token: <base64-token-with-loop-true>

# On PlaybackNearlyFinished (loop enabled):
# No log line — handler returns ENQUEUE directive silently

# On PlaybackNearlyFinished (loop disabled or song not found):
# Handler returns empty response — no directive emitted
```

### Verifying Playback Token State

The playback token is a base64-encoded JSON payload. To decode a token in Node.js:

```javascript
const token = "eyJwcmVmaXgiOiJwZXJzaWFuLW1lbG9keSIsInNvbmdJZCI6ImxhbGxhYnktMDAxIiwibG9vcCI6dHJ1ZX0=";
const decoded = JSON.parse(Buffer.from(token, "base64").toString("utf8"));
// { prefix: "persian-melody", songId: "lullaby-001", loop: true }
```

Legacy tokens (from streams started before the token format upgrade) use the `prefix:songId` format and are still supported via fallback parsing.

### Common Loop Issues

| Symptom | Likely Cause | Check |
| ------- | ------------ | ----- |
| Song stops after first play despite "loop on" | `PlaybackNearlyFinished` not reaching Lambda | Verify handler is registered in `src/index.js` |
| Loop continues after "loop off" | Stale ENQUEUE directive already queued | `LoopOffIntent` reissues REPLACE_ALL; next NearlyFinished should see `loop: false` |
| "Nothing is playing" when loop on | No `AudioPlayer.token` in context | Alexa only sends token when audio is active |
| Token parse returns songId null | Unknown token format | Check token was built by current `PlaybackService.buildPlaybackToken()` |

## Best Practices


1. **Test Behavior, Not Implementation**: Test what the code does, not how it does it
2. **Keep Tests Focused**: One test per behavior
3. **Use Descriptive Names**: `should_return_null_when_no_match_found` is better than `test_resolve`
4. **Mock External Dependencies**: Don't make real API calls in tests
5. **Avoid Test Interdependence**: Each test should run independently
6. **Clean Up After Tests**: Use `afterEach` to restore state
7. **Test Edge Cases**: null, empty, invalid, boundary values
8. **Arrange-Act-Assert**: Clear structure for each test

## Additional Resources

- [Jest Documentation](https://jestjs.io/)
- [Testing Library Docs](https://testing-library.com/)
- [Alexa Testing Best Practices](https://developer.amazon.com/docs/ask-overviews/test-your-skill.html)
- [Node.js Testing Guide](https://nodejs.org/en/docs/guides/testing/)

For test-related questions, check existing tests in `test/` or project issues.
