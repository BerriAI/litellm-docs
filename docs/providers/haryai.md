---
title: "HaryAI API with LiteLLM: Python SDK and Gateway"
sidebar_label: "HaryAI"
description: Call HaryAI's discounted chat models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# HaryAI

[HaryAI](https://haryai.com) sells access to chat models at a discount off their official prices, through an OpenAI-compatible API. Use the `haryai/` prefix with a model ID from HaryAI's model list.

Provider support was added in [PR #56499](https://github.com/BerriAI/litellm/pull/56499). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `haryai/` |
| API key environment variable | `HARYAI_API_KEY` |
| Default API base | `https://api.haryai.com/v1` |
| Optional API base override | `HARYAI_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [HaryAI API](https://haryai.com/docs/api.md) |

## Setup

Create an API key on the [HaryAI account page](https://haryai.com/en/dashboard) and export it before you start the SDK or proxy:

```bash
export HARYAI_API_KEY="your-haryai-api-key"
```

LiteLLM removes the `haryai/` prefix and sends the rest of the name to HaryAI, so `haryai/deepseek-flash` reaches HaryAI as `deepseek-flash`. `GET https://api.haryai.com/v1/models` lists the IDs your key can use, and [https://haryai.com/models.json](https://haryai.com/models.json) lists every model with its price.

## Models with prices in LiteLLM

| LiteLLM model name | Model | Context | Notes |
|---|---|---|---|
| `haryai/deepseek-flash` | DeepSeek V4.1 Flash | 1M | images in |
| `haryai/deepseek-v4-pro` | DeepSeek V4 Pro | 1M |  |
| `haryai/MiniMax-M4` | MiniMax M4 | 1M | images in |

All of these models support tool calls and reasoning. LiteLLM bills each request at HaryAI's price for the model.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="haryai/deepseek-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="haryai/deepseek-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning is on by default, and reasoning tokens count toward `max_tokens`, so leave room for both. The reasoning comes back in `reasoning_content`.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: deepseek-flash
    litellm_params:
      model: haryai/deepseek-flash
      api_key: os.environ/HARYAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `HARYAI_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your HaryAI API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for HaryAI models through its translation layer. These requests use HaryAI's chat completions endpoint.
