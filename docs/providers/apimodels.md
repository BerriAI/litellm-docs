---
title: "APIMODELS with LiteLLM: Python SDK and AI Gateway"
sidebar_label: "APIMODELS"
description: "Call GPT, Claude, Gemini, and multimodal models on APIMODELS through LiteLLM using the openai/ prefix, Python SDK, or LiteLLM Proxy config.yaml."
---

# APIMODELS

{/* keep-version-note */}

## Overview

| Property | Details |
| --- | --- |
| Description | [APIMODELS](https://apimodels.app) is a unified AI model gateway offering transparent pay-as-you-go pricing across language, image, and video models, plus a hosted MCP endpoint. |
| Provider Route on LiteLLM | `openai/` with `api_base="https://api.apimodels.app/v1"` |
| Documentation | [APIMODELS Docs](https://apimodels.app/docs) |
| Reliability & Status | [APIMODELS Reliability](https://apimodels.app/reliability) |
| OpenAI-Compatible Base URL | `https://api.apimodels.app/v1` |
| Anthropic-Compatible Base URL | `https://api.apimodels.app` (`/v1/messages`) |
| Hosted MCP Endpoint | `https://api.apimodels.app/mcp` |
| Supported OpenAI-Compatible Endpoints | `/v1/chat/completions`, `/v1/responses`, `/v1/embeddings`, `/v1/images/generations` |

## Authentication

Create an API key from the [APIMODELS API Keys](https://apimodels.app/api-keys) dashboard and export it as an environment variable:

```bash
export APIMODELS_API_KEY="sk-your-apimodels-api-key"
```

## Usage with LiteLLM Python SDK

Prefix the APIMODELS model ID with `openai/` and pass `api_base="https://api.apimodels.app/v1"`.

```python
import os
from litellm import completion

response = completion(
    model="openai/gpt-6-luna",
    api_key=os.environ["APIMODELS_API_KEY"],
    api_base="https://api.apimodels.app/v1",
    messages=[{"role": "user", "content": "Hello from LiteLLM!"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python
import os
from litellm import completion

response = completion(
    model="openai/claude-opus-5-5",
    api_key=os.environ["APIMODELS_API_KEY"],
    api_base="https://api.apimodels.app/v1",
    messages=[{"role": "user", "content": "Summarize how OpenAI-compatible gateways work."}],
    stream=True,
)

for chunk in response:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)
```

## Usage with LiteLLM Proxy Server

Add your APIMODELS models to `config.yaml` using the `openai/` prefix and `api_base`:

```yaml
model_list:
  - model_name: gpt-6-luna
    litellm_params:
      model: openai/gpt-6-luna
      api_base: https://api.apimodels.app/v1
      api_key: os.environ/APIMODELS_API_KEY

  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_base: https://api.apimodels.app/v1
      api_key: os.environ/APIMODELS_API_KEY

  - model_name: claude-opus-5-5
    litellm_params:
      model: openai/claude-opus-5-5
      api_base: https://api.apimodels.app/v1
      api_key: os.environ/APIMODELS_API_KEY

  - model_name: gemini-4-neon
    litellm_params:
      model: openai/gemini-4-neon
      api_base: https://api.apimodels.app/v1
      api_key: os.environ/APIMODELS_API_KEY
```

Start the LiteLLM Proxy:

```bash
litellm --config config.yaml
```

## Example Models

APIMODELS provides access to text, image, and video models under one API key with transparent pay-as-you-go pricing (including per-second billing for video generation):

| Model ID | Modality | Notes |
| --- | --- | --- |
| `gpt-6-luna` | Text / Reasoning | OpenAI-compatible chat & responses |
| `gpt-6.3-astra` | Text / Reasoning | OpenAI-compatible chat & responses |
| `claude-opus-5-5` | Text / Reasoning | Available via OpenAI-compatible and `/v1/messages` |
| `gemini-4-neon` | Text / Multimodal | OpenAI-compatible chat & responses |
| `nano-banana-3` | Image Generation | Supported via `/v1/images/generations` |
| `seedance-2.0-mini` | Video Generation | Per-second billing (`$0.0225/s`) |
| `kling-4.5` | Video Generation | Per-second billing (`$0.04165/s` draft) |

See the [APIMODELS Documentation](https://apimodels.app/docs) for the full catalog and endpoint reference.
