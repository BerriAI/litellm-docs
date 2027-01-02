---
title: Silk Compute with LiteLLM
sidebar_label: Silk Compute
description: Call Silk Compute's abliterated Kimi K3.1 Pro, GLM-5.4, DeepSeek V4.1 Flash 1214, Hy4, Qwen4, and Ergo models from the LiteLLM Python SDK or proxy.
---

# Silk Compute

<SinceVersion v="1.117.0" />

Use [Silk Compute](https://silkcompute.com) through LiteLLM with the `silkcompute/` model prefix. LiteLLM reads `SILKCOMPUTE_API_KEY` first and falls back to `SILK_API_KEY`. Requests go to `https://api.silkcompute.com/v1` by default, and `SILKCOMPUTE_API_BASE` overrides that base URL.

Silk Compute serves abliterated open-weight models with a 1,048,576-token context window, streaming, and tool calling. Prompts and model outputs are not stored.

## Get started

Create an API key in the [Silk Compute dashboard](https://platform.silkcompute.com) and add a monthly plan or prepaid credit. Export the key in your environment.

```bash
export SILKCOMPUTE_API_KEY="YOUR_SILKCOMPUTE_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="silkcompute/glm-5.4-uncensored",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
)
print(response.choices[0].message.content)
```

A successful request returns an assistant reply and token usage. You do not need to set `api_base`.

## Models and pricing

The [Silk Compute model catalog](https://silkcompute.com/models) publishes these limits and USD prices per million tokens, checked December 29, 2026. Every model has a 1,048,576-token context window and supports streaming and tool calling.

| Model ID | Max output | Input | Cached input | Output | Modalities |
| --- | ---: | ---: | ---: | ---: | --- |
| `kimi-k3.1-pro-uncensored` | 943,718 | $2.80 | $0.28 | $8.00 | Text, image, video |
| `hy4-uncensored` | 65,536 | $1.60 | $0.30 | $3.20 | Text, image |
| `deepseek-v4.1-flash-1214-uncensored` | 131,072 | $0.24 | $0.042 | $0.90 | Text, image |
| `glm-5.4-uncensored` | 131,072 | $1.20 | $0.16 | $2.20 | Text, image |
| `glm-5.3-uncensored` | 131,072 | $1.50 | $0.30 | $3.00 | Text |
| `glm-5.3-flash-uncensored` | 131,072 | $0.24 | $0.06 | $1.00 | Text, image |
| `qwen4-35b-a3b-uncensored` | 131,072 | $0.10 | $0.012 | $0.30 | Text, image, video |
| `ergo-1.0-cyber` | 131,072 | $1.20 | $0.036 | $3.60 | Text |

Prefix any model ID with `silkcompute/`, such as `silkcompute/kimi-k3.1-pro-uncensored` or `silkcompute/qwen4-35b-a3b-uncensored`. All eight models share the same API key and base URL.

## LiteLLM proxy

Install `litellm[proxy]`. Set `SILKCOMPUTE_API_KEY` or `SILK_API_KEY` on the proxy process and set `LITELLM_MASTER_KEY` to a separate key that starts with `sk-`. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: silk-glm
    litellm_params:
      model: silkcompute/glm-5.4-uncensored
      api_key: os.environ/SILKCOMPUTE_API_KEY
  - model_name: silk-qwen
    litellm_params:
      model: silkcompute/qwen4-35b-a3b-uncensored
      api_key: os.environ/SILKCOMPUTE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy.

```bash
litellm --config config.yaml --port 4000
```

In a second terminal with `LITELLM_MASTER_KEY` set, send a chat completion request.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "silk-glm",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "max_tokens": 512,
    "reasoning_effort": "low"
  }'
```

Expect HTTP 200 with an assistant reply in `choices[0].message.content` and token counts in `usage`.

## Streaming and prompt caching

```python
from litellm import completion

stream = completion(
    model="silkcompute/qwen4-35b-a3b-uncensored",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=256,
    reasoning_effort="low",
    stream=True,
    stream_options={"include_usage": True},
)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
    if getattr(chunk, "usage", None):
        print(chunk.usage)
```

LiteLLM calculates cached input cost from `usage.prompt_tokens_details.cached_tokens`. Cached tokens are priced at the cached input rate instead of the regular input rate.

## Tool calling and reasoning

All eight models support OpenAI-format tool calling with `tools` and `tool_choice`, plus `reasoning_effort` values `low`, `high`, and `max`. Reasoning tokens count toward `max_tokens`. See [function calling](../completion/function_call.md) for multi-turn tool loops.

## Endpoint support

LiteLLM forwards `/v1/chat/completions`, `/v1/completions`, `/v1/responses`, and `/v1/messages` directly to Silk Compute's matching endpoints. The `/v1/responses` endpoint is stateless, so `background` and `previous_response_id` are rejected by the upstream API, and LiteLLM handles WebSocket Responses locally because Silk Compute does not expose a WebSocket endpoint.

For `401`, check that `SILKCOMPUTE_API_KEY` or `SILK_API_KEY` is valid. For `402` or insufficient credit errors, check your balance at [platform.silkcompute.com](https://platform.silkcompute.com). Confirm the current model list at `GET https://api.silkcompute.com/v1/models`.
