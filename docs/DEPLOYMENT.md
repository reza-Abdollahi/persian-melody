# Deployment Guide

Complete guide for deploying the Persian melody Alexa Skill to AWS Lambda.

## Prerequisites

Before deploying, ensure you have:

1. **AWS Account** with appropriate permissions
2. **AWS CLI v2** installed and configured
3. **Node.js 22+** and npm installed
4. **IAM Role** created for Lambda (see [INFRASTRUCTURE.md](./INFRASTRUCTURE.md))
5. **Alexa Skill ID** (from Alexa Developer Console)
6. **Catalog Source** configured (HTTP URL or S3 bucket)

## Quick Deploy

### 1. Build Artifact

```bash
# Install dependencies
npm install

# Verify tests pass
npm test

# Create deployment package
zip -r deployment.zip src/ node_modules/ package.json
```

### 2. Deploy to Lambda

```bash
# Deploy function
aws lambda update-function-code \
  --function-name persian-melody-skill \
  --zip-file fileb://deployment.zip

# Verify deployment
aws lambda get-function --function-name persian-melody-skill
```

### 3. Configure Environment

```bash
aws lambda update-function-configuration \
  --function-name persian-melody-skill \
  --environment Variables='{
    CATALOG_SOURCE_TYPE=s3,
    CATALOG_S3_BUCKET=my-catalog-bucket,
    CATALOG_S3_KEY=catalog.json,
    PLAYBACK_TOKEN_PREFIX=persian-melody,
    DEFAULT_LOCALE=en-US,
    LOG_LEVEL=info
  }'
```

### 4. Test Deployed Function

```bash
# Invoke with test event
aws lambda invoke \
  --function-name persian-melody-skill \
  --payload file://test-event.json \
  response.json

# View response
cat response.json | jq '.'
```

## Detailed Deployment Process

### Step 1: Prepare for Deployment

```bash
# 1. Ensure clean state
npm clean-install

# 2. Run full test suite
npm run test:coverage

# 3. Run linter
npm run lint

# 4. Verify configuration
node -e "require('./src/config/env').load()" && echo "✓ Config valid"
```

### Step 2: Create Lambda Function (First Time Only)

If the Lambda function doesn't exist yet:

```bash
# 1. Create execution role (see INFRASTRUCTURE.md)
aws iam create-role \
  --role-name lambda-persian-melody-role \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": {"Service": "lambda.amazonaws.com"},
        "Action": "sts:AssumeRole"
      }
    ]
  }'

# 2. Attach policies
aws iam attach-role-policy \
  --role-name lambda-persian-melody-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

aws iam attach-role-policy \
  --role-name lambda-persian-melody-role \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess

# 3. Create function
aws lambda create-function \
  --function-name persian-melody-skill \
  --runtime nodejs22.x \
  --handler src/index.handler \
  --role arn:aws:iam::ACCOUNT_ID:role/lambda-persian-melody-role \
  --timeout 30 \
  --memory-size 512 \
  --zip-file fileb://deployment.zip \
  --environment Variables='{
    CATALOG_SOURCE_TYPE=http,
    CATALOG_HTTP_URL=https://example.com/catalog.json
  }'
```

### Step 3: Package Code

```bash
# Option A: Automated script
./scripts/build-deployment.sh

# Option B: Manual packaging
rm -rf build/
mkdir build/
cp -r src/ build/
cp -r node_modules/ build/
cp package.json build/
cd build && zip -r ../deployment.zip . && cd ..
```

**build-deployment.sh:**

```bash
#!/bin/bash
set -e

echo "Building deployment package..."

# Clean
rm -rf build deployment.zip

# Install production dependencies
npm ci --production

# Create build directory
mkdir build
cp -r src/ build/
cp -r node_modules/ build/
cp package.json build/

# Create zip
cd build
zip -r ../deployment.zip .
cd ..

echo "✓ Deployment package created: deployment.zip"
ls -lh deployment.zip
```

### Step 4: Update Lambda Function

```bash
# Update code
aws lambda update-function-code \
  --function-name persian-melody-skill \
  --zip-file fileb://deployment.zip

# Wait for update to complete
aws lambda wait function-updated \
  --function-name persian-melody-skill

echo "✓ Function updated"
```

### Step 5: Configure Environment Variables

