---
title: "NeuroRouters API with LiteLLM: Python SDK and Gateway"
sidebar_label: "NeuroRouters"
description: Call models through NeuroRouters with LiteLLM using the Python SDK or Gateway. Configure your API key, model name, and optional custom API base.
---

# NeuroRouters

[NeuroRouters](https://neurorouters.com) is an OpenAI-compatible AI router and inference platform providing unified access to frontier and open-weight models, team spending guardrails, model allowlists, European endpoint transparency, and dedicated Zero Data Retention compute endpoints. Use the `neurorouters/` prefix with a model ID from the NeuroRouters catalog.

Provider support was added in [PR #57580](https://github.com/BerriAI/litellm/pull/57580). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `neurorouters/` |
| API key environment variable | `NEUROROUTERS_API_KEY` |
| Default API base | `https://neurorouters.com/api/v1` |
| Optional API base override | `NEUROROUTERS_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions` |
| Provider documentation | [NeuroRouters API documentation](https://neurorouters.com/docs) |

## Setup

Create an API key in [NeuroRouters Billing & API Keys](https://neurorouters.com/billing?activeTab=api_keys) and export it before starting the SDK or proxy:

```bash
export NEUROROUTERS_API_KEY="nr_..."
```

NeuroRouters model IDs keep their vendor prefix, so a LiteLLM model name has two slashes, for example `neurorouters/google/gemini-2.5-flash-lite`. LiteLLM strips the `neurorouters/` prefix and sends `google/gemini-2.5-flash-lite` to NeuroRouters. Query `GET https://neurorouters.com/api/v1/models` with your Bearer key or browse [neurorouters.com/models](https://neurorouters.com/models) for the full catalog.

To target dedicated Zero Data Retention compute endpoints instead of the unified router, override the base URL:

```bash
export NEUROROUTERS_API_BASE="https://inference-api.neurorouters.com/v1"
```

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `neurorouters/openai/gpt-4o` | 128K | vision, tools |
| `neurorouters/anthropic/claude-sonnet-4.5` | 200K | vision, tools, reasoning |
| `neurorouters/google/gemini-2.5-flash-lite` | 1M | vision, tools, reasoning |
| `neurorouters/deepseek/deepseek-chat-v3-0324` | 164K | tools |
| `neurorouters/deepseek/deepseek-v3.2` | 164K | tools, reasoning |
| `neurorouters/qwen/qwen3-vl-8b-instruct` | 262K | vision, tools |
| `neurorouters/qwen/qwen3-30b-a3b-instruct-2507` | 262K | tools |
| `neurorouters/qwen/qwen3-235b-a22b-2507` | 262K | tools |

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="neurorouters/google/gemini-2.5-flash-lite",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=256,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="neurorouters/google/gemini-2.5-flash-lite",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=256,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: gemini-2.5-flash-lite
    litellm_params:
      model: neurorouters/google/gemini-2.5-flash-lite
      api_key: os.environ/NEUROROUTERS_API_KEY
  - model_name: qwen3-vl-8b-instruct
    litellm_params:
      model: neurorouters/qwen/qwen3-vl-8b-instruct
      api_key: os.environ/NEUROROUTERS_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `NEUROROUTERS_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Then send a request through the proxy:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-2.5-flash-lite",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 256
  }'
```

LiteLLM also bridges [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests to NeuroRouters chat completions.
