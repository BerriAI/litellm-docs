---
title: "Fix Anthropic 400 invalid_request_error in LiteLLM"
description: "Fix Anthropic HTTP 400 invalid_request_error in LiteLLM, including prompt is too long context window errors, max_tokens limits, and unsupported parameters."
sidebar_label: "400 invalid_request_error"
slug: /errors/anthropic/invalid-request-error
keywords:
  [
    anthropic 400 invalid_request_error,
    anthropic prompt is too long,
    anthropic max_tokens error,
    litellm anthropic bad request,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `400 invalid_request_error`

Anthropic returns HTTP `400` with `invalid_request_error` when a request exceeds the model's context window (`prompt is too long`), sets `max_tokens` above the model's output limit, sends parameters Anthropic does not accept, or violates message ordering rules (such as adjacent messages with the same role or unmatched `tool_use` / `tool_result` blocks).

## Error payload

```json
{
  "error": {
    "message": "litellm.ContextWindowExceededError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"prompt is too long: 215400 tokens > 200000 maximum\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## How LiteLLM maps it

LiteLLM inspects Anthropic's `400` message before raising:
- Messages containing `prompt is too long`, `prompt: length`, or other context-window patterns raise `litellm.ContextWindowExceededError`, which triggers `context_window_fallbacks`.
- Messages containing `content filtering policy` raise `litellm.ContentPolicyViolationError`.
- All other HTTP `400` and `413` responses raise `litellm.BadRequestError`.

## Fix: drop unsupported params and configure `context_window_fallbacks`

Enable `drop_params: true` when clients send OpenAI-specific fields (such as `logprobs` or `seed`) to Anthropic, and add `context_window_fallbacks` to route prompts that exceed Anthropic's window to a larger-context deployment.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-default
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: large-context-fallback
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

litellm_settings:
  drop_params: true

router_settings:
  context_window_fallbacks:
    - claude-default:
        - large-context-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

litellm.drop_params = True

router = Router(
    model_list=[
        {
            "model_name": "claude-default",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "large-context-fallback",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    context_window_fallbacks=[{"claude-default": ["large-context-fallback"]}],
)

try:
    response = router.completion(
        model="claude-default",
        messages=[{"role": "user", "content": "Analyze this log archive."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt too long for all configured models: {e.message}")
except litellm.BadRequestError as e:
    print(f"Anthropic rejected request parameters or message structure: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Anthropic provider documentation](/docs/providers/anthropic)
- [Fallbacks: Context Window Fallbacks](/docs/proxy/reliability)
- [Exception Mapping](/docs/exception_mapping)
