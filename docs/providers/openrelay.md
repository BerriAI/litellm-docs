---
title: "OpenRelay API with LiteLLM: Python SDK and Gateway"
sidebar_label: "OpenRelay"
description: "Call OpenRelay's Kimi, DeepSeek, GLM and Gemma chat models and bge-m3 embeddings from the LiteLLM Python SDK or AI Gateway, with USD spend tracking."
---

# OpenRelay

[OpenRelay](https://openrelay.inc) has an OpenAI-compatible inference API for chat completions and embeddings. LiteLLM model ids are `openrelay/` followed by the model name, for example `openrelay/glm-5.3-flash`. LiteLLM sends the name without the prefix, and OpenRelay resolves it to its own model id.

<SinceVersion v="1.113.0" />

Provider support was added in [PR #55582](https://github.com/BerriAI/litellm/pull/55582). Use this version or a later build that includes the provider.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `openrelay/` |
| API key environment variable | `OPENRELAY_API_KEY` |
| Default API base | `https://inference.openrelay.inc/v1` |
| Optional API base override | `OPENRELAY_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/embeddings` |
| Provider documentation | [OpenRelay inference docs](https://docs.openrelay.inc/docs/inference/quickstart) |

## Setup

Create an API key in the [OpenRelay console](https://app.openrelay.inc) and export it before you start the SDK or Gateway. Keys start with `or_`. OpenRelay is prepaid, so a new account needs a deposit before its first call.

```bash
export OPENRELAY_API_KEY="your-openrelay-api-key"
```

Pick a model from the table at the end of this page.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="openrelay/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks. OpenRelay sends token usage on the final chunk:

```python
from litellm import completion

response = completion(
    model="openrelay/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

### Embeddings

`openrelay/bge-m3` returns 1,024-dimension vectors:

```python
from litellm import embedding

response = embedding(
    model="openrelay/bge-m3",
    input=["The quick brown fox"],
)

print(len(response.data[0]["embedding"]))
```

### Tools, structured output and images

The four general chat models accept OpenAI `tools`, and `response_format` with `json_schema` or `json_object`. Kimi K3.1 Pro, GLM-5.3-Flash and DeepSeek-OCR-2 accept JPEG, PNG, GIF, BMP and WebP images as `image_url` data URLs, and DeepSeek V4.1 Flash accepts the same formats except BMP. Gemma 4 31B is text-only on OpenRelay.

### Reasoning

Reasoning arrives in `message.reasoning_content`, and in `delta.reasoning_content` when streaming. Kimi K3.1 Pro and DeepSeek V4.1 Flash reason by default, and `reasoning_effort` takes `none`, `low`, `high` or `max`. GLM-5.3-Flash always reasons, and `reasoning_effort` has no reliable effect on it. Gemma 4 31B reasons only when `reasoning_effort` is set to a value other than `none`.

Kimi K3.1 Pro answers `frequency_penalty` and `presence_penalty` with a 400 error. LiteLLM forwards both, so leave them out of requests to that model.

## LiteLLM Gateway

Install the proxy with `pip install 'litellm[proxy]'`. Set `OPENRELAY_API_KEY` on the Gateway process, and set `LITELLM_MASTER_KEY` to a strong key for Gateway clients. The OpenRelay key authenticates upstream requests. The master key authenticates your client to LiteLLM.

```bash
export OPENRELAY_API_KEY="your-openrelay-api-key"
export LITELLM_MASTER_KEY="sk-your-strong-master-key"
```

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: openrelay/glm-5.3-flash
      api_key: os.environ/OPENRELAY_API_KEY
  - model_name: bge-m3
    litellm_params:
      model: openrelay/bge-m3
      api_key: os.environ/OPENRELAY_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy:

```bash
litellm --config config.yaml --port 4000
```

In a second terminal with `LITELLM_MASTER_KEY` set, send a request using the configured model alias:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}]
  }'
```

The proxy returns an OpenAI-format chat completion, and the `x-litellm-response-cost` header carries the cost at OpenRelay's prices.

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for OpenRelay models through its translation layer. These requests use OpenRelay's chat completions endpoint, not native OpenRelay Messages or Responses endpoints.

## Supported Models

These OpenRelay models are in the LiteLLM catalog with their context windows, output caps and prices, so LiteLLM tracks spend for them in USD. OpenRelay caches prompt prefixes on the four general chat models automatically, and LiteLLM bills the cached tokens OpenRelay reports at the cached input rate. Prices are on [OpenRelay's pricing page](https://docs.openrelay.inc/docs/inference/pricing).

| Model | Context window | Max output tokens | Tools | Reasoning | Vision |
|-------|----------------|-------------------|-------|-----------|--------|
| `openrelay/kimi-k3.1-pro` | 262,144 | 262,144 | Yes | Yes | Yes |
| `openrelay/deepseek-v4.1-flash` | 393,216 | 384,000 | Yes | Yes | Yes |
| `openrelay/glm-5.3-flash` | 262,144 | 131,072 | Yes | Yes | Yes |
| `openrelay/gemma-4-31b` | 256,000 | 32,768 | Yes | Yes | No |
| `openrelay/deepseek-ocr-2` | 8,192 | 8,192 | No | No | Yes |

`openrelay/bge-m3` is in the catalog too, as an embedding model with an 8,192 token input limit.
