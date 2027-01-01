---
title: "Oathbreaker API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Oathbreaker"
description: "Call Oathbreaker's abliterated GLM-5.4, GLM-5.3, DeepSeek V4.1 Flash, Kimi K3.1 Pro, Qwen4 35B-A3B, Hy4.1 Flash, and Muse Glimmer 1.5 models from the LiteLLM Python SDK or AI Gateway, with streaming and tool calls."
---

# Oathbreaker

<SinceVersion v="1.117.0" />

Use [Oathbreaker AI](https://oathbreaker.ai) through LiteLLM with the `oathbreaker/` model prefix. LiteLLM reads `OATHBREAKER_API_KEY` and sends Chat Completions, Responses, and Anthropic Messages requests to `https://oathbreaker.ai/v1`.

Oathbreaker serves abliterated variants of Z.ai GLM-5.4, GLM-5.3, GLM-5.3 Flash, DeepSeek V4.1 Flash (1214 and Fast 1017), Moonshot AI Kimi K3.1 Pro, Qwen4-35B-A3B, Tencent Hy4.1 Flash, and Meta Muse Glimmer 1.5. It provides the gateway and account experience. See the [GLM-5.4](https://oathbreaker.ai/models/glm-5-4-abliterated), [GLM-5.3](https://oathbreaker.ai/models/glm-5-3-abliterated), [Flash](https://oathbreaker.ai/models/glm-5-3-flash-abliterated), [DeepSeek 1214](https://oathbreaker.ai/models/deepseek-v4-1-flash-1214-abliterated), [DeepSeek](https://oathbreaker.ai/models/deepseek-v4-1-flash-abliterated), [Kimi](https://oathbreaker.ai/models/kimi-k3-1-pro-abliterated), [Qwen4](https://oathbreaker.ai/models/qwen4-35b-a3b-abliterated), [Hy4.1 Flash](https://oathbreaker.ai/models/hy4-1-flash-abliterated), and [Muse Glimmer 1.5](https://oathbreaker.ai/models/muse-glimmer-1-5-abliterated) details for model provenance.

## Get started

Create an API key and add prepaid credit in your [Oathbreaker account](https://oathbreaker.ai). Set the key in your environment or secret manager.

```bash
export OATHBREAKER_API_KEY="YOUR_OATHBREAKER_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="oathbreaker/oathbreaker-glm-5.3",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
    timeout=650,
    num_retries=0,
)
print(response.choices[0].message.content)
```

A successful request returns an assistant reply and token usage. You do not need to set `api_base`.

## Models and pricing

The [provider documentation](https://oathbreaker.ai/docs) and [pricing](https://oathbreaker.ai/pricing) publish these limits and USD prices per million tokens, checked December 30, 2026. The context window is the `context_length` that `GET https://oathbreaker.ai/v1/models` reports, and it is the `max_input_tokens` LiteLLM records.

| Model ID | Context window | Max output | Input | Cached input | Output |
| --- | ---: | ---: | ---: | ---: | ---: |
| `oathbreaker-glm-5.4` | 1,048,576 | 32,768 | $3.00 | $0.30 | $4.00 |
| `oathbreaker-glm-5.3` | 1,048,576 | 32,768 | $3.00 | $0.30 | $4.00 |
| `oathbreaker-glm-5.3-flash` | 1,048,576 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash-1214` | 1,048,576 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash` | 1,048,576 | 32,768 | $0.40 | $0.05 | $1.20 |
| `oathbreaker-deepseek-v4.1-flash-fast` | 1,048,576 | 32,768 | $0.50 | $0.05 | $1.50 |
| `oathbreaker-kimi-k3.1-pro` | 524,288 | 24,576 | $4.50 | $0.45 | $7.00 |
| `oathbreaker-qwen4-35b-a3b` | 524,288 | 24,576 | $0.16 | $0.02 | $0.48 |
| `oathbreaker-hy4.1-flash` | 356,882 | 32,768 | $0.16 | $0.02 | $0.48 |
| `oathbreaker-muse-glimmer-1.5` | 131,072 | 20,480 | $0.16 | $0.02 | $0.48 |

Use the model ID with the `oathbreaker/` prefix, such as `oathbreaker/oathbreaker-deepseek-v4.1-flash-1214`, in the SDK or gateway configuration. All ten models use the same API key and base URL. `oathbreaker-deepseek-v4.1-flash-1214` is pinned to the December 2026 1214 checkpoint (`oathbreaker-deepseek-v4.1-flash` also serves 1214 on its primary route, while DeepSeek V4.1 Flash Fast stays on the 1017 checkpoint). Qwen4 35B-A3B, Hy4.1 Flash, and Muse Glimmer 1.5 share the lowest price, and Qwen4 35B-A3B is suited to background and bulk agent work. GLM-5.4, Kimi K3.1 Pro, and Qwen4 35B-A3B use 8,192 output tokens when a request sets no output budget. Hy4.1 Flash uses its full 32,768 and Muse Glimmer 1.5 its full 20,480, because both reason before they answer.

For the Kimi, Qwen4, Hy4.1 Flash, and Muse Glimmer 1.5 models the provider admits a request by a larger budget that also covers framing and the requested output (`context_window` in the model list): 1,048,576 estimated tokens for Kimi and Qwen4, 713,765 for Hy4.1 Flash, and 262,144 for Muse Glimmer 1.5. A request body can be at most 6 MiB, or 4,282,590 bytes on Hy4.1 Flash. On Muse Glimmer 1.5 the text can be at most 1,572,864 bytes, and image data is counted on its own.

Input, safety headroom, and requested output share the context budget. Reasoning tokens count toward output. All models except `oathbreaker-glm-5.3` and `oathbreaker-hy4.1-flash` accept inline base64 data-URL image input (PNG, JPEG, WebP, or GIF, up to 64 images and 4 MiB of base64 data per request; remote image URLs are refused). Those two accept text only. Audio and embeddings are not supported.

## Gateway setup

Install `litellm[proxy]`. Set `OATHBREAKER_API_KEY` on the gateway process and `LITELLM_MASTER_KEY` to a strong key for your gateway clients. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: oathbreaker-chat
    litellm_params:
      model: oathbreaker/oathbreaker-glm-5.3
      api_key: os.environ/OATHBREAKER_API_KEY
      max_tokens: 512
      reasoning_effort: low
      timeout: 650
      max_retries: 0

router_settings:
  num_retries: 0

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
    "model": "oathbreaker-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "max_tokens": 512,
    "reasoning_effort": "low"
  }'
```

Expect HTTP 200 with an assistant message in `choices[0].message.content` and token counts in `usage`.

## Streaming and cache accounting

```python
from litellm import completion

stream = completion(
    model="oathbreaker/oathbreaker-glm-5.3",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
    stream=True,
    stream_options={"include_usage": True},
    timeout=650,
    num_retries=0,
)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
    if getattr(chunk, "usage", None):
        print(chunk.usage)
```

The service includes final usage in the stream. LiteLLM calculates cached-input cost from `usage.prompt_tokens_details.cached_tokens`. Cached tokens are a subset of prompt tokens, so they are not also charged at the ordinary input rate. A repeated prompt does not guarantee a cache hit.

## Tools and reasoning

Chat Completions supports `tools`, `tool_choice`, and `parallel_tool_calls`. Your application validates arguments and executes tools. Return a tool result for every requested call, preserving the assistant's `reasoning_content` when present. See [function calling](../completion/function_call.md).

Use `reasoning_effort="low"`, `"high"`, or `"max"`. When a request omits it, GLM-5.4, GLM-5.3, GLM-5.3 Flash, Kimi K3.1 Pro, and Muse Glimmer 1.5 use `high` with or without tools, and the other models use their own default. Hy4.1 Flash always reasons at `high`, whichever value a request sends. Both `max_tokens` and `max_completion_tokens` are accepted, but use only one per request. Reasoning and final text share that output budget.

The endpoint accepts `response_format` for JSON objects and schemas, but does not guarantee strict schema enforcement. Validate the returned data in your application. LiteLLM marks these models as accepting `json_schema` response formats.

## Endpoint support and retries

LiteLLM sends `/v1/chat/completions`, `/v1/responses`, and `/v1/messages` requests to Oathbreaker's own endpoints of the same name, so Claude Code and Codex reach it without a format translation. Chat Completions requests that carry a field Oathbreaker rejects, such as `stop` or `prompt_cache_key`, answer 400 unless `drop_params` is on.

Requests have a ten-minute upstream deadline. A client timeout does not prove that generation stopped. Check account usage and held credit before repeating a timed-out request. The examples disable automatic retries.

For `401`, check the API key. For insufficient-credit errors, check your prepaid balance. For `429`, follow the provider's retry guidance. Confirm the model alias through `GET https://oathbreaker.ai/v1/models` (no key required).
