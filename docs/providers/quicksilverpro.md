---
title: "QuickSilver Pro API with LiteLLM: Python SDK and Gateway"
sidebar_label: "QuickSilver Pro"
description: "Call GPT, Gemini, DeepSeek, GLM, Kimi, and Qwen models on QuickSilver Pro from the LiteLLM Python SDK or AI Gateway, with streaming and tool calls."
---

# QuickSilver Pro

<SinceVersion v="1.118.0" />

Use [QuickSilver Pro](https://quicksilverpro.io) through LiteLLM with the `quicksilverpro/` model prefix. QuickSilver Pro is a prepaid API that serves models from several vendors with one key. LiteLLM reads `QUICKSILVERPRO_API_KEY` and sends Chat Completions, Responses, and Anthropic Messages requests to `https://api.quicksilverpro.io/v1`.

## Get started

Create an API key in the [QuickSilver Pro dashboard](https://quicksilverpro.io/dashboard/) and set it in your environment or secret manager.

```bash
export QUICKSILVERPRO_API_KEY="YOUR_QUICKSILVERPRO_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="quicksilverpro/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
)
print(response.choices[0].message.content)
```

You do not need to set `api_base`. Set `QUICKSILVERPRO_API_BASE` only to send requests to a different base URL.

## Models and pricing

These models have price rows in LiteLLM. Limits and USD prices per million tokens come from the [QuickSilver Pro pricing feed](https://quicksilverpro.io/pricing.json), checked December 30, 2026.

| Model ID | Context window | Max output | Input | Cached input | Output |
| --- | ---: | ---: | ---: | ---: | ---: |
| `deepseek-v4.1-flash-1214` | 1,048,576 | 131,072 | $0.075 | $0.002 | $0.30 |
| `gemini-4-neon` | 1,048,576 | 65,536 | $3.00 | $0.15 | $15.00 |
| `glm-5.3-flash` | 1,048,576 | 131,072 | $0.075 | $0.015 | $0.25 |
| `glm-5.4` | 1,048,576 | 131,072 | $1.54 | $0.286 | $4.84 |
| `gpt-6.2-sol` | 1,050,000 | 128,000 | $2.00 | $0.10 | $10.00 |
| `gpt-6.3-astra` | 1,050,000 | 128,000 | $8.00 | $0.40 | $40.00 |
| `kimi-k3.1-pro` | 1,048,576 | 943,718 | $2.00 | $0.20 | $10.00 |
| `qwen4-35b-a3b` | 1,048,576 | 65,536 | $0.066 | $0.0033 | $0.396 |
| `qwen4-max` | 1,000,000 | 131,072 | $1.50 | $0.075 | $4.50 |

A prompt over 200,000 tokens on `gpt-6.2-sol` or `gpt-6.3-astra` is billed at higher rates, which the pricing feed lists under `long_context`.

Other chat models in the feed work with the same prefix, such as `quicksilverpro/gpt-6-luna`. LiteLLM has no price row for them, so [set custom pricing](../proxy/custom_pricing.md) on the deployment if you need their cost on every endpoint.

## Gateway setup

Install `litellm[proxy]`. Set `QUICKSILVERPRO_API_KEY` on the gateway process and `LITELLM_MASTER_KEY` to a strong key for your gateway clients. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: quicksilverpro-chat
    litellm_params:
      model: quicksilverpro/deepseek-v4.1-flash-1214
      api_key: os.environ/QUICKSILVERPRO_API_KEY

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
    "model": "quicksilverpro-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "max_tokens": 512
  }'
```

Expect HTTP 200 with an assistant message in `choices[0].message.content` and token counts in `usage`.

## Tools and reasoning

All the models in the table accept `tools`, `tool_choice`, and `reasoning_effort`. Your application validates the arguments and runs the tools. See [function calling](../completion/function_call.md). Reasoning and final text share the output budget, so leave room for both in `max_tokens`.

`glm-5.3-flash` does not enforce a `json_schema` response format. Validate the returned data in your application, or use a tool call.

## Endpoint support

LiteLLM sends `/v1/chat/completions`, `/v1/responses`, and `/v1/messages` requests to QuickSilver Pro's own endpoints of the same name. LiteLLM does not route image, audio, or video requests to QuickSilver Pro.
