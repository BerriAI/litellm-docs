---
title: "SparkRay API with LiteLLM: Python SDK and Gateway"
sidebar_label: "SparkRay"
description: "Call SparkRay chat, reasoning, and embedding models through LiteLLM with the Python SDK or AI Gateway, using direct USD pay-as-you-go billing."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SparkRay

<SinceVersion v="1.117.0" />

[SparkRay](https://sparkray.ai) provides OpenAI-compatible and Anthropic Messages endpoints at `https://api.sparkray.ai/v1` with direct USD pay-as-you-go billing across language, vision, reasoning, and embedding models. Prefix any SparkRay model ID with `sparkray/` to route requests through LiteLLM.

Provider support was added in [PR #61827](https://github.com/BerriAI/litellm/pull/61827). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `sparkray/` |
| API key environment variable | `SPARKRAY_API_KEY` |
| Default API base | `https://api.sparkray.ai/v1` |
| Optional API base override | `SPARKRAY_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/v1/embeddings` |
| Provider documentation | [SparkRay OpenAI-compatible guide](https://sparkray.ai/docs/openai-compatible) |

## Setup

Create an API key in the [SparkRay Console](https://sparkray.ai/console/keys) and export it before starting the SDK or proxy:

```bash
export SPARKRAY_API_KEY="your-sparkray-api-key"
```

SparkRay model IDs include the publisher and task path, such as `deepseek/v4.1-flash/chat` or `anthropic/claude-sonnet-5.6/chat`. Prefix the full model ID with `sparkray/` in LiteLLM, for example `sparkray/deepseek/v4.1-flash/chat`. LiteLLM strips `sparkray/` and sends `deepseek/v4.1-flash/chat` upstream. Call `GET https://api.sparkray.ai/v1/models` with your key to list every model enabled for your account.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Input USD/1M | Cached input USD/1M | Output USD/1M | Notes |
|---|---|---|---|---|---|
| `sparkray/anthropic/claude-opus-5.6/chat` | 1M | 3.20 | 0.16 | 16.00 | images, tools, reasoning |
| `sparkray/anthropic/claude-sonnet-5.6/chat` | 1M | 1.60 | 0.08 | 8.00 | images, tools, reasoning |
| `sparkray/anthropic/claude-haiku-5.5/chat` | 100K | 0.10 | 0.01 | 0.50 | images, tools, reasoning |
| `sparkray/openai/gpt-6.2-sol/chat` | 922K | 0.935 | 0.04675 | 4.675 | images, tools, reasoning |
| `sparkray/openai/gpt-6-luna/chat` | 922K | 0.10 | 0.01 | 0.50 | images, tools, reasoning |
| `sparkray/google/gemini-3.8-flash/chat` | 1M | 0.350625 | 0.035063 | 1.753125 | images, audio, video, tools |
| `sparkray/google/gemini-3.5-flash-lite/chat` | 1M | 0.15 | 0.015 | 1.25 | images, video, tools |
| `sparkray/google/gemini-3.1-pro-preview/chat` | 1M | 1.425 | 0.1425 | 8.55 | images, tools, reasoning |
| `sparkray/deepseek/v4.1-flash/chat` | 1M | 0.091 | 0.0026 | 0.364 | images, tools, reasoning |
| `sparkray/deepseek/v4-pro/chat` | 1M | 0.9504 | 0.03168 | 2.8512 | tools, reasoning |
| `sparkray/deepseek/v4-flash/chat` | 1M | 0.063 | 0.00675 | 0.252 | tools, reasoning |
| `sparkray/alibaba/qwen-4-max/chat` | 1M | 1.85 | 0.095 | 5.50 | images, tools, reasoning, cache writes at $2.30/1M |
| `sparkray/alibaba/qwen-4-35b-a3b/chat` | 1M | 0.076 | 0.0038 | 0.4558 | images, tools, reasoning |
| `sparkray/zai/glm-5.3/chat` | 1M | 0.84 | 0.156 | 2.64 | tools, reasoning |
| `sparkray/zai/glm-5.3-flash/chat` | 1M | 0.15 | 0.03 | 0.50 | images, video, tools |
| `sparkray/moonshot/kimi-k3.1-pro/chat` | 1M | 2.00 | 0.20 | 10.00 | images, video, tools |
| `sparkray/minimax/m3.1-flash/chat` | 1M | 0.19 | 0.02 | 0.76 | images, video, tools |
| `sparkray/xai/grok-4.7/chat` | 500K | 1.10 | 0.275 | 3.30 | images, tools, reasoning |
| `sparkray/mistral/large-4.0/chat` | 1M | 0.90 | 0.09 | 2.70 | images, tools, reasoning |
| `sparkray/openai/text-embedding-3-large/embedding` | 8K | 0.117 | - | - | embeddings (3,072 dim) |
| `sparkray/openai/text-embedding-3-small/embedding` | 8K | 0.02 | - | - | embeddings (1,536 dim) |
| `sparkray/openai/text-embedding-ada-002/embedding` | 8K | 0.10 | - | - | embeddings (1,536 dim) |

Check the [SparkRay pricing page](https://sparkray.ai/pricing) for current rates and additional models. Any chat or embedding model ID available on SparkRay can be called with the `sparkray/` prefix.

## LiteLLM Python SDK

### Chat completions

```python
from litellm import completion

response = completion(
    model="sparkray/deepseek/v4.1-flash/chat",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

### Streaming

```python
from litellm import completion

response = completion(
    model="sparkray/anthropic/claude-sonnet-5.6/chat",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

### Responses API

SparkRay serves `/v1/responses` natively over HTTP, so `litellm.responses` sends requests directly to `https://api.sparkray.ai/v1/responses`.

```python
import litellm

response = litellm.responses(
    model="sparkray/openai/gpt-6.2-sol/chat",
    input="Summarize why idempotency keys matter in payment APIs.",
)

print(response.output_text)
```

### Embeddings

```python
from litellm import embedding

response = embedding(
    model="sparkray/openai/text-embedding-3-small/embedding",
    input=["Unified USD billing across language and media models"],
)

print(len(response.data[0]["embedding"]))
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: sparkray-deepseek
    litellm_params:
      model: sparkray/deepseek/v4.1-flash/chat
      api_key: os.environ/SPARKRAY_API_KEY
  - model_name: sparkray-claude
    litellm_params:
      model: sparkray/anthropic/claude-sonnet-5.6/chat
      api_key: os.environ/SPARKRAY_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `SPARKRAY_API_KEY` and `LITELLM_MASTER_KEY` exported:

```bash
litellm --config config.yaml --port 4000
```

Set `LITELLM_API_KEY` to your proxy master key or virtual key and call `/v1/chat/completions`, `/v1/responses`, or `/v1/messages`:

<Tabs>
<TabItem value="chat" label="Chat Completions">

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sparkray-deepseek",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 512
  }'
```

</TabItem>
<TabItem value="responses" label="Responses">

```bash
curl http://localhost:4000/v1/responses \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sparkray-deepseek",
    "input": "Say hello in five words"
  }'
```

</TabItem>
<TabItem value="messages" label="Anthropic Messages">

```bash
curl http://localhost:4000/v1/messages \
  -H "x-api-key: $LITELLM_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sparkray-claude",
    "max_tokens": 512,
    "messages": [{"role": "user", "content": "Say hello in five words"}]
  }'
```

</TabItem>
</Tabs>

## Custom API base

Set `SPARKRAY_API_BASE` in the environment or pass `api_base` per request to override `https://api.sparkray.ai/v1`:

```python
from litellm import completion

response = completion(
    model="sparkray/deepseek/v4.1-flash/chat",
    messages=[{"role": "user", "content": "Hello"}],
    api_base="https://custom.sparkray.example/v1",
    api_key="your-sparkray-api-key",
)
```
