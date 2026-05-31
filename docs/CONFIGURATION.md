# Configuration Reference

Complete guide to configuring the Persian Rhymes Alexa Skill for different environments and use cases.

## Environment Variables

All configuration is managed through environment variables, loaded by `src/config/env.js`.

### Required Variables

#### CATALOG_SOURCE_TYPE

**Type**: String  
**Required**: Yes  
**Allowed Values**: `http`, `s3`  
**Default**: None

Specifies where to fetch the song catalog from.

```bash
export CATALOG_SOURCE_TYPE=http
# or
export CATALOG_SOURCE_TYPE=s3
```

### Conditional Variables (based on CATALOG_SOURCE_TYPE)

#### HTTP Configuration

**CATALOG_HTTP_URL**

- **Type**: String (URL)
- **Required**: Yes (if CATALOG_SOURCE_TYPE=http)
- **Must**: Start with `https://`
- **Example**: `https://cdn.example.com/catalog.json`

```bash
export CATALOG_HTTP_URL=https://your-domain.com/catalog.json
```

#### S3 Configuration

**CATALOG_S3_BUCKET**

- **Type**: String
- **Required**: Yes (if CATALOG_SOURCE_TYPE=s3)
- **Example**: `persian-rhymes-catalog`
- **Notes**: Must exist and be accessible by Lambda execution role

```bash
export CATALOG_S3_BUCKET=persian-rhymes-catalog
```

**CATALOG_S3_KEY**

- **Type**: String
- **Required**: Yes (if CATALOG_SOURCE_TYPE=s3)
- **Example**: `catalogs/songs.json`
- **Notes**: Path to JSON file in bucket

```bash
export CATALOG_S3_KEY=catalogs/songs.json
```

### Optional Variables

#### PLAYBACK_TOKEN_PREFIX

**Type**: String  
**Required**: No  
**Default**: `persian-rhymes`  
**Purpose**: Namespace for playback tokens to support multiple skill versions

```bash
export PLAYBACK_TOKEN_PREFIX=my-skill-v2
```

Tokens are generated as: `{PLAYBACK_TOKEN_PREFIX}:{songId}`

Example: `my-skill-v2:song-001`

#### DEFAULT_LOCALE

**Type**: String (BCP 47 language tag)  
**Required**: No  
**Default**: `en-US`  
**Supported**: `en-US`, `fa-IR` (extensible)

```bash
export DEFAULT_LOCALE=fa-IR
```

Used for:

- Default response language
- Fallback when user locale not available
- Response builder localization

#### LOG_LEVEL

**Type**: String  
**Required**: No  
**Default**: `info`  
**Allowed Values**: `debug`, `info`, `warn`, `error`

```bash
export LOG_LEVEL=debug
```

Controls logging verbosity:

- `debug`: All messages including debug details
- `info`: General informational messages
- `warn`: Warnings and errors only
- `error`: Errors only

### URL-specific Configuration

#### HTTP Catalog URL Requirements

```
https://domain.com/path/to/catalog.json
│       │         │
│       │         └─── Required file format
│       └───────────── Must be HTTPS
└─────────────────── Required protocol
```

Valid examples:

```
https://cdn.example.com/catalog.json
https://api.example.com/v1/songs/catalog
https://storage.googleapis.com/my-bucket/catalog.json
```

Invalid examples:

```
http://example.com/catalog.json          ❌ Not HTTPS
https://example.com/catalog.xml          ❌ Wrong format
ftp://example.com/catalog.json           ❌ Wrong protocol
file:///local/catalog.json               ❌ Not HTTP(S)
```

#### S3 Bucket Requirements

- Bucket must exist in same AWS region as Lambda
- Object must be readable by Lambda execution role
- Object format: Valid JSON array

Example S3 paths:

```
s3://my-bucket/catalog.json
s3://my-bucket/catalogs/prod/songs.json
s3://my-bucket/v1/data/catalog.json
```

## Catalog Format (Data Contract)

### Schema

```json
{
  "type": "array",
  "items": {
    "type": "object",
    "required": ["id", "title", "audioUrl"],
    "properties": {
      "id": {
        "type": "string",
        "description": "Unique song identifier"
      },
      "title": {
        "type": "string",
        "description": "Canonical song title for display"
      },
      "aliases": {
        "type": "array",
        "items": { "type": "string" },
        "description": "Alternative names for matching",
        "default": []
      },
      "audioUrl": {
        "type": "string",
        "description": "HTTPS URL to audio file",
        "pattern": "^https://"
      },
      "isActive": {
        "type": "boolean",
        "description": "Whether song is available for playback",
        "default": true
      },
      "locale": {
        "type": "string",
        "description": "BCP 47 language tag (e.g., fa-IR)",
        "default": "en-US"
      }
    }
  }
}
```

