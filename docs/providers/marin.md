---
title: "Marin API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Marin"
description: Call Marin's open-weight models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Marin

<SinceVersion v="1.116.0" />

[Marin](https://marin.io) serves open-weight models from its own GPU hardware through an OpenAI-compatible API called Fabric. Use the `marin/` prefix with a model ID from Marin's model list.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `marin/` |
| API key environment variable | `MARIN_API_KEY` |
| Default API base | `https://fabric.marin.io/v1` |
| Optional API base override | `MARIN_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions` |
| Provider documentation | [Marin docs](https://docs.marin.io) |

## Setup

Create an API key in the [Marin dashboard](https://dashboard.marin.io) and export it before you start the SDK or proxy:

```bash
export MARIN_API_KEY="your-marin-api-key"
```

LiteLLM removes the `marin/` prefix and sends the rest of the model name to Marin. `GET https://fabric.marin.io/v1/models` lists the IDs your key can use.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `marin/deepseek-v4.1-flash-1214` | 1M | images in |
| `marin/deepseek-v4.1-flash-1214-uncensored` | 1M | images in |

Both models support tool calls, JSON schema output, and reasoning that you can turn off. Marin caches prompt prefixes automatically and reports the hits in `usage.prompt_tokens_details.cached_tokens`.

When a Marin response states its cost in `usage.cost`, LiteLLM records that amount for the request. A response with no stated cost is priced from LiteLLM's model map, with cached tokens at the cache read price. Marin can change a model's price from one day to the next, so check [Marin's pricing page](https://docs.marin.io/api/pricing) when a map price has to match your invoice.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="marin/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="marin/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning is on by default, and reasoning tokens count toward `max_tokens`, so leave room for both. Pass `reasoning_effort="none"` to turn reasoning off. LiteLLM sends `max_completion_tokens` to Marin as `max_tokens`.

Marin accepts images only as inline base64 or `data:` URLs. A remote image URL returns a `400`.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: marin/deepseek-v4.1-flash-1214
      api_key: os.environ/MARIN_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `MARIN_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Marin API key.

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

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Marin models through its translation layer. These requests use Marin's chat completions endpoint, not Marin's native Messages or Responses endpoints.
