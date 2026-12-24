---
title: "Vora Compute API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Vora Compute"
description: Call Vora Compute's EU-hosted open models through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Vora Compute

<SinceVersion v="1.116.0" />

[Vora Compute](https://voracompute.com) runs open-weight inference on GPUs in the European Union with zero API prompt retention and an OpenAI-compatible API. Use the `vora/` prefix with a model ID from Vora Compute's live model catalog.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `vora/` |
| API key environment variable | `VORA_API_KEY` |
| Default API base | `https://api.voracompute.com/v1` |
| Optional API base override | `VORA_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Vora Compute API documentation](https://inference.voracompute.com/docs) |

## Setup

Create an API key in the [Vora Compute console](https://inference.voracompute.com/console/keys) and export it before you start the SDK or proxy:

```bash
export VORA_API_KEY="your-vora-api-key"
```

LiteLLM strips the `vora/` prefix before sending the request, so `vora/qwen4-35b-a3b` calls `qwen4-35b-a3b` on `https://api.voracompute.com/v1/chat/completions`. Call `GET https://api.voracompute.com/v1/models` to inspect the currently deployed models and limits.

## Models in LiteLLM

| LiteLLM model name | Precision | Context | Max output | Capabilities |
|---|---|---|---|---|
| `vora/qwen4-35b-a3b` | FP8 | 1,000,000 | 32,768 | Chat, streaming, tool calling, JSON schema, adjustable reasoning, vision |
| `vora/muse-glimmer-1.5-30b` | NVFP4 | 1,048,576 | 32,768 | Chat, streaming, tool calling, JSON schema, reasoning always on, vision |

Vora Compute runs both models on GPUs in the European Union with zero API prompt retention (see the [Vora Compute privacy documentation](https://inference.voracompute.com/docs/privacy)). Because paid plans are flat-rate subscriptions with unlimited tokens (subject to [individual](https://inference.voracompute.com/docs/models) or [team](https://inference.voracompute.com/docs/teams) concurrency limits), LiteLLM lists per-token input and output rates as `0.0`.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="vora/qwen4-35b-a3b",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_completion_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="vora/qwen4-35b-a3b",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_completion_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Both models reason at `high` by default, and reasoning tokens count toward `max_tokens` and `max_completion_tokens` (up to 32,768 tokens total, default 8,192). Pass `reasoning_effort` to control thinking depth. `qwen4-35b-a3b` takes `none`, `low`, `high`, or `xhigh`, and `reasoning_effort="none"` skips reasoning for a direct answer. `muse-glimmer-1.5-30b` always reasons and takes `low`, `medium`, `high`, or `xhigh`.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: qwen4-35b-a3b
    litellm_params:
      model: vora/qwen4-35b-a3b
      api_key: os.environ/VORA_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `VORA_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to your proxy master key or a virtual key, then send a request using the configured model alias. This is your LiteLLM proxy key, not your Vora Compute API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "qwen4-35b-a3b",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_completion_tokens": 2000
  }'
```

LiteLLM also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Vora Compute models through its chat translation layer. A `/v1/responses` request with `previous_response_id` requires a proxy with a database and `store_prompts_in_spend_logs: true` under `general_settings`; see [Session Management](/docs/response_api#session-management). Without that setup, and from the Python SDK, resend earlier turns in `input`.
