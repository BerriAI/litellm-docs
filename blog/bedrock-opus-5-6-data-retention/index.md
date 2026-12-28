---
slug: bedrock-opus-5-6-data-retention
title: "How to fix the Bedrock data retention error for Claude Opus 5.6"
date: 2026-12-23T18:00:00
authors:
  - krrish
description: "Claude Opus 5.6 on Amazon Bedrock returns a 400 until you set your AWS data retention mode to aws_review. Here is the command and what it means for your data."
tags: [bedrock, anthropic, claude, opus 5.6, troubleshooting]
hide_table_of_contents: false
---

If Claude Opus 5.6 on Amazon Bedrock returns the error below, set your AWS account's data retention mode to `aws_review` in the region LiteLLM calls. AWS requires this before it serves the model, so you don't need to change your LiteLLM config or upgrade.

```text
API Error: 400 litellm.BadRequestError: BedrockException - {"message":"data retention mode 'default' is not available for this model"}
```

This setting allows AWS to keep your Opus 5.6 prompts and responses for up to 30 days, so check that your organization permits that first.

{/* truncate */}

## Set the retention mode

Run this with AWS credentials that have the `bedrock:PutAccountDataRetention` permission. Replace `us-east-1` with the region LiteLLM calls:

```bash
aws bedrock put-account-data-retention --mode aws_review --region us-east-1
```

To check the current mode, which needs `bedrock:GetAccountDataRetention`:

```bash
aws bedrock get-account-data-retention --region us-east-1
```

If the AWS CLI says `put-account-data-retention` is an invalid choice, your CLI version predates the command and needs an update.

Then send a request through LiteLLM, using the model name from your config:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-opus-5-6",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

## Set it in every region you use

The mode applies only in the region where you set it. If you load balance Opus 5.6 across regions, run the command once for each `aws_region_name` in your config. In this example, both `us-east-1` and `us-west-2` need it:

```yaml
model_list:
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/us.anthropic.claude-opus-5-6
      aws_region_name: us-east-1
  - model_name: claude-opus-5-6
    litellm_params:
      model: bedrock/us.anthropic.claude-opus-5-6
      aws_region_name: us-west-2
```

If you set only one of them, requests that LiteLLM routes to the other region still fail. The same goes for deployments that use different AWS accounts: each account needs its own setting.

A Bedrock project can also have its own mode, which takes precedence over the account's. If the error continues after you set the account mode, check whether your requests run in a project with a different one.

## Why Bedrock returns this error

Each Bedrock model declares which retention modes it accepts. Opus 5.6 accepts `aws_review` and an older mode, `provider_data_share`. An account that has never chosen a mode falls back to `default`, which Opus 5.6 rejects.

LiteLLM passes the Bedrock error through as a `BadRequestError`. Depending on which Bedrock API the request uses, the message may start with `The model returned the following errors:`. The cause and the fix are the same.

AWS lists the same requirement for Claude Fable 5, 5.1 and 5.2. Claude Sonnet 5.6 doesn't need the setting.

## What `aws_review` means for your data

AWS retains all Opus 5.6 inputs and outputs for up to 30 days to detect abuse, and people at AWS may review traffic that its classifiers flag. The content stays within AWS and is not shared with Anthropic, [according to AWS](https://docs.aws.amazon.com/bedrock/latest/userguide/data-retention.html).

The account setting doesn't make AWS retain data for models that work without retention, such as Claude Opus 4.8.

If your account already uses `provider_data_share`, Opus 5.6 works without a change. AWS now treats that mode as legacy and recommends `aws_review`.

## If you need zero data retention

Ask your AWS account manager whether your account is eligible for zero data retention on Opus 5.6. AWS approves this per account and per model. Once approved, you can use Opus 5.6 with the mode set to `none` or `default`.

Until then, keep the current mode and route to a model that doesn't require retention. For pricing and setup on Opus 5.6, see our [Claude Opus 5.6 and Sonnet 5.6 post](/blog/claude-opus-sonnet-5-6) and the [Bedrock provider docs](/docs/providers/bedrock).
