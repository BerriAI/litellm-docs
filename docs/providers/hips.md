---
title: "HIPS API with LiteLLM: Python SDK and Gateway"
sidebar_label: "HIPS"
description: "Call open-weight chat models on HIPS from the LiteLLM Python SDK or AI Gateway, with streaming, tool calls and reasoning effort."
---

# HIPS

<SinceVersion v="1.117.0" />

[HIPS](https://hips.com) is an AI inference marketplace that serves open-weight models from a distributed GPU network. Use it through LiteLLM with the `hips/` model prefix. LiteLLM reads `HIPS_API_KEY` and sends requests to `https://ai.hips.com/v1`. Set `HIPS_API_BASE` to use another base URL.

## Get started

Create an API key in the [HIPS Console](https://console.hips.com) and set it in your environment or secret manager.

```bash
export HIPS_API_KEY="sk-your-key"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="hips/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
)
print(response.choices[0].message.content)
```

## Streaming and tool calls

```python
from litellm import completion

tools = [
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
]

stream = completion(
    model="hips/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "What is the weather in Paris?"}],
    tools=tools,
    stream=True,
    stream_options={"include_usage": True},
)
for chunk in stream:
    print(chunk)
```

`tools`, `tool_choice` and `parallel_tool_calls` are supported. Your application runs the tools and returns a tool result for each call. See [function calling](../completion/function_call.md). `reasoning_effort` applies to reasoning models.

## Models and pricing

The [HIPS model list](https://hips.com/api/models) publishes the context window and the price in USD per million tokens for each model. Use the model ID with the `hips/` prefix, such as `hips/glm-5.3` or `hips/qwen3.8-27b`.

LiteLLM records the Certified pool price of each model. HIPS bills the price of the pool that served the request, so a bill can differ from the LiteLLM estimate.

## Gateway setup

Install `litellm[proxy]`. Set `HIPS_API_KEY` on the gateway process and `LITELLM_MASTER_KEY` to a strong key for your gateway clients. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: "hips/*"
    litellm_params:
      model: "hips/*"
      api_key: os.environ/HIPS_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
litellm --config config.yaml --port 4000
```

In a second terminal with `LITELLM_MASTER_KEY` set, send a request.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "hips/deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```

## Endpoint support

LiteLLM sends chat completions to HIPS. It translates `/v1/responses` and `/v1/messages` requests to chat completions.

HIPS does not accept `functions`, `function_call`, `modalities`, `audio`, `prediction`, `web_search_options`, `service_tier`, `prompt_cache_retention`, `n` above 1 or `store=true`. LiteLLM raises `UnsupportedParamsError` for these unless `drop_params` is on.
