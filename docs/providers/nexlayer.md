---
title: "Nexlayer Inference API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Nexlayer"
description: Call Nexlayer Inference through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Nexlayer

<SinceVersion v="1.117.0" />

[Nexlayer Inference](https://inference.nexlayer.com) serves open models through an OpenAI-compatible API. Use the `nexlayer/` prefix with a model ID from Nexlayer's model list.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `nexlayer/` |
| API key environment variable | `NEXLAYER_INFERENCE_API_KEY` |
| Default API base | `https://inference.nexlayer.com/v1` |
| Optional API base override | `NEXLAYER_INFERENCE_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |

## Setup

Create an API key at [inference.nexlayer.com](https://inference.nexlayer.com) and export it before you start the SDK or proxy:

```bash
export NEXLAYER_INFERENCE_API_KEY="<API_KEY>"
```

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `nexlayer/muse-glimmer-1.5` | 1M | images in, tool calls, structured outputs, reasoning |

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="nexlayer/muse-glimmer-1.5",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

Reasoning is on by default, and reasoning tokens count toward `max_tokens`, so leave room for both. Set `reasoning_effort` to `low`, `high`, or `xhigh`.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: muse-glimmer-1.5
    litellm_params:
      model: nexlayer/muse-glimmer-1.5
      api_key: os.environ/NEXLAYER_INFERENCE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `NEXLAYER_INFERENCE_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Then send a request with your LiteLLM key:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "muse-glimmer-1.5",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Nexlayer models through its translation layer. These requests use Nexlayer's chat completions endpoint.
