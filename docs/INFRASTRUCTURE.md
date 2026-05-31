# Infrastructure Setup Guide

Complete guide for setting up AWS infrastructure for the Persian Rhymes Alexa Skill.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                   Alexa Skill Request                        │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌──────────────────────────────────────────────────────────────┐
│          AWS Lambda Function (persian-rhymes-skill)          │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │  Node.js Runtime (v18.x)                           │    │
│  │  - Handler: src/index.handler                      │    │
│  │  - Memory: 512 MB                                  │    │
│  │  - Timeout: 30 seconds                             │    │
│  └────────────────────────────────────────────────────┘    │
│                       │                                      │
│  ┌────────────────────┴─────────────────────────────┐      │
│  │  Catalog Provider                                │      │
│  │  ├─ HTTP: Fetch from remote endpoint             │      │
│  │  └─ S3: Read from bucket                         │      │
│  └────────────────────────────────────────────────────┘    │
└──────┬─────────────────────────────────────────────┬────────┘
       │                                             │
   [S3]                                         [HTTP/HTTPS]
   [Logs]                                        [External API]
       │                                             │
       ▼                                             ▼
┌────────────────────┐              ┌──────────────────────────┐
│   S3 Bucket        │              │  Catalog Endpoint        │
│ (catalog.json)     │              │ (CDN or Web Server)      │
└────────────────────┘              └──────────────────────────┘
```

## Prerequisites

- AWS Account with billing enabled
- AWS CLI v2 configured with credentials
- Sufficient IAM permissions (see below)
- Knowledge of AWS services: Lambda, S3, IAM, CloudWatch

## IAM Setup

### Create Execution Role

The Lambda function needs an IAM role with appropriate permissions.

#### Option 1: Using AWS CLI

```bash
# 1. Create role with trust policy
aws iam create-role \
  --role-name persian-rhymes-lambda-role \
  --assume-role-policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": {
          "Service": "lambda.amazonaws.com"
        },
        "Action": "sts:AssumeRole"
      }
    ]
  }'

# 2. Add basic Lambda execution policy (for CloudWatch Logs)
aws iam attach-role-policy \
  --role-name persian-rhymes-lambda-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

# 3. Add S3 read permission (if using S3 catalog source)
aws iam put-role-policy \
  --role-name persian-rhymes-lambda-role \
  --policy-name S3CatalogRead \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": [
          "s3:GetObject"
        ],
        "Resource": "arn:aws:s3:::MY_CATALOG_BUCKET/*"
      }
    ]
  }'

# 4. Verify role was created
aws iam get-role --role-name persian-rhymes-lambda-role
```

#### Option 2: Using Terraform

Create `infrastructure/iam.tf`:

```hcl
# Create Lambda execution role
resource "aws_iam_role" "lambda_role" {
  name = "persian-rhymes-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })
}

# Attach basic Lambda execution policy
resource "aws_iam_role_policy_attachment" "lambda_basic" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Attach S3 read policy for catalog
resource "aws_iam_role_policy" "s3_read" {
  name   = "S3CatalogRead"
  role   = aws_iam_role.lambda_role.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "s3:GetObject"
        ]
        Resource = "${aws_s3_bucket.catalog.arn}/*"
      }
    ]
  })
}

output "lambda_role_arn" {
  value = aws_iam_role.lambda_role.arn
}
```

#### Option 3: Using CloudFormation

Create `infrastructure/iam.yaml`:

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Resources:
  LambdaExecutionRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: persian-rhymes-lambda-role
      AssumeRolePolicyDocument:
        Version: "2012-10-17"
        Statement:
          - Effect: Allow
            Principal:
              Service: lambda.amazonaws.com
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
      Policies:
        - PolicyName: S3CatalogRead
          PolicyDocument:
            Version: "2012-10-17"
            Statement:
              - Effect: Allow
                Action:
                  - s3:GetObject
                Resource: !Sub "${CatalogBucket.Arn}/*"

Outputs:
  RoleArn:
    Value: !GetAtt LambdaExecutionRole.Arn
```

