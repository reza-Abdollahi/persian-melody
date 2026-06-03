# Runbook: Deploy Persian melody Alexa Skill (Test Environment)

> **Purpose:** Automated step-by-step guide for an AI agent to configure, provision infrastructure, and deploy the Persian melody Alexa Skill to a **low-cost test environment**.
>
> **Cost Strategy:** Single region (`us-east-1`), minimal Lambda memory (128 MB), tiny test audio files, S3 standard storage, no monitoring extras.
>
> **Execution Model:** The agent MUST pause before each step, explain what it is about to do, and wait for user confirmation before proceeding.

---

## Prerequisites Checklist

Before starting, the agent must verify these are in place:

| #   | Requirement                       | Verification Command          |
| --- | --------------------------------- | ----------------------------- |
| 1   | AWS CLI v2 installed              | `aws --version`               |
| 2   | AWS credentials configured        | `aws sts get-caller-identity` |
| 3   | Node.js >= 22 installed           | `node --version`              |
| 4   | npm installed                     | `npm --version`               |
| 5   | Working directory is project root | `ls package.json`             |

---

## Step 0: Verify Prerequisites

**What this does:** Checks that all required tools and credentials are available before any infrastructure changes are made.

```bash
echo "=== Checking prerequisites ===" && \
aws --version && \
aws sts get-caller-identity && \
node --version && \
npm --version && \
ls package.json
```

**Confirmation gate:** Agent must show the output and confirm:

- AWS CLI version is 2.x
- `get-caller-identity` returns a valid account ID
- Node.js is >= 14
- `package.json` exists in current directory

**If any check fails:** STOP. Inform the user what is missing and how to fix it.

---

## Step 1: Install Dependencies and Run Tests

**What this does:** Installs all project dependencies (production + dev) and runs the full test suite to confirm the codebase is healthy before deploying anything.

```bash
npm clean-install && npm test
```

**Confirmation gate:** Agent must confirm:

- `npm ci` completed without errors
- All tests pass (exit code 0)

**If tests fail:** STOP. Do not proceed with deployment. Show failing tests to user.

---

## Step 2: Set Environment Variables for Deployment

**What this does:** Defines shell variables that will be reused across all subsequent steps. These are NOT written to any file — they exist only in the current shell session. This keeps configuration in one place and avoids typos.

```bash
export AWS_REGION="us-east-1"
export FUNCTION_NAME="persian-melody-skill-test"
export ROLE_NAME="persian-melody-lambda-role-test"
export BUCKET_NAME="persian-melody-catalog-test-$(aws sts get-caller-identity --query Account --output text)"
export CATALOG_KEY="catalog.json"
```

**Confirmation gate:** Agent must echo back the values:

```bash
echo "Region:   $AWS_REGION"
echo "Function: $FUNCTION_NAME"
echo "Role:     $ROLE_NAME"
echo "Bucket:   $BUCKET_NAME"
echo "Key:      $CATALOG_KEY"
```

Confirm all values are populated and sensible before proceeding.

---

## Step 3: Create a Test Song Catalog

**What this does:** Creates a minimal `catalog.json` file with a small number of test entries. Audio URLs point to short, publicly-available sample files to keep costs near zero. No real audio files are uploaded at this step.

```bash
cat > catalog.json << 'EOF'
{
  "songs": [
    {
      "id": "song-001",
      "title": "sparrow lullaby",
      "titleFa": "گنجشک لالا",
      "artist": "Kids Music",
      "audioUrl": "https://atalmataltootooleh.com/wp-content/uploads/audio/Gonjeshk_LaLa.mp3",
      "durationMs": 30000,
      "locale": "fa-IR"
    },
    {
      "id": "song-002",
      "title": "Happy Morning",
      "titleFa": "صبح شاد",
      "artist": "Test Artist",
      "audioUrl": "https://filesamples.com/samples/audio/mp3/sample2.mp3",
      "durationMs": 25000,
      "locale": "fa-IR"
    }
  ]
}
EOF
echo "✓ catalog.json created ($(wc -c < catalog.json) bytes)"
```

**Confirmation gate:** Agent must confirm:

- File was created successfully
- JSON is valid (optional: `cat catalog.json | python3 -m json.tool > /dev/null`)
- Audio URLs are HTTPS

---

## Step 4: Create IAM Execution Role

**What this does:** Creates an IAM role that AWS Lambda will assume when running the skill code. The role grants:

- Permission to write logs to CloudWatch (required for any Lambda)
- Permission to read objects from the S3 catalog bucket (required for fetching song catalog)

This does NOT grant admin access or any write permissions beyond logging.

