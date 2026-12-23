---
title: "Realm Labs RealmGuard Guardrails on LiteLLM AI Gateway"
sidebar_label: "Realm Labs"
description: "Send prompts and model replies from the LiteLLM AI Gateway to Realm Labs RealmGuard, which blocks or redacts what your Realm Labs policies do not allow."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Realm Labs

<SinceVersion v="1.117.0" />

The Realm Labs guardrail sends the prompts and model responses through LiteLLM to RealmGuard which then checks them against your Realm Labs policies and either blocks or redacts what it doesn't allow.

## Quick Start

### 1. Get your Realm Labs app ID and endpoint

From Realm Labs you get the base URL of the RealmGuard LiteLLM integration, an API key and the ID of the Realm Labs app whose policies you'd like to apply.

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

`api_base` is required for example `https://realmguard.realmlabs.ai/api/integrations/v1/litellm`. LiteLLM tacks on `/beta/litellm_basic_guardrail_api` and sends `api_key` in the `x-api-key` header.

Every check must name a Realm Labs app. Set `realm_app_id` under `additional_provider_specific_params` to use one app for all traffic or allow each caller to pick one by listing `x-realm-appid` under `extra_headers` and sending that header on the request.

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

A `realm_app_id` set in the config takes precedence over one in the request's `extra_body` and sending it in the latter requires a LiteLLM Enterprise license. LiteLLM doesn't drop the forwarded `x-realm-appid` header so if the config also has an `realm_app_id` then Realm Labs will receive both.

By default the guardrail fails closed (a request is blocked if Realm Labs is unreachable, returns an error, receives no app ID or names an app that RealmGuard runs no policy for).

### 3. Start LiteLLM Proxy

```shell
export OPENAI_API_KEY=sk-...
export REALMLABS_API_BASE=https://realmguard.realmlabs.ai/api/integrations/v1/litellm
export REALMLABS_API_KEY=...
export REALM_APP_ID=...
litellm --config config.yaml
```

### 4. Make your first request

The blocked example assumes that a policy on your Realm Labs app blocks the prompt.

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

The message is the one returned by Realm Labs.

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

The request goes to the model and the response is checked by Realm Labs prior to being returned.

</TabItem>
</Tabs>

## Supported params

| Parameter | Required | Description |
|---|---|---|
| `api_base` | Yes | Base URL of the Realm Labs LiteLLM integration. LiteLLM appends `/beta/litellm_basic_guardrail_api`. |
| `api_key` | No | API key sent to Realm Labs in the `x-api-key` header. |
| `additional_provider_specific_params` | No | Values sent to Realm Labs with every check, such as `realm_app_id` and `patterns`. |
| `extra_headers` | No | Request header names to forward to Realm Labs. `x-realm-appid` to be used to allow the caller to name the app per request. |
| `unreachable_fallback` | No | Behavior when Realm Labs is unreachable. `"fail_closed"` (default) will block the request. `"fail_open"` will log a critical error and allow it through. |
| `fail_on_error` | No | `true` (default) blocks the request if the guardrail returns an error other than an explicit block. `false` will allow it through, including where the request names no Realm Labs app at all or where it names one RealmGuard runs no policy for. |

## Streaming

These settings dictate how a streamed reply is checked. They can be set directly under `litellm_params` or under `optional_params`.

| Parameter | Default | Description |
|---|---|---|
| `streaming_transform_mode` | `incremental_diff` | How redactions get to a streamed reply. `incremental_diff` holds the raw chunks and instead streams the redacted text (only on `/v1/chat/completions`). A streamed reply Realm Labs redacts on any other path or under `block_only` is blocked. |
| `streaming_buffer_until_moderated` | `true` | Withholds the text of a streamed reply until Realm Labs have had a chance to check it (so nothing they block or redact gets to the client). The first token will be held until that check has been performed. |
| `streaming_end_of_stream_only` | `false` | When `true`, checks the assembled reply just once at the end of the stream rather than after every `streaming_sampling_rate` chunks. |
| `streaming_sampling_rate` | `5` | Checks the streamed reply every Nth chunk when `streaming_end_of_stream_only` is not `true`. |

A streamed tool call is held until Realm Labs gets to it and is blocked if Realm Labs redacts its arguments.

## Further reading

- [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api)
