---
title: "GMI Cloud API with LiteLLM: Python SDK and Gateway"
sidebar_label: "GMI Cloud"
description: "Use DeepSeek, GLM, Kimi, Claude and GPT models on GMI Cloud from the LiteLLM Python SDK or AI Gateway, with streaming and tool calling."
---

# GMI Cloud

## Overview

| Property | Details |
|-------|-------|
| Description | GMI Cloud is a GPU cloud infrastructure provider offering access to top AI models including Claude, GPT, DeepSeek, Gemini, and more through OpenAI-compatible APIs. |
| Provider Route on LiteLLM | `gmi/` |
| Link to Provider Doc | [GMI Cloud Docs ↗](https://docs.gmicloud.ai) |
| Base URL | `https://api.gmi-serving.com/v1` |
| Supported Operations | [`/chat/completions`](/docs/providers/gmi#usage---litellm-python-sdk), [`/models`](#supported-models) |

<br />

## What is GMI Cloud?

GMI Cloud is a venture-backed digital infrastructure company ($82M+ funding) providing:
- **Top-tier GPU Access**: NVIDIA H100 GPUs for AI workloads
- **Multiple AI Models**: Claude, GPT, DeepSeek, Gemini, Kimi, Qwen, and more
- **OpenAI-Compatible API**: Drop-in replacement for OpenAI SDK
- **Global Infrastructure**: Data centers in US (Colorado) and APAC (Taiwan)

## Required Variables

```python showLineNumbers title="Environment Variables"
os.environ["GMI_API_KEY"] = ""  # your GMI Cloud API key
```

Get your GMI Cloud API key from [console.gmicloud.ai](https://console.gmicloud.ai).

## Usage - LiteLLM Python SDK

### Non-streaming

```python showLineNumbers title="GMI Cloud Non-streaming Completion"
import os
import litellm
from litellm import completion

os.environ["GMI_API_KEY"] = ""  # your GMI Cloud API key

messages = [{"content": "What is the capital of France?", "role": "user"}]

# GMI Cloud call
response = completion(
    model="gmi/deepseek-ai/DeepSeek-V4.1-Flash",
    messages=messages
)

print(response)
```

### Streaming

```python showLineNumbers title="GMI Cloud Streaming Completion"
import os
import litellm
from litellm import completion

os.environ["GMI_API_KEY"] = ""  # your GMI Cloud API key

messages = [{"content": "Write a short poem about AI", "role": "user"}]

# GMI Cloud call with streaming
response = completion(
    model="gmi/zai-org/GLM-5.3",
    messages=messages,
    stream=True
)

for chunk in response:
    print(chunk)
```

### Tool calling

```python showLineNumbers title="GMI Cloud Tool Calling"
import os
from litellm import completion

os.environ["GMI_API_KEY"] = ""  # your GMI Cloud API key

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get the weather for a city",
            "parameters": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        },
    }
]

response = completion(
    model="gmi/deepseek-ai/DeepSeek-V4.1-Flash",
    messages=[{"role": "user", "content": "What is the weather in Paris?"}],
    tools=tools,
)

print(response.choices[0].message.tool_calls)
```

## Usage - LiteLLM Proxy Server

### 1. Save keys in your environment

The proxy also needs a master key, which clients send with each request.

```bash
export GMI_API_KEY=""
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
```

### 2. Add the models to `config.yaml`

```yaml
model_list:
  - model_name: deepseek-flash
    litellm_params:
      model: gmi/deepseek-ai/DeepSeek-V4.1-Flash
      api_key: os.environ/GMI_API_KEY
  - model_name: glm
    litellm_params:
      model: gmi/zai-org/GLM-5.3
      api_key: os.environ/GMI_API_KEY
```

### 3. Start the proxy

```bash
litellm --config config.yaml
```

### 4. Send a request

Run this in a shell where `LITELLM_MASTER_KEY` is set to the same value.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "deepseek-flash", "messages": [{"role": "user", "content": "Hello"}]}'
```

## Supported Models

A selection of GMI Cloud models. Context lengths are the ones stated on each model's GMI Cloud page; see the [full model list](https://docs.gmicloud.ai/model-quickstarts/text/overview) for the rest.

| Model | Model ID | Context Length (tokens) |
|-------|----------|-------------------------|
| [DeepSeek V4.1 Flash](https://docs.gmicloud.ai/model-quickstarts/text/deepseek-ai-deepseek-v4-1-flash) | `gmi/deepseek-ai/DeepSeek-V4.1-Flash` | 1,048,575 |
| [GLM 5.3](https://docs.gmicloud.ai/model-quickstarts/text/zai-org-glm-5-3) | `gmi/zai-org/GLM-5.3` | 1,048,576 |
| [Kimi K3.1 Pro](https://docs.gmicloud.ai/model-quickstarts/text/moonshotai-kimi-k3-1-pro) | `gmi/moonshotai/kimi-k3.1-pro` | 1,048,576 |
| [GPT-6.1 Sol](https://docs.gmicloud.ai/model-quickstarts/text/openai-gpt-6-1-sol) | `gmi/openai/gpt-6.1-sol` | 1,050,000 |
| [Gemini 3.8 Flash](https://docs.gmicloud.ai/model-quickstarts/text/google-gemini-3-8-flash) | `gmi/google/gemini-3.8-flash` | 1,048,576 |
| [Claude Sonnet 4.6](https://docs.gmicloud.ai/model-quickstarts/text/anthropic-claude-sonnet-4-6) | `gmi/anthropic/claude-sonnet-4.6` | Not stated |

GMI's [model list](https://docs.gmicloud.ai/model-quickstarts/text/overview) doesn't include these IDs that this page named before: `anthropic/claude-opus-4`, `openai/gpt-5.2`, `openai/gpt-5.1`, `openai/gpt-5`, `openai/gpt-4o`, `openai/gpt-4o-mini`, `google/gemini-3-pro-preview`, `moonshotai/Kimi-K2-Thinking`, `MiniMaxAI/MiniMax-M2.1` and `Qwen/Qwen3-VL-235B-A22B-Instruct-FP8`. If your config uses one of them, check that it still responds.

## Supported OpenAI Parameters

GMI Cloud supports all standard OpenAI-compatible parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `messages` | array | **Required**. Array of message objects with 'role' and 'content' |
| `model` | string | **Required**. Model ID from available models |
| `stream` | boolean | Optional. Enable streaming responses |
| `tools` | array | Optional. Function definitions the model can call |
| `temperature` | float | Optional. Sampling temperature |
| `top_p` | float | Optional. Nucleus sampling parameter |
| `max_tokens` | integer | Optional. Maximum tokens to generate |
| `frequency_penalty` | float | Optional. Penalize frequent tokens |
| `presence_penalty` | float | Optional. Penalize tokens based on presence |
| `stop` | string/array | Optional. Stop sequences |
| `response_format` | object | Optional. JSON mode with `{"type": "json_object"}` |

## Additional Resources

- [GMI Cloud Website](https://www.gmicloud.ai)
- [GMI Cloud Documentation](https://docs.gmicloud.ai)
- [GMI Cloud Console](https://console.gmicloud.ai)
