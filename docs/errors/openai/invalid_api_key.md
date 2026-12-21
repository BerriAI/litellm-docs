---
title: "Fix OpenAI 401 invalid_api_key (AuthenticationError)"
description: "Resolve OpenAI 401 invalid_api_key and LiteLLM AuthenticationError by distinguishing upstream OpenAI key failures from LiteLLM Gateway virtual key errors."
sidebar_label: "401 invalid_api_key"
slug: /errors/openai/invalid-api-key
keywords:
  [
    openai 401 invalid_api_key,
    openai incorrect api key provided,
    litellm authenticationerror,
    litellm openai 401,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `401 invalid_api_key` (`AuthenticationError`)

HTTP `401` on an OpenAI call through LiteLLM means either the upstream `OPENAI_API_KEY` configured on the deployment was rejected by OpenAI (revoked, mistyped, or missing organization/project permissions) or the client sent an invalid LiteLLM virtual key to the gateway.

## Error payload

An upstream OpenAI key rejection names `OpenAIException` in `error.message`:

```json
{
  "error": {
    "message": "litellm.AuthenticationError: OpenAIException - Incorrect API key provided: sk-your-key. You can find your API key at https://platform.openai.com/account/api-keys.",
    "type": "invalid_request_error",
    "param": null,
    "code": "invalid_api_key"
  }
}
```

If `error.message` does not contain `OpenAIException` and `error.type` is `token_not_found_in_db`, `expired_key`, or `auth_error`, the LiteLLM AI Gateway rejected your client's virtual key before contacting OpenAI. See [Diagnosing Errors](/docs/proxy/error_diagnosis).

## How LiteLLM maps it

LiteLLM maps upstream OpenAI `401` errors to `litellm.AuthenticationError` (inheriting from `openai.AuthenticationError`) with `llm_provider="openai"` and `status_code=401`. LiteLLM does not retry `401` on the same deployment, because repeating the call with the same credential will fail again.

## Fix: reference environment variables cleanly and avoid stale keys

Store provider credentials in environment variables (`os.environ/OPENAI_API_KEY`) rather than hardcoding literals in `config.yaml`, and verify that no trailing whitespace or newline was injected when mounting secrets in Kubernetes or Docker. If you run multiple OpenAI projects or organizations, you can also configure a backup deployment so a revoked key does not take down the model group.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      organization: os.environ/OPENAI_ORG_ID
  - model_name: openai-backup
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"

router_settings:
  fallbacks:
    - openai-prod:
        - openai-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="openai/{{openai_large}}",
        api_key=os.environ["OPENAI_API_KEY"].strip(),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"OpenAI rejected the API key: {e.message}")
```

</TabItem>
</Tabs>

When rotating `OPENAI_API_KEY` on a running gateway, update the environment variable or secret manager entry and reload the deployment (or update the model credential via `/model/update` if models are stored in the database).

## Related guides

- [Diagnosing Errors: Provider vs Gateway](/docs/proxy/error_diagnosis)
- [OpenAI provider documentation](/docs/providers/openai)
- [Error Reference: Gateway error types](/docs/proxy/error_reference#gateway-error-types)
