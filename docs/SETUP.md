# Local Development Setup

Complete guide for setting up the Persian melody Alexa Skill for local development and testing.

## Prerequisites

### System Requirements

- **Node.js**: 14.0.0 or higher
- **npm**: 6.0.0 or higher (or yarn)
- **OS**: macOS, Linux, or Windows (with WSL2 recommended)
- **Git**: For version control

### AWS Account

- AWS Account with appropriate permissions
- AWS CLI v2 configured with credentials
- IAM role for Lambda execution (see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md))

### Development Tools

- **Code Editor**: VSCode, IntelliJ, or preferred editor
- **Terminal**: Bash, zsh, or PowerShell
- **Optional**: Docker for containerized testing

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd persian-melody
```

### 2. Install Node.js (if not already installed)

**Using Homebrew (macOS/Linux):**

```bash
brew install node@18
```

**Using nvm (recommended for version management):**

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
nvm install 18
nvm use 18
```

**Windows:** Download from [nodejs.org](https://nodejs.org)

### 3. Verify Installation

```bash
node --version    # Should be v14.0.0+
npm --version     # Should be 6.0.0+
```

### 4. Install Project Dependencies

```bash
npm install
```

This installs:

- `ask-sdk-core` - Alexa Skills Kit SDK
- `axios` - HTTP client for catalog fetching
- `aws-sdk` - AWS SDK for S3 access
- `jest` - Testing framework
- `eslint` - Code linting

## Configuration for Local Development

### 1. Create Environment File

Create a `.env.local` file in the project root:

```bash
cat > .env.local << 'EOF'
# Catalog Configuration
CATALOG_SOURCE_TYPE=http
CATALOG_HTTP_URL=https://your-catalog-endpoint.com/catalog.json

# Playback Configuration
PLAYBACK_TOKEN_PREFIX=persian-melody
DEFAULT_LOCALE=en-US

# Logging
LOG_LEVEL=debug
EOF
```

### 2. Load Environment Variables

For development, you can source the environment:

```bash
source .env.local
```

Or use a tool like `dotenv`:

```bash
npm install --save-dev dotenv
```

Then in your test or startup scripts:

```javascript
require("dotenv").config({ path: ".env.local" });
```

### 3. Configure Catalog Source

#### Option A: HTTP Catalog

If using HTTP source, provide a CORS-enabled HTTPS endpoint that returns:

```json
[
  {
    "id": "song-001",
    "title": "Song Title",
    "aliases": ["alias1", "alias2"],
    "audioUrl": "https://your-domain.com/audio/song.mp3",
    "isActive": true,
    "locale": "en-US"
  }
]
```

Create `mock-catalog.json` for local testing:

```bash
cat > mock-catalog.json << 'EOF'
[
  {
    "id": "lullaby-001",
    "title": "Lalaei Setareh",
    "aliases": ["lalaei", "setareh lullaby"],
    "audioUrl": "https://example-cdn.com/audio/lalaei-setareh.mp3",
    "isActive": true,
    "locale": "fa-IR"
  },
  {
    "id": "lullaby-002",
    "title": "Sleep Time",
    "aliases": ["sleepy", "bedtime"],
    "audioUrl": "https://example-cdn.com/audio/sleep-time.m4a",
    "isActive": true,
    "locale": "en-US"
  }
]
EOF
```

Serve it locally:

```bash
# Using Python 3
python3 -m http.server 8000

# Using Node.js http-server
npx http-server
```

Then set:

```bash
export CATALOG_HTTP_URL=http://localhost:8000/mock-catalog.json
```

#### Option B: S3 Catalog

For S3 source, create a bucket and upload catalog.json:

```bash
# Create S3 bucket
aws s3 mb s3://persian-melody-catalog

# Upload catalog
aws s3 cp catalog.json s3://persian-melody-catalog/catalog.json

# Configure access
export CATALOG_SOURCE_TYPE=s3
export CATALOG_S3_BUCKET=persian-melody-catalog
export CATALOG_S3_KEY=catalog.json
```

Ensure your IAM role has `s3:GetObject` permission (see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md)).

## Project Structure Overview

```
persian-melody/
├── src/                           # Source code
│   ├── index.js                   # Skill entry point
│   ├── config/                    # Configuration
│   ├── models/                    # Data models
│   ├── services/                  # Business logic
│   ├── providers/                 # Catalog providers
│   ├── validators/                # Input validators
│   ├── telemetry/                 # Logging & metrics
│   └── handlers/                  # Alexa request handlers
├── test/                          # Tests
│   ├── unit/                      # Unit tests
│   └── integration/               # Integration tests
├── specs/                         # Technical specifications
├── package.json                   # Dependencies
├── .env.local                     # Local environment (git-ignored)
└── README.md                      # This file
```