## S3 Catalog Bucket Setup

### Option 1: Using AWS CLI

```bash
# 1. Create bucket (bucket names are globally unique)
BUCKET_NAME="persian-rhymes-catalog-$(date +%s)"
aws s3 mb s3://$BUCKET_NAME --region us-east-1

# 2. Enable versioning for catalog rollback
aws s3api put-bucket-versioning \
  --bucket $BUCKET_NAME \
  --versioning-configuration Status=Enabled

# 3. Enable encryption
aws s3api put-bucket-encryption \
  --bucket $BUCKET_NAME \
  --server-side-encryption-configuration '{
    "Rules": [
      {
        "ApplyServerSideEncryptionByDefault": {
          "SSEAlgorithm": "AES256"
        }
      }
    ]
  }'

# 4. Block public access
aws s3api put-public-access-block \
  --bucket $BUCKET_NAME \
  --public-access-block-configuration \
    "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"

# 5. Upload catalog
aws s3 cp catalog.json s3://$BUCKET_NAME/catalog.json

# 6. Verify upload
aws s3 ls s3://$BUCKET_NAME/

echo "Bucket created: $BUCKET_NAME"
```

### Option 2: Using Terraform

Create `infrastructure/s3.tf`:

```hcl
# Create S3 bucket for catalog
resource "aws_s3_bucket" "catalog" {
  bucket = "persian-rhymes-catalog-${data.aws_caller_identity.current.account_id}"

  tags = {
    Name        = "Persian Rhymes Catalog"
    Environment = "production"
  }
}

# Enable versioning
resource "aws_s3_bucket_versioning" "catalog" {
  bucket = aws_s3_bucket.catalog.id

  versioning_configuration {
    status = "Enabled"
  }
}

# Enable encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "catalog" {
  bucket = aws_s3_bucket.catalog.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# Block public access
resource "aws_s3_bucket_public_access_block" "catalog" {
  bucket = aws_s3_bucket.catalog.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# Upload catalog
resource "aws_s3_object" "catalog" {
  bucket = aws_s3_bucket.catalog.id
  key    = "catalog.json"
  source = "${path.module}/../catalog.json"
  etag   = filemd5("${path.module}/../catalog.json")
}

data "aws_caller_identity" "current" {}

output "bucket_name" {
  value = aws_s3_bucket.catalog.id
}
```

### Option 3: Using CloudFormation

Create `infrastructure/s3.yaml`:

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Resources:
  CatalogBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub "persian-rhymes-catalog-${AWS::AccountId}"
      VersioningConfiguration:
        Status: Enabled
      BucketEncryption:
        ServerSideEncryptionConfiguration:
          - ServerSideEncryptionByDefault:
              SSEAlgorithm: AES256
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true

Outputs:
  BucketName:
    Value: !Ref CatalogBucket
```

## Lambda Function Setup

### Option 1: Using AWS CLI

```bash
# Get IAM role ARN
ROLE_ARN=$(aws iam get-role \
  --role-name persian-rhymes-lambda-role \
  --query 'Role.Arn' --output text)

# Create function
aws lambda create-function \
  --function-name persian-rhymes-skill \
  --runtime nodejs18.x \
  --handler src/index.handler \
  --role $ROLE_ARN \
  --timeout 30 \
  --memory-size 512 \
  --zip-file fileb://deployment.zip \
  --environment Variables='{
    CATALOG_SOURCE_TYPE=s3,
    CATALOG_S3_BUCKET=your-bucket-name,
    CATALOG_S3_KEY=catalog.json,
    PLAYBACK_TOKEN_PREFIX=persian-rhymes,
    DEFAULT_LOCALE=en-US,
    LOG_LEVEL=info
  }' \
  --layers arn:aws:lambda:us-east-1:580254703988:layer:LambdaInsightsExtension:21

