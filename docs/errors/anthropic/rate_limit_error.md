---
title: "Fix Anthropic 429 rate_limit_error with Retries and Failover"
description: "Resolve Anthropic HTTP 429 rate_limit_error (RPM, ITPM, and OTPM limits) in LiteLLM using multi-key load balancing, cooldowns, and cross-provider Claude fallbacks."
sidebar_label: "429 rate_limit_error"
slug: /errors/anthropic/rate-limit-error
keywords:
  [
    anthropic 429 rate_limit_error,
    claude api rate limit,
    anthropic itpm otpm limit,
    litellm anthropic fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `429 rate_limit_error`

Anthropic returns HTTP `429` with `rate_limit_error` when your organization exceeds its requests-per-minute (RPM), input-tokens-per-minute (ITPM), or output-tokens-per-minute (OTPM) tier limit. Large agent loops and long-context coding sessions most often trip ITPM limits first, even when RPM is low.

## Error payload

```json
{
  "error": {
    "message": "litellm.RateLimitError: AnthropicException - {\"type\":\"error\",\"error\":{\"type\":\"rate_limit_error\",\"message\":\"This request would exceed your organization's rate limit of 40,000 input tokens per minute.\"}}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Anthropic `429` responses to `litellm.RateLimitError` (inheriting from `openai.RateLimitError`) with `llm_provider="anthropic"` and `status_code=429`.

On `/v1/messages` and `/claude_code_gateway` routes, a gateway-side rate limit has `error.message` starting with `Rate limit exceeded for`, whereas an upstream Anthropic `429` names `AnthropicException` in `error.message` (or carries Anthropic's `request-id` response header on `/anthropic/` pass-through routes). See [Errors on the Anthropic Messages routes](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes).

## Fix: distribute across keys or spill over to Bedrock / Vertex AI

Load-balance across multiple Anthropic organization keys under the same `model_name` (keys within the same Anthropic organization share one RPM/ITPM/OTPM ceiling), or configure an automatic fallback to Claude on AWS Bedrock or Vertex AI. Note that monthly tier spend caps also return HTTP `429` `rate_limit_error` (`enforced_spend_limit_reached`, with no `retry-after` header); retries on the same organization fail until the cap is raised, so cross-provider `fallbacks` are required. Enabling Anthropic prompt caching also reduces effective ITPM consumption because cached input tokens do not count toward Anthropic's standard ITPM cap on supported tiers.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      tpm: 40000
      rpm: 50
  - model_name: claude-vertex-backup
    litellm_params:
      model: vertex_ai/{{anthropic}}
      vertex_project: my-gcp-project
      vertex_location: us-east5

router_settings:
  routing_strategy: usage-based-routing-v2
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-vertex-backup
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
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
                "tpm": 40000,
                "rpm": 50,
            },
        },
        {
            "model_name": "claude-vertex-backup",
            "litellm_params": {
                "model": "vertex_ai/{{anthropic}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-east5",
            },
        },
    ],
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"claude-prod": ["claude-vertex-backup"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Refactor this module."}],
    )
except litellm.RateLimitError as e:
    print(f"Anthropic and Vertex AI Claude fallback both rate-limited: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Anthropic 529 overloaded_error](/docs/errors/anthropic/overloaded-error)
- [Anthropic provider documentation](/docs/providers/anthropic)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
