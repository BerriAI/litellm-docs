---
title: "BlazeInfer API with LiteLLM: Python SDK and Gateway"
sidebar_label: "BlazeInfer"
description: Call BlazeInfer open-weight models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# BlazeInfer

[BlazeInfer](https://blazeinfer.ai) serves open-weight models, including DeepSeek V4.1 Flash, GLM-5.4, GLM-5.3 Flash, Gemma 4 and Qwen4, through an OpenAI-compatible API. Use the `blazeinfer/` prefix with a model ID from the [BlazeInfer model list](https://blazeinfer.ai/models).

<SinceVersion v="1.116.0" />

Provider support was added in [PR #61964](https://github.com/BerriAI/litellm/pull/61964). Use this version or a later build that includes the provider.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `blazeinfer/` |
| API key environment variable | `BLAZEINFER_API_KEY` |
| Default API base | `https://fast.blazeinfer.ai/v1` |
| Optional API base override | `BLAZEINFER_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/responses` |
| Provider documentation | [BlazeInfer docs](https://blazeinfer.ai/docs) |

## Setup

Create an API key in the [BlazeInfer console](https://console.blazeinfer.ai) and export it before you start the SDK or proxy:

```bash
export BLAZEINFER_API_KEY="your-blazeinfer-api-key"
```

Use `blazeinfer/<model-id>`, for example `blazeinfer/deepseek-ai/deepseek-v4.1-flash-1214`. LiteLLM removes the `blazeinfer/` prefix before it sends the model value to BlazeInfer.

| Model | Context window |
|-------|----------------|
| `blazeinfer/deepseek-ai/deepseek-v4.1-flash-1214` | 1,048,576 |
| `blazeinfer/zai-org/GLM-5.4` | 1,048,576 |
| `blazeinfer/zai-org/glm-5.3-flash` | 1,048,576 |
| `blazeinfer/google/gemma-4-31b-it` | 262,144 |
| `blazeinfer/qwen/qwen4-35b-a3b` | 1,048,576 |

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="blazeinfer/deepseek-ai/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="blazeinfer/deepseek-ai/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

These models reason before they answer, and reasoning tokens count toward `max_tokens`. Leave enough room for both, or the response can end before any visible text.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: blazeinfer/deepseek-ai/deepseek-v4.1-flash-1214
      api_key: os.environ/BLAZEINFER_API_KEY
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

If your proxy requires authentication, also send `Authorization: Bearer <your-litellm-key>`. This is your LiteLLM key, not your BlazeInfer API key.

LiteLLM sends [Responses API](/docs/response_api) requests to BlazeInfer's own `/responses` endpoint. [Anthropic Messages](/docs/anthropic_unified) requests go through LiteLLM's translation layer to BlazeInfer's chat completions endpoint.
