---
title: "Fix Vertex AI 429 RESOURCE_EXHAUSTED with Multi-Region Failover"
description: "Handle Google Vertex AI and Gemini HTTP 429 RESOURCE_EXHAUSTED errors in LiteLLM using multi-region Vertex routing, automatic cooldowns, and cross-provider fallbacks."
sidebar_label: "429 RESOURCE_EXHAUSTED"
slug: /errors/vertex-ai/resource-exhausted
keywords:
  [
    vertex ai 429 resource_exhausted,
    gemini quota exceeded 429,
    vertex ai dynamic shared quota,
    litellm vertex ai fallback,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `429 RESOURCE_EXHAUSTED`

Google Vertex AI returns HTTP `429` (`RESOURCE_EXHAUSTED`) when your project exceeds its per-region quota or when Vertex AI's Dynamic Shared Quota (DSQ) pool in a single region is temporarily out of capacity.

## Error payload

```json
{
  "error": {
    "message": "litellm.RateLimitError: litellm.RateLimitError: vertex_aiException - {\"error\":{\"code\":429,\"message\":\"Resource exhausted. Please try again later.\",\"status\":\"RESOURCE_EXHAUSTED\"}}",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## How LiteLLM maps it

LiteLLM matches `429 Quota exceeded`, `Quota exceeded for`, `Resource exhausted`, `Unable to submit request because the service is temporarily out of capacity`, and upstream 5xx envelopes wrapping `"code": 429` from Vertex AI, raising `litellm.RateLimitError` (`status_code=429`, `llm_provider="vertex_ai"`). On model groups with multiple deployments, the LiteLLM Router automatically cools down the throttled region and routes subsequent calls to healthy deployments.

## Fix: pool multiple GCP regions (or `global`) and add a fallback

Configure multiple Vertex AI regions under the same `model_name` (or use `vertex_location: global` for Gemini models that support the global endpoint), and add a fallback to another provider or Gemini tier if every Vertex region is saturated.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: europe-west4
  - model_name: gemini-fallback
    litellm_params:
      model: gemini/{{gemini_pro}}
      api_key: os.environ/GEMINI_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  cooldown_time: 30
  fallbacks:
    - gemini-prod:
        - gemini-fallback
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
            "model_name": "gemini-prod",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
        {
            "model_name": "gemini-prod",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "europe-west4",
            },
        },
        {
            "model_name": "gemini-fallback",
            "litellm_params": {
                "model": "gemini/{{gemini_pro}}",
                "api_key": os.environ["GEMINI_API_KEY"],
            },
        },
    ],
    num_retries=2,
    cooldown_time=30,
    fallbacks=[{"gemini-prod": ["gemini-fallback"]}],
)

try:
    response = router.completion(
        model="gemini-prod",
        messages=[{"role": "user", "content": "Summarize this architecture doc."}],
    )
except litellm.RateLimitError as e:
    print(f"All Vertex AI regions and fallbacks throttled: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Vertex AI provider documentation](/docs/providers/vertex)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
- [Error Reference: Which 429 is this?](/docs/proxy/error_reference#which-429-is-this)
