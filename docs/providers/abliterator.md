---
title: "Abliterator API with LiteLLM AI Gateway"
sidebar_label: "Abliterator"
description: "Call Abliterator's two abliterated models, Kimi K3.1 Pro and DeepSeek V4.1 Flash, from the LiteLLM SDK or AI Gateway, with streaming, tools, reasoning_effort and Anthropic Messages."
---

# Abliterator

<SinceVersion v="1.114.0" />

Use [Abliterator](https://abliterator.ai) through LiteLLM with the `abliterator/` model prefix. LiteLLM reads `ABL_API_KEY` and sends requests to `https://abliterator.ai/v1`. Abliterator serves abliterated models, which have the refusal direction removed from their weights. It is not affiliated with abliteration.ai, which has its own [LiteLLM provider](./abliteration.md), or with the open-source abliterator library.

## Get started

Create an API key at [abliterator.ai/keys](https://abliterator.ai/keys) and set `ABL_API_KEY` in your environment or secret manager. Keys start with `sk-abl-v1-`. Install `litellm` for the Python SDK, or `litellm[proxy]` for the gateway.

```bash
export ABL_API_KEY="YOUR_ABLITERATOR_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="abliterator/deepseek-v4.1-flash-abliterated",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=4096,
    reasoning_effort="low",
)
print(response.choices[0].message.content)
```

A successful request returns an assistant reply and token usage. You do not need to set `api_base`.

## Models and pricing

Prices below are USD per million tokens, checked against [Abliterator pricing](https://abliterator.ai/pricing) and the public `GET https://abliterator.ai/v1/models` list on December 2, 2026. Context is the combined input and output budget. Prefix each model ID with `abliterator/` in LiteLLM.

| Model ID | Context | Max output | Input | Cached input | Output |
| --- | ---: | ---: | ---: | ---: | ---: |
| `deepseek-v4.1-flash-abliterated` | 1,048,576 | 393,216 | $1.00 | $0.10 | $2.00 |
| `kimi-k3.1-pro-abliterated` | 1,048,576 | 262,144 | $4.00 | $0.40 | $15.00 |

Both models take text and images (PNG, JPEG, WebP and GIF) and return text. `deepseek-v4.1-flash-abliterated` is based on DeepSeek V4.1 Flash and `kimi-k3.1-pro-abliterated` on Moonshot AI's Kimi K3.1 Pro. Abliterator publishes refusal and capability results for both on its [benchmarks page](https://abliterator.ai/benchmarks).

Set `max_tokens` on every request. Abliterator reserves credit for the prompt plus `max_tokens` before a request runs, and without it reserves the model's full output limit. Reasoning tokens count toward `max_tokens`.

## Gateway setup

Install the proxy with `pip install 'litellm[proxy]'`. Set `ABL_API_KEY` on the gateway process, and set `LITELLM_MASTER_KEY` to a strong key for gateway clients. The provider key authenticates upstream requests. The gateway key authenticates your client to LiteLLM.

Add these deployments to your existing configuration, or save them as `config.yaml` for a new gateway.

```yaml
model_list:
  - model_name: abliterator-flash
    litellm_params:
      model: abliterator/deepseek-v4.1-flash-abliterated
      api_key: os.environ/ABL_API_KEY
  - model_name: abliterator-kimi
    litellm_params:
      model: abliterator/kimi-k3.1-pro-abliterated
      api_key: os.environ/ABL_API_KEY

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
    "model": "abliterator-flash",
    "messages": [{"role": "user", "content": "Reply with hello."}],
    "max_tokens": 4096,
    "reasoning_effort": "low"
  }'
```

Expect HTTP 200 with an assistant message in `choices[0].message.content` and counts in `usage`.

## Streaming and prompt caching

Set `stream=True` and request usage in the final chunk.

```python
from litellm import completion

stream = completion(
    model="abliterator/deepseek-v4.1-flash-abliterated",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=4096,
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

Abliterator caches repeated prompt prefixes automatically, with no flags and no cache-write surcharge. Cached input tokens are reported in `usage.prompt_tokens_details.cached_tokens` and billed at the cached-input rate. Keep stable instructions and tool definitions at the start of the prompt. Every Chat Completions response from Abliterator also carries the request's price in USD in `usage.cost`.

## Tools, structured output, and reasoning

Chat Completions supports `tools`, `tool_choice`, and `response_format` with `json_object` or `json_schema`. Use [LiteLLM function calling](../completion/function_call.md) for tool-result continuations and [structured outputs](../completion/json_mode.md) for JSON Schema examples.

Both models reason by default, `deepseek-v4.1-flash-abliterated` at `high` effort and `kimi-k3.1-pro-abliterated` at `max`. Set `reasoning_effort` to `none`, `minimal`, `low`, `medium`, `high`, `xhigh` or `max`, where `none` turns reasoning off. Reasoning text is returned in `message.reasoning_content` and is billed as output.

`kimi-k3.1-pro-abliterated` has fixed sampling. Abliterator drops `temperature`, `top_p`, `presence_penalty` and `frequency_penalty` from its requests, so clients that send them still work, but the values have no effect. Forcing a named function in `tool_choice` on this model needs `reasoning_effort="none"`; with reasoning on, use `auto`, `none` or `required`.

## Anthropic Messages API

Abliterator serves the Anthropic Messages API, and LiteLLM forwards Anthropic Messages requests for this provider to `https://abliterator.ai/v1/messages` without translating them. Use the same gateway deployment with an Anthropic client, or call LiteLLM directly. Anthropic Messages requires `max_tokens`.

```python
import asyncio

import litellm


async def main():
    response = await litellm.anthropic.messages.acreate(
        model="abliterator/kimi-k3.1-pro-abliterated",
        messages=[{"role": "user", "content": "Reply with hello."}],
        max_tokens=4096,
        output_config={"effort": "low"},
    )
    print(response["content"])


asyncio.run(main())
```

Abliterator serves Chat Completions and Anthropic Messages only. It does not serve the OpenAI Responses API, embeddings, image generation, audio, fine-tuning or the batch API.

## Troubleshooting

For `401`, check the key in the gateway process environment. For `402`, the account is out of credit or the key reached its spend limit, so add credit at [abliterator.ai/account](https://abliterator.ai/account) or create a new key with its own limit. For `403`, the key is not allowed to use that model. For `404`, compare the unprefixed model ID with `GET https://abliterator.ai/v1/models`, which needs no key. For `429`, the request hit the per-minute or concurrent-request limit of your plan, so wait for the `Retry-After` header before retrying.

Abliterator removes refusals but not its terms. Use is covered by the [acceptable use policy](https://abliterator.ai/acceptable-use).
