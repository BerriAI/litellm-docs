---
title: "WormGPT API with LiteLLM: Python SDK and Gateway"
sidebar_label: "WormGPT"
description: Call WormGPT V1 to V8 and WormGPT Vision through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# WormGPT

[WormGPT](https://wormgpt.app) is an OpenAI-compatible gateway serving its own model line, WormGPT V1 through V8 plus WormGPT Vision. Use the `wormgpt/` prefix with a model ID from its catalog.

Provider support was added in [PR #58560](https://github.com/BerriAI/litellm/pull/58560). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `wormgpt/` |
| API key environment variable | `WORMGPT_API_KEY` |
| Default API base | `https://wormgpt.app/v1` |
| Optional API base override | `WORMGPT_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/responses` |
| Provider documentation | [WormGPT API docs](https://wormgpt.app/api-docs.html) |

## Setup

Create an API key in your WormGPT account dashboard and export it before you start the SDK or proxy:

```bash
export WORMGPT_API_KEY="your-wormgpt-api-key"
```

Model IDs are the ones WormGPT publishes, so a LiteLLM model name has one slash, for example `wormgpt/wormgpt-line-v8`. LiteLLM removes the `wormgpt/` prefix and sends `wormgpt-line-v8` to WormGPT. `GET https://wormgpt.app/v1/models` lists the IDs your key can use.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `wormgpt/wormgpt-line-v1` | 128K | tools |
| `wormgpt/wormgpt-line-v2` | 128K | tools |
| `wormgpt/wormgpt-line-v3` | 128K | tools, reasoning toggle |
| `wormgpt/wormgpt-line-v4` | 128K | tools, reasoning toggle |
| `wormgpt/wormgpt-line-v5` | 200K | tools, reasoning effort low, medium, high |
| `wormgpt/wormgpt-line-v6` | 262K | tools, reasoning effort low, medium, xhigh |
| `wormgpt/wormgpt-line-v7` | 64K | no tool calls |
| `wormgpt/wormgpt-line-v8` | 1M | tools, reasoning effort low, high, max |
| `wormgpt/wormgpt-vision` | 128K | one image per request, no token price |

Prices are USD per million tokens and match [https://wormgpt.app/api-pricing](https://wormgpt.app/api-pricing). V1 to V8 are text-only; only `wormgpt/wormgpt-vision` accepts images. V7 does not accept tool calls. Vision is billed per image credit rather than per token, so it has no price row for LiteLLM to log.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="wormgpt/wormgpt-line-v8",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="wormgpt/wormgpt-line-v8",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning lines accept `reasoning_effort` with the values listed in the table above. V3 and V4 take a `thinking` toggle with an `auto` default, and V1, V2, V7 and Vision take no reasoning control.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: wormgpt-v8
    litellm_params:
      model: wormgpt/wormgpt-line-v8
      api_key: os.environ/WORMGPT_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `WORMGPT_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your WormGPT API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "wormgpt-v8",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```
