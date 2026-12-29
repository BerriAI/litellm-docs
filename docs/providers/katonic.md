---
title: "Katonic API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Katonic"
description: Call models on your Katonic platform through LiteLLM with the Python SDK or Gateway. Configure your platform API base, API key, and model name.
---

# Katonic

[Katonic](https://www.katonic.ai) is an enterprise AI platform that each organization runs on its own infrastructure. Its public API is OpenAI-compatible. Use the `katonic/` prefix with a model ID from your platform.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `katonic/` |
| API key environment variable | `KATONIC_API_KEY` |
| API base environment variable | `KATONIC_API_BASE` (required) |
| API base format | `https://<your-katonic-host>/public/v1` |
| Upstream endpoints | `/chat/completions`, `/models` |
| Provider documentation | [Katonic public API](https://www.katonic.ai/public-api) |

## Setup

Every Katonic platform has its own address, so there is no default API base. Set `KATONIC_API_BASE` to your platform host followed by `/public/v1`, or pass `api_base` on each call. Without an API base, requests fail with a connection error.

```bash
export KATONIC_API_BASE="https://<your-katonic-host>/public/v1"
export KATONIC_API_KEY="<KATONIC_API_KEY>"
```

The models on a platform are the models that its operator connects, so the list differs between platforms. `GET https://<your-katonic-host>/public/v1/models` lists the IDs your key can use. LiteLLM removes the `katonic/` prefix and sends the rest of the name to Katonic.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="katonic/{{openai_small}}",
    messages=[{"role": "user", "content": "Say hello in five words"}],
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="katonic/{{openai_small}}",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

LiteLLM sends `tools`, `tool_choice` and `reasoning_effort` to Katonic as you set them. Katonic accepts `reasoning_effort` values `none`, `minimal`, `low`, `medium` and `high`, when the model supports them.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: katonic-small
    litellm_params:
      model: katonic/{{openai_small}}
      api_base: os.environ/KATONIC_API_BASE
      api_key: os.environ/KATONIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `KATONIC_API_BASE`, `KATONIC_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your Katonic API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "katonic-small",
    "messages": [{"role": "user", "content": "Say hello in five words"}]
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Katonic models through its translation layer. These requests use Katonic's chat completions endpoint, because Katonic does not serve native Messages or Responses endpoints.
