---
title: "BitsRun with LiteLLM: Python SDK and Gateway"
sidebar_label: "BitsRun"
description: Call your own open models deployed on BitsRun through LiteLLM with the Python SDK or Gateway, using the OpenAI-compatible route with a per-endpoint API base.
---

# BitsRun

{/* keep-version-note */}

[BitsRun](https://bitsrun.com) runs open models (GGUF, safetensors, or an Ollama model name) as private OpenAI-compatible endpoints that scale to zero when idle. Every endpoint has its own base URL and serves one model, so LiteLLM reaches it through the [OpenAI-compatible route](/docs/providers/openai_compatible): the `openai/` prefix plus `api_base`. No provider-specific code is involved.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `openai/` with `api_base` |
| API base | `https://<endpoint-id>.endpoint.bitsrun.com/v1`, one per endpoint |
| API key | A BitsRun key starting with `brk_` |
| Upstream endpoints | `/chat/completions` (streaming and tool calls), `/embeddings` |
| Provider documentation | [BitsRun API reference](https://bitsrun.com/docs/api/chat/) |

## Setup

Deploy a model in the BitsRun dashboard or with the `bitsrun` CLI, copy the endpoint's base URL from its card, and create an API key. Export the key before you start the SDK or proxy:

```bash
export BITSRUN_API_KEY="brk_your_key"
```

The endpoint always serves the model it was deployed with, so the name after `openai/` is a label that LiteLLM sends as the `model` field. Use the deployed model name so logs stay readable.

## LiteLLM Python SDK

```python
import os
from litellm import completion

response = completion(
    model="openai/qwen3:8b",
    api_key=os.environ["BITSRUN_API_KEY"],
    api_base="https://<endpoint-id>.endpoint.bitsrun.com/v1",
    timeout=600,
    messages=[{"role": "user", "content": "Say hello in five words"}],
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
import os
from litellm import completion

response = completion(
    model="openai/qwen3:8b",
    api_key=os.environ["BITSRUN_API_KEY"],
    api_base="https://<endpoint-id>.endpoint.bitsrun.com/v1",
    timeout=600,
    stream=True,
    messages=[{"role": "user", "content": "Count from 1 to 5"}],
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

### Embeddings

An endpoint running an embedding model answers `/embeddings`:

```python
import os
from litellm import embedding

response = embedding(
    model="openai/snowflake-arctic-embed-l-v2.0",
    api_key=os.environ["BITSRUN_API_KEY"],
    api_base="https://<endpoint-id>.endpoint.bitsrun.com/v1",
    input=["good morning"],
)

print(len(response.data[0]["embedding"]))
```

## LiteLLM Gateway

Save this configuration as `config.yaml`. Add one entry per endpoint, each with its own `api_base`:

```yaml
model_list:
  - model_name: qwen3-8b
    litellm_params:
      model: openai/qwen3:8b
      api_base: https://<endpoint-id>.endpoint.bitsrun.com/v1
      api_key: os.environ/BITSRUN_API_KEY
      timeout: 600
      stream_timeout: 600

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `BITSRUN_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your BitsRun key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen3-8b",
    "messages": [{"role": "user", "content": "Say hello in five words"}]
  }'
```

## Cold starts and timeouts

An idle endpoint wakes on the first request. That takes a few seconds when a GPU ran the model recently and several minutes on a new GPU machine, and BitsRun holds the request open for up to 8 minutes while the model loads. Keep `timeout` (and `stream_timeout` on the proxy) at 600 seconds so the first request is not cut off and retried, because a request that LiteLLM gives up on still runs once the model is ready.

## Cost tracking

BitsRun bills per second of GPU time rather than per token, and LiteLLM has no price for these endpoints, so LiteLLM spend logs show no cost for them. The BitsRun dashboard shows the actual charges per endpoint.
