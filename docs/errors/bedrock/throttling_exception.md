---
title: "Fix AWS Bedrock ThrottlingException (429) with Automatic Fallbacks"
description: "Handle AWS Bedrock ThrottlingException (HTTP 429) in LiteLLM using cross-region load balancing, automatic deployment cooldowns, retries, and cross-provider fallbacks."
sidebar_label: "ThrottlingException (429)"
slug: /errors/bedrock/throttling-exception
keywords:
  [
    aws bedrock throttlingexception,
    bedrock 429 error,
    bedrock too many requests,
    bedrock automatic fallback,
    litellm bedrock rate limit,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ThrottlingException` (429)

AWS Bedrock returns `ThrottlingException` (HTTP `429`) when your account exceeds its on-demand tokens-per-minute (TPM) or requests-per-minute (RPM) quota in a region, or when Bedrock's regional capacity pool is saturated.

## Error payload

When Bedrock throttles a call through the LiteLLM AI Gateway, the response names `BedrockException` in `error.message` and returns HTTP `429`:

```json
{
  "error": {
    "message": "litellm.RateLimitError: BedrockException: Rate Limit Error - {\"message\":\"Too many requests, please wait before trying again.\"}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## How LiteLLM maps it

LiteLLM matches `ThrottlingException` and `throttlingException` from Bedrock and raises `litellm.RateLimitError` (which inherits from `openai.RateLimitError`) with `llm_provider="bedrock"` and `status_code=429`.

On a model group with more than one deployment, the LiteLLM Router automatically places a deployment into cooldown when it receives a `429` and routes subsequent requests to the remaining healthy deployments. On the OpenAI-shaped proxy routes, a Bedrock `429` carries `BedrockException` in `error.message` and no gateway `rate_limited_by` header; a `429` with `retry-after` and `rate_limited_by` headers came from a LiteLLM virtual-key or team rate limit instead. See [Which 429 is this?](/docs/proxy/error_reference#which-429-is-this).

## Fix: cross-region load balancing and automatic fallbacks

The most reliable way to absorb Bedrock `ThrottlingException` spikes is to pool multiple AWS regions under the same `model_name`, let the router cool down throttled regions automatically, and configure a cross-provider fallback (such as Anthropic or Vertex AI) if every Bedrock region is saturated.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
  - model_name: claude-prod
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-west-2
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY
  - model_name: claude-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "claude-prod",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
            },
        },
        {
            "model_name": "claude-prod",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-west-2",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
            },
        },
        {
            "model_name": "claude-fallback",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"claude-prod": ["claude-fallback"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Summarize our Q4 metrics."}],
    )
except litellm.RateLimitError as e:
    print(f"All Bedrock regions and fallbacks throttled: {e.message}")
```

</TabItem>
</Tabs>

## Additional AWS-side checks

If you are using a single-region model ID (such as `bedrock/anthropic.<model-id>`), switching to a Bedrock cross-region inference profile prefix (`us.` or `eu.`) lets AWS route burst traffic across multiple regions within your AWS account before returning `ThrottlingException`. For sustained high-throughput workloads, request a Service Quotas increase in the AWS console or provision Bedrock Provisioned Throughput and configure it with `order: 1` ahead of an on-demand `order: 2` spillover deployment.

## Related guides

- [AWS Bedrock provider documentation](/docs/providers/bedrock)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
- [Error Reference: Which 429 is this?](/docs/proxy/error_reference#which-429-is-this)
