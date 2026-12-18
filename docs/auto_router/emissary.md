---
title: Emissary auto router
sidebar_label: Emissary
description: Let Emissary's hosted router pick which of your model groups serves each request, and serve its next pick on a retry when a retry policy is set.
---

[Emissary](https://withemissary.com) ranks which of your model groups should serve each request. The Emissary auto router sends the request to Emissary's routing API, serves Emissary's top pick from your own deployments with your own provider keys, and then reports the served model and its token usage back to Emissary. Emissary only makes the routing decision; LiteLLM still makes every provider call. The router supports Chat Completions, Anthropic Messages, and Responses, with or without streaming.

The Emissary auto router is a separate Auto Router strategy. Use `model: auto_router/emissary` and `emissary_router_config` under `litellm_params`. It needs an Emissary API key, which you can set as `EMISSARY_API_KEY` on the gateway or store with the router.

## Set up in the dashboard

A proxy admin can open **Model Management > Auto-Routers > Add Auto Router** and choose **Emissary**. Leave **Emissary key** blank to use the gateway's `EMISSARY_API_KEY`, or paste a key to store it, encrypted, with this router. Then select **Load router models**. The form lists the router models your Emissary account can use, with Beta and Deprecated badges, and the presets each router model recommends.

Pick a router model and a preset. The form shows one row per Emissary model. For each model in the preset it suggests a LiteLLM model group, marked with a check, by matching the provider model IDs that Emissary publishes against your deployments. Change any group, or set a row to **Not routed** so that Emissary never picks that model. **Effort routing** is available only for routed models for which Emissary lists reasoning efforts. Choose the **Default** among the routed models, adjust **Confidence** if needed, and save.

When you edit the router later, leave **Emissary key** blank to keep the current key. The current key is the one saved with the router or, if none is saved, the gateway's `EMISSARY_API_KEY`. The form doesn't accept `os.environ/` references, so define the router in `config.yaml` to read the key from a different environment variable.

The form doesn't change router settings. Add the retry policy and the fallback described in [Retries and fallbacks](#retries-and-fallbacks) to `router_settings` yourself.

## Set up in config.yaml

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: claude-opus
    litellm_params:
      model: anthropic/claude-opus-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/claude-sonnet-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-haiku
    litellm_params:
      model: anthropic/claude-haiku-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: gpt-sol
    litellm_params:
      model: openai/gpt-6.1-sol
      api_key: os.environ/OPENAI_API_KEY
  - model_name: emissary-coding
    litellm_params:
      model: auto_router/emissary
      api_key: os.environ/EMISSARY_API_KEY
      emissary_router_config:
        router_model: emissary-model-router-shared-v4
        default: claude-sonnet-5.5
        confidence: 0.7
        models:
          - { label: claude-opus-5.5, model_group: claude-opus, effort_routing: true }
          - { label: claude-sonnet-5.5, model_group: claude-sonnet, effort_routing: true }
          - { label: claude-haiku-5.5, model_group: claude-haiku, effort_routing: true }
          - { label: gpt-6.1-sol, model_group: gpt-sol }

router_settings:
  model_group_retry_policy:
    emissary-coding:
      InternalServerErrorRetries: 2
      RateLimitErrorRetries: 2
      TimeoutErrorRetries: 1
      ServiceUnavailableErrorRetries: 2
  fallbacks:
    - emissary-coding: [claude-sonnet]
```

Set `EMISSARY_API_KEY` and the provider keys on the gateway, start `litellm --config config.yaml`, and send requests with `model: emissary-coding`.

The labels are Emissary's names for the models of the router model you choose. The dashboard form shows them, and so does `GET https://api.withemissary.com/v1/router-models` with your Emissary key, which also lists the presets of each router model.

### Configuration options

All keys are relative to `emissary_router_config`, except `api_key` and `api_base`, which go directly under `litellm_params`.

| Key | Default | Purpose and accepted values |
| --- | --- | --- |
| `api_key` | `EMISSARY_API_KEY` | Emissary API key. The gateway encrypts it when it stores the router in its database. |
| `api_base` | `EMISSARY_API_BASE`, then `https://api.withemissary.com` | Emissary API base URL. A router with its own `api_base`, including `api_base: os.environ/EMISSARY_API_BASE`, needs its own `api_key`; write `api_key: os.environ/EMISSARY_API_KEY` to keep using the environment key. The dashboard loads router models from this URL, so a base on a private network must be listed in [`general_settings.user_url_allowed_hosts`](../proxy/config_settings.md). |
| `router_model` | Required | Emissary router model ID, such as `emissary-model-router-shared-v4`. |
| `models` | Required | At least one `{label, model_group, effort_routing}` entry. Labels must be unique and model groups must be unique. Map only model groups that exist and aren't auto routers. LiteLLM refuses a group whose name starts with `auto_router/` or is this router's name. A mapped group with no deployments is sent to Emissary as disabled, with a warning in the log. |
| `models[].effort_routing` | `false` | Lets Emissary choose the reasoning effort for this model. LiteLLM sends it to the provider as `reasoning_effort`. |
| `default` | Required | A mapped label. LiteLLM serves its model group when it gets no usable decision from Emissary. |
| `confidence` | The router model's recommended value | From `0` to `1`. The confidence Emissary requires before it picks a less capable model. |
| `is_zdr` | `true` | Asks Emissary for zero data retention of the request content. |
| `timeout_ms` | `3000` | Positive integer. How long LiteLLM waits for Emissary's decision before it serves the default. |
| `circuit_breaker_enabled` | `true` | Stops calling Emissary for a while after repeated failures. |
| `circuit_breaker_cooldown_seconds` | `30` | Greater than `0`. How long the open circuit breaker skips Emissary before one request tests it again. |

The gateway checks the configuration when an admin saves the router, without calling Emissary.

## How the mapping works

Each entry in `models` maps an Emissary model, its label, to one of your model groups. On each request LiteLLM sends Emissary only the mapped labels, together with the prices, context windows, and vision support from your deployments' model info, so Emissary ranks only models that you can serve. Emissary returns a ranked list of candidates, each with an optional reasoning effort. LiteLLM serves the first candidate's model group and picks a deployment in it as usual. When that model has `effort_routing: true` and Emissary returned an effort, LiteLLM sends the effort as `reasoning_effort`. That effort stays on later retries and fallbacks of the same request, so a model without `effort_routing` can receive it. LiteLLM ignores a candidate that names a model group outside the mapping.

LiteLLM asks Emissary once per client request. Retries and fallbacks reuse that decision.

## Retries and fallbacks

By default LiteLLM doesn't retry a request to an auto router name. A failure on Emissary's pick goes straight to the fallbacks. LiteLLM uses one fallback chain: the served model group's if it has one, otherwise the router name's, otherwise `*`.

To try Emissary's next pick before the fallbacks, set a retry policy for the router name in `router_settings.model_group_retry_policy`, as the example above does. A router-wide `retry_policy` has the same effect. Each retry then serves the next candidate in Emissary's list. When the list runs out, the remaining retries stay on the last candidate and use its group's other deployments, if it has any. When the retries are spent, the fallbacks run. With two retries and the candidates `[claude-haiku-5.5, claude-sonnet-5.5, claude-opus-5.5]`, the first attempt serves `claude-haiku`, the first retry `claude-sonnet`, and the second retry `claude-opus`. Only errors that the policy retries move down the list. Other errors, such as a bad request, go straight to the fallbacks, and a context window overflow tries `context_window_fallbacks` first. With `fallback_on_unsupported_params: false` in `router_settings`, a provider's 400 goes back to the client instead. LiteLLM waits about 0.5 to 1.25 seconds before the first retry, doubling up to about 8.75 seconds. A provider's `retry-after` of 60 seconds or less replaces that wait.

With `enable_weighted_failover` on and the default `simple-shuffle` strategy, a failed provider call also moves to Emissary's next pick, with or without a retry policy. This doesn't apply to context window and content policy errors.

Set a fallback for the router name as well, so that a request that fails on every candidate gets a response instead of an error. If the model groups you map have fallbacks of their own, a failure on them uses those, and the router name's fallback doesn't run. A fallback hop to a plain model group doesn't call Emissary. If a fallback chain reaches a second Emissary router, that router serves its default group without calling Emissary and records `decided_upstream`, so one client request makes one Emissary decision.

If every deployment of Emissary's pick is in cooldown after recent failures, LiteLLM doesn't move to the next candidate: no retry policy covers that error, and weighted failover needs a failed provider call. The request goes to the router name's fallbacks, or fails with a 429 if the router name has none.

## When Emissary is unavailable

When LiteLLM gets no usable decision from Emissary, it serves the default label's model group without setting a reasoning effort, and the request continues. A `reasoning_effort` the client sent still applies. The routing decision records the reason in `emissary_fallback_reason`.

| Situation | `emissary_fallback_reason` | Counts toward the circuit breaker |
| --- | --- | --- |
| No answer within `timeout_ms` | `timeout` | Yes |
| Connection error | `connection_error` | Yes |
| 5xx response | `http_5xx` | Yes |
| 401 or 403, such as a wrong key | `unauthorized` | No |
| 400 for an invalid router configuration, such as a retired router model | `invalid_router_config` | No |
| Another 4xx, or a response that LiteLLM can't read | `invalid_response` | No |
| Circuit breaker open | `circuit_open` | No |
| No candidate maps to a model group | `no_mapped_candidate` | No |
| An endpoint the router doesn't support, such as embeddings | `unsupported_request_type` | No |
| A fallback chain reached this router after another Emissary router decided | `decided_upstream` | No |

After three consecutive failures that count, the circuit breaker opens and the router serves the default for `circuit_breaker_cooldown_seconds`. Then one request tests Emissary again. If that request fails in a way that counts, the breaker opens for another cooldown. Any other outcome of a call to Emissary resets the count. The circuit breaker is per router and per gateway process. LiteLLM logs `unauthorized` and `invalid_router_config` at error level and Emissary's warnings at warning level, at most one line a minute per router. The rest go to the debug log.

## What leaves the gateway

For each routed request, LiteLLM sends Emissary the router's name, the mapped labels with the names of their model groups and the model info described above, and the client's request body. The body is the one the gateway prepared for the provider, after pre-call checks and guardrails, in its original format with the messages, tools, and request parameters. LiteLLM first removes its own parameters and every credential field from the body, including `metadata`, `litellm_metadata`, `api_key`, `api_base`, `extra_headers`, `extra_body`, and `user_config`, so Emissary doesn't see the client's `metadata`. The body's `user` field goes to Emissary as the provider gets it: with `overwrite_user_with_key_hash` it carries the virtual key's hash, and with `general_settings.user_header_name` it can come from a request header. With the Python SDK and no proxy, Emissary gets only the model and the messages or input.

LiteLLM also sends its call ID, so that Emissary's decision points back to the gateway's log. When the request has a session, it sends a session ID that hashes the caller's virtual key hash with LiteLLM's session ID. With `general_settings.missing_session_id: generate`, every request gets a new session, so Emissary sees a new session ID each time. The client headers `user-agent`, `originator`, `x-emissary-client`, `x-claude-code-session-id`, `x-session-id`, `session-id`, `thread-id`, `x-task-id`, `x-request-id`, and `x-client-request-id` go along when present. LiteLLM never forwards the client's `authorization`, `x-api-key`, cookies, or `x-litellm-*` headers.

With `is_zdr: true`, the default, LiteLLM asks Emissary not to retain the request content.

## Usage reporting and Emissary's fee

After the response, LiteLLM reports to Emissary the label of the model that served, the usage object returned to the client, and the HTTP status: 200, or the final error's status. Emissary charges its routing fee on this report. If a fallback outside the mapping served the request, LiteLLM reports the model group name instead of a label. LiteLLM sends the report in the background after the response, so it doesn't delay the client. It retries a report up to twice when it times out, can't connect, or gets a 5xx. Emissary keeps the first report for each decision. A streamed request is reported when the stream ends. A request that fails on every attempt is reported with its final status and empty usage.

LiteLLM reports nothing for a request that served the default without a decision from Emissary. LiteLLM doesn't report a successful request sent with `no-log`, so Emissary doesn't charge for it. `no-log` doesn't stop the routing call, so Emissary still sees the request body. With the Python SDK and no proxy, a request that fails on every attempt isn't reported.

## Logging

When Emissary's pick or a retry serves the request, the routing decision appears in the logs and spend logs under `metadata.routing_decision`, with `router_type: emissary`, `router_model_name` set to the router name, and `routed_model` set to the model group that served the last attempt. When a fallback model group serves it, the log carries no routing decision, and the usage report still names the group that served.

| Field | Content |
| --- | --- |
| `emissary_decision_id` | Emissary's ID for the decision. |
| `emissary_router_model` | The configured router model. |
| `emissary_reason` | Emissary's reason for its pick, such as `cheapest_confident`. |
| `emissary_candidates` | The ranked candidates, each with its label, model group, confidence, and effort. Only the default when the router served it without a decision. |
| `emissary_attempt` | The position in the list of the candidate that served, starting at `0`. |
| `emissary_warnings` | Warning codes from Emissary, such as `router_model_deprecated`. |
| `emissary_fallback_reason` | Why the router served the default. See [When Emissary is unavailable](#when-emissary-is-unavailable). |
| `emissary_error_status` | Emissary's HTTP status, when LiteLLM couldn't use its answer. |