```bash
# 4a. Create the role with Lambda trust policy
aws iam create-role \
  --role-name "$ROLE_NAME" \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": { "Service": "lambda.amazonaws.com" },
        "Action": "sts:AssumeRole"
      }
    ]
  }' \
  --region "$AWS_REGION"
```

**Confirmation gate:** Agent must confirm role was created (or already exists). If it already exists, that is OK — skip to 4b.

```bash
# 4b. Attach CloudWatch Logs permission
aws iam attach-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```

**Confirmation gate:** Agent confirms policy attached successfully.

```bash
# 4c. Add inline policy for S3 catalog read access
aws iam put-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-name S3CatalogReadTest \
  --policy-document "{
    \"Version\": \"2012-10-17\",
    \"Statement\": [
      {
        \"Effect\": \"Allow\",
        \"Action\": [\"s3:GetObject\"],
        \"Resource\": \"arn:aws:s3:::${BUCKET_NAME}/*\"
      }
    ]
  }"
```

**Confirmation gate:** Agent confirms inline policy was created.

```bash
# 4d. Verify the role
aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text
```

**Confirmation gate:** Agent must save the ARN output — it is needed in Step 7.

> **Wait 10 seconds** after role creation before creating the Lambda function. IAM role propagation requires a brief delay.

---

## Step 5: Create S3 Catalog Bucket

**What this does:** Creates a private S3 bucket to store the song catalog JSON file. The bucket is:

- In `us-east-1` (cheapest, closest to Alexa service)
- Encrypted at rest (AES-256, no extra cost)
- Blocked from all public access
- No versioning (test environment — keep it simple)

```bash
# 5a. Create bucket
aws s3 mb "s3://${BUCKET_NAME}" --region "$AWS_REGION"
```

**Confirmation gate:** Agent confirms bucket created. If "BucketAlreadyOwnedByYou" — that's OK, continue.

```bash
# 5b. Block all public access
aws s3api put-public-access-block \
  --bucket "$BUCKET_NAME" \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

**Confirmation gate:** Agent confirms public access is blocked.

```bash
# 5c. Enable server-side encryption (AES-256, free)
aws s3api put-bucket-encryption \
  --bucket "$BUCKET_NAME" \
  --server-side-encryption-configuration '{
    "Rules": [{ "ApplyServerSideEncryptionByDefault": { "SSEAlgorithm": "AES256" } }]
  }'
```

**Confirmation gate:** Agent confirms encryption is enabled.

---

## Step 6: Upload Test Catalog to S3

**What this does:** Uploads the small `catalog.json` file (created in Step 3) to the S3 bucket. This is the file the Lambda function will read at runtime to know which songs are available.

```bash
aws s3 cp catalog.json "s3://${BUCKET_NAME}/${CATALOG_KEY}"
```

**Confirmation gate:** Agent must verify the upload:

```bash
aws s3 ls "s3://${BUCKET_NAME}/${CATALOG_KEY}"
```

Confirm file exists and size is reasonable (< 1 KB for test catalog).

---

## Step 7: Build Deployment Package

**What this does:** Creates a zip file containing the application source code and production-only dependencies. Dev dependencies (jest, eslint, etc.) are excluded to keep the package small and reduce cold start time.

```bash
# 7a. Create deployment package (installs prod-only deps in isolation, zips, cleans up)
npm run package

# 7b. Show package size
ls -lh deployment.zip
```

**Confirmation gate:** Agent must confirm:

- `deployment.zip` was created
- Size is reasonable (typically 5-15 MB with node_modules)
- No errors during packaging

---

## Step 8: Create Lambda Function

**What this does:** Creates the AWS Lambda function that will handle Alexa skill requests. Configuration:

- **Runtime:** Node.js 22.x
- **Memory:** 128 MB (minimum — cheapest for testing)
- **Timeout:** 10 seconds (sufficient for test workloads)
- **Handler:** `src/index.handler` (main entry point)
- **Environment:** Configured to read catalog from S3

```bash
ROLE_ARN=$(aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text)

aws lambda create-function \
  --function-name "$FUNCTION_NAME" \
  --runtime nodejs22.x \
  --handler src/index.handler \
  --role "$ROLE_ARN" \
  --timeout 10 \
  --memory-size 128 \
  --zip-file fileb://deployment.zip \
  --environment "Variables={CATALOG_SOURCE_TYPE=s3,CATALOG_S3_BUCKET=${BUCKET_NAME},CATALOG_S3_KEY=${CATALOG_KEY},PLAYBACK_TOKEN_PREFIX=persian-melody-test,DEFAULT_LOCALE=en-US,LOG_LEVEL=debug}" \
  --region "$AWS_REGION"
