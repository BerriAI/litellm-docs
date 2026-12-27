---
title: "Qubrid AI API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Qubrid AI"
description: Call Qwen, DeepSeek, GLM, Kimi, and other models on Qubrid AI through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Qubrid AI

[Qubrid AI](https://www.qubrid.com) serves GPT-OSS, Nemotron, Qwen, DeepSeek, GLM, Kimi, and MiniMax models through an OpenAI-compatible API. Use the `qubrid/` prefix with a model ID from the [model list](https://www.qubrid.com/models).

Provider support was added in [PR #61878](https://github.com/BerriAI/litellm/pull/61878). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `qubrid/` |
| API key environment variable | `QUBRID_API_KEY` |
| Default API base | `https://api.qubrid.com/v1` |
| Optional API base override | `QUBRID_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Qubrid chat completions](https://www.qubrid.com/docs/chat-completions) |

## Setup

Create an API key in the [Qubrid console](https://app.qubrid.com) and export it:

```bash
export QUBRID_API_KEY="your-qubrid-api-key"
```

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `qubrid/openai/gpt-oss-120b` | 128K | |
| `qubrid/nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16` | 256K | |
| `qubrid/qwen4-35b-a3b-sg` | 1M | images in |
| `qubrid/qwen4-max` | 1M | images in |
| `qubrid/qwen3.8-flash` | 1M | images in |
| `qubrid/deepseek-v4.1-flash-1214` | 1M | images in, input and output at half price from 14:00 to 24:00 UTC |
| `qubrid/glm-5.4-sg` | 1M | images in |
| `qubrid/kimi-k3.1-pro` | 1M | images in |
| `qubrid/MiniMax-M4` | 1M | images in |
| `qubrid/MiniMax-M3.1-Flash` | 1M | images in |

All of them support tool calls and reasoning. Any other chat model ID from Qubrid works too, but LiteLLM has no price for it.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="qubrid/openai/gpt-oss-120b",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

Pass `stream=True` to stream. Reasoning tokens count toward `max_tokens`, so leave room for both.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: gpt-oss-120b
    litellm_params:
      model: qubrid/openai/gpt-oss-120b
      api_key: os.environ/QUBRID_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `QUBRID_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

[Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests also work. LiteLLM translates them to Qubrid's chat completions endpoint.
