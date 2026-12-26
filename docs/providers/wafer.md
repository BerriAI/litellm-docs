---
title: "Wafer API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Wafer"
description: Call Wafer's serverless open models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Wafer

[Wafer](https://www.wafer.ai) is an inference cloud for open models such as Kimi, GLM, DeepSeek and Qwen, with an OpenAI-compatible API billed per token. Use the `wafer/` prefix with a model ID from Wafer's model list.

Provider support was added in [PR #60314](https://github.com/BerriAI/litellm/pull/60314). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `wafer/` |
| API key environment variable | `WAFER_API_KEY` |
| Default API base | `https://pass.wafer.ai/v1` |
| Optional API base override | `WAFER_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Wafer serverless API](https://docs.wafer.ai/serverless) |

## Setup

Create an API key in the [Wafer dashboard](https://app.wafer.ai) and export it before you start the SDK or proxy:

```bash
export WAFER_API_KEY="your-wafer-api-key"
```

Use `wafer/<model-id>`, for example `wafer/GLM-5.3-Flash`. LiteLLM removes the `wafer/` prefix and sends `GLM-5.3-Flash` to Wafer. `GET https://pass.wafer.ai/v1/models` lists every model ID with its context size, prices and capabilities, and needs no key.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `wafer/GLM-5.4` | 1M | |
| `wafer/GLM-5.3` | 1M | |
| `wafer/GLM-5.3-Flash` | 1M | images in |
| `wafer/GLM-5.2` | 1M | |
| `wafer/Kimi-K3.1-Pro` | 1M | images in |
| `wafer/Kimi-K3.1-Pro-US` | 1M | images in |
| `wafer/Kimi-K3` | 1M | images in |
| `wafer/DeepSeek-V4.1-Flash-1214` | 1M | images in |
| `wafer/DeepSeek-V4.1-Flash-1017` | 1M | images in |
| `wafer/DeepSeek-V4.1-Flash` | 1M | images in |
| `wafer/DeepSeek-V4-Pro` | 1M | |
| `wafer/DeepSeek-V4-Flash-0731-Fast` | 1M | |
| `wafer/DeepSeek-V4-Flash-0423` | 1M | |
| `wafer/Qwen3.8-27B` | 256K | images in |
| `wafer/Ergo` | 1M | |

All models support tool calls and reasoning. LiteLLM bills cached input tokens at Wafer's cached input price.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="wafer/GLM-5.3-Flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="wafer/GLM-5.3-Flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Each model has its own default reasoning effort, which Wafer's model list shows together with the levels the model accepts. Reasoning tokens count toward `max_tokens`, so leave room for both when reasoning is on. LiteLLM sends `reasoning_effort` to Wafer as you set it. Pass `reasoning_effort="none"` to turn reasoning off.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: wafer/GLM-5.3-Flash
      api_key: os.environ/WAFER_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `WAFER_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Wafer API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

To serve every Wafer model without one entry per model, add a wildcard entry. Clients then send the full name, such as `wafer/Kimi-K3.1-Pro`.

```yaml
model_list:
  - model_name: wafer/*
    litellm_params:
      model: wafer/*
      api_key: os.environ/WAFER_API_KEY
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Wafer models through its translation layer. These requests use Wafer's chat completions endpoint, not native Wafer Messages or Responses endpoints.

A `/v1/responses` request with `previous_response_id` works only on a proxy with a database and `store_prompts_in_spend_logs: true` under `general_settings`, because LiteLLM rebuilds the conversation from its spend logs. See [Session Management](/docs/response_api#session-management). Without that setup, and from the Python SDK, send the earlier turns in `input` instead.