## Verification

### 1. Verify Configuration

```bash
node -e "
const env = require('./src/config/env');
try {
  const config = env.load();
  console.log('✓ Configuration loaded successfully');
  console.log('  Catalog Source:', config.catalogSourceType);
  console.log('  Default Locale:', config.defaultLocale);
} catch (err) {
  console.error('✗ Configuration error:', err.message);
  process.exit(1);
}
"
```

### 2. Verify Catalog Accessibility

```bash
node -e "
const axios = require('axios');
(async () => {
  try {
    const url = process.env.CATALOG_HTTP_URL;
    const response = await axios.get(url, { timeout: 5000 });
    console.log('✓ Catalog accessible');
    console.log('  URL:', url);
    console.log('  Entries:', response.data.length);
  } catch (err) {
    console.error('✗ Catalog error:', err.message);
    process.exit(1);
  }
})();
"
```

### 3. Run Linter

```bash
npm run lint
```

Expected output: No errors reported

### 4. Run Unit Tests

```bash
npm run test:unit
```

Expected output: All tests pass

## Common Issues

### Issue: CATALOG_HTTP_URL Connection Timeout

**Symptom:**

```
Failed to fetch catalog from https://...: timeout of 5000ms exceeded
```

**Solution:**

1. Verify URL is correct: `echo $CATALOG_HTTP_URL`
2. Test connectivity: `curl -I $CATALOG_HTTP_URL`
3. Check network/firewall: Ensure HTTPS access is allowed
4. Increase timeout in `httpCatalogProvider.js`:
   ```javascript
   this.timeout = options.timeout || 10000; // 10 seconds
   ```

### Issue: S3 Access Denied

**Symptom:**

```
AccessDenied: User: arn:aws:iam::... is not authorized to perform: s3:GetObject
```

**Solution:**

1. Verify IAM permissions (see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md))
2. Check S3 bucket name: `echo $CATALOG_S3_BUCKET`
3. Check object key: `echo $CATALOG_S3_KEY`
4. Verify object exists: `aws s3 ls s3://$CATALOG_S3_BUCKET/$CATALOG_S3_KEY`

### Issue: Node.js Version Incompatibility

**Symptom:**

```
SyntaxError: Unexpected token '?.' (optional chaining)
```

**Solution:**

```bash
node --version  # Verify >= 14.0.0
nvm install 18
nvm use 18
npm install
```

### Issue: Missing Dependencies

**Symptom:**

```
Cannot find module 'ask-sdk-core'
```

**Solution:**

```bash
rm -rf node_modules package-lock.json
npm install
```

## Next Steps

1. **Review Specifications**: Read [specs/](../specs/persian-melody-alexa-skill/) for detailed requirements
2. **Run Tests**: Execute `npm test` to verify setup
3. **Review Code**: Explore [src/](../src/) to understand architecture
4. **Configure**: Customize [.env.local](../.env.local) for your environment
5. **Test Locally**: Use `npm test:integration` to verify end-to-end flow
6. **Deploy**: Follow [DEPLOYMENT.md](./DEPLOYMENT.md) for AWS Lambda deployment

## IDE Setup

### VSCode

Install recommended extensions:

```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "firsttris.vscode-jest-runner",
    "orta.vscode-jest",
    "eamodio.gitlens"
  ]
}
```

Create `.vscode/settings.json`:

```json
{
  "eslint.enable": true,
  "eslint.validate": ["javascript"],
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode"
}
```

### IntelliJ / WebStorm

1. Mark `src/` as Sources Root
2. Mark `test/` as Test Sources Root
3. Enable ESLint: Settings → Languages & Frameworks → JavaScript → Code Quality Tools → ESLint
4. Configure Jest: Settings → Languages & Frameworks → JavaScript → Tests → Jest

## Troubleshooting Commands

```bash
# Clear all cache and reinstall
npm clean-install

# Check for outdated dependencies
npm outdated

# Update dependencies safely
npm update

# Verify setup is complete
npm run test:unit

# Debug environment loading
node -e "console.log(process.env)" | grep CATALOG

# Inspect installed packages
npm ls

# Check Node.js modules path
node -p "process.env.NODE_PATH"
```

For more issues and solutions, see the project's issue tracker or documentation.
