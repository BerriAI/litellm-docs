---
title: "Relace API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Relace"
description: Call Relace's hosted open models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Relace

[Relace](https://relace.ai) hosts open-weight models for coding agents behind an OpenAI-compatible API, and also serves the Responses API and the Anthropic Messages API for the same models. Use the `relace/` prefix with a model ID from Relace's model list.

Provider support was added in [PR #58754](https://github.com/BerriAI/litellm/pull/58754). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `relace/` |
| API key environment variable | `RELACE_API_KEY` |
| Default API base | `https://models.relace.ai/v1` |
| Optional API base override | `RELACE_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/responses`, `/messages` |
| Provider documentation | [Relace open models](https://docs.relace.ai/docs/open-models/quickstart) |

## Setup

Create an API key in the [Relace dashboard](https://app.relace.ai) and export it before you start the SDK or proxy:

```bash
export RELACE_API_KEY="your-relace-api-key"
```

Relace model IDs keep their vendor prefix, so a LiteLLM model name has two slashes, for example `relace/z-ai/glm-5.3-flash`. LiteLLM removes the `relace/` prefix and sends `z-ai/glm-5.3-flash` to Relace. `GET https://models.relace.ai/v1/models` lists the IDs your key can use, with their current prices.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `relace/deepseek-ai/DeepSeek-V4.1-Flash` | 1M | images in, also callable by snapshot as `-1017` or `-1214` |
| `relace/deepseek-ai/DeepSeek-V4-Flash-0731` | 1M | |
| `relace/deepseek-ai/DeepSeek-V4-Pro` | 1M | also callable by snapshot as `-0813` |
| `relace/z-ai/glm-5.3` | 1M | reasoning cannot be turned off |
| `relace/z-ai/glm-5.3-flash` | 1M | images and video in, reasoning cannot be turned off |
| `relace/z-ai/glm-5.2` | 1M | |
| `relace/moonshotai/kimi-k3` | 1M | images in |
| `relace/moonshotai/kimi-k3.1-pro` | 1M | images in |
| `relace/amazon/ergo-1.0` | 1M | |
| `relace/relace-apply-3` | 256K | chat completions only |
| `relace/relace-search` | 256K | chat completions only |

The open models support tool calls, reasoning, and automatic prompt caching, and LiteLLM bills cached input tokens at Relace's cached rate. Any other model ID that Relace serves works with the `relace/` prefix too. LiteLLM sends the request and logs no cost for it.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="relace/z-ai/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="relace/z-ai/glm-5.3-flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning is on by default for most models, and reasoning tokens count toward `max_tokens`, so leave room for both. LiteLLM sends `reasoning_effort` to Relace as you set it. Pass `reasoning_effort="none"` to turn reasoning off where the model allows it.

### Responses API

```python
import litellm

response = litellm.responses(
    model="relace/z-ai/glm-5.3-flash",
    input="Say hello in five words",
    max_output_tokens=2000,
)

print(response.output_text)
```

### Anthropic Messages API

```python
import asyncio

import litellm


async def main():
    response = await litellm.anthropic.messages.acreate(
        model="relace/z-ai/glm-5.3-flash",
        messages=[{"role": "user", "content": "Say hello in five words"}],
        max_tokens=2000,
    )
    print(response["content"])


asyncio.run(main())
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: relace/z-ai/glm-5.3-flash
      api_key: os.environ/RELACE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `RELACE_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Relace API key.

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

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Relace models at `/v1/messages` and `/v1/responses`. It forwards them to Relace's own Messages and Responses endpoints, with no translation through chat completions.

Relace's Responses endpoint keeps no state between requests, so a request with `previous_response_id` returns an error. Send the earlier turns in `input` instead. `relace/relace-apply-3` and `relace/relace-search` answer on chat completions only.
