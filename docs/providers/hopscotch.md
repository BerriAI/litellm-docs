---
title: "Hopscotch API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Hopscotch"
description: Call models through Hopscotch with LiteLLM's Python SDK or Gateway. Configure your API key, a pinned model id, and an optional API base.
---

# Hopscotch

[Hopscotch](https://hopscotchlabs.ai) is an OpenAI-compatible LLM router with 500+ models behind one API key. Use the `hopscotch/` prefix with a Hopscotch model id.

Provider support was added in [PR #59139](https://github.com/BerriAI/litellm/pull/59139). Use a build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `hopscotch/` |
| API key environment variable | `HOPSCOTCH_API_KEY` |
| Default API base | `https://api.hopscotchlabs.ai/v1` |
| Optional API base override | `HOPSCOTCH_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Hopscotch framework integrations](https://docs.hopscotchlabs.ai/integrations/overview) |

## Setup

Create an API key in the Hopscotch dashboard and export it before you start the SDK or proxy:

```bash
export HOPSCOTCH_API_KEY="your-hopscotch-api-key"
```

Hopscotch model ids name the serving provider and the model, split on the first slash, for example `z-ai/glm-5.3` or `google-aistudio/gemini-4-neon`. Prefix one with `hopscotch/`: `hopscotch/z-ai/glm-5.3`. LiteLLM removes the `hopscotch/` prefix before it sends the model value. A bare id such as `glm-5.3` is refused with a 400 `model_id_not_pinned` error. `GET https://api.hopscotchlabs.ai/v1/models` lists the ids your key can call.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="hopscotch/z-ai/glm-5.3",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="hopscotch/z-ai/glm-5.3",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Hopscotch forwards `reasoning_effort` to the model's provider, which decides the levels it accepts. Reasoning tokens count toward `max_tokens`, so leave room for both. Set `max_tokens` on every request: without it, Hopscotch holds credit for the model's full maximum output while the request runs.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: glm-5.3
    litellm_params:
      model: hopscotch/z-ai/glm-5.3
      api_key: os.environ/HOPSCOTCH_API_KEY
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
    "model": "glm-5.3",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

If your proxy requires authentication, also send `Authorization: Bearer <your-litellm-key>`. This is your LiteLLM key, not your Hopscotch API key.

The response carries an `llm_provider-x-hopscotch-served-by` header naming the model that answered.

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Hopscotch models through its translation layer. These requests use Hopscotch's chat completions endpoint.

## Embeddings

This integration covers chat models. Hopscotch also serves embeddings at `/v1/embeddings` (for example `cohere/embed-english-v3.0`), but the `hopscotch/` provider does not route embeddings to it yet.
