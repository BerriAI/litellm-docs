---
title: "Fix Anthropic 401 authentication_error & 403 permission_error"
description: "Resolve Anthropic HTTP 401 authentication_error and 403 permission_error in LiteLLM by checking x-api-key credentials, workspace permissions, and gateway virtual keys."
sidebar_label: "401 & 403 Auth Errors"
slug: /errors/anthropic/authentication-error
keywords:
  [
    anthropic 401 authentication_error,
    anthropic 403 permission_error,
    anthropic invalid x-api-key,
    litellm anthropic auth error,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `401 authentication_error` and `403 permission_error`

Anthropic returns HTTP `401` (`authentication_error`) when the `x-api-key` credential is missing, revoked, or malformed, and HTTP `403` (`permission_error`) when the key is valid but lacks permission to call the requested model or workspace resource.

## Error payload

```json
{
  "error": {
    "message": "litellm.AuthenticationError: AnthropicException - {\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"invalid x-api-key\"}}",
    "type": "authentication_error",
    "param": null,
    "code": "401"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Anthropic `401` (and messages containing `Invalid API Key`) to `litellm.AuthenticationError` and Anthropic `403` to `litellm.PermissionDeniedError`. Neither is retried on the same deployment.

If you are calling the LiteLLM AI Gateway on `/v1/messages` or `/claude_code_gateway/v1/messages`, confirm whether the error came from Anthropic or the gateway: a gateway auth rejection includes `litellm_error_type` (such as `token_not_found_in_db`, `expired_key`, or `key_model_access_denied`), whereas an upstream Anthropic rejection names `AnthropicException` in `error.message`. See [Errors on the Anthropic Messages routes](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes).

## Fix: validate `ANTHROPIC_API_KEY` and configure a backup deployment

Reference `os.environ/ANTHROPIC_API_KEY` in `config.yaml`, verify that the key is active in the Anthropic Console with access to the target workspace, and optionally add a Bedrock or Vertex AI fallback so credential rotation issues do not interrupt callers.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-bedrock-backup
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1

router_settings:
  fallbacks:
    - claude-prod:
        - claude-bedrock-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="anthropic/{{anthropic}}",
        api_key=os.environ["ANTHROPIC_API_KEY"].strip(),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Anthropic rejected the API key: {e.message}")
except litellm.PermissionDeniedError as e:
    print(f"API key lacks permission for this model or workspace: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Diagnosing Errors: Provider vs Gateway](/docs/proxy/error_diagnosis)
- [Anthropic provider documentation](/docs/providers/anthropic)
- [Error Reference: Anthropic Messages routes](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)
