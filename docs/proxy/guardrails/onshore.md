---
title: "Onshore PII Cloaking Guardrail on LiteLLM AI Gateway"
sidebar_label: "Onshore"
description: "Replace personal data in LiteLLM prompts with placeholders using self-hosted, open source Onshore, and restore it in replies for callers allowed to see it."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Onshore

<SinceVersion v="1.112.0" />

[Onshore](https://onshorevault.com) is an open source data residency vault that you host yourself. As a LiteLLM guardrail it replaces personal data in each prompt with placeholders such as `[EMAIL_1]` before the model call, then restores the values in the reply. Callers see real values only when your Onshore access rules allow it; everyone else sees them masked.

The guardrail is part of Onshore's free Community edition (AGPL-3.0). Detection runs inside your own installation, so prompts are not sent to another vendor to be scanned. Onshore implements the [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api), so there is nothing to install in LiteLLM.

## Quick Start

### 1. Create a LiteLLM connection in Onshore

[Install Onshore](https://docs.onshorevault.com) somewhere your LiteLLM proxy can reach. In the Onshore console, open **Connections**, then **AI**, select **New AI route** and choose **Through my own LiteLLM proxy**. Onshore shows a route key once, along with a config block that has your address and route ID filled in.

### 2. Add Onshore to your LiteLLM config.yaml

```yaml title="config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: onshore
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call]
      default_on: true
      api_base: os.environ/ONSHORE_API_BASE
      api_key: os.environ/ONSHORE_ROUTE_KEY
      extra_headers: [x-rv-caller-token, x-rv-purpose]
      unreachable_fallback: fail_closed
      streaming_transform_mode: incremental_diff
```

Both modes are needed: `pre_call` cloaks the prompt and `post_call` restores the reply. Do not use `during_call`, which runs beside the model call, after the original prompt has already been sent.

### 3. Start LiteLLM Proxy

```shell
export OPENAI_API_KEY=sk-...
export ONSHORE_API_BASE=https://vault.example.com/ai/<route-id>
export ONSHORE_ROUTE_KEY=rvr_...
litellm --config config.yaml
```

### 4. Turn protection on

A new connection only watches: it counts the personal data it finds and lets prompts pass unchanged. Once the counts in the Onshore console look right, select **Turn protection on** there.

### 5. Make your first request

<Tabs>
<TabItem label="Cloaked request" value="cloaked">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "{{openai_small}}",
  "messages": [
    {"role": "user", "content": "Say this back to me: my email is jane@example.com"}
  ]
}'
```

The model receives `my email is [EMAIL_1]`. This request carries no caller token, so the email comes back masked:

```json
{
  "choices": [
    {
      "index": 0,
      "finish_reason": "stop",
      "message": {
        "role": "assistant",
        "content": "My email is ja**@example.com"
      }
    }
  ]
}
```

</TabItem>
<TabItem label="Blocked request" value="blocked">

Onshore cannot scan images, audio or files, so it refuses them while protection is on.

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "{{openai_small}}",
  "messages": [
    {"role": "user", "content": [
      {"type": "text", "text": "Read this form"},
      {"type": "image_url", "image_url": {"url": "https://example.com/form.png"}}
    ]}
  ]
}'
```

```json
{
  "error": {
    "message": "Onshore: images, audio and files cannot be scanned, so they cannot pass this route",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

</TabItem>
</Tabs>

## Return real values to permitted callers

To return real values, tick **Restore real values in replies** on the connection and send an [Onshore access token](https://docs.onshorevault.com/developers/authentication/) for the person or service the reply is for. An Onshore access rule must allow that caller to see that kind of data. Onshore records each reveal, with its purpose, in its audit log.

```python
import os

from openai import OpenAI

client = OpenAI(base_url="http://0.0.0.0:4000/v1", api_key="sk-your-key")

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Draft a reply to jane@example.com about her refund"}],
    extra_headers={
        "X-RV-Caller-Token": os.environ["ONSHORE_CALLER_TOKEN"],
        "X-RV-Purpose": "support reply",
    },
)
```

:::warning

Leave `forward_client_headers_to_llm_api` off. When it is on, LiteLLM forwards the client's `x-` headers to the model provider, which would include the caller token.

:::

## What is covered

Onshore cloaks messages, system prompts, tool results, tool call arguments and tool definitions before they reach the model, with the `/v1/responses` exception described below. What comes back depends on the endpoint and on whether the reply is streamed:

| Reply | Values restored |
|---|---|
| `/v1/chat/completions`, `/v1/messages` and `/v1/responses`, not streamed | Yes, including tool call arguments |
| `/v1/chat/completions`, streamed | Yes for text. Streamed tool call arguments keep their placeholders |
| `/v1/messages` and `/v1/responses`, streamed | No. The reply keeps its placeholders, because `incremental_diff` applies to chat completions only |

On `/v1/responses`, LiteLLM shows guardrails the arguments of earlier tool calls without accepting changes to them. Onshore refuses a request whose earlier tool call arguments hold personal data there. Agents that send such history can use `/v1/chat/completions` or `/v1/messages`, where the arguments are cloaked.

LiteLLM does not pass every request field to guardrails. The schema in `response_format` reaches the provider as the client wrote it, so keep personal data out of it. The `user` field is visible to guardrails but cannot be rewritten, so Onshore refuses a request whose `user` value contains personal data. Send an internal ID there instead.

## Supported params

| Parameter | Required | Description |
|---|---|---|
| `api_base` | Yes | `https://<your-onshore-host>/ai/<route-id>`. LiteLLM appends `/beta/litellm_basic_guardrail_api`. |
| `api_key` | Yes | The connection's route key. Sent in the `x-api-key` header. |
| `mode` | Yes | `[pre_call, post_call]`. |
| `default_on` | No | Set to `true` to protect every request. With `false`, only requests that name the guardrail are protected. |
| `extra_headers` | No | List `x-rv-caller-token` and `x-rv-purpose` to forward their values to Onshore. Without them, replies are always masked. |
| `streaming_transform_mode` | No | Set to `incremental_diff` so restored text reaches streaming clients. Under the default, `block_only`, they see placeholders. |
| `streaming_sampling_rate` | No | How many chunks pass between calls to Onshore during a stream. Defaults to `5`. |
| `unreachable_fallback` | No | `fail_closed` (default) refuses the request when Onshore is unreachable. `fail_open` would send the original prompt to the model. |

## Further reading

- [Onshore's LiteLLM reference](https://docs.onshorevault.com/developers/litellm/)
- [Onshore on GitHub](https://github.com/Onshore-HQ/onshore)
- [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api)
