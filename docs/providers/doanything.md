---
title: "DoAnything API with LiteLLM: Python SDK and Gateway"
sidebar_label: "DoAnything"
description: "Call DoAnything's abliterated and original GLM, DeepSeek, Kimi K3.1 Pro and Qwen4 models from the LiteLLM Python SDK or AI Gateway, with streaming and tool calls."
---

# DoAnything

Use [DoAnything](https://doanything.dev) through LiteLLM with the `doanything/` model prefix. LiteLLM reads `DOANYTHING_API_KEY` and sends Chat Completions, Responses, and Anthropic Messages requests to `https://api.doanything.dev/v1`.

DoAnything serves abliterated variants of GLM 5.4, GLM 5.3, GLM 5.3 Flash, DeepSeek V4.1 Flash 1214, Kimi K3.1 Pro and Qwen4 35B-A3B, together with the original DeepSeek V4.1 Flash and Kimi K3.1 Pro.

## Get started

Create an API key in the [DoAnything console](https://doanything.dev/console/keys) and add balance. Set the key in your environment or secret manager.

```bash
export DOANYTHING_API_KEY="YOUR_DOANYTHING_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="doanything/glm-5.4-abliterated",
    messages=[{"role": "user", "content": "Reply with hello."}],
    reasoning_effort="low",
)
print(response.choices[0].message.content)
```

You do not need to set `api_base`.

## Models and pricing

Prices are in USD per million tokens, checked December 29, 2026 on the [pricing page](https://doanything.dev/pricing). Every model has a context window of 1,048,576 tokens.

| Model ID | Max output | Input | Cached input | Output | Reasoning effort |
| --- | ---: | ---: | ---: | ---: | --- |
| `glm-5.4-abliterated` | 131,072 | $1.20 | $0.225 | $2.40 | low, high, max |
| `glm-5.3-abliterated` | 131,072 | $1.20 | $0.225 | $2.40 | low, medium, high, xhigh, max |
| `glm-5.3-flash-abliterated` | 131,072 | $0.144 | $0.0375 | $0.60 | low, medium, high, xhigh, max |
| `deepseek-v4.1-flash-abliterated` | 131,072 | $0.12 | $0.0195 | $0.456 | none, low, medium, high, xhigh, max |
| `deepseek-v4.1-flash-abliterated-fast` | 131,072 | $0.144 | $0.0375 | $0.54 | none, low, medium, high, xhigh, max |
| `kimi-k3.1-pro-abliterated` | 131,072 | $1.68 | $0.21 | $3.36 | low, high, max |
| `qwen4-35b-abliterated` | 131,072 | $0.06 | $0.01125 | $0.192 | none, low, medium, high, xhigh, max |
| `deepseek-v4.1-flash-1214` | 131,072 | $0.04 | $0.0052 | $0.18 | none, low, medium, high, xhigh, max |
| `deepseek-v4.1-flash-fast` | 262,144 | $0.02 | $0.004 | $0.16 | none, low, high, max |
| `kimi-k3.1-pro` | 131,072 | $0.50 | $0.18 | $5.00 | low, medium, high, xhigh, max |
| `kimi-k3.1-pro-fast` | 131,072 | $2.00 | $0.18 | $9.00 | low, high, max |

Use the model ID with the `doanything/` prefix, such as `doanything/qwen4-35b-abliterated`. All models accept image input except `glm-5.3-abliterated`, which is text only.

## Gateway setup

Install `litellm[proxy]`. Set `DOANYTHING_API_KEY` on the gateway process and `LITELLM_MASTER_KEY` to a strong key for your gateway clients. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: glm-5.4-abliterated
    litellm_params:
      model: doanything/glm-5.4-abliterated
      api_key: os.environ/DOANYTHING_API_KEY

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
    "model": "glm-5.4-abliterated",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "reasoning_effort": "low"
  }'
```

## Reasoning and tools

Set `reasoning_effort` to a level listed for the model in the table. Other levels answer 400. The `none` level turns reasoning off on the models that list it. On `/v1/messages` the models reason, but the endpoint ignores the requested effort.

Chat Completions supports `tools`, `tool_choice`, and `parallel_tool_calls`. See [function calling](../completion/function_call.md).

## Endpoint support

LiteLLM sends `/v1/chat/completions`, `/v1/responses`, and `/v1/messages` requests to DoAnything's own endpoints of the same name, so Claude Code and Codex reach it without a format translation. Responses are not stored, so `previous_response_id` answers 400; send the full conversation in `input` instead.
