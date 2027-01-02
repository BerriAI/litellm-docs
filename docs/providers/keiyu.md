---
title: "Keiyu API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Keiyu"
description: "Call open-weight models on Keiyu, including gpt-oss, GLM 5.3, DeepSeek V4.1 Flash and Qwen, from the LiteLLM Python SDK or AI Gateway, with streaming and tools."
---

# Keiyu

Use [Keiyu](https://keiyu.ai) through LiteLLM with the `keiyu/` model prefix. LiteLLM reads `KEIYU_API_KEY` and sends Chat Completions requests to `https://app.keiyu.ai/v1`.

## Get started

Create an account at [app.keiyu.ai](https://app.keiyu.ai), open **API** and create a key. Set it as `KEIYU_API_KEY` in your environment or secret manager. Install `litellm` for the Python SDK, or `litellm[proxy]` for the gateway.

```bash
export KEIYU_API_KEY="YOUR_KEIYU_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="keiyu/gpt-oss-120b",
    messages=[{"role": "user", "content": "Reply with hello."}],
)
print(response.choices[0].message.content)
```

A successful request returns an assistant reply and token usage. You do not need to set `api_base`.

## Models and pricing

Keiyu charges in euros. The prices below are USD per million tokens, converted from the euro prices in the live model catalog at the European Central Bank rate of December 31, 2026 (1 EUR = 1.0585 USD). LiteLLM uses the same figures for cost tracking, so small differences appear when the exchange rate moves. `GET https://app.keiyu.ai/v1/models` returns the current models and euro prices, and needs no key.

| Model ID | Context | Input | Output |
| --- | ---: | ---: | ---: |
| `gpt-oss-120b` | 128,000 | $0.066 | $0.285 |
| `glm-5.3` | 256,000 | $1.124 | $4.999 |
| `deepseek-v4.1-flash-1214` | 256,000 | $0.142 | $0.569 |
| `deepseek-v4.1-flash` | 256,000 | $0.196 | $0.587 |
| `gemma-4-26b-a4b` | 256,000 | $0.123 | $0.379 |
| `llama-3.3-70b` | 128,000 | $0.199 | $0.639 |
| `qwen3.5-397b` | 256,000 | $0.712 | $4.274 |
| `qwen3-235b` | 128,000 | $0.142 | $0.712 |
| `deepseek-v4-pro-0813` | 256,000 | $1.567 | $4.702 |
| `mistral-small-3.2` | 128,000 | $0.107 | $0.283 |
| `gpt-oss-20b` | 128,000 | $0.04 | $0.187 |
| `qwen3-vl-30b-a3b` | 32,000 | $0.237 | $0.854 |

Every model takes text input and returns up to 16,384 tokens. Keiyu uses 8,192 when you do not set `max_tokens`. Reasoning tokens count toward this limit.

## Gateway setup

Set `KEIYU_API_KEY` on the gateway process, and set `LITELLM_MASTER_KEY` to a strong key for gateway clients. Add this deployment to your existing configuration, or save it as `config.yaml` for a new gateway.

```yaml
model_list:
  - model_name: keiyu-chat
    litellm_params:
      model: keiyu/gpt-oss-120b
      api_key: os.environ/KEIYU_API_KEY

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
    "model": "keiyu-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```

Expect HTTP 200 with an assistant message in `choices[0].message.content` and counts in `usage`.

## Streaming

Set `stream=True` and request usage in the final chunk.

```python
from litellm import completion

stream = completion(
    model="keiyu/mistral-small-3.2",
    messages=[{"role": "user", "content": "Reply with hello."}],
    stream=True,
    stream_options={"include_usage": True},
)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
    if getattr(chunk, "usage", None):
        print(chunk.usage)
```

## Tools, structured output and reasoning

Every listed model supports `tools`, `tool_choice` and `response_format`. Use [LiteLLM function calling](../completion/function_call.md) for tool-result continuations and [structured outputs](../completion/json_mode.md) for JSON Schema examples. When a model reasons, the reasoning text is available as `message.reasoning_content`.

Keiyu has no setting for reasoning effort, so `reasoning_effort` has no effect. It also does not use `n`, penalties, log probabilities or `parallel_tool_calls`. LiteLLM raises `UnsupportedParamsError` for these parameters. Set `drop_params=True` to send the request without them.

## Troubleshooting

For `401`, check the key in the gateway process environment. For `402`, check the credits in your Keiyu account. For `404`, compare the model ID without the prefix with `GET https://app.keiyu.ai/v1/models`. For `429`, lower the number of requests that run at the same time. See the [Keiyu API reference](https://keiyu.ai/developers/) for all settings and errors.
