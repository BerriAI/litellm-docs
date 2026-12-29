---
title: "Fix OpenAI 429 RateLimitError and insufficient_quota"
description: "Diagnose and fix OpenAI HTTP 429 RateLimitError (RPM/TPM limits and insufficient_quota) in LiteLLM using multi-key load balancing, cooldowns, and Azure or Anthropic fallbacks."
sidebar_label: "429 RateLimitError"
slug: /errors/openai/rate-limit-error
keywords:
  [
    openai 429 ratelimiterror,
    openai insufficient_quota,
    openai rate limit exceeded,
    litellm openai fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `429 RateLimitError` and `insufficient_quota`

OpenAI returns HTTP `429` for two distinct conditions: transient rate-limit throttling when your organization hits its requests-per-minute (RPM) or tokens-per-minute (TPM) cap, and billing exhaustion (`insufficient_quota`) when your prepaid balance or monthly spend limit has been reached.

## Error payload

```json
{
  "error": {
    "message": "litellm.RateLimitError: RateLimitError: OpenAIException - Rate limit reached for {{openai_small}} in organization org-example on requests per min (RPM): Limit 500, Used 500.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## How LiteLLM maps it

LiteLLM maps OpenAI `429` responses to `litellm.RateLimitError` (inheriting from `openai.RateLimitError`) with `llm_provider="openai"` and `status_code=429`.

To verify whether a `429` came from OpenAI or from the LiteLLM AI Gateway's own virtual-key limiter, check the response headers and `error.message`. A response whose message contains `OpenAIException` and carries no `rate_limited_by` header came from OpenAI; one with `rate_limited_by`, `rate_limit_type`, and `retry-after` came from LiteLLM's rate limiter. In the Python SDK, check `e.category == RateLimitErrorCategory.VENDOR_RATE_LIMIT` versus `LITELLM_RATE_LIMIT`. See [Which 429 is this?](/docs/proxy/error_reference#which-429-is-this).

## Fix: load balance across deployments and fall back across providers

When a model group contains multiple deployments (for example, OpenAI plus Azure OpenAI, or multiple OpenAI organization keys), the LiteLLM Router automatically puts a `429`-throttled deployment into cooldown and sends traffic to healthy siblings. Adding a `fallbacks` target handles `insufficient_quota` or total exhaustion across the primary group.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      rpm: 500
      tpm: 200000
  - model_name: openai-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
      rpm: 500
  - model_name: claude-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: usage-based-routing-v2
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - openai-prod:
        - claude-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router
from litellm.exceptions import RateLimitErrorCategory

router = Router(
    model_list=[
        {
            "model_name": "openai-prod",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
                "rpm": 500,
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
    fallbacks=[{"openai-prod": ["claude-fallback"]}],
)

try:
    response = router.completion(
        model="openai-prod",
        messages=[{"role": "user", "content": "Draft a changelog entry."}],
    )
except litellm.RateLimitError as e:
    if e.category == RateLimitErrorCategory.VENDOR_RATE_LIMIT:
        print(f"Upstream OpenAI rate limit or quota error: {e.message}")
    else:
        print(f"LiteLLM rate limit ({e.rate_limit_type}): {e.message}")
```

</TabItem>
</Tabs>

If `error.message` contains `You exceeded your current quota`, retries will continue failing until you add billing credits or raise your organization's monthly budget in the OpenAI dashboard; rely on `fallbacks` to another provider so production requests keep succeeding in the meantime.

## Related guides

- [OpenAI provider documentation](/docs/providers/openai)
- [Error Reference: Which 429 is this?](/docs/proxy/error_reference#which-429-is-this)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