```

**Confirmation gate:** Agent must confirm:

- Function was created (or if it already exists, use `update-function-code` + `update-function-configuration` instead)
- No errors about role not being assumable (if so, wait 10 more seconds and retry)

**If function already exists, use these instead:**

```bash
aws lambda update-function-code \
  --function-name "$FUNCTION_NAME" \
  --zip-file fileb://deployment.zip \
  --region "$AWS_REGION"

aws lambda wait function-updated --function-name "$FUNCTION_NAME" --region "$AWS_REGION"

aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --runtime nodejs22.x \
  --handler src/index.handler \
  --role "$ROLE_ARN" \
  --timeout 10 \
  --memory-size 128 \
  --environment "Variables={CATALOG_SOURCE_TYPE=s3,CATALOG_S3_BUCKET=${BUCKET_NAME},CATALOG_S3_KEY=${CATALOG_KEY},PLAYBACK_TOKEN_PREFIX=persian-melody-test,DEFAULT_LOCALE=en-US,LOG_LEVEL=debug}" \
  --region "$AWS_REGION"
```

**Reusable one-command option:**

```bash
chmod +x scripts/update-lambda-function.sh
npm run deploy:update:function
```

This script requires the Step 2 environment variables and an existing `deployment.zip` from Step 7.

---

## Step 9: Add Alexa Trigger Permission

**What this does:** Grants the Alexa service permission to invoke this Lambda function. Without this, Alexa requests will be rejected with "Access Denied". This is a resource-based policy on the Lambda function itself.

```bash
aws lambda add-permission \
  --function-name "$FUNCTION_NAME" \
  --statement-id AlexaSkillInvoke \
  --action lambda:InvokeFunction \
  --principal alexa-appkit.amazon.com \
  --region "$AWS_REGION"
```

**Confirmation gate:** Agent must confirm permission was added. If "ResourceConflictException" (already exists) — that's OK, continue.

---

## Step 10: Create Test Event and Invoke Lambda

**What this does:** Creates a simulated Alexa request (a `PlaySongIntent` asking for "Sleep Time") and invokes the Lambda function directly to verify end-to-end wiring works — without needing an actual Alexa device.

```bash
# 10a. Create test event file
cat > test-event.json << 'EOF'
{
  "version": "1.0",
  "session": {
    "new": true,
    "sessionId": "amzn1.ask.session.test-001",
    "application": { "applicationId": "amzn1.ask.skill.test" },
    "user": { "userId": "amzn1.ask.account.TESTUSER" }
  },
  "context": {
    "System": {
      "application": { "applicationId": "amzn1.ask.skill.test" },
      "user": { "userId": "amzn1.ask.account.TESTUSER" }
    }
  },
  "request": {
    "type": "LaunchRequest",
    "requestId": "amzn1.ask.request.test-001",
    "timestamp": "2026-05-31T12:00:00Z",
    "locale": "en-US"
  }
}
EOF

# 10b. Invoke the function
aws lambda invoke \
  --function-name "$FUNCTION_NAME" \
  --payload file://test-event.json \
  --region "$AWS_REGION" \
  response.json

