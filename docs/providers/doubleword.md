---
title: "Doubleword API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Doubleword"
description: Call Doubleword's open models through LiteLLM with the Python SDK or Gateway. Configure your API key, pick a model, and send service_tier flex for async pricing.
---

# Doubleword

<SinceVersion v="1.115.0" />

[Doubleword](https://doubleword.ai) serves open models on its own inference stack through an OpenAI-compatible API, with realtime, async and 24 hour batch pricing for each model. Use the `doubleword/` prefix with a model ID from Doubleword's model list.

Provider support was added in [PR #57782](https://github.com/BerriAI/litellm/pull/57782). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `doubleword/` |
| API key environment variable | `DOUBLEWORD_API_KEY` |
| Default API base | `https://api.doubleword.ai/v1` |
| Optional API base override | `DOUBLEWORD_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/embeddings` |
| Provider documentation | [Doubleword inference API](https://docs.doubleword.ai/inference-api/models) |

## Setup

Create an API key in the [Doubleword console](https://app.doubleword.ai) and export it before you start the SDK or proxy.

```bash
export DOUBLEWORD_API_KEY="your-doubleword-api-key"
```

Doubleword model IDs keep their vendor prefix, so a LiteLLM model name has two slashes, for example `doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017`. LiteLLM removes the `doubleword/` prefix and sends `deepseek-ai/DeepSeek-V4.1-Flash-1017` to Doubleword. Model IDs are case sensitive. `GET https://api.doubleword.ai/v1/models` lists the IDs your key can use.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017` | 1M | images in, reasoning, tool calls |
| `doubleword/Qwen/Qwen3-Embedding-8B` | 32K | embeddings, 4096 dimensions |

Other models on the [Doubleword model list](https://docs.doubleword.ai/inference-api/models) work through the same prefix. LiteLLM has no price for them yet, so cost tracking reports zero for those calls until a row is added to the cost map.

## Async pricing with service_tier

Doubleword prices each model by how long you can wait. Realtime is the default. Send `service_tier="flex"` to run a request on the async tier, which costs less. LiteLLM passes the field through to Doubleword, and because Doubleword echoes `service_tier` in its response, LiteLLM bills the call at the model's flex rate.

```python
from litellm import completion

response = completion(
    model="doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017",
    messages=[{"role": "user", "content": "Summarise this ticket in one line"}],
    service_tier="flex",
)

print(response.choices[0].message.content)
```

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks.

```python
from litellm import completion

response = completion(
    model="doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

DeepSeek V4.1 Flash 1017 reasons by default, and reasoning tokens count toward `max_tokens`, so leave room for both. LiteLLM sends `reasoning_effort` to Doubleword as you set it. Pass `reasoning_effort="none"` to turn reasoning off. The reasoning text comes back in `message.reasoning_content`.

### Embeddings

```python
from litellm import embedding

response = embedding(
    model="doubleword/Qwen/Qwen3-Embedding-8B",
    input=["Doubleword serves open models"],
)

print(len(response.data[0]["embedding"]))
```

## LiteLLM Gateway

Save this configuration as `config.yaml`.

```yaml
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017
      api_key: os.environ/DOUBLEWORD_API_KEY
  - model_name: deepseek-v4.1-flash-async
    litellm_params:
      model: doubleword/deepseek-ai/DeepSeek-V4.1-Flash-1017
      api_key: os.environ/DOUBLEWORD_API_KEY
      service_tier: flex
  - model_name: qwen3-embedding-8b
    litellm_params:
      model: doubleword/Qwen/Qwen3-Embedding-8B
      api_key: os.environ/DOUBLEWORD_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

The `deepseek-v4.1-flash-async` alias sets `service_tier: flex` on every request, which suits apps that cannot send the field themselves. Start the proxy with `DOUBLEWORD_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment.

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, so keep your Doubleword API key on the proxy.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Doubleword models through its translation layer. These requests use Doubleword's chat completions endpoint.
