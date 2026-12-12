---
title: "TensorGrid API with LiteLLM: Python SDK and Gateway"
sidebar_label: "TensorGrid"
description: Call TensorGrid's hosted models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# TensorGrid

<SinceVersion v="1.115.0" />

[TensorGrid](https://tensorgrid.space) is an OpenAI-compatible API for many hosted models, paid from one prepaid balance. Use the `tensorgrid/` prefix with a model ID from the [public catalog](https://tensorgrid.space/docs/model-hub/models).

Provider support is added in [PR #58397](https://github.com/BerriAI/litellm/pull/58397). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `tensorgrid/` |
| API key environment variable | `TENSORGRID_API_KEY` |
| Default API base | `https://api.tensorgrid.space/v1` |
| Optional API base override | `TENSORGRID_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/embeddings` |
| Provider documentation | [TensorGrid docs](https://tensorgrid.space/docs) |

Availability can depend on your country and the model owner's terms.

## Setup

Create an API key in your TensorGrid account and export it before you start the SDK or proxy:

```bash
export TENSORGRID_API_KEY="your-tensorgrid-api-key"
```

LiteLLM has prices for `tensorgrid/deepseek-v4-pro` and `tensorgrid/deepseek-flash`. Other model IDs work too, but LiteLLM reports no cost for them unless you [set a custom price](/docs/proxy/custom_pricing).

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="tensorgrid/deepseek-v4-pro",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=500,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks. Reasoning tokens count toward `max_tokens`, so leave room for both.

### Embeddings

```python
from litellm import embedding

response = embedding(
    model="tensorgrid/text-embedding-3-small",
    input=["hello"],
)

print(len(response.data[0]["embedding"]))
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: deepseek-v4-pro
    litellm_params:
      model: tensorgrid/deepseek-v4-pro
      api_key: os.environ/TENSORGRID_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `TENSORGRID_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request. This is your LiteLLM key, not your TensorGrid API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4-pro",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 500
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for TensorGrid models through its translation layer. These requests use TensorGrid's chat completions endpoint.

An empty balance returns HTTP 403, which LiteLLM raises as `PermissionDeniedError`.
