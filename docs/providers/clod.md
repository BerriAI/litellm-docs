---
title: "CLōD with LiteLLM: Python SDK and Gateway"
sidebar_label: "CLōD"
description: Call CLōD's OpenAI-compatible inference API through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# CLōD

<SinceVersion v="1.116.0" />

[CLōD](https://clod.io) is an inference API for text, image, video and audio models behind one OpenAI-compatible API and one key. Use the `clod/` prefix with a model ID from CLōD's model list.

Provider support was added in [PR #58524](https://github.com/BerriAI/litellm/pull/58524). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `clod/` |
| API key environment variable | `CLOD_API_KEY` |
| Default API base | `https://api.clod.io/v1` |
| Optional API base override | `CLOD_API_BASE` or the `api_base` parameter |
| Endpoints through LiteLLM | `/chat/completions`, `/responses` |
| Provider documentation | [CLōD docs](https://clod.io/docs) |

## Setup

Create an API key in the [CLōD dashboard](https://app.clod.io) and export it before you start the SDK or proxy. Signing up needs no card, and free text models allow 50 requests and 200K tokens a day.

```bash
export CLOD_API_KEY="your-clod-api-key"
```

CLōD model IDs include a `clod/` prefix of their own, so a LiteLLM model name has two slashes, for example `clod/clod/gemma-4-31b-it`. LiteLLM removes the first `clod/` and sends `clod/gemma-4-31b-it` to CLōD. `GET https://api.clod.io/v1/models` lists the IDs, and it needs no API key.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `clod/clod/gemma-4-31b-it` | 256K | images in |
| `clod/clod/nemotron-3p5-super-vl` | 262K | images in, tool calls |
| `clod/clod/qwen3p5-9b` | 262K | images in |
| `clod/clod/trinity-mini` | 128K | |

CLōD's free models (`gemma-4-31b-it`, `qwen3p5-9b` and `trinity-mini`) do not accept `tools` today and return a 400 error, which LiteLLM raises as `BadRequestError`. Use a paid model with tool support, such as `clod/clod/nemotron-3p5-super-vl`, for tool calls. The `supports_tools` field in `GET /v1/models` shows which models accept tools.

The catalog has more models than the table. Any ID from `/v1/models` can be called with the `clod/` prefix, and LiteLLM tracks spend for the models that have a price entry.

## LiteLLM Python SDK

```python keep-model-ids
from litellm import completion

response = completion(
    model="clod/clod/gemma-4-31b-it",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python keep-model-ids
from litellm import completion

response = completion(
    model="clod/clod/gemma-4-31b-it",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml keep-model-ids
model_list:
  - model_name: gemma-4-31b
    litellm_params:
      model: clod/clod/gemma-4-31b-it
      api_key: os.environ/CLOD_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `CLOD_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your CLōD API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemma-4-31b",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```
