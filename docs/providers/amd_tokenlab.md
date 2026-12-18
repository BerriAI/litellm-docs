---
title: "AMD Token Lab API with LiteLLM: Python SDK and Gateway"
sidebar_label: "AMD Token Lab"
description: "Call DeepSeek V4.1 Flash, Qwen3.8, Gemma 4 and MiniCPM models on AMD Token Lab from the LiteLLM Python SDK or AI Gateway, with streaming, tool calls and reasoning effort."
---

# AMD Token Lab

[AMD Token Lab](https://notebooks.amd.com/tokenlab) gives members of the AMD AI Developer Program free beta access to DeepSeek, Qwen, Gemma and MiniCPM models through an OpenAI-compatible chat completions API. Use the `amd_tokenlab/` prefix with a model id from the [table below](#supported-models).

<SinceVersion v="1.115.0" />

Provider support was added in [PR #55393](https://github.com/BerriAI/litellm/pull/55393). Use this version or a later build that includes the provider.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `amd_tokenlab/` |
| API key environment variable | `AMD_TOKENLAB_API_KEY` |
| Default API base | `https://api.tokenlab.amd.com/v1` |
| Optional API base override | `AMD_TOKENLAB_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [AMD Token Lab](https://notebooks.amd.com/tokenlab) |

## Setup

Join the AMD AI Developer Program, get an API key on the [Token Lab page](https://notebooks.amd.com/tokenlab), and export it before you start the SDK or Gateway:

```bash
export AMD_TOKENLAB_API_KEY="your-amd-tokenlab-api-key"
```

Use `amd_tokenlab/<model-id>` with an id from the [supported models](#supported-models) table, for example `amd_tokenlab/DeepSeek-V4.1-Flash`. LiteLLM removes the `amd_tokenlab/` prefix before it sends the model value to Token Lab.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="amd_tokenlab/DeepSeek-V4.1-Flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="amd_tokenlab/DeepSeek-V4.1-Flash",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

LiteLLM sends `max_completion_tokens` to Token Lab as `max_tokens`, so either parameter sets the output limit.

### Tool calling

Pass OpenAI-format `tools` and read the calls from the response message:

```python
from litellm import completion

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get the current weather in a city",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {"type": "string", "description": "City name, e.g. Austin"}
                },
                "required": ["city"],
            },
        },
    }
]

response = completion(
    model="amd_tokenlab/DeepSeek-V4.1-Flash",
    messages=[{"role": "user", "content": "What's the weather in Austin?"}],
    tools=tools,
    tool_choice="auto",
)

print(response.choices[0].message.tool_calls)
```

Every model in the table supports tool calling except `amd_tokenlab/MiniCPM-V-4.7-1B`. For that model, LiteLLM rejects `tools` with `UnsupportedParamsError` before it calls Token Lab. Set `drop_params=True` to drop the tools and send the rest of the request.

### Reasoning

LiteLLM marks every Token Lab model as a reasoning model, so it accepts `reasoning_effort` for each of them and sends the value to Token Lab unchanged. The LiteLLM catalog lists the levels for three models: `DeepSeek-V4.1-Flash` and `DeepSeek-V4-Flash` take `none`, `minimal`, `low`, `medium`, `high`, `xhigh` and `max`, and `Qwen3.8-27B` takes `none`, `low`, `medium` and `xhigh`. LiteLLM does not check the value against these lists, so pick a level the model takes.

```python
from litellm import completion

response = completion(
    model="amd_tokenlab/DeepSeek-V4.1-Flash",
    messages=[{"role": "user", "content": "Is 1001 a prime number?"}],
    reasoning_effort="high",
    max_tokens=4000,
)

print(response.choices[0].message.reasoning_content)
print(response.choices[0].message.content)
```

Reasoning tokens count toward `max_tokens`. Leave enough room for both, or the response can end before any visible text. When Token Lab returns reasoning text, LiteLLM exposes it as [`reasoning_content`](/docs/reasoning_content) on the message.

## LiteLLM Gateway

Install the proxy with `pip install 'litellm[proxy]'`. Set `AMD_TOKENLAB_API_KEY` on the Gateway process, and set `LITELLM_MASTER_KEY` to a strong key for Gateway clients. The Token Lab key authenticates upstream requests. The master key authenticates your client to LiteLLM.

```bash
export AMD_TOKENLAB_API_KEY="your-amd-tokenlab-api-key"
export LITELLM_MASTER_KEY="sk-your-strong-master-key"
```

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: tokenlab-deepseek-v4.1-flash
    litellm_params:
      model: amd_tokenlab/DeepSeek-V4.1-Flash
      api_key: os.environ/AMD_TOKENLAB_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy:

```bash
litellm --config config.yaml --port 4000
```

In a second terminal with `LITELLM_MASTER_KEY` set, send a request using the configured model alias:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tokenlab-deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

To serve every Token Lab model from one entry, use a [wildcard deployment](/docs/wildcard_routing). Clients then call a model by its full id, such as `amd_tokenlab/Qwen3.8-27B`:

```yaml
model_list:
  - model_name: amd_tokenlab/*
    litellm_params:
      model: amd_tokenlab/*
      api_key: os.environ/AMD_TOKENLAB_API_KEY
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Token Lab models through its translation layer. These requests use Token Lab's chat completions endpoint.

## Supported Models

These Token Lab models are in the LiteLLM catalog with their context windows and output caps. The ids match Token Lab's `/v1/models` list. A model Token Lab adds later also works with the `amd_tokenlab/` prefix before it is in the catalog, and LiteLLM treats it as supporting tool calling and reasoning.

| Model | Context window | Max output tokens | Vision | Tool calling |
|-------|----------------|-------------------|--------|--------------|
| `amd_tokenlab/DeepSeek-V4.1-Flash` | 1,048,576 | 384,000 | Yes | Yes |
| `amd_tokenlab/DeepSeek-V4-Flash` | 1,048,576 | 384,000 | No | Yes |
| `amd_tokenlab/Qwen3.8-27B` | 262,144 | 32,768 | Yes | Yes |
| `amd_tokenlab/Gemma-4-31B-IT` | 262,144 | 32,768 | Yes | Yes |
| `amd_tokenlab/MiniCPM-V-4.7-35B-A3B` | 262,144 | 32,768 | Yes | Yes |
| `amd_tokenlab/MiniCPM-V-4.7-1B` | 200,000 | 32,768 | Yes | No |
| `amd_tokenlab/MiniCPM5-2B` | 131,072 | 131,072 | No | Yes |

Token Lab is free during its beta, and the catalog prices every model above at $0, so LiteLLM records $0 spend for these calls.
