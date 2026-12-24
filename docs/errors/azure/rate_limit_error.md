---
title: "Fix Azure OpenAI 429 RateLimitError with PTU Spillover & Multi-Region Routing"
description: "Handle Azure OpenAI HTTP 429 RateLimitError in LiteLLM using priority-ordered PTU-to-PayGo spillover, multi-region load balancing, and automatic cooldowns."
sidebar_label: "429 RateLimitError"
slug: /errors/azure/rate-limit-error
keywords:
  [
    azure openai 429 rate limit,
    azure ptu spillover,
    litellm azure load balancing,
    azure openai throttling,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `429 RateLimitError`

Azure OpenAI returns HTTP `429` when a deployment exceeds its assigned tokens-per-minute (TPM) or requests-per-minute (RPM) quota, or when a Provisioned Throughput Unit (PTU) deployment reaches 100% utilization.

## Error payload

```json
{
  "error": {
    "message": "litellm.RateLimitError: AzureException - Requests to the ChatCompletions_Create Operation under Azure OpenAI API have exceeded token rate limit of your current OpenAI S0 pricing tier.",
    "type": "throttling_error",
    "param": null,
    "code": "429"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Azure OpenAI `429` responses to `litellm.RateLimitError` (`status_code=429`, `llm_provider="azure"`). On multi-deployment model groups, the LiteLLM Router automatically cools down the throttled deployment and routes subsequent requests to healthy deployments in the same group or the next priority `order`.

## Fix: PTU-to-PayGo priority spillover and multi-region pooling

Use `order: 1` on your Provisioned Throughput (PTU) deployment and `order: 2` on Pay-as-you-Go (PayGo) deployments in other Azure regions so LiteLLM maximizes your prepaid PTU capacity first and spills overflow traffic to PayGo automatically when Azure returns `429`.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-ptu-eastus.openai.azure.com/
      api_key: os.environ/AZURE_PTU_API_KEY
      api_version: "2024-10-21"
      order: 1
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-paygo-westus.openai.azure.com/
      api_key: os.environ/AZURE_PAYGO_API_KEY
      api_version: "2024-10-21"
      order: 2

router_settings:
  enable_pre_call_checks: true
  num_retries: 2
  cooldown_time: 30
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
            "model_name": "azure-prod",
            "litellm_params": {
                "model": "azure/{{openai_large}}",
                "api_base": "https://your-ptu-eastus.openai.azure.com/",
                "api_key": os.environ["AZURE_PTU_API_KEY"],
                "api_version": "2024-10-21",
                "order": 1,
            },
        },
        {
            "model_name": "azure-prod",
            "litellm_params": {
                "model": "azure/{{openai_large}}",
                "api_base": "https://your-paygo-westus.openai.azure.com/",
                "api_key": os.environ["AZURE_PAYGO_API_KEY"],
                "api_version": "2024-10-21",
                "order": 2,
            },
        },
    ],
    enable_pre_call_checks=True,
    num_retries=2,
    cooldown_time=30,
)

try:
    response = router.completion(
        model="azure-prod",
        messages=[{"role": "user", "content": "Generate a quarterly summary."}],
    )
except litellm.RateLimitError as e:
    print(f"Both PTU and PayGo Azure deployments were throttled: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Azure OpenAI provider documentation](/docs/providers/azure/)
- [Load Balancing and Priority Ordering](/docs/proxy/load_balancing)
- [Error Reference: Which 429 is this?](/docs/proxy/error_reference#which-429-is-this)