### Complete Example

```json
[
  {
    "id": "lullaby-001",
    "title": "Lalaei Setareh",
    "aliases": ["lalaei", "setareh", "star lullaby"],
    "audioUrl": "https://cdn.example.com/audio/lalaei-setareh.mp3",
    "isActive": true,
    "locale": "fa-IR"
  },
  {
    "id": "lullaby-002",
    "title": "Sleep Time",
    "aliases": ["sleepy", "bedtime", "sleeping"],
    "audioUrl": "https://cdn.example.com/audio/sleep-time.m4a",
    "isActive": true,
    "locale": "en-US"
  },
  {
    "id": "lullaby-003",
    "title": "Moonlight Lullaby",
    "aliases": ["moon", "nighttime"],
    "audioUrl": "https://cdn.example.com/audio/moonlight.aac",
    "isActive": false,
    "locale": "en-US"
  }
]
```

### Field Specifications

#### id

- **Type**: String
- **Required**: Yes
- **Constraints**: Must be unique across catalog, no spaces
- **Examples**: `lullaby-001`, `song_123`, `s-456`
- **Used for**: Playback token generation, tracking, logs

#### title

- **Type**: String
- **Required**: Yes
- **Constraints**: 1-255 characters
- **Matching**: Used for exact title matching (case-insensitive, after normalization)
- **Display**: Shown in success response

#### aliases

- **Type**: Array of Strings
- **Required**: No (defaults to [])
- **Constraints**: Each alias 1-255 characters
- **Matching**: Aliases are checked for exact match before partial matching
- **Use Cases**:
  - Alternate song names
  - Abbreviations
  - Different language names

#### audioUrl

- **Type**: String (HTTPS URL)
- **Required**: Yes
- **Validation**:
  - Must start with `https://`
  - No embedded credentials (user:pass@)
  - Supported extensions: `.mp3`, `.m4a`, `.aac`
  - Must return valid audio stream
- **Constraints**: Max 2048 characters
- **Streaming**: Must support HTTP Range requests for resume

#### isActive

- **Type**: Boolean
- **Required**: No (defaults to true)
- **Behavior**: Only active songs are available for playback
- **Use Case**: Disable songs without removing from catalog

#### locale

- **Type**: String (BCP 47 tag)
- **Required**: No (defaults to "en-US")
- **Supported**: `en-US`, `fa-IR`
- **Behavior**: Used for filtering catalogs by user locale
- **Note**: Empty/null locale defaults to "en-US"

## Catalog Examples by Source Type

### HTTP Catalog

```bash
# Serve local JSON
python3 -m http.server 8000

# Set configuration
export CATALOG_SOURCE_TYPE=http
export CATALOG_HTTP_URL=http://localhost:8000/catalog.json
```

**catalog.json** (served via HTTP):

```json
[
  {
    "id": "song-001",
    "title": "Test Song",
    "audioUrl": "https://example.com/song.mp3",
    "isActive": true
  }
]
```

### S3 Catalog

```bash
# Create bucket
aws s3 mb s3://my-catalog-bucket

# Upload catalog
aws s3 cp catalog.json s3://my-catalog-bucket/catalog.json

# Set configuration
export CATALOG_SOURCE_TYPE=s3
export CATALOG_S3_BUCKET=my-catalog-bucket
export CATALOG_S3_KEY=catalog.json
```

### Updating Catalogs

#### HTTP Source

Simply update the JSON at the URL:

```bash
# Generate new catalog
node scripts/generate-catalog.js > catalog.json

# Upload to server
scp catalog.json user@server:/var/www/catalog.json

# No Lambda redeploy needed (URL fetches fresh catalog each time)
```

#### S3 Source

```bash
# Update catalog in S3
aws s3 cp new-catalog.json s3://my-catalog-bucket/catalog.json

# No Lambda redeploy needed (fetches fresh on each request)
```

## Environment-Specific Configurations

### Development (Local)

```bash
# .env.local
CATALOG_SOURCE_TYPE=http
CATALOG_HTTP_URL=http://localhost:8000/catalog.json
PLAYBACK_TOKEN_PREFIX=dev-skill
DEFAULT_LOCALE=en-US
LOG_LEVEL=debug
```

### Staging

```bash
# .env.staging
CATALOG_SOURCE_TYPE=http
CATALOG_HTTP_URL=https://staging-catalog.example.com/v1/songs.json
PLAYBACK_TOKEN_PREFIX=staging-skill
DEFAULT_LOCALE=en-US
LOG_LEVEL=info
```

### Production

```bash
# .env.production
CATALOG_SOURCE_TYPE=s3
CATALOG_S3_BUCKET=prod-catalog-bucket
CATALOG_S3_KEY=v1/catalog.json
PLAYBACK_TOKEN_PREFIX=persian-rhymes
DEFAULT_LOCALE=en-US
LOG_LEVEL=warn
```