echo "Function created: persian-rhymes-skill"
```

### Option 2: Using Terraform

Create `infrastructure/lambda.tf`:

```hcl
# Create Lambda function
resource "aws_lambda_function" "skill" {
  filename            = "deployment.zip"
  function_name       = "persian-rhymes-skill"
  role               = aws_iam_role.lambda_role.arn
  handler            = "src/index.handler"
  runtime            = "nodejs18.x"
  timeout            = 30
  memory_size        = 512
  source_code_hash   = filebase64sha256("deployment.zip")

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

  layers = [
    "arn:aws:lambda:${data.aws_region.current.name}:580254703988:layer:LambdaInsightsExtension:21"
  ]

  tags = {
    Name        = "Persian Rhymes Skill"
    Environment = "production"
  }
}

# Create CloudWatch Log Group
resource "aws_cloudwatch_log_group" "skill" {
  name              = "/aws/lambda/persian-rhymes-skill"
  retention_in_days = 14

  tags = {
    Name = "Persian Rhymes Skill Logs"
  }
}

data "aws_region" "current" {}

output "function_arn" {
  value = aws_lambda_function.skill.arn
}
```

### Option 3: Using CloudFormation

Create `infrastructure/lambda.yaml`:

```yaml
AWSTemplateFormatVersion: "2010-09-09"
Parameters:
  LambdaRoleArn:
    Type: String
    Description: ARN of Lambda execution role

Resources:
  SkillFunction:
    Type: AWS::Lambda::Function
    Properties:
      FunctionName: persian-rhymes-skill
      Runtime: nodejs18.x
      Handler: src/index.handler
      Role: !Ref LambdaRoleArn
      Timeout: 30
      MemorySize: 512
      Code:
        ZipFile: |
          # Upload via S3
      Environment:
        Variables:
          CATALOG_SOURCE_TYPE: s3
          CATALOG_S3_BUCKET: !Ref CatalogBucket
          CATALOG_S3_KEY: catalog.json
          PLAYBACK_TOKEN_PREFIX: persian-rhymes
          DEFAULT_LOCALE: en-US
          LOG_LEVEL: info

  LogGroup:
    Type: AWS::Logs::LogGroup
    Properties:
      LogGroupName: /aws/lambda/persian-rhymes-skill
      RetentionInDays: 14

Outputs:
  FunctionArn:
    Value: !GetAtt SkillFunction.Arn
```

## CloudWatch Monitoring

### Set Up Alarms

```bash
# Create alarm for Lambda errors
aws cloudwatch put-metric-alarm \
  --alarm-name persian-rhymes-skill-errors \
  --alarm-description "Alert on Lambda function errors" \
  --metric-name Errors \
  --namespace AWS/Lambda \
  --statistic Sum \
  --period 300 \
  --threshold 5 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=FunctionName,Value=persian-rhymes-skill \
  --evaluation-periods 1 \
  --alarm-actions arn:aws:sns:us-east-1:123456789012:alerts

# Create alarm for high duration
aws cloudwatch put-metric-alarm \
  --alarm-name persian-rhymes-skill-duration \
  --alarm-description "Alert when Lambda exceeds 15 seconds" \
  --metric-name Duration \
  --namespace AWS/Lambda \
  --statistic Average \
  --period 300 \
  --threshold 15000 \
  --comparison-operator GreaterThanThreshold \
  --dimensions Name=FunctionName,Value=persian-rhymes-skill \
  --evaluation-periods 2
```

### Create Dashboard

```bash
aws cloudwatch put-dashboard \
  --dashboard-name PersianRhymesSkill \
  --dashboard-body '{
    "widgets": [
      {
        "type": "metric",
        "properties": {
          "metrics": [
            ["AWS/Lambda", "Invocations", {"stat": "Sum"}],
            [".", "Errors", {"stat": "Sum"}],
            [".", "Duration", {"stat": "Average"}],
            [".", "ConcurrentExecutions", {"stat": "Maximum"}]
          ],
          "period": 300,
          "stat": "Average",
          "region": "us-east-1",
          "title": "Lambda Metrics"
        }
      }
    ]
  }'
