---
title: "Flatkey API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Flatkey"
description: "Call the text models of Flatkey, an AI infrastructure platform, from the LiteLLM Python SDK or AI Gateway, with streaming, tool calls and cost tracking."
---

# Flatkey

<SinceVersion v="1.117.0" />

[Flatkey](https://flatkey.ai) is an AI infrastructure platform: one key and one prepaid balance for image (Nano Banana 3, GPT Image), video (Seedance, Kling) and text models. This provider covers the text models. Use the `flatkey/` prefix with a model ID from Flatkey's model list.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `flatkey/` |
| API key environment variable | `FLATKEY_API_KEY` |
| Default API base | `https://router.flatkey.ai/v1` |
| Optional API base override | `FLATKEY_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [docs.flatkey.ai](https://docs.flatkey.ai) |

## Setup

Create an API key in the [Flatkey console](https://console.flatkey.ai/keys), add credit, and export the key before you start the SDK or proxy.

```bash
export FLATKEY_API_KEY="your-flatkey-api-key"
pip install litellm
```

`GET https://router.flatkey.ai/v1/models` lists the IDs your key can use.

## Models with prices in LiteLLM

These are Flatkey's prices in USD per million tokens, checked on December 26, 2026. The [price list](https://flatkey.ai/api/models/price-index) is public and shows the current ones.

| LiteLLM model name | Input | Cached input | Output |
|---|---:|---:|---:|
| `flatkey/deepseek-v4-1-flash-1214` | $0.12 | $0.0024 | $0.48 |
| `flatkey/deepseek-v4-1-flash` | $0.12 | $0.0024 | $0.48 |
| `flatkey/deepseek-v4-flash` | $0.09 | $0.0018 | $0.36 |
| `flatkey/deepseek-v4-pro` | $0.528 | $0.0176 | $1.584 |
| `flatkey/glm-5.3` | $1.12 | $0.208 | $3.52 |
| `flatkey/glm-5.2` | $1.12 | $0.208 | $3.52 |
| `flatkey/kimi-k3.1-pro` | $2.00 | $0.20 | $10.00 |
| `flatkey/kimi-k3` | $2.40 | $0.24 | $12.00 |
| `flatkey/qwen4-max` | $1.20 | $0.06 | $3.60 |
| `flatkey/qwen3.8-flash` | $0.12 | $0.0128 | $0.376 |
| `flatkey/MiniMax-M4` | $0.64 | $0.04 | $2.48 |
| `flatkey/MiniMax-M3.1-Flash` | $0.12 | $0.012 | $0.48 |

The DeepSeek rows show the off-peak price. From Monday to Friday, 01:00 to 04:00 and 06:00 to 10:00 UTC, these models cost twice as much, and LiteLLM bills each request at the rate of its hour. Flatkey also charges the off-peak price on public holidays in China, which LiteLLM does not know about, so its cost for a request in those hours is too high on such a day.

A model that LiteLLM has no price for still works with the `flatkey/` prefix. Its requests keep their tools and are logged without a cost.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="flatkey/deepseek-v4-1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the chunks.

```python
from litellm import completion

response = completion(
    model="flatkey/deepseek-v4-1-flash-1214",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

These models reason before they answer, and reasoning tokens count toward `max_tokens`. A low limit can use up the whole budget before the first word of the answer, so leave room for both. On `deepseek-v4-1-flash-1214`, `deepseek-v4-flash`, and `deepseek-v4-pro` you can switch reasoning off with `extra_body={"thinking": {"type": "disabled"}}`.

### Tool calls

```python
from litellm import completion

response = completion(
    model="flatkey/glm-5.3",
    messages=[{"role": "user", "content": "What is the weather in Lisbon?"}],
    tools=[
        {
            "type": "function",
            "function": {
                "name": "get_weather",
                "description": "Get the current weather for a city",
                "parameters": {
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                    "required": ["city"],
                },
            },
        }
    ],
    tool_choice="auto",
)

print(response.choices[0].message.tool_calls)
```

Your application runs the tool and sends the result back in a `tool` message. See [function calling](../completion/function_call.md).

## LiteLLM Gateway

Save this configuration as `config.yaml`.

```yaml
model_list:
  - model_name: deepseek-flash
    litellm_params:
      model: flatkey/deepseek-v4-1-flash-1214
      api_key: os.environ/FLATKEY_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `FLATKEY_API_KEY` and `LITELLM_MASTER_KEY` set in its environment.

```bash
litellm --config config.yaml
```

Send a request from another terminal that has `LITELLM_MASTER_KEY` set.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

The gateway also accepts `/v1/responses` and `/v1/messages` requests for these models and translates them to chat completions.

## Errors

For `401`, check the API key. A `402` means that the prepaid balance is used up, so add credit in the console. A `404` names a model that your key cannot use, together with similar IDs.