# 10c. Display the response
echo "=== Lambda Response ==="
cat response.json | python3 -m json.tool 2>/dev/null || cat response.json
```

**Confirmation gate:** Agent must check:

- Lambda returned status code 200
- Response JSON contains a valid Alexa response (look for `outputSpeech` or `response` key)
- No `errorMessage` in the output

**If there's an error:** Check CloudWatch logs:

```bash
aws logs tail "/aws/lambda/${FUNCTION_NAME}" --since 5m --region "$AWS_REGION"
```

---

## Step 11: Test PlaySongIntent

**What this does:** Sends a more specific test — a `PlaySongIntent` requesting the song "Sleep Time" — to verify the catalog lookup and audio playback response are working correctly.

```bash
# 11a. Create PlaySongIntent test event
cat > test-play-event.json << 'EOF'
{
  "version": "1.0",
  "session": {
    "new": true,
    "sessionId": "amzn1.ask.session.test-002",
    "application": { "applicationId": "amzn1.ask.skill.test" },
    "user": { "userId": "amzn1.ask.account.TESTUSER" }
  },
  "context": {
    "System": {
      "application": { "applicationId": "amzn1.ask.skill.test" },
      "user": { "userId": "amzn1.ask.account.TESTUSER" }
    }
  },
  "request": {
    "type": "IntentRequest",
    "requestId": "amzn1.ask.request.test-002",
    "timestamp": "2026-05-31T12:00:00Z",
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
EOF

# 11b. Invoke
aws lambda invoke \
  --function-name "$FUNCTION_NAME" \
  --payload file://test-play-event.json \
  --region "$AWS_REGION" \
  response-play.json

# 11c. Display response
echo "=== PlaySongIntent Response ==="
cat response-play.json | python3 -m json.tool 2>/dev/null || cat response-play.json
```

**Confirmation gate:** Agent must verify:

- Response contains an `AudioPlayer.Play` directive, OR
- Response contains speech output acknowledging the song request
- No unhandled errors

---

## Step 12: Get Lambda ARN for Alexa Console

**What this does:** Retrieves the Lambda function's ARN which must be entered into the Alexa Developer Console to connect the skill to this backend.

```bash
LAMBDA_ARN=$(aws lambda get-function \
  --function-name "$FUNCTION_NAME" \
  --query 'Configuration.FunctionArn' \
  --output text \
  --region "$AWS_REGION")

echo ""
echo "=============================================="
echo "  DEPLOYMENT COMPLETE"
echo "=============================================="
echo ""
echo "Lambda ARN (paste into Alexa Developer Console):"
echo "  $LAMBDA_ARN"
echo ""
echo "Next Steps:"
echo "  1. Go to https://developer.amazon.com/alexa/console"
echo "  2. Create or select your skill"
echo "  3. Go to Build > Endpoint"
echo "  4. Select 'AWS Lambda ARN'"
echo "  5. Paste the ARN above into 'Default Region'"
echo "  6. Save and Build the skill"
echo "  7. Test using the Alexa Simulator in the 'Test' tab"
echo "=============================================="
```

**Confirmation gate:** Agent must display the ARN and the next-steps instructions to the user.

---

## Teardown (When Testing is Complete)

**What this does:** Removes all test resources to stop incurring any costs. Run these commands when you're done testing.

> **WARNING:** This permanently deletes the Lambda function, S3 bucket contents, and IAM role. Only run when you are completely done.

```bash
# Delete Lambda function
aws lambda delete-function --function-name "$FUNCTION_NAME" --region "$AWS_REGION"

# Empty and delete S3 bucket
aws s3 rm "s3://${BUCKET_NAME}" --recursive
aws s3 rb "s3://${BUCKET_NAME}"

# Delete IAM inline policy
aws iam delete-role-policy --role-name "$ROLE_NAME" --policy-name S3CatalogReadTest

# Detach managed policies
aws iam detach-role-policy \
  --role-name "$ROLE_NAME" \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# Delete IAM role
aws iam delete-role --role-name "$ROLE_NAME"

# Clean local artifacts
rm -f deployment.zip catalog.json test-event.json test-play-event.json response.json response-play.json
rm -rf build/

echo "✓ All test resources deleted"
```

---

## Cost Estimate (Test Environment)

| Resource                                 | Cost                  |
| ---------------------------------------- | --------------------- |
| Lambda (128 MB, <1000 invocations/month) | **$0.00** (free tier) |
| S3 (< 1 KB catalog file)                 | **$0.00** (free tier) |
| CloudWatch Logs (minimal)                | **$0.00** (free tier) |
| **Total monthly cost**                   | **~$0.00**            |

---

## Troubleshooting Quick Reference

| Problem                    | Solution                                                          |
| -------------------------- | ----------------------------------------------------------------- |
| "Role not found" in Step 8 | Wait 15 seconds after Step 4 and retry                            |
| "Access Denied" on S3      | Verify inline policy in Step 4c uses correct bucket name          |
| Lambda timeout             | Check catalog.json is accessible; increase timeout if needed      |
| "Module not found"         | Re-run Step 7 ensuring `npm install --production` succeeds        |
| Empty response from Lambda | Check CloudWatch logs: `aws logs tail /aws/lambda/$FUNCTION_NAME` |

---

## Agent Execution Summary

| Step | Action                   | Destructive?                 | Requires Confirmation |
| ---- | ------------------------ | ---------------------------- | --------------------- |
| 0    | Verify prerequisites     | No                           | Yes                   |
| 1    | Install deps & test      | No                           | Yes                   |
| 2    | Set shell variables      | No                           | Yes                   |
| 3    | Create catalog.json      | No (local file)              | Yes                   |
| 4    | Create IAM role          | Yes (creates AWS resource)   | Yes                   |
| 5    | Create S3 bucket         | Yes (creates AWS resource)   | Yes                   |
| 6    | Upload catalog           | Yes (writes to S3)           | Yes                   |
| 7    | Build deployment zip     | No (local file)              | Yes                   |
| 8    | Create Lambda function   | Yes (creates AWS resource)   | Yes                   |
| 9    | Add Alexa permission     | Yes (modifies Lambda policy) | Yes                   |
| 10   | Test LaunchRequest       | No (read-only invoke)        | Yes                   |
| 11   | Test PlaySongIntent      | No (read-only invoke)        | Yes                   |
| 12   | Display ARN & next steps | No                           | Yes                   |
