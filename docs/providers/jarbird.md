---
title: "Jarbird with LiteLLM"
sidebar_label: "Jarbird"
description: "Route Claude and GPT models through Jarbird's OpenRouter-compatible API from the LiteLLM Python SDK or Proxy Server using the openai/ prefix and api_base."
---

# Jarbird

[Jarbird](https://jarbird.com/) is an OpenRouter-compatible API gateway for Claude and GPT models that routes requests through independent, free-market inference providers so developers pay up to 80% less, capped at the equivalent OpenRouter list price.

Because Jarbird exposes OpenAI-compatible `/api/v1/chat/completions` and `/api/v1/responses` endpoints (plus native Anthropic `/anthropic/v1/messages`), you can use it directly in LiteLLM today with the `openai/` prefix and `api_base="https://jarbird.com/api/v1"`.

## Authentication

1. Sign in at [jarbird.com](https://jarbird.com/) and create an API key.
2. Fetch current non-batch model IDs without a key from `GET https://jarbird.com/api/v1/models` (for example, `anthropic/claude-sonnet-5.6` or `openai/gpt-6.2-sol`).
3. Set `JARBIRD_API_KEY` in your environment.

## Usage - Python SDK

```python
import os
import litellm

response = litellm.completion(
    model="openai/anthropic/claude-sonnet-5.6",
    api_base="https://jarbird.com/api/v1",
    api_key=os.environ["JARBIRD_API_KEY"],
    messages=[{"role": "user", "content": "Hello from LiteLLM"}],
)

print(response.choices[0].message.content)
```

## Usage - LiteLLM Proxy Server

Add Jarbird models to your `config.yaml`:

```yaml
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: openai/anthropic/claude-sonnet-5.6
      api_base: https://jarbird.com/api/v1
      api_key: os.environ/JARBIRD_API_KEY

  - model_name: gpt-sol
    litellm_params:
      model: openai/openai/gpt-6.2-sol
      api_base: https://jarbird.com/api/v1
      api_key: os.environ/JARBIRD_API_KEY
```

Start the proxy:

```bash
litellm --config config.yaml
```

## Privacy Headers

For sensitive prompts that must route strictly through OpenRouter at list price, pass `extra_headers`:

```python
response = litellm.completion(
    model="openai/anthropic/claude-sonnet-5.6",
    api_base="https://jarbird.com/api/v1",
    api_key=os.environ["JARBIRD_API_KEY"],
    extra_headers={"X-Jarbird-ZDR": "true"},
    messages=[{"role": "user", "content": "Summarize this internal note"}],
)
```

## Links

- [Jarbird Documentation](https://jarbird.com/docs/)
- [Model Catalog](https://jarbird.com/models/)
- [LiteLLM vs OpenRouter + Jarbird Setup Guide](https://jarbird.com/docs/guides/litellm-vs-openrouter/)
- [Privacy and Safety Limits](https://jarbird.com/safety/)
