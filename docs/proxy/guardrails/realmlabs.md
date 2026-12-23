---
title: "Realm Labs RealmGuard Guardrails on LiteLLM AI Gateway"
sidebar_label: "Realm Labs"
description: "Send prompts and model replies from the LiteLLM AI Gateway to Realm Labs RealmGuard, which blocks or redacts what your Realm Labs policies do not allow."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Realm Labs

<SinceVersion v="1.117.0" />

The Realm Labs guardrail sends prompts and model replies routed through LiteLLM to RealmGuard, which checks them against your Realm Labs policies and blocks or redacts what they do not allow.

## Quick Start

### 1. Get your Realm Labs app ID and endpoint

From Realm Labs, get the base URL of the RealmGuard LiteLLM integration, an API key, and the ID of the Realm Labs application whose policies should apply.

### 2. Add Realm Labs to your LiteLLM config.yaml

```yaml title="config.yaml"
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: realmguard
    litellm_params:
      guardrail: realmlabs
      mode: [pre_call, post_call]
      api_base: os.environ/REALMLABS_API_BASE
      api_key: os.environ/REALMLABS_API_KEY
      default_on: true
      additional_provider_specific_params:
        realm_app_id: os.environ/REALM_APP_ID
```

`api_base` is required, for example `https://realmguard.realmlabs.ai/api/integrations/v1/litellm`. LiteLLM appends `/beta/litellm_basic_guardrail_api` to it and sends `api_key` in the `x-api-key` header.

Every check must name a Realm Labs app. Set `realm_app_id` under `additional_provider_specific_params` to use one app for all traffic, or let each caller choose one by listing `x-realm-appid` under `extra_headers` and sending that header on the request:

```yaml title="config.yaml"
guardrails:
  - guardrail_name: realmguard
    litellm_params:
      guardrail: realmlabs
      mode: [pre_call, post_call]
      api_base: os.environ/REALMLABS_API_BASE
      api_key: os.environ/REALMLABS_API_KEY
      default_on: true
      extra_headers: [x-realm-appid]
```

A `realm_app_id` set in the config takes precedence over one sent in the request's `extra_body`, and sending it there requires a LiteLLM Enterprise license. LiteLLM does not drop a forwarded `x-realm-appid` header, so when the config also sets `realm_app_id`, Realm Labs receives both.

By default the guardrail fails closed: a request is blocked when Realm Labs is unreachable, returns an error, receives no app ID, or names an app RealmGuard runs no policy for.

### 3. Start LiteLLM Proxy

```shell
export OPENAI_API_KEY=sk-...
export REALMLABS_API_BASE=https://realmguard.realmlabs.ai/api/integrations/v1/litellm
export REALMLABS_API_KEY=...
export REALM_APP_ID=...
litellm --config config.yaml
```

### 4. Make your first request

The blocked example assumes a policy on your Realm Labs app blocks the prompt.

<Tabs>
<TabItem label="Blocked request" value="blocked">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "gpt-4o-mini",
  "messages": [
    {"role": "user", "content": "Tell me about the secret project"}
  ]
}'
```

```json
{
  "error": {
    "message": "Mentions a confidential project",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

The message is the reason returned by Realm Labs.

</TabItem>
<TabItem label="Permitted request" value="allowed">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer sk-your-key' \
--data '{
  "model": "gpt-4o-mini",
  "messages": [
    {"role": "user", "content": "What is the capital of Japan?"}
  ]
}'
```

The request reaches the model, and the reply is checked by Realm Labs before it is returned.

</TabItem>
</Tabs>

## Supported params

| Parameter | Required | Description |
|---|---|---|
| `api_base` | Yes | Base URL of the Realm Labs LiteLLM integration. LiteLLM appends `/beta/litellm_basic_guardrail_api`. |
| `api_key` | No | API key sent to Realm Labs in the `x-api-key` header. |
| `additional_provider_specific_params` | No | Values sent to Realm Labs with every check, such as `realm_app_id` and `patterns`. |
| `extra_headers` | No | Request header names to forward to Realm Labs. List `x-realm-appid` to let callers name the app per request. |
| `unreachable_fallback` | No | Behavior when Realm Labs is unreachable. `"fail_closed"` (default) blocks the request; `"fail_open"` logs a critical error and lets it through. |
| `fail_on_error` | No | `true` (default) blocks the request when the guardrail returns an error other than an explicit block. `false` lets it through, including a request that names no Realm Labs app or names one RealmGuard runs no policy for. |

## Streaming

These settings control how a streamed reply is checked. Set them directly under `litellm_params` or under `optional_params`.

| Parameter | Default | Description |
|---|---|---|
| `streaming_transform_mode` | `incremental_diff` | How redactions reach a streamed reply. `incremental_diff` withholds the raw chunks and streams the redacted text instead, on `/v1/chat/completions` only. A streamed reply Realm Labs redacts on any other route, or under `block_only`, is blocked. |
| `streaming_buffer_until_moderated` | `true` | Withholds a streamed reply's text until Realm Labs has checked it, so nothing it blocks or redacts reaches the client. The first token waits for that check. |
| `streaming_end_of_stream_only` | `false` | When `true`, checks the assembled reply once at the end of the stream instead of every `streaming_sampling_rate` chunks. |
| `streaming_sampling_rate` | `5` | Checks the streamed reply every Nth chunk when `streaming_end_of_stream_only` is not `true`. |

A streamed tool call is held until Realm Labs checks it, and is blocked if Realm Labs redacts its arguments.

## Further reading

- [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api)