```bash
# Create variables.json
cat > variables.json << 'EOF'
{
  "CATALOG_SOURCE_TYPE": "s3",
  "CATALOG_S3_BUCKET": "my-catalog-bucket",
  "CATALOG_S3_KEY": "catalog.json",
  "PLAYBACK_TOKEN_PREFIX": "persian-melody",
  "DEFAULT_LOCALE": "en-US",
  "LOG_LEVEL": "info"
}
EOF

# Apply environment variables
aws lambda update-function-configuration \
  --function-name persian-melody-skill \
  --environment Variables="$(cat variables.json)"

echo "✓ Environment configured"
```

### Step 6: Verify Deployment

```bash
# Get function details
aws lambda get-function-configuration \
  --function-name persian-melody-skill

# Test with sample event
aws lambda invoke \
  --function-name persian-melody-skill \
  --payload file://test-event.json \
  response.json

# Check response
cat response.json | jq '.response.outputSpeech'
```

## Test Event Format

Create `test-event.json`:

```json
{
  "version": "1.0",
  "session": {
    "new": true,
    "sessionId": "amzn1.ask.session.test",
    "application": {
      "applicationId": "amzn1.ask.skill.xxxxxxxx"
    },
    "user": {
      "userId": "amzn1.ask.account.TESTUSER"
    }
  },
  "context": {
    "System": {
      "application": {
        "applicationId": "amzn1.ask.skill.xxxxxxxx"
      },
      "user": {
        "userId": "amzn1.ask.account.TESTUSER"
      }
    }
  },
  "request": {
    "type": "IntentRequest",
    "requestId": "amzn1.ask.request.test",
    "timestamp": "2024-05-31T12:00:00Z",
    "locale": "en-US",
    "intent": {
      "name": "PlaySongIntent",
      "slots": {
        "songTitle": {
          "name": "songTitle",
          "value": "Sleep Time"
        }
      }
    }
  }
}
```

Test it:

```bash
aws lambda invoke \
  --function-name persian-melody-skill \
  --payload file://test-event.json \
  response.json

cat response.json
```

## Deployment Strategies

### Blue-Green Deployment

```bash
# 1. Deploy to staging function
aws lambda update-function-code \
  --function-name persian-melody-skill-staging \
  --zip-file fileb://deployment.zip

# 2. Test staging thoroughly
aws lambda invoke \
  --function-name persian-melody-skill-staging \
  --payload file://test-event.json \
  response.json

# 3. Switch traffic to new version (if all tests pass)
aws lambda update-alias \
  --function-name persian-melody-skill \
  --name live \
  --routing-config AdditionalVersionWeight=0 \
  --function-version $(aws lambda list-versions-by-function \
    --function-name persian-melody-skill \
    --query 'Versions[-1].Version' --output text)

# 4. Monitor for errors
aws lambda get-function-concurrency \
  --function-name persian-melody-skill
```

### Canary Deployment

```bash
# 1. Deploy new version
NEW_VERSION=$(aws lambda publish-version \
  --function-name persian-melody-skill \
  --query Version --output text)

# 2. Route 10% of traffic to new version
aws lambda update-alias \
  --function-name persian-melody-skill \
  --name live \
  --routing-config AdditionalVersionWeight=0.1 \
  --function-version $NEW_VERSION

# 3. Monitor for 5-10 minutes
sleep 300

# 4. Gradually increase traffic
for weight in 0.25 0.5 0.75 1.0; do
  aws lambda update-alias \
    --function-name persian-melody-skill \
    --name live \
    --routing-config AdditionalVersionWeight=$weight \
    --function-version $NEW_VERSION
  sleep 300
done
```

## Connecting to Alexa Skill

### 1. Get Lambda ARN

```bash
# Get Lambda function ARN
aws lambda get-function \
  --function-name persian-melody-skill \
  --query 'Configuration.FunctionArn' --output text

# Output example: arn:aws:lambda:us-east-1:123456789012:function:persian-melody-skill
```

### 2. Configure in Alexa Developer Console

