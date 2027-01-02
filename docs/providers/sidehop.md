---
title: "Sidehop API with LiteLLM AI Gateway"
sidebar_label: "Sidehop"
description: "Use Sidehop's open-weight and uncensored DeepSeek, Kimi, GLM and Qwen models with streaming, tools and structured output through the LiteLLM Python SDK and Gateway."
---

# Sidehop

<SinceVersion v="1.116.0" />

Use [Sidehop](https://sidehop.com) through LiteLLM with the `sidehop/` model prefix. LiteLLM reads `SIDEHOP_API_KEY` and sends requests to `https://api.sidehop.com/v1`. Set `SIDEHOP_API_BASE` or pass `api_base` only to override that URL.

Provider support was added in [PR #60563](https://github.com/BerriAI/litellm/pull/60563). Use a release or build that includes it.

## Get started

Create an account at [Sidehop](https://sidehop.com/signup/), create an API key in the dashboard, and set `SIDEHOP_API_KEY` in your environment or secret manager. Install `litellm` for the Python SDK, or `litellm[proxy]` for the gateway.

```bash
export SIDEHOP_API_KEY="YOUR_SIDEHOP_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="sidehop/glm-5.3",
    messages=[{"role": "user", "content": "Reply with hello."}],
)
print(response.choices[0].message.content)
```

A successful request returns an assistant reply and token usage. You do not need to set `api_base`.

## Models and pricing

Prices below are USD per million tokens, taken from the live model catalog at `GET https://api.sidehop.com/v1/models` on January 1, 2027, and match LiteLLM's model cost map. See [Sidehop pricing](https://sidehop.com/pricing/) for current prices. Context is the combined input and output budget. Prefix each model ID with `sidehop/` in LiteLLM.

| Model ID | Context | Input | Output | Tool calls |
| --- | ---: | ---: | ---: | --- |
| `deepseek-v4.1-flash-1214` | 1,048,576 | $0.075 | $0.3 | Yes |
| `kimi-k3.1-pro` | 1,048,576 | $0.81 | $4.01 | Yes |
| `kimi-k3.2-flash` | 1,048,576 | $0.29 | $1.16 | Yes |
| `deepseek-v4.1-flash` | 1,048,576 | $0.075 | $0.26 | Yes |
| `deepseek-v4-pro-0813` | 1,048,576 | $0.75 | $2.27 | Yes |
| `deepseek-v4-pro` | 1,000,000 | $1.07 | $2.14 | Yes |
| `deepseek-v3.2` | 163,840 | $0.21 | $0.3 | Yes |
| `deepseek-v4-flash-0731` | 1,048,576 | $0.1 | $0.19 | Yes |
| `deepseek-v4-flash` | 1,048,576 | $0.08 | $0.17 | Yes |
| `deepseek-v4.1-flash-1017` | 1,048,576 | $0.1 | $0.38 | Yes |
| `kimi-k3` | 1,048,576 | $1.15 | $6.01 | Yes |
| `glm-5.4` | 1,000,000 | $0.69 | $2.14 | Auto only |
| `glm-5.3` | 1,048,576 | $0.47 | $1.57 | Yes |
| `glm-5.3-flash` | 262,144 | $0.12 | $0.55 | Yes |
| `glm-5.2` | 1,048,576 | $0.49 | $2.21 | Yes |
| `minimax-m4` | 1,000,000 | $0.29 | $1.12 | Yes |
| `minimax-m3.1-flash` | 1,000,000 | $0.15 | $0.59 | Yes |
| `muse-ember-1.1` | 1,048,576 | $0.07 | $0.35 | Yes |
| `ergo-1.0` | 1,048,576 | $0.6 | $1.8 | Yes |
| `mistral-5-flash` | 1,048,576 | $0.07 | $0.19 | Yes |
| `muse-glimmer-1.5` | 1,048,576 | $0.21 | $0.81 | Yes |
| `gpt-oss-120b` | 131,072 | $0.1 | $0.4 | Yes |
| `gpt-oss-20b` | 131,072 | $0.03 | $0.15 | Yes |
| `qwen3.5-9b` | 262,144 | $0.1 | $0.15 | Yes |
| `qwen3-235b-a22b-2507` | 131,072 | $0.08 | $0.48 | Yes |
| `qwen4-35b-a3b` | 1,048,576 | $0.04 | $0.3 | Yes |
| `qwen3.8-27b` | 262,144 | $0.12 | $1.12 | Yes |
| `qwen3.8-flash` | 1,000,000 | $0.1 | $0.34 | Auto only |
| `gemma-4-31b` | 262,144 | $0.1 | $0.3 | Yes |
| `gemma-4-26b-a4b` | 262,144 | $0.08 | $0.3 | Yes |
| `deepseek-v4.1-flash-1214-uncensored` | 1,000,000 | $0.12 | $0.51 | Yes |
| `glm-5.3-flash-uncensored` | 262,144 | $0.12 | $0.4 | Yes |
| `glm-5.3-uncensored` | 500,000 | $0.82 | $2.1 | Yes |
| `glm-5.4-uncensored` | 1,000,000 | $1.08 | $3.58 | Yes |
| `abliterated-large-flash-v2` | 1,000,000 | $0.75 | $1.5 | Yes |
| `abliterated-large-v2` | 1,000,000 | $1.85 | $3.1 | Yes |
| `abliterated-large-flash` | 1,000,000 | $0.75 | $1.5 | Yes |
| `deepseek-v4.1-flash-1017-uncensored` | 1,000,000 | $0.2 | $0.82 | Yes |
| `qwen3.6-plus-uncensored` | 1,000,000 | $0.39 | $2.3 | Auto only |
| `qwen4-35b-a3b-uncensored` | 1,048,576 | $0.06 | $0.22 | Yes |
| `gemma-4-26b-a4b-uncensored` | 262,144 | $0.12 | $0.55 | No |
| `glm-4.7-flash-heretic` | 200,000 | $0.05 | $0.25 | Auto only |
| `venice-uncensored-1.2` | 128,000 | $0.13 | $0.56 | No |
| `venice-uncensored-role-play` | 128,000 | $0.31 | $1.24 | No |
| `kimi-k3.1-pro-abliterated` | 1,048,576 | $1.49 | $7.44 | Yes |
| `arlen-1` | 1,000,000 | $2.75 | $9.15 | Yes |

The last 16 models in the table are uncensored variants (abliterated, heretic or uncensored fine-tunes). Every Sidehop account can call them with the same key and request format as the other models.

"Auto only" means the model decides when to call a tool: pass `tools` and leave `tool_choice` unset or `"auto"`, because a forced `tool_choice` is not supported. Models marked "No" do not accept `tools`.

The catalog also lists `clef-2`, which Sidehop serves on `/v1/decisions` rather than chat completions. It is not part of LiteLLM's Sidehop chat support.

## Gateway setup

Install the proxy with `pip install 'litellm[proxy]'`. Set `SIDEHOP_API_KEY` on the gateway process, and set `LITELLM_MASTER_KEY` to a strong key for gateway clients. The provider key authenticates upstream requests. The gateway key authenticates your client to LiteLLM.

Add this deployment to your existing configuration, or save it as `config.yaml` for a new gateway.

```yaml
model_list:
  - model_name: sidehop-chat
    litellm_params:
      model: sidehop/glm-5.3
      api_key: os.environ/SIDEHOP_API_KEY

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
    "model": "sidehop-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```

Expect HTTP 200 with an assistant message in `choices[0].message.content` and counts in `usage`.

## Streaming

Set `stream=True` and request usage in the final chunk.

```python
from litellm import completion

stream = completion(
    model="sidehop/glm-5.3",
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

## Tools, structured output, and reasoning

Chat Completions supports `tools`, `tool_choice`, and `response_format` on the models marked in the table above; `qwen3.6-plus-uncensored` and `glm-5.3-uncensored` do not accept `response_format`. Use [LiteLLM function calling](../completion/function_call.md) for tool-result continuations and [structured outputs](../completion/json_mode.md) for JSON Schema examples. LiteLLM maps `max_completion_tokens` to `max_tokens` for Sidehop.

Reasoning models such as `glm-5.3` and `deepseek-v4.1-flash` return their reasoning text in `message.reasoning_content`, and reasoning tokens count toward the output limit. Sidehop's catalog lists no reasoning request fields, so do not rely on `reasoning_effort` or a thinking budget to change how a Sidehop model reasons.

## Responses API and Anthropic Messages

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Sidehop models through its translation layer. These requests use Sidehop's chat completions endpoint, not native Sidehop Messages or Responses endpoints. Send conversation history in `input`, and do not rely on `previous_response_id` unless your proxy stores prompts as described in [Session Management](/docs/response_api#session-management).

```python
from litellm import responses

response = responses(
    model="sidehop/glm-5.3",
    input="Reply with hello.",
)
print(response.output)
```

## Troubleshooting

For `401`, check the key in the gateway process environment. For `404`, compare the unprefixed model ID with `GET https://api.sidehop.com/v1/models`. For `429`, honor the provider's retry guidance. For model and API details, see the [Sidehop docs](https://sidehop.com/docs/).
