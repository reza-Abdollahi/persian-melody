#!/usr/bin/env bash

set -euo pipefail

# Required deployment context variables.
: "${AWS_REGION:?AWS_REGION is required}"
: "${FUNCTION_NAME:?FUNCTION_NAME is required}"
: "${ROLE_NAME:?ROLE_NAME is required}"
: "${CATALOG_KEY:?CATALOG_KEY is required}"

if [[ ! -f deployment.zip ]]; then
  echo "deployment.zip not found. Run 'npm run package' first."
  exit 1
fi

ROLE_ARN=$(aws iam get-role --role-name "$ROLE_NAME" --query 'Role.Arn' --output text)

echo "Updating Lambda code for $FUNCTION_NAME in $AWS_REGION ..."
aws lambda update-function-code \
  --function-name "$FUNCTION_NAME" \
  --zip-file fileb://deployment.zip \
  --region "$AWS_REGION" \
  --query '{FunctionName:FunctionName,LastModified:LastModified,Version:Version}'

echo "Waiting for function update to finish"
aws lambda wait function-updated \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION"

echo "Updating Lambda configuration for $FUNCTION_NAME ..."
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --runtime nodejs22.x \
  --handler src/index.handler \
  --role "$ROLE_ARN" \
  --timeout 10 \
  --memory-size 128 \
  --environment "Variables={CATALOG_SOURCE_TYPE=s3,CATALOG_S3_BUCKET=${BUCKET_NAME:-persian-melody-catalog-test-$(aws sts get-caller-identity --query Account --output text)},CATALOG_S3_KEY=${CATALOG_KEY},PLAYBACK_TOKEN_PREFIX=persian-melody-test,DEFAULT_LOCALE=en-US,LOG_LEVEL=debug}" \
  --region "$AWS_REGION" \
  --query '{FunctionName:FunctionName,Runtime:Runtime,Handler:Handler,Timeout:Timeout,MemorySize:MemorySize,LastModified:LastModified}'

echo "Waiting for function update to finish"
aws lambda wait function-updated \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION"

echo "Lambda function update completed successfully."