1. Go to [Alexa Developer Console](https://developer.amazon.com/alexa/console)
2. Select your skill
3. Go to **Skill Code** → **Endpoints**
4. Select **AWS Lambda ARN**
5. Paste Lambda ARN in **Default Region**
6. Click **Save Endpoints**

### 3. Grant Alexa Permission

The Lambda resource-based policy needs to allow Alexa to invoke it. This is usually configured by the Alexa Developer Console.

To verify:

```bash
aws lambda get-policy \
  --function-name persian-melody-skill \
  --query Policy --output text | jq '.'
```

## Monitoring & Debugging

### View Logs

```bash
# Get recent logs
aws logs tail /aws/lambda/persian-melody-skill --follow

# Search logs for errors
aws logs filter-log-events \
  --log-group-name /aws/lambda/persian-melody-skill \
  --filter-pattern "ERROR"

# Get metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value=persian-melody-skill \
  --start-time 2024-05-31T00:00:00Z \
  --end-time 2024-05-31T23:59:59Z \
  --period 3600 \
  --statistics Average,Maximum
```

### Lambda Insights

Enable detailed monitoring:

```bash
aws lambda update-function-configuration \
  --function-name persian-melody-skill \
  --layers arn:aws:lambda:REGION:580254703988:layer:LambdaInsightsExtension:21
```

Then view metrics in CloudWatch.

### X-Ray Tracing

Enable tracing:

```bash
aws lambda update-function-configuration \
  --function-name persian-melody-skill \
  --tracing-config Mode=Active

# Update IAM role to allow X-Ray write access
aws iam put-role-policy \
  --role-name lambda-persian-melody-role \
  --policy-name x-ray-write \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": [
          "xray:PutTraceSegments",
          "xray:PutTelemetryRecords"
        ],
        "Resource": "*"
      }
    ]
  }'
```

View traces in CloudWatch:

```bash
aws xray get-trace-summaries \
  --start-time 2024-05-31T00:00:00Z \
  --end-time 2024-05-31T23:59:59Z \
  --filtering-predicate 'service("persian-melody-skill")'
```

## Rollback

### Rollback to Previous Version

```bash
# List recent versions
aws lambda list-versions-by-function \
  --function-name persian-melody-skill \
  --query 'Versions[-5:].{Version:Version,LastModified:LastModified}'

# Update alias to point to previous version
aws lambda update-alias \
  --function-name persian-melody-skill \
  --name live \
  --function-version 5  # Previous working version

echo "✓ Rolled back to version 5"
```

### Quick Rollback Script

```bash
#!/bin/bash
FUNCTION=persian-melody-skill
ALIAS=live

# Get current version
CURRENT=$(aws lambda get-alias \
  --function-name $FUNCTION \
  --name $ALIAS \
  --query FunctionVersion --output text)

echo "Current version: $CURRENT"

# Get previous version (VERSION - 1)
PREVIOUS=$((CURRENT - 1))

# Rollback
aws lambda update-alias \
  --function-name $FUNCTION \
  --name $ALIAS \
  --function-version $PREVIOUS

echo "✓ Rolled back from version $CURRENT to $PREVIOUS"
```

## Automated Deployment (CI/CD)

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to AWS Lambda

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - uses: actions/setup-node@v3
        with:
          node-version: "22"

      - run: npm ci
      - run: npm run lint
      - run: npm test

      - name: Build deployment package
        run: |
          npm ci --production
          mkdir build
          cp -r src build/
          cp -r node_modules build/
          cp package.json build/
          cd build && zip -r ../deployment.zip . && cd ..

      - uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: us-east-1

      - run: |
          aws lambda update-function-code \
            --function-name persian-melody-skill \
            --zip-file fileb://deployment.zip

      - run: |
          aws lambda update-function-configuration \
            --function-name persian-melody-skill \
            --environment Variables='{
              CATALOG_SOURCE_TYPE=s3,
              CATALOG_S3_BUCKET=prod-catalog,
              CATALOG_S3_KEY=catalog.json
            }'
```

## Troubleshooting

### Deployment Failed - Invalid Handler

```
Error: The Lambda function returned an invalid response
```

Solution:

1. Verify handler path: `src/index.handler`
2. Ensure `index.js` exports `handler` function
3. Check syntax errors: `npm run lint`

### Function Timeout

```
Task timed out after 30.00 seconds
```

Solution:

1. Increase timeout: `--timeout 60`
2. Optimize catalog fetching (check cache TTL)
3. Check network latency to catalog source

### S3 Access Denied

```
AccessDenied: User is not authorized to perform s3:GetObject
```

Solution:

1. Verify IAM role has S3 read permissions
2. Check bucket/key are correct
3. Ensure S3 bucket is in same region as Lambda

### Out of Memory

```
FATAL ERROR: CALL_AND_RETRY_LAST Allocation failed
```

Solution:

1. Increase memory: `--memory-size 1024`
2. Optimize code to reduce memory usage
3. Check for memory leaks in logging

For more help, check CloudWatch Logs:

```bash
aws logs tail /aws/lambda/persian-melody-skill --follow --format short
```
