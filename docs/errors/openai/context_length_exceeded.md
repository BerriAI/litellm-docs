---
title: "Fix OpenAI 400 context_length_exceeded Error"
description: "Handle OpenAI context_length_exceeded (HTTP 400) in LiteLLM using context_window_fallbacks to larger-context models and automatic prompt truncation."
sidebar_label: "context_length_exceeded (400)"
slug: /errors/openai/context-length-exceeded
keywords:
  [
    openai context_length_exceeded,
    maximum context length error,
    litellm context_window_fallbacks,
    litellm ContextWindowExceededError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `context_length_exceeded` (400)

OpenAI returns HTTP `400` with `context_length_exceeded` when the combined prompt tokens, tool definitions, and requested `max_tokens` (or `max_completion_tokens`) exceed the model's maximum context window.

## Error payload

```json
{
  "error": {
    "message": "litellm.ContextWindowExceededError: ContextWindowExceededError: OpenAIException - This model's maximum context length is 128000 tokens. However, your messages resulted in 142310 tokens.",
    "type": "invalid_request_error",
    "param": "messages",
    "code": "context_length_exceeded"
  }
}
```

## How LiteLLM maps it

LiteLLM detects context-window error strings from OpenAI and raises `litellm.ContextWindowExceededError` (a subclass of `litellm.BadRequestError` and `openai.BadRequestError`).

Because it is a dedicated exception class, the LiteLLM Router routes `ContextWindowExceededError` through a matching `context_window_fallbacks` entry before generic `fallbacks`, so oversized requests fail over directly to a model with a larger context window without retrying the same too-small model. A `retry_policy` that sets `BadRequestErrorRetries` or `DefaultRetries` changes this, since its retries of the error run first and can land on the same model.

## Fix: route oversized prompts with `context_window_fallbacks`

Configure `context_window_fallbacks` to send oversized prompts to a larger-context deployment (such as Gemini or a larger-context OpenAI/Anthropic model). Setting `enable_pre_call_checks: true` also lets the router skip deployments whose configured `max_input_tokens` is smaller than the incoming prompt before making an upstream call.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-default
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: long-context-model
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

router_settings:
  enable_pre_call_checks: true
  context_window_fallbacks:
    - openai-default:
        - long-context-model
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
            "model_name": "openai-default",
            "litellm_params": {
                "model": "openai/{{openai_small}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "long-context-model",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    enable_pre_call_checks=True,
    context_window_fallbacks=[{"openai-default": ["long-context-model"]}],
)

try:
    response = router.completion(
        model="openai-default",
        messages=[{"role": "user", "content": "Review this large repository dump."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt exceeded both primary and fallback context windows: {e.message}")
```

</TabItem>
</Tabs>

You can also inspect prompt token counts before calling the model with `litellm.token_counter(model="{{openai_small}}", messages=messages)` to trim conversation history or summarize older messages on the client side.

## Related guides

- [Fallbacks: Context Window Fallbacks](/docs/proxy/reliability)
- [OpenAI provider documentation](/docs/providers/openai)
- [Exception Mapping](/docs/exception_mapping)
