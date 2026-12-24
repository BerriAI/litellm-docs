---
title: "OpenCode Console API with LiteLLM AI Gateway"
sidebar_label: "OpenCode Console"
description: "Use OpenCode Console pay as you go models through LiteLLM with one API key, automatic API format selection, and session affinity."
---

# OpenCode Console

<SinceVersion v="1.116.0" />

Use OpenCode Console's pay as you go models through LiteLLM with the `opencode/` model prefix. Console bills each request against your account balance. For the prepaid Go and Go Plus subscription, use the `opencode_go/` prefix described in [OpenCode Go](./opencode_go.md). Both services accept the same API key.

## Connect your account

Create an API key in [OpenCode Console](https://opencode.ai/console) and add a balance under Billing. Console returns a 402 error while the balance is empty. Set the key in the shell where you run LiteLLM and keep it out of source control.

```bash
export OPENCODE_API_KEY="your-opencode-api-key"
```

### Python SDK

```python
from litellm import completion

response = completion(
    model="opencode/qwen3.8-flash",
    messages=[{"role": "user", "content": "Say hello."}],
    litellm_session_id="my-conversation-1",
)

print(response.choices[0].message.content)
print(response.usage)
```

### LiteLLM gateway

```yaml keep-model-ids
model_list:
  - model_name: console-chat
    litellm_params:
      model: opencode/qwen3.8-flash
      api_key: os.environ/OPENCODE_API_KEY
  - model_name: console-embedding
    litellm_params:
      model: opencode/text-embedding-3-small
      api_key: os.environ/OPENCODE_API_KEY
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -H 'x-litellm-session-id: my-conversation-1' \
  -d '{"model":"console-chat","messages":[{"role":"user","content":"Say hello."}]}'
```

## API formats and sessions

LiteLLM accepts Chat Completions, Responses, and Anthropic Messages requests for Console chat models. The model catalog determines the upstream format, which can differ from the client's format. Console also serves embeddings on `/v1/embeddings`, speech on `/v1/audio/speech`, transcription on `/v1/audio/transcriptions`, and decision models on `/v1/decisions`.

OpenCode asks for [one stable session ID per conversation](https://opencode.ai/docs/console/gateways/). LiteLLM forwards a supplied ID as `x-opencode-session`. For SDK calls, pass `litellm_session_id`. For gateway calls, send `x-litellm-session-id`. An explicit `x-opencode-session` header from the client takes precedence. LiteLLM does not invent a session ID when none is supplied.

## Models and pricing

Use model IDs from the [Console model list](https://opencode.ai/v2/docs/console/models/) with the `opencode/` prefix. LiteLLM's catalog contains Console's published rates where available, and Console remains the authority for what your account is charged. Model rates and availability can change independently of a LiteLLM release.

## Configuration reference

| Setting | Purpose |
| --- | --- |
| `api_key` | Explicit OpenCode API key for a request or deployment. |
| `OPENCODE_API_KEY` | Default OpenCode API key. |
| `api_base` | Explicit upstream base URL override. Usually omit this. |
| `OPENCODE_API_BASE` | Base URL override for Console when `api_base` is absent. A single override must support the formats of the models you use. |

`OPENCODE_API_BASE` applies to `opencode/` models only. `opencode_go/` models read `OPENCODE_GO_API_BASE`, so setting `OPENCODE_API_BASE` does not move Go calls.
