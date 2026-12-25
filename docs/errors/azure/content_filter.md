---
title: "Fix Azure OpenAI Content Filter Error (ResponsibleAIPolicyViolation)"
description: "Handle Azure OpenAI 400 content_filter and ResponsibleAIPolicyViolation errors in LiteLLM, inspect innererror filter details, and configure content_policy_fallbacks."
sidebar_label: "Content Filter (400)"
slug: /errors/azure/content-filter
keywords:
  [
    azure openai content_filter,
    ResponsibleAIPolicyViolation,
    azure content policy violation,
    litellm ContentPolicyViolationError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI Content Filter Error (`ResponsibleAIPolicyViolation`)

Azure OpenAI returns HTTP `400` with `code: "content_filter"` and `innererror.code: "ResponsibleAIPolicyViolation"` (or `ContentFiltered`) when a prompt or generated completion triggers an Azure AI Foundry content filter policy (hate, violence, sexual, self-harm, or jailbreak detection).

## Error payload

LiteLLM preserves Azure's structured `innererror` filter breakdown inside `error.provider_specific_fields`:

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: AzureException - The response was filtered due to the prompt triggering Azure OpenAI's content management policy.",
    "type": "invalid_request_error",
    "param": null,
    "code": "content_filter",
    "provider_specific_fields": {
      "innererror": {
        "code": "ResponsibleAIPolicyViolation",
        "content_filter_result": {
          "hate": { "filtered": true, "severity": "high" },
          "jailbreak": { "filtered": false, "detected": false },
          "self_harm": { "filtered": false, "severity": "safe" },
          "sexual": { "filtered": false, "severity": "safe" },
          "violence": { "filtered": false, "severity": "safe" }
        }
      }
    }
  }
}
```

## How LiteLLM maps it

LiteLLM normalizes Azure's structured error codes (`content_filter`, `content_policy_violation`, and inner codes `ResponsibleAIPolicyViolation` / `ContentFiltered`) as well as Azure safety-system error phrases (`content_filter_policy` and filter messages) into `litellm.ContentPolicyViolationError` (HTTP `400`, subclass of `litellm.BadRequestError`). It populates `e.provider_specific_fields` with `inner_error`, legacy `innererror`, and `azure_error`.

<SinceVersion v="1.117.0" /> An image generation or image edit call on an `azure/` deployment that Azure rejects with a `400` and `code: "moderation_blocked"` also raises `litellm.ContentPolicyViolationError`, so `content_policy_fallbacks` applies to blocked image prompts. Earlier versions raised `litellm.BadRequestError`.

## Fix: inspect `provider_specific_fields` or configure `content_policy_fallbacks`

Inspect `e.provider_specific_fields["innererror"]["content_filter_result"]` to log which category tripped the filter. If Azure's default filter produces false positives on domain-specific prompts (such as medical, legal, or security analysis), adjust your custom content filter in Azure AI Foundry or route `ContentPolicyViolationError` to a secondary deployment via `content_policy_fallbacks`.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
  - model_name: openai-fallback
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  content_policy_fallbacks:
    - azure-prod:
        - openai-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm
from litellm.exceptions import ContentPolicyViolationError

try:
    response = litellm.completion(
        model="azure/{{openai_large}}",
        api_base="https://your-resource.openai.azure.com/",
        api_key=os.environ["AZURE_API_KEY"],
        api_version="2024-10-21",
        messages=[{"role": "user", "content": "Analyze this incident report."}],
    )
except ContentPolicyViolationError as e:
    fields = e.provider_specific_fields or {}
    inner = fields.get("inner_error") or fields.get("innererror") or {}
    filter_result = inner.get("content_filter_result") or {}
    print(f"Azure filter code: {inner.get('code')}, results: {filter_result}")
```

</TabItem>
</Tabs>

## Related guides

- [Exception Mapping: Azure Content Policy Inner Error](/docs/exception_mapping#accessing-provider-specific-error-details)
- [Azure OpenAI provider documentation](/docs/providers/azure/)
- [Fallbacks: Content Policy Fallbacks](/docs/proxy/reliability)
