---
title: "Tokenize Usage Analytics for LiteLLM: Setup"
sidebar_label: "Tokenize"
description: "Send LiteLLM usage and cost to Tokenize from the AI Gateway or Python SDK, with token counts, model costs, and the user behind each call."
---

# Tokenize

<SinceVersion v="1.117.0" />

[Tokenize](https://tokenizehq.com/) shows a company how its people use AI tools and what that usage costs. With the Tokenize callback, LiteLLM sends each call's model, tokens, cost, and user to Tokenize.

## Pre-Requisites

You need an ingest key for your Tokenize organization, and the LiteLLM URL for your region.

| Environment Variable | Description |
|---|---|
| `TOKENIZE_API_KEY` | Your Tokenize ingest key (required) |
| `TOKENIZE_LITELLM_URL` | Where LiteLLM sends its logs (required) |

| Region | `TOKENIZE_LITELLM_URL` |
|---|---|
| US | `https://ingest-http.otel.tokenizehq.com/v1/litellm/logs` |
| EU | `https://ingest-http.eu.otel.tokenizehq.com/v1/litellm/logs` |

## Quick Start

1. Setup config.yaml

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["tokenize"]
  turn_off_message_logging: true
  request_correlation_in_logs: true
```

2. Set the environment variables and start LiteLLM Proxy

```bash
export TOKENIZE_API_KEY="<API_KEY>"
export TOKENIZE_LITELLM_URL="https://ingest-http.otel.tokenizehq.com/v1/litellm/logs"
litellm --config /path/to/config.yaml
```

3. Test it!

```bash
curl -L -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "model": "{{openai_small}}",
  "messages": [{"role": "user", "content": "Hey, how are you?"}]
}'
```

Use `callbacks` rather than `failure_callback`, which does not send failed calls to Tokenize.

Set `TOKENIZE_LITELLM_URL` before you start the proxy. If it is missing and `GENERIC_LOGGER_ENDPOINT` is set for another integration, LiteLLM sends the logs and your Tokenize key to that endpoint.

## SDK

Set the same two environment variables, then create the logger inside your running event loop. Setting `litellm.callbacks = ["tokenize"]` by name only works on the proxy.

```python
import asyncio
import litellm
from litellm.integrations.generic_api.generic_api_callback import GenericAPILogger

litellm.turn_off_message_logging = True


async def main():
    litellm.callbacks = [GenericAPILogger(callback_name="tokenize")]
    await litellm.acompletion(
        model="{{openai_small}}",
        messages=[{"role": "user", "content": "Hey, how are you?"}],
    )
    await asyncio.sleep(10)


asyncio.run(main())
```

The logger sends in batches every few seconds, so a short script has to stay alive until the batch goes out.

## What Data is Logged?

LiteLLM sends the [Standard Logging Payload](https://docs.litellm.ai/docs/proxy/logging_spec) for successful and failed calls. Tokenize keeps the model, token counts, cost, timing, and the user, team, and key alias behind the call.

The payload includes prompts and replies unless `turn_off_message_logging` is `true`. When they are sent, Tokenize can store them too, so keep that setting on if the text should not leave your proxy.

## Retries

LiteLLM does not retry a failed batch when a callback is enabled by name. To turn retries on, define the callback yourself.

```yaml
litellm_settings:
  callbacks: ["tokenize_with_retries"]
  turn_off_message_logging: true

callback_settings:
  tokenize_with_retries:
    callback_type: generic_api
    endpoint: os.environ/TOKENIZE_LITELLM_URL
    headers:
      Authorization: os.environ/TOKENIZE_AUTH_HEADER
    max_retries: 3
```

Set `TOKENIZE_AUTH_HEADER` to `Bearer ` followed by your ingest key.
