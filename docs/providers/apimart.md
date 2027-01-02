---
title: "APIMart API with LiteLLM: Python SDK and Gateway"
sidebar_label: "APIMart"
description: Call GPT, Claude, Gemini, DeepSeek, Grok, Kimi, GLM, Qwen and MiniMax models on APIMart through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# APIMart

<SinceVersion v="1.116.0" />

[APIMart](https://apimart.ai) is a multi-model API platform that serves models from several vendors through one OpenAI-compatible API and one API key. Use the `apimart/` prefix with a model ID from APIMart's model list.

Provider support was added in [PR #55971](https://github.com/BerriAI/litellm/pull/55971). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `apimart/` |
| API key environment variable | `APIMART_API_KEY` |
| Default API base | `https://api.apimart.ai/api/v1` |
| Optional API base override | `APIMART_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [APIMart quick start](https://docs.apimart.ai/en/quickstart) |

## Setup

Create an API key on the [APIMart API keys page](https://apimart.ai/keys) and export it before you start the SDK or proxy:

```bash
export APIMART_API_KEY="your-apimart-api-key"
```

Model IDs have no vendor prefix, so a LiteLLM model name has one slash, for example `apimart/gpt-5.5`. LiteLLM removes the `apimart/` prefix and sends `gpt-5.5` to APIMart. The [APIMart model list](https://apimart.ai/model) shows every model ID, and any of them works with the `apimart/` prefix.

## Models with prices in LiteLLM

| LiteLLM model name | Max input | Max output | Notes |
|---|---|---|---|
| `apimart/gpt-5.5` | 922,000 | 128,000 | images and PDF in, long-context rates above 272K input tokens |
| `apimart/gpt-5.4` | 922,000 | 128,000 | images and PDF in, long-context rates above 272K input tokens |
| `apimart/gpt-6-sol` | 922,000 | 128,000 | images and PDF in, long-context rates above 272K input tokens |
| `apimart/gpt-6.2-sol` | 922,000 | 128,000 | images and PDF in, long-context rates above 272K input tokens |
| `apimart/claude-fable-5.2` | 1,000,000 | 128,000 | images and PDF in, 5 minute and 1 hour cache writes |
| `apimart/claude-opus-5-5` | 1,000,000 | 128,000 | images and PDF in, 5 minute and 1 hour cache writes |
| `apimart/claude-sonnet-5-5` | 1,000,000 | 128,000 | images and PDF in, 5 minute and 1 hour cache writes |
| `apimart/gemini-4-hydrogen` | 1,048,576 | 65,536 | images and PDF in |
| `apimart/grok-4.7` | 500,000 | 128,000 | images in, higher rates from 200K input tokens |
| `apimart/deepseek-v4-pro` | 1,000,000 | 393,216 | time-of-day pricing, see below |
| `apimart/deepseek-v4.1-flash` | 1,000,000 | 393,216 | images in, time-of-day pricing, see below |
| `apimart/kimi-k3` | 1,000,000 | 104,857 | images in |
| `apimart/qwen3.8-max` | 983,616 | 131,072 | images and PDF in |
| `apimart/glm-5.3` | 1,000,000 | 128,000 | |
| `apimart/minimax-m3` | 1,000,000 | 131,072 | images in |

All of these models support tool calls and reasoning, and all of them except `minimax-m3` accept `reasoning_effort`.

LiteLLM tracks costs for `apimart/deepseek-v4-pro` and `apimart/deepseek-v4.1-flash` using [APIMart's daily pricing schedule](https://apimart.ai/model/llm/deepseek). Requests that finish from 00:00 to 14:00 UTC use the standard rates. From 14:00 UTC until midnight, LiteLLM automatically applies half the standard rates for input, cached input, and output.

If your APIMart membership gives you different rates, set `input_cost_per_token`, `cache_read_input_token_cost`, and `output_cost_per_token` in the deployment's `model_info`. For these two DeepSeek models, also set the three discounted rates and `hours_utc: "14:00-00:00"` in [`model_info.off_peak_pricing`](../proxy/off_peak_pricing).

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="apimart/gpt-5.5",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="apimart/gpt-5.5",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Several models reason by default, and reasoning tokens count toward `max_tokens`, so leave room for both. LiteLLM sends `reasoning_effort` to APIMart as you set it.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: gpt-5.5
    litellm_params:
      model: apimart/gpt-5.5
      api_key: os.environ/APIMART_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `APIMART_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your APIMart API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-5.5",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for APIMart models through its translation layer. These requests use APIMart's chat completions endpoint, not native APIMart Messages or Responses endpoints.

A `/v1/responses` request with `previous_response_id` works only on a proxy with a database and `store_prompts_in_spend_logs: true` under `general_settings`, because LiteLLM rebuilds the conversation from its spend logs. See [Session Management](/docs/response_api#session-management). Without that setup, and from the Python SDK, send the earlier turns in `input` instead.
