---
title: "SpicyAPI with LiteLLM: Python SDK and Gateway"
sidebar_label: "SpicyAPI"
description: "Call frontier chat and embedding models through SpicyAPI's unified OpenAI-compatible gateway from the LiteLLM Python SDK or AI Gateway, with streaming, tool calls, prompt caching, and USD cost tracking."
---

# SpicyAPI

<SinceVersion v="1.117.0" />

Use [SpicyAPI](https://spicyapi.ai) through LiteLLM with the `spicyapi/` model prefix. LiteLLM reads `SPICY_API_KEY` and routes Chat Completions, Responses, Anthropic Messages, and Embeddings requests to `https://api.spicyapi.ai/v1`.

SpicyAPI is a pay-as-you-go multimodal and LLM API gateway that exposes frontier chat and embedding models from Anthropic, OpenAI, Google, DeepSeek, xAI, Alibaba, Z.ai, and MiniMax under a single API key and USD balance. See the [SpicyAPI model catalog](https://spicyapi.ai/models), [pricing page](https://spicyapi.ai/pricing), and [OpenAI migration guide](https://docs.spicyapi.ai/docs/migrate-from-openai) for the full list of live endpoints.

## Get started

Create an API key (`sk-spicy-...`) in the [SpicyAPI Console](https://spicyapi.ai/console/keys) and export it in your environment.

```bash
export SPICY_API_KEY="sk-spicy-..."
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="spicyapi/deepseek/v4.1-flash/chat",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=256,
)
print(response.choices[0].message.content)
```

You do not need to set `api_base` unless you are pointing at a custom proxy endpoint.

## Models and pricing

The [SpicyAPI pricing page](https://spicyapi.ai/pricing) and model catalog publish these limits and USD prices per million tokens (checked December 30, 2026). Prefix any live SpicyAPI model ID with `spicyapi/`.

### Chat models

| Model ID | Context window | Max output | Input / 1M | Cached input / 1M | Output / 1M |
| --- | ---: | ---: | ---: | ---: | ---: |
| [`anthropic/claude-opus-5.6/chat`](https://spicyapi.ai/models/claude-opus-5-6) | 1,000,000 | 128,000 | $3.20 | $0.16 | $16.00 |
| [`anthropic/claude-sonnet-5.5/chat`](https://spicyapi.ai/models/claude-sonnet-5-5) | 1,000,000 | 128,000 | $1.70 | $0.17 | $8.50 |
| [`anthropic/claude-haiku-5.5/chat`](https://spicyapi.ai/models/claude-haiku-5-5) | 100,000 | 128,000 | $0.10 | $0.01 | $0.50 |
| [`openai/gpt-6.2-sol/chat`](https://spicyapi.ai/models/gpt-6-2-sol) | 922,000 | 128,000 | $1.70 | $0.085 | $8.50 |
| [`google/gemini-3.8-flash/chat`](https://spicyapi.ai/models/gemini-3-8-flash) | 1,048,576 | 65,535 | $0.6375 | $0.06375 | $3.1875 |
| [`google/gemini-3.1-pro-preview/chat`](https://spicyapi.ai/models/gemini-3-1-pro-preview) | 1,000,000 | 32,768 | $1.90 | $0.19 | $11.40 |
| [`deepseek/v4.1-flash/chat`](https://spicyapi.ai/models/deepseek-v4-1-flash) | 1,048,576 | 384,000 | $0.14 | $0.004 | $0.56 |
| [`deepseek/v4-pro/chat`](https://spicyapi.ai/models/deepseek-v4-pro) | 1,048,576 | 384,000 | $1.584 | $0.0528 | $4.752 |
| [`xai/grok-4.7/chat`](https://spicyapi.ai/models/grok-4-7) | 500,000 | 450,000 | $2.00 | $0.50 | $6.00 |
| [`xai/grok-4.3/chat`](https://spicyapi.ai/models/grok-4-3) | 1,000,000 | 900,000 | $1.25 | $0.20 | $2.50 |
| [`alibaba/qwen-4-35b-a3b/chat`](https://spicyapi.ai/models/qwen-4-35b-a3b) | 1,048,576 | 131,072 | $0.076 | $0.0038 | $0.4558 |
| [`zai/glm-5.3-flash/chat`](https://spicyapi.ai/models/glm-5-3-flash) | 1,048,576 | 131,072 | $0.15 | $0.03 | $0.50 |
| [`minimax/m3.1-flash/chat`](https://spicyapi.ai/models/minimax-m3-1-flash) | 1,000,000 | 524,288 | $0.19 | $0.02 | $0.76 |

### Embedding models

| Model ID | Max input tokens | Dimensions | Input / 1M |
| --- | ---: | ---: | ---: |
| [`openai/text-embedding-3-large/embedding`](https://spicyapi.ai/models/text-embedding-3-large) | 8,192 | 3,072 | $0.117 |
| [`openai/text-embedding-3-small/embedding`](https://spicyapi.ai/models/text-embedding-3-small) | 8,192 | 1,536 | $0.02 |

Any additional live model exposed by `GET https://api.spicyapi.ai/v1/models` can also be called with the `spicyapi/<model-id>` prefix without waiting for a price map update.

## Embeddings, Responses, and Anthropic Messages

SpicyAPI serves native `/v1/embeddings`, `/v1/responses`, and `/v1/messages` endpoints on the same base URL and key:

```python
from litellm import embedding, responses

emb = embedding(
    model="spicyapi/openai/text-embedding-3-small/embedding",
    input=["Unified multimodal and text API"],
)

resp = responses(
    model="spicyapi/openai/gpt-6.2-sol/chat",
    input="Summarize the benefits of idempotency keys in async APIs.",
)
```

## Gateway setup

Install `litellm[proxy]`, set `SPICY_API_KEY` and `LITELLM_MASTER_KEY`, and save `config.yaml`:

```yaml
model_list:
  - model_name: spicy-deepseek
    litellm_params:
      model: spicyapi/deepseek/v4.1-flash/chat
      api_key: os.environ/SPICY_API_KEY
  - model_name: spicy-claude
    litellm_params:
      model: spicyapi/anthropic/claude-sonnet-5.5/chat
      api_key: os.environ/SPICY_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
litellm --config config.yaml --port 4000
```

Send a request to the gateway:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "spicy-deepseek",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```
