---
title: "bInference API with LiteLLM: Python SDK and Gateway"
sidebar_label: "bInference"
description: Call Claude, GPT, Gemini, DeepSeek, Kimi and other models through bInference with the LiteLLM Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# bInference

[bInference](https://binference.io) is one OpenAI and Anthropic compatible API for about 350 models from the major labs. Use the `binference/` prefix with a model id from its model list, which keeps the maker's prefix, for example `binference/deepseek/deepseek-v4.1-flash`.

<SinceVersion v="1.113.0" />

Provider support was added in [PR #55174](https://github.com/BerriAI/litellm/pull/55174). Use this version or a later build that includes the provider.

## Overview

| Property                     | Details                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Provider prefix              | `binference/`                                                                |
| API key environment variable | `BINF_API_KEY`                                                               |
| Default API base             | `https://binference.io/api/v1`                                               |
| Optional API base override   | `BINF_API_BASE` or the `api_base` parameter                                  |
| Upstream endpoints           | `/chat/completions`, `/responses`, `/messages`                               |
| Provider documentation       | [bInference quickstart](https://docs.binference.io/quickstart)               |
| Model list with prices       | [`GET /api/v1/models`](https://binference.io/api/v1/models) (public, no key) |

## Setup

Create an API key on bInference and export it before you start the SDK or proxy. Keys start with `binf_`:

```bash
export BINF_API_KEY="your-binference-api-key"
```

Use `binference/<maker>/<model>` for a model from the model list, for example `binference/deepseek/deepseek-v4.1-flash`. LiteLLM removes the `binference/` prefix before it sends the model value to bInference.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="binference/deepseek/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="binference/deepseek/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Many models reason before they answer, and reasoning tokens count toward `max_tokens`. Leave room for both, or the response can end before any visible text. The `reasoning_effort` levels differ per model; the model list shows each model's levels.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: binference/deepseek/deepseek-v4.1-flash
      api_key: os.environ/BINF_API_KEY
```

Start the proxy with the API key exported in its environment:

```bash
litellm --config config.yaml
```

Send a request using the configured model alias:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

The proxy returns an OpenAI-format chat completion. The usage block reports the reasoning tokens separately:

```json
{
  "choices": [
    { "message": { "role": "assistant", "content": "Hello there, how are you?" } }
  ],
  "usage": {
    "completion_tokens": 86,
    "prompt_tokens": 35,
    "total_tokens": 121,
    "completion_tokens_details": { "reasoning_tokens": 77 }
  }
}
```

If your proxy requires authentication, also send `Authorization: Bearer <your-litellm-key>`. This is your LiteLLM key, not your bInference API key.

To route every bInference model through one entry, use a wildcard: `model_name: binference/*` with `model: binference/*`.

[Responses API](/docs/response_api) and [Anthropic Messages](/docs/anthropic_unified) requests for bInference models go to bInference's own `/responses` and `/messages` endpoints, not through a translation to chat completions.
