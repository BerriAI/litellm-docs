---
title: "Synap402 and Linkrra AI with LiteLLM: Python SDK and Gateway"
sidebar_label: "Synap402"
description: Call Synap402 and Linkrra AI open models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Synap402

<SinceVersion v="1.115.0" />

[Synap402](https://synap402.com) is an OpenAI-compatible inference API for open models. [Linkrra AI](https://linkrra.ai) is the same platform from the same operator, with its own endpoint, and one account and API key work on both. Use the `synap/` prefix with a model ID from the model list.

Provider support was added in [PR #59668](https://github.com/BerriAI/litellm/pull/59668). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `synap/` |
| API key environment variable | `SYNAP_API_KEY` |
| Default API base | `https://synap402.com/v1` |
| Optional API base override | `SYNAP_API_BASE` or the `api_base` parameter |
| Linkrra AI API base | `https://ai.linkrra.com/v1` |
| Upstream endpoints | `/chat/completions`, `/embeddings` |
| Provider documentation | [Synap402 docs](https://synap402.com/docs.html), [Linkrra AI docs](https://linkrra.ai/docs/) |

## Setup

Create an API key on [synap402.com](https://synap402.com) or [linkrra.ai](https://linkrra.ai) and export it before you start the SDK or proxy:

```bash
export SYNAP_API_KEY="your-api-key"
```

Some model IDs keep their vendor prefix, so a LiteLLM model name can have two slashes, for example `synap/z-ai/glm-5.3`. LiteLLM removes the `synap/` prefix and sends `z-ai/glm-5.3` to the API. `GET https://synap402.com/v1/models` lists the IDs with their prices and context windows.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `synap/qwen3-coder-30b` | 128K | |
| `synap/gpt-oss-20b` | 128K | reasoning, `reasoning_effort` low, medium or high |
| `synap/meta/muse-glimmer-30b` | 128K | reasoning |
| `synap/qwen/qwen3-30b-a3b-instruct-2507` | 128K | |
| `synap/qwen/qwen4-35b-a3b` | 32K | reasoning |
| `synap/huihui-ai/qwen3.8-27b-abliterated` | 64K | reasoning |
| `synap/qwen/qwen3-vl-30b-a3b-instruct` | 64K | images in |
| `synap/deepseek/deepseek-v4-pro` | 1M | reasoning |
| `synap/deepseek/deepseek-v4-flash` | 1M | reasoning |
| `synap/deepseek/deepseek-v4-flash-0731` | 1M | reasoning |
| `synap/deepseek/deepseek-v4.1-flash-1017` | 1M | reasoning |
| `synap/minimax/minimax-m3.1-flash` | 1M | reasoning |
| `synap/z-ai/glm-5.3` | 1M | reasoning |
| `synap/z-ai/glm-5.3-flash` | 1M | reasoning, images in |
| `synap/cognitivecomputations/dolphin-mistral-24b-venice-edition` | 128K | no tool calls |
| `synap/qwen3-embedding-0.6b` | 16K input | embeddings, 1024 dimensions |

All chat models except `dolphin-mistral-24b-venice-edition` support tool calls. Other model IDs in `GET /v1/models` also work with the `synap/` prefix, but LiteLLM has no price entry for them. Self-hosted models can be temporarily unavailable; on synap402.com, `GET /v1/models` marks them with `is_ready`.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="synap/qwen3-coder-30b",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=200,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="synap/qwen3-coder-30b",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=200,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning tokens count toward `max_tokens` on reasoning models, so leave room for both.

### Embeddings

```python
from litellm import embedding

response = embedding(
    model="synap/qwen3-embedding-0.6b",
    input=["Open models through one API"],
)

print(len(response.data[0]["embedding"]))
```

### Using the Linkrra AI endpoint

Linkrra AI serves the same `synap/` models from its own endpoint. Keep the `synap/` prefix and point the API base at Linkrra AI, either for every request:

```bash
export SYNAP_API_BASE="https://ai.linkrra.com/v1"
```

or for one call:

```python
from litellm import completion

response = completion(
    model="synap/z-ai/glm-5.3",
    api_base="https://ai.linkrra.com/v1",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)
```

`GET https://ai.linkrra.com/v1/models` lists the IDs that endpoint serves.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: qwen3-coder
    litellm_params:
      model: synap/qwen3-coder-30b
      api_key: os.environ/SYNAP_API_KEY
  - model_name: glm-5.3-linkrra
    litellm_params:
      model: synap/z-ai/glm-5.3
      api_key: os.environ/SYNAP_API_KEY
      api_base: https://ai.linkrra.com/v1

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `SYNAP_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Synap402 API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen3-coder",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 200
  }'
```
