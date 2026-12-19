---
title: "RouterHub API with LiteLLM AI Gateway"
sidebar_label: "RouterHub"
description: "Use RouterHub (routerhub.si) through LiteLLM with one API key, automatic protocol dispatch across Chat Completions, Responses, and Anthropic Messages, and model cost tracking."
---

# RouterHub

<SinceVersion v="1.117.0" />

Use [RouterHub](https://routerhub.si) through LiteLLM with the `routerhub/` model prefix. LiteLLM routes each model to its native upstream protocol on `https://routerhub.si/v1` and tracks token usage and costs from the RouterHub catalog.

## Connect your RouterHub account

Create a prepaid API key in the [RouterHub dashboard](https://routerhub.si/dashboard/keys) and export it in the environment where LiteLLM runs.

```bash
export ROUTERHUB_API_KEY="<API_KEY>"
```

### Python SDK

```python
import litellm

response = litellm.completion(
    model="routerhub/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Say hello."}],
)

print(response.choices[0].message.content)
print(response.usage)
```

For Responses-only models such as `routerhub/gpt-6.2-sol`, call `litellm.responses`:

```python
import litellm

response = litellm.responses(
    model="routerhub/gpt-6.2-sol",
    input="Say hello.",
)
```

For Anthropic Messages models such as `routerhub/claude-opus-5-5`, call `litellm.anthropic.messages.create` or `litellm.completion`:

```python
import litellm

response = litellm.anthropic.messages.create(
    model="routerhub/claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Say hello."}],
)
```

### LiteLLM Proxy

Add RouterHub deployments to `config.yaml`:

```yaml keep-model-ids
model_list:
  - model_name: routerhub-chat
    litellm_params:
      model: routerhub/deepseek-v4.1-flash
      api_key: os.environ/ROUTERHUB_API_KEY
  - model_name: routerhub-responses
    litellm_params:
      model: routerhub/gpt-6.2-sol
      api_key: os.environ/ROUTERHUB_API_KEY
  - model_name: routerhub-messages
    litellm_params:
      model: routerhub/claude-opus-5-5
      api_key: os.environ/ROUTERHUB_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy and send a request:

```bash
litellm --config config.yaml --host 127.0.0.1 --port 4000
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"routerhub-chat","messages":[{"role":"user","content":"Say hello."}]}'
```

## API formats

RouterHub exposes three upstream endpoints under `https://routerhub.si/v1`, and LiteLLM selects the endpoint for each model from the RouterHub model catalog (`https://routerhub.si/models.json`). Chat models use `/v1/chat/completions` with `Authorization: Bearer` authentication, Responses models use `/v1/responses` with `Authorization: Bearer` authentication (WebSocket transport is disabled), and Anthropic Messages models use `/v1/messages` with `x-api-key` and `anthropic-version: 2023-06-01` headers.

## Configuration reference

| Setting | Purpose |
| --- | --- |
| `api_key` | Explicit RouterHub API key for a request or deployment. |
| `ROUTERHUB_API_KEY` | Default RouterHub API key read from the environment. |
| `api_base` | Explicit upstream base URL override (defaults to `https://routerhub.si/v1`). |
| `ROUTERHUB_API_BASE` | Environment base URL override used when `api_base` is omitted. |

LiteLLM never falls back to `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` for `routerhub/` models. If RouterHub adds a new model before a LiteLLM catalog update, register its `supported_endpoints` and pricing through [custom model registration](../completion/token_usage.md).
