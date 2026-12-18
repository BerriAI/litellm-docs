---
title: "Fix Vertex AI 400 INVALID_ARGUMENT Error"
description: "Resolve Google Vertex AI and Gemini HTTP 400 INVALID_ARGUMENT errors in LiteLLM, including payload size limits, tool schema validation, and unsupported OpenAI parameters."
sidebar_label: "400 INVALID_ARGUMENT"
slug: /errors/vertex-ai/invalid-argument
keywords:
  [
    vertex ai 400 invalid_argument,
    gemini invalid_argument error,
    vertex ai request payload size exceeds,
    litellm vertex ai drop_params,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `400 INVALID_ARGUMENT`

Google Vertex AI returns HTTP `400` (`INVALID_ARGUMENT`) when a request exceeds the payload or token limit, sends an OpenAI parameter that Gemini does not support, includes a JSON Schema keyword in function-calling tool definitions that Vertex AI rejects (such as `additionalProperties` or unsupported `$ref` constructs), or passes an invalid multimodal attachment URI.

## Error payload

```json
{
  "error": {
    "message": "litellm.BadRequestError: Vertex_aiException - {\"error\":{\"code\":400,\"message\":\"Request contains an invalid argument.\",\"status\":\"INVALID_ARGUMENT\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## How LiteLLM maps it

LiteLLM inspects the Vertex AI error string first:
- `400 Request payload size exceeds` and known context-window messages raise `litellm.ContextWindowExceededError`, which triggers `context_window_fallbacks`.
- `The response was blocked.` and `Output blocked by content filtering policy` raise `litellm.ContentPolicyViolationError`, which triggers `content_policy_fallbacks`.
- All other HTTP `400` `INVALID_ARGUMENT` responses raise `litellm.BadRequestError`.

## Fix: enable `drop_params` and configure `context_window_fallbacks`

Enable `drop_params: true` so OpenAI-only parameters sent by existing OpenAI SDK clients are removed automatically before LiteLLM calls Vertex AI, and configure `context_window_fallbacks` if oversized payloads can spill over to another model.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-default
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
  - model_name: gemini-large-context
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

litellm_settings:
  drop_params: true

router_settings:
  context_window_fallbacks:
    - gemini-default:
        - gemini-large-context
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import litellm
from litellm import Router

litellm.drop_params = True

router = Router(
    model_list=[
        {
            "model_name": "gemini-default",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_flash}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
        {
            "model_name": "gemini-large-context",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    context_window_fallbacks=[{"gemini-default": ["gemini-large-context"]}],
)

try:
    response = router.completion(
        model="gemini-default",
        messages=[{"role": "user", "content": "Extract structured fields from this document."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Request exceeded payload or context window limit: {e.message}")
except litellm.BadRequestError as e:
    print(f"Vertex AI rejected request parameters or tool schema: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Vertex AI provider documentation](/docs/providers/vertex)
- [Exception Mapping](/docs/exception_mapping)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
