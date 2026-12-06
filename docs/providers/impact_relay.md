---
title: "Impact Relay API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Impact Relay"
description: Call GPT, Claude and Gemini models on Impact Relay through LiteLLM with the Python SDK or Gateway. Configure the API key, model name and optional API base.
---

# Impact Relay

[Impact Relay](https://impact-relay.com) serves GPT, Claude, Gemini and other models behind one API key and one pay-per-token balance, with an OpenAI-compatible API. Use the `impact_relay/` prefix with a model id from the [Impact Relay models page](https://impact-relay.com/models).

<SinceVersion v="1.114.0" />

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `impact_relay/` |
| API key environment variable | `IMPACT_API_KEY` |
| Default API base | `https://api.impact-relay.com/v1` |
| Optional API base override | `IMPACT_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Impact Relay quickstart](https://impact-relay.com/docs/quickstart) |

## Available Models

LiteLLM has prices and limits for these models, so spend tracking works for them out of the box. Other model ids from the Impact Relay catalog also route through `impact_relay/`, but LiteLLM does not price them unless you [add a custom price](../proxy/custom_pricing).

| Model | Context Window | Max Output |
|-------|----------------|------------|
| `impact_relay/gpt-6.2-sol` | 872,000 tokens | 128,000 tokens |
| `impact_relay/claude-fable-5-2` | 1,000,000 tokens | 128,000 tokens |
| `impact_relay/gemini-4-carbon` | 1,048,576 tokens | 65,536 tokens |
| `impact_relay/claude-opus-5-5` | 1,000,000 tokens | 128,000 tokens |
| `impact_relay/claude-sonnet-5-5` | 1,000,000 tokens | 128,000 tokens |

The Impact Relay catalog lists reasoning, image input and tool calling for all five models. Prompt cache reads and writes are billed at the cached rates in the cost map.

## Setup

Sign up at [impact-relay.com](https://impact-relay.com), create an API key, and export it before you start the SDK or proxy:

```bash
export IMPACT_API_KEY="your-impact-relay-api-key"
```

LiteLLM removes the `impact_relay/` prefix before it sends the model value to Impact Relay.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="impact_relay/gpt-6.2-sol",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="impact_relay/claude-sonnet-5-5",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Reasoning tokens count toward `max_tokens`, so leave room for both or the response can end before any visible text.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: gpt-6.2-sol
    litellm_params:
      model: impact_relay/gpt-6.2-sol
      api_key: os.environ/IMPACT_API_KEY
```

Start the proxy with the API key exported in its environment:

```bash
litellm --config config.yaml
```

Send a request using the configured model alias:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-6.2-sol",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

If your proxy requires authentication, also send `Authorization: Bearer <your-litellm-key>`. This is your LiteLLM key, not your Impact Relay API key.

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Impact Relay models through its translation layer. These requests use the Impact Relay chat completions endpoint.