## AWS Lambda Environment Configuration

Set via AWS Console, CLI, or Infrastructure as Code:

### Using AWS CLI

```bash
aws lambda update-function-configuration \
  --function-name persian-rhymes-skill \
  --environment Variables='{
    CATALOG_SOURCE_TYPE=s3,
    CATALOG_S3_BUCKET=prod-catalog,
    CATALOG_S3_KEY=catalog.json,
    PLAYBACK_TOKEN_PREFIX=persian-rhymes,
    DEFAULT_LOCALE=en-US,
    LOG_LEVEL=info
  }'
```

### Using Terraform

```hcl
resource "aws_lambda_function" "skill" {
  function_name = "persian-rhymes-skill"

  environment {
    variables = {
      CATALOG_SOURCE_TYPE       = "s3"
      CATALOG_S3_BUCKET         = aws_s3_bucket.catalog.id
      CATALOG_S3_KEY            = "catalog.json"
      PLAYBACK_TOKEN_PREFIX     = "persian-rhymes"
      DEFAULT_LOCALE            = "en-US"
      LOG_LEVEL                 = "info"
    }
  }
}
```

### Using CloudFormation

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Resources:
  SkillLambdaFunction:
    Type: AWS::Lambda::Function
    Properties:
      FunctionName: persian-rhymes-skill
      Environment:
        Variables:
          CATALOG_SOURCE_TYPE: s3
          CATALOG_S3_BUCKET: !Ref CatalogBucket
          CATALOG_S3_KEY: catalog.json
          PLAYBACK_TOKEN_PREFIX: persian-rhymes
          DEFAULT_LOCALE: en-US
          LOG_LEVEL: info
```

## Validation and Testing

### Validate Configuration Startup

```bash
node -e "
const env = require('./src/config/env');
try {
  const config = env.load();
  console.log('✓ Configuration valid');
  console.log(JSON.stringify(config, null, 2));
} catch (err) {
  console.error('✗ Configuration error:', err.message);
  process.exit(1);
}
"
```

### Test Catalog Fetch

```bash
# HTTP
curl -s https://your-catalog-url.com/catalog.json | jq '.' | head -20

# S3
aws s3 cp s3://bucket/key.json - | jq '.' | head -20
```

### Dry-run Catalog Loading

```bash
node << 'EOF'
const CatalogProviderFactory = require('./src/providers/CatalogProviderFactory');
const config = require('./src/config/env').load();

(async () => {
  try {
    const provider = CatalogProviderFactory.create(config);
    const catalog = await provider.getCatalog();
    console.log(`✓ Loaded ${catalog.length} songs`);
    catalog.slice(0, 3).forEach(song => {
      console.log(`  - ${song.title} (${song.id})`);
    });
  } catch (err) {
    console.error('✗ Error:', err.message);
    process.exit(1);
  }
})();
EOF
```

## Troubleshooting

### Configuration Not Loading

```bash
# 1. Check environment variables are set
env | grep CATALOG

# 2. Verify values are correct
echo $CATALOG_SOURCE_TYPE
echo $CATALOG_HTTP_URL

# 3. Check for typos
# Common mistakes:
# - CATALOG_SORCE_TYPE (missing U)
# - catalog_source_type (wrong case)
```

### HTTPS URL Not Accessible

```bash
# 1. Test connectivity
curl -I $CATALOG_HTTP_URL

# 2. Check HTTPS certificate
openssl s_client -connect example.com:443

# 3. Verify URL format
# Should be: https://domain.com/path
# Should NOT be: https://domain.com:443/path
```

### S3 Access Denied

```bash
# 1. Verify IAM role has s3:GetObject
aws iam get-role-policy --role-name lambda-role --policy-name inline-policy

# 2. Test S3 access
aws s3 cp s3://$CATALOG_S3_BUCKET/$CATALOG_S3_KEY -

# 3. Check bucket region matches Lambda region
aws s3api head-bucket --bucket $CATALOG_S3_BUCKET --region $AWS_REGION
```

## Security Best Practices

1. **Never commit sensitive values**: Use `.gitignore` for .env files
2. **Use AWS Secrets Manager** for production secrets
3. **Rotate credentials regularly**: Update S3 keys/tokens
4. **Enable CORS properly**: Only allow expected origins
5. **Validate all inputs**: Catalog entries are validated on load
6. **Use HTTPS exclusively**: All URLs must be HTTPS
7. **Limit Lambda execution role**: Grant only required S3/HTTP permissions
8. **Encrypt catalog in transit**: TLS 1.2+ required
9. **Monitor catalog updates**: Log when catalogs are refreshed
10. **Cache TTL considerations**: Balance freshness vs load (default 5 min)

For more details, see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md).