```

## VPC Configuration (Optional)

If your catalog is in a private VPC:

```hcl
# Terraform example
resource "aws_lambda_function" "skill" {
  # ... other config ...

  vpc_config {
    subnet_ids         = [aws_subnet.private.id]
    security_group_ids = [aws_security_group.lambda.id]
  }
}

resource "aws_security_group" "lambda" {
  name        = "persian-rhymes-lambda-sg"
  description = "Security group for Lambda"
  vpc_id      = aws_vpc.main.id

  egress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_subnet" "private" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = "10.0.1.0/24"
  availability_zone = "us-east-1a"
}
```

## Secrets Management

### Store Sensitive Configuration in AWS Secrets Manager

```bash
# Create secret
aws secretsmanager create-secret \
  --name persian-rhymes/prod \
  --secret-string '{
    "CATALOG_HTTP_URL": "https://private-catalog.example.com/v1/songs.json",
    "API_KEY": "secret-api-key"
  }'

# Update Lambda to read secret
# (See secrets retrieval in Lambda handler)

# Retrieve secret
aws secretsmanager get-secret-value \
  --secret-id persian-rhymes/prod
```

Update IAM role to allow access:

```hcl
resource "aws_iam_role_policy" "secrets" {
  name   = "SecretsManagerRead"
  role   = aws_iam_role.lambda_role.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue"
        ]
        Resource = "arn:aws:secretsmanager:*:*:secret:persian-rhymes/*"
      }
    ]
  })
}
```

## Disaster Recovery

### Backup Catalog

```bash
# Create bucket for backups
aws s3 mb s3://persian-rhymes-backups

# Set up replication
aws s3api put-bucket-replication \
  --bucket persian-rhymes-catalog \
  --replication-configuration '{
    "Role": "arn:aws:iam::ACCOUNT:role/s3-replication",
    "Rules": [
      {
        "Status": "Enabled",
        "Priority": 1,
        "Destination": {
          "Bucket": "arn:aws:s3:::persian-rhymes-backups"
        }
      }
    ]
  }'

# Create backup schedule
aws events put-rule \
  --name daily-catalog-backup \
  --schedule-expression "cron(0 2 * * ? *)"
```

## Cost Optimization

### Reserved Capacity

```bash
# Reserve Lambda compute
aws lambda purchase-function-concurrency \
  --function-name persian-rhymes-skill \
  --requested-concurrent-executions 100
```

### S3 Lifecycle Policy

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket persian-rhymes-catalog \
  --lifecycle-configuration '{
    "Rules": [
      {
        "Id": "DeleteOldVersions",
        "Status": "Enabled",
        "NoncurrentVersionExpiration": {
          "NoncurrentDays": 30
        }
      }
    ]
  }'
```

## Verification Checklist

- [ ] IAM role created with correct permissions
- [ ] S3 bucket created and encrypted
- [ ] Catalog uploaded to S3
- [ ] Lambda function created
- [ ] Environment variables configured
- [ ] CloudWatch Log Group exists
- [ ] IAM role attached to Lambda
- [ ] Alarms configured
- [ ] Test event succeeds
- [ ] Alexa Developer Console configured with Lambda ARN

## Troubleshooting

### Lambda Can't Access S3

```bash
# 1. Verify IAM role has permission
aws iam get-role-policy \
  --role-name persian-rhymes-lambda-role \
  --policy-name S3CatalogRead

# 2. Check bucket policy
aws s3api get-bucket-policy \
  --bucket your-bucket-name

# 3. Test S3 access from Lambda
aws lambda invoke \
  --function-name persian-rhymes-skill \
  --payload file://test-s3.json \
  response.json
```

### Permission Denied

```bash
# Check assumed role
aws sts assume-role \
  --role-arn arn:aws:iam::ACCOUNT:role/persian-rhymes-lambda-role \
  --role-session-name test

# Verify trust relationship
aws iam get-role \
  --role-name persian-rhymes-lambda-role
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) and [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for additional help.
