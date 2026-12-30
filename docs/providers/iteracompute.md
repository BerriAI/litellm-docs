---
title: "IteraCompute with LiteLLM AI Gateway"
sidebar_label: "IteraCompute"
description: "Call Claude, GPT, Gemini, DeepSeek, GLM, Kimi, Qwen, MiniMax, and Auto on IteraCompute from the LiteLLM SDK or AI Gateway across Chat Completions, Responses, and Anthropic Messages."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# IteraCompute

## Overview

| Property | Details |
| --- | --- |
| Description | IteraCompute is a unified LLM API gateway serving frontier and open-weight models through native OpenAI-compatible and Anthropic Messages endpoints. |
| Provider Route on LiteLLM | `iteracompute/` |
| Link to Provider Doc | [IteraCompute LiteLLM guide](https://iteracompute.com/integrations/litellm/) |
| Base URL | `https://api.iteracompute.com/v1` |
| Supported Operations | [`/chat/completions`](#usage---litellm-python-sdk), [`/responses`](#responses-api), [`/messages`](#anthropic-messages-api) |

IteraCompute exposes its live model catalog at [`https://api.iteracompute.com/v1/models`](https://api.iteracompute.com/v1/models) and public pricing at [IteraCompute Models](https://iteracompute.com/models/). Always keep the full vendor-prefixed model ID after `iteracompute/`, for example `iteracompute/deepseek/deepseek-v4.1-flash` or `iteracompute/anthropic/claude-sonnet-5-6`, so LiteLLM strips only `iteracompute/` and forwards the exact upstream model ID.

## Required Variables

Create an API key in the [IteraCompute Console](https://iteracompute.com/docs.html) and set it in your environment.

```bash showLineNumbers title="Environment Variables"
export ITERACOMPUTE_API_KEY="sk-your-key"
# Optional: override the default base URL (https://api.iteracompute.com/v1)
export ITERACOMPUTE_API_BASE="https://api.iteracompute.com/v1"
```

Passing `api_key` or `api_base` directly in code takes precedence over environment variables.

## Available Models

LiteLLM bundles public retail pricing metadata for 31 live IteraCompute chat models (checked 2026-12-28). Selected flagship models appear below; see the [IteraCompute model catalog](https://iteracompute.com/models/) and live `/v1/models` endpoint for the complete catalog, context tiers, and multimodal endpoints.

| LiteLLM Model Name | Context | Input $/1M | Cache Read $/1M | Output $/1M |
| --- | --- | --- | --- | --- |
| `iteracompute/Auto` | 1M | 0.10 | 0.01 | 0.50 |
| `iteracompute/deepseek/deepseek-v4.1-flash` | 1M | 0.14 | 0.006 | 0.55 |
| `iteracompute/deepseek/deepseek-v4-pro-0813` | 1M | 0.60 | 0.044 | 1.79 |
| `iteracompute/z-ai/glm-5.3-flash` | 1M | 0.08 | 0.023 | 0.28 |
| `iteracompute/z-ai/glm-5.4` | 1M | 1.26 | 0.234 | 3.96 |
| `iteracompute/moonshotai/kimi-k3.1-pro` | 917K | 1.60 | 0.16 | 8.00 |
| `iteracompute/qwen/qwen4-max` | 983K | 1.50 | 0.075 | 4.50 |
| `iteracompute/minimax/minimax-m4` | 1M | 0.80 | 0.05 | 3.10 |
| `iteracompute/anthropic/claude-sonnet-5-6` | 1M | 2.00 | 0.10 | 10.00 |
| `iteracompute/anthropic/claude-opus-5-6` | 1M | 4.00 | 0.20 | 20.00 |
| `iteracompute/openai/gpt-6.3-astra` | 922K | 8.00 | 0.40 | 40.00 |
| `iteracompute/gemini/gemini-4-hydrogen` | 1M | 1.50 | 0.075 | 7.50 |

All listed chat models support tool calling, streaming, and reasoning. Reasoning models spend output tokens on thinking before producing the final answer, so allocate sufficient `max_tokens`.

## Usage - LiteLLM Python SDK

### Non-streaming

```python showLineNumbers title="IteraCompute Non-streaming Completion"
import os
from litellm import completion

os.environ["ITERACOMPUTE_API_KEY"] = "sk-your-key"

response = completion(
    model="iteracompute/deepseek/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Explain API gateways in one sentence."}],
    max_tokens=1024,
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="IteraCompute Streaming Completion"
import os
from litellm import completion

os.environ["ITERACOMPUTE_API_KEY"] = "sk-your-key"

stream = completion(
    model="iteracompute/deepseek/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Explain API gateways in one sentence."}],
    max_tokens=1024,
    stream=True,
    stream_options={"include_usage": True},
)

for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
```

### Responses API

IteraCompute serves `/v1/responses` natively, so LiteLLM forwards `litellm.responses` calls directly without translating them into chat completions.

```python showLineNumbers title="IteraCompute Responses API"
import os
import litellm

os.environ["ITERACOMPUTE_API_KEY"] = "sk-your-key"

response = litellm.responses(
    model="iteracompute/openai/gpt-6.3-astra",
    input="Summarize the benefits of prompt caching in two sentences.",
)

print(response.output_text)
```

### Anthropic Messages API

IteraCompute also exposes `/v1/messages` natively and preserves 5-minute and 1-hour prompt caching `cache_control` TTL extensions.

```python showLineNumbers title="IteraCompute Anthropic Messages API"
import asyncio
import os
import litellm

os.environ["ITERACOMPUTE_API_KEY"] = "sk-your-key"


async def main():
    response = await litellm.anthropic.messages.acreate(
        model="iteracompute/anthropic/claude-sonnet-5-6",
        system=[
            {
                "type": "text",
                "text": "You are a concise code reviewer.",
                "cache_control": {"type": "ephemeral", "ttl": "1h"},
            }
        ],
        messages=[{"role": "user", "content": "Say hello."}],
        max_tokens=512,
    )
    print(response["content"][0]["text"])


asyncio.run(main())
```

## Usage - LiteLLM Proxy Server

Save the following configuration as `config.yaml`:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: deepseek-v4-flash
    litellm_params:
      model: iteracompute/deepseek/deepseek-v4.1-flash
      api_key: os.environ/ITERACOMPUTE_API_KEY
  - model_name: claude-sonnet
    litellm_params:
      model: iteracompute/anthropic/claude-sonnet-5-6
      api_key: os.environ/ITERACOMPUTE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `ITERACOMPUTE_API_KEY` and `LITELLM_MASTER_KEY` exported in your shell:

```bash showLineNumbers title="Start LiteLLM Proxy"
export ITERACOMPUTE_API_KEY="sk-your-key"
export LITELLM_MASTER_KEY="sk-local-example"
litellm --config config.yaml --port 4000
```

Each configured deployment serves `/v1/chat/completions`, `/v1/responses`, and `/v1/messages` on the proxy and forwards requests straight to the matching native IteraCompute endpoint.

<Tabs>
<TabItem value="chat" label="Chat Completions">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4-flash",
    "messages": [{"role": "user", "content": "Hello!"}],
    "max_tokens": 512
  }'
```

</TabItem>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="IteraCompute via Proxy - OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="sk-local-example",
)

response = client.chat.completions.create(
    model="deepseek-v4-flash",
    messages=[{"role": "user", "content": "Hello from LiteLLM"}],
    max_tokens=512,
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="responses" label="Responses">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/responses \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-v4-flash",
    "input": "Hello!"
  }'
```

</TabItem>
<TabItem value="messages" label="Messages">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/messages \
  -H "x-api-key: $LITELLM_MASTER_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet",
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

</TabItem>
</Tabs>

You can also add IteraCompute from the LiteLLM Admin UI by opening Models, selecting Add Model, choosing **IteraCompute**, entering your API key, and specifying an `iteracompute/` model name or `iteracompute/*` wildcard.

## Cost Tracking

LiteLLM's model cost map includes public retail prices, prompt caching rates, context tiers, and off-peak windows for all 31 live chat models, so spend is calculated automatically and returned in `x-litellm-response-cost`. When your account uses monthly token plans or custom pricing, configure explicit deployment-level overrides in `litellm_params` or rely on provider-reported cost headers.

## Custom API Base

Set `ITERACOMPUTE_API_BASE` in the environment or pass `api_base` per call to route through a custom gateway or mirror URL:

```python showLineNumbers title="Custom API Base"
from litellm import completion

response = completion(
    model="iteracompute/deepseek/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Hello!"}],
    api_base="https://gateway.example.com/v1",
    api_key="sk-your-key",
)
```
