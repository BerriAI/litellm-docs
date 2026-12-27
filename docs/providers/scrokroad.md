---
title: "Scrokroad API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Scrokroad"
description: Call Scrokroad's open-weight models, including uncensored variants, through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Scrokroad

[Scrokroad](https://scrokroad.com/?utm_source=litellm-docs&utm_medium=docs&utm_campaign=distribution-1217) is an OpenAI-compatible API for open-weight models (DeepSeek, Kimi, GLM, Qwen, MiniMax), including uncensored variants: refusal behaviour removed from the weights, otherwise the same model. Use is governed by its [Acceptable Use Policy](https://scrokroad.com/acceptable-use). Use the `scrokroad/` prefix with a model ID from Scrokroad's model list.

Provider support was added in [PR #59694](https://github.com/BerriAI/litellm/pull/59694). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `scrokroad/` |
| API key environment variable | `SCROKROAD_API_KEY` |
| Default API base | `https://api.scrokroad.com/v1` |
| Optional API base override | `SCROKROAD_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions` |
| Provider documentation | [Scrokroad docs](https://scrokroad.com/docs) |

## Setup

Create an account at [scrokroad.com](https://scrokroad.com), add prepaid credits and create an API key in the console, then export it before you start the SDK or proxy:

```bash
export SCROKROAD_API_KEY="your-scrokroad-api-key"
```

LiteLLM removes the `scrokroad/` prefix and sends the rest as the model ID, so `scrokroad/minimax-m3.1-flash` calls `minimax-m3.1-flash`. `GET https://api.scrokroad.com/v1/models` lists the IDs your key can use.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `scrokroad/deepseek-v4.1-flash` | 1M | images in |
| `scrokroad/deepseek-v4.1-flash-1214` | 1M | images in |
| `scrokroad/deepseek-v4.1-flash-uncensored` | 1M | uncensored, images in |
| `scrokroad/deepseek-v4.1-flash-uncensored-turbo` | 1M | uncensored, images in |
| `scrokroad/glm-5.3-flash-uncensored` | 1M | uncensored, images in |
| `scrokroad/glm-5.3-uncensored` | 1M | uncensored |
| `scrokroad/glm-5.4-uncensored` | 1M | uncensored, images in |
| `scrokroad/kimi-k3.1-pro` | 1M | images in |
| `scrokroad/kimi-k3.1-pro-turbo` | 1M | images in |
| `scrokroad/kimi-k3.1-pro-uncensored` | 1M | uncensored, images in |
| `scrokroad/minimax-m3.1-flash` | 1M | images in |
| `scrokroad/qwen4-35b-uncensored` | 1M | uncensored, images in |

All of these models support tool calls and reasoning. Images must be sent as base64 data URLs (`data:image/...`); remote image URLs are rejected. Each model's reasoning levels are on its page at `https://scrokroad.com/models/<model-id>`.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="scrokroad/minimax-m3.1-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=200,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="scrokroad/minimax-m3.1-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=200,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning tokens count toward `max_tokens`, so leave room for both. LiteLLM sends `reasoning_effort` to Scrokroad as you set it. Pass `reasoning_effort="none"` to turn reasoning off on the models that list an "off" level.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: minimax-m3.1-flash
    litellm_params:
      model: scrokroad/minimax-m3.1-flash
      api_key: os.environ/SCROKROAD_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `SCROKROAD_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Scrokroad API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "minimax-m3.1-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 200
  }'
```
