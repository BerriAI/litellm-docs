# Response Headers

When you make a request to the proxy, the proxy will return the following headers:

## Rate Limit Headers
[OpenAI-compatible headers](https://platform.openai.com/docs/guides/rate-limits/rate-limits-in-headers):

| Header | Type | Description |
|--------|------|-------------|
| `x-ratelimit-remaining-requests` | Optional[int] | The remaining number of requests that are permitted before exhausting the rate limit |
| `x-ratelimit-remaining-tokens` | Optional[int] | The remaining number of tokens that are permitted before exhausting the rate limit |
| `x-ratelimit-limit-requests` | Optional[int] | The maximum number of requests that are permitted before exhausting the rate limit |
| `x-ratelimit-limit-tokens` | Optional[int] | The maximum number of tokens that are permitted before exhausting the rate limit |
| `x-ratelimit-reset-requests` | Optional[int] | The time at which the rate limit will reset |
| `x-ratelimit-reset-tokens` | Optional[int] | The time at which the rate limit will reset |

### How Rate Limit Headers work

**If key has rate limits set**

The proxy will return the [remaining rate limits for that key](https://github.com/BerriAI/litellm/blob/bfa95538190575f7f317db2d9598fc9a82275492/litellm/proxy/hooks/parallel_request_limiter.py#L778).

**If key does not have rate limits set**

The proxy returns the remaining requests/tokens returned by the backend provider. (LiteLLM will standardize the backend provider's response headers to match the OpenAI format)

If the backend provider does not return these headers, the value will be `None`.

These headers are useful for clients to understand the current rate limit status and adjust their request rate accordingly.


## Latency Headers
| Header | Type | Description |
|--------|------|-------------|
| `x-litellm-response-duration-ms` | float | Total duration from the moment that a request gets to LiteLLM Proxy to the moment it gets returned to the client. |
| `x-litellm-overhead-duration-ms` | float | LiteLLM processing overhead in milliseconds |

## Retry, Fallback Headers
| Header | Type | Description |
|--------|------|-------------|
| `x-litellm-attempted-retries` | int | Number of retry attempts made |
| `x-litellm-max-retries` | int | Configured `num_retries`, only sent when at least one retry was attempted |
| `x-litellm-attempted-fallbacks` | int | Number of fallback attempts made |
| `x-litellm-fallback-reason` | string | Why the proxy left the requested model, only sent when a local rate limit caused the fallback. `rate_limit:<scope>`, where the scope is the limit that rejected the requested model, for example `rate_limit:model_per_key` or `rate_limit:model_per_end_user`, or `rate_limit:model_saturation_fallback` when a key or team with `router_settings.fallback_on_saturation` left a model that reached the dynamic rate limiter's saturation threshold |

`max_fallbacks` is not returned as a response header

## Cost Tracking Headers
| Header | Type | Description | Available on Pass-Through Endpoints |
|--------|------|-------------|-------------|
| `x-litellm-response-cost` | float | Cost of the API call | |
| `x-litellm-response-cost-input` | float | Uncached input cost component | |
| `x-litellm-response-cost-output` | float | Output cost component, reasoning included | |
| `x-litellm-response-cost-cache-read` | float | Prompt cache read cost component | |
| `x-litellm-response-cost-cache-creation` | float | Prompt cache write cost component | |
| `x-litellm-response-cost-reasoning` | float | Reasoning cost, a subset of the output component | |
| `x-litellm-response-cost-tool-usage` | float | Built-in tool cost component | |
| `x-litellm-key-spend` | float | Total spend for the API key | ✅ |

The component headers sum to the total: input + cache read + cache creation + output + tool usage = `x-litellm-response-cost`. Reasoning is already inside output, so exclude it from the sum. The cache and reasoning headers appear only when those costs are nonzero, and component headers appear on non-streaming responses only

## LiteLLM Specific Headers
| Header | Type | Description | Available on Pass-Through Endpoints |
|--------|------|-------------|-------------|
| `x-litellm-call-id` | string | Id for this request. With `general_settings.include_call_id_in_error_body: true` it is also inside JSON error bodies as `litellm_call_id` ([details](./error_reference.md#reporting-a-problem)) | ✅ |
| `x-litellm-model-id` | string | Deployment id (`model_info.id`) | |
| `x-litellm-model-api-base` | string | API base URL | ✅ |
| `x-litellm-version` | string | LiteLLM version | |
| `x-litellm-model-group` | string | Routed `model_list[].model_name` (client `model`) | |

### Example

```yaml
model_list:
  - model_name: my-chat-model          # clients call this
    litellm_params:
      model: {{openai_small}}               # LiteLLM calls this upstream
    model_info:
      id: "7c9f2a1b3d8e4f0a2c6b5d9e1f3a7b8c"   # optional; auto-generated if omitted
```

| Header | Example | Notes |
|--------|---------|-------|
| `x-litellm-model-group` | `my-chat-model` | `model_name` / request `model`; not `litellm_params.model`. |
| `x-litellm-model-id` | `7c9f2a1b3d8e4f0a2c6b5d9e1f3a7b8c` | Which deployment row; use with `/v1/model/info?litellm_model_id=...`. |
| Response body `model` | often `my-chat-model` | Often restamped to match the client; upstream id stays in config. |

To return the upstream model name instead of the requested alias across all deployments, set `general_settings.return_raw_model_name: true` <SinceVersion v="1.114.0" />. LiteLLM strips only the provider prefix it added itself, so an upstream model name that already contains a slash stays unchanged.

### Auto-routed requests

For a request to an [auto router](./auto_routing.md), the body `model` is the router alias the client called and the headers above still name the deployment that answered. Clients that cannot read response headers, including streaming consumers, can set `return_raw_model_name` on the router to get the picked tier in the body `model` field instead; see [reading the picked model from the response](./auto_routing.md#reading-the-picked-model-from-the-response).

Complexity auto routers also return the recorded routing decision as response headers:

| Header | Type | Description |
|--------|------|-------------|
| `x-litellm-complexity-router-tier` | string | Selected complexity tier |
| `x-litellm-complexity-router-cause` | string | Routing mechanism that selected the tier, such as `heuristic_scorer`, `heuristic_v2`, `llm_classifier`, or a keyword rule |
| `x-litellm-complexity-router-score` | float | Recorded heuristic score |
| `x-litellm-complexity-router-reasoning-effort` | string | `reasoning_effort` configured on the selected tier |

Each header appears only when its value is present in the recorded routing decision for the successful attempt. The score is absent on routes that do not record one, including keyword and LLM-classifier decisions. The reasoning-effort header reports the selected tier's configured override; it does not report the model's default effort or the classifier model's reasoning effort. Invalid or non-ASCII text values are omitted. Raw heuristic signals, matched keywords, and the complete tier parameter map are not exposed

These headers are available on streaming and non-streaming requests to `/v1/chat/completions`, `/v1/responses`, and `/v1/messages`. They are absent after a fallback to a plain model group. HTTP headers cannot change after a stream commits

### More examples (illustrative)

| Header | Example | Meaning |
|--------|---------|---------|
| `x-litellm-response-cost` | `0.000214` | This call (USD). |
| `x-litellm-key-spend` | `12.847` | Key total after this call. |
| `x-litellm-response-duration-ms` | `842.3` | Proxy end-to-end (ms). |
| `x-litellm-overhead-duration-ms` | `15.1` | LiteLLM overhead (ms). |
| `x-litellm-attempted-retries` | `0` | Retries. |
| `x-litellm-attempted-fallbacks` | `1` | Fallbacks to another deployment. |
| `x-litellm-call-id` | `019b2c4d-e5f6-7890-abcd-ef1234567890` | Logs / tracing. |
| `x-litellm-version` | `1.55.3` {/* keep-version-note */} | Version. |
| `x-litellm-model-api-base` | `https://api.openai.com/v1` | Provider base (no query string). |

## Response headers from LLM providers

LiteLLM also returns the original response headers from the LLM provider. These headers are prefixed with `llm_provider-` to distinguish them from LiteLLM's headers.

Example response headers:
```
llm_provider-openai-processing-ms: 256
llm_provider-openai-version: 2020-10-01
llm_provider-x-ratelimit-limit-requests: 30000
llm_provider-x-ratelimit-limit-tokens: 150000000
```

On a 429, the proxy also sends the error's `retry-after` and `retry-after-ms` under their plain names, whether the provider or a LiteLLM deployment limit raised it, so OpenAI SDK clients wait that long before retrying. Other error statuses carry only the prefixed `llm_provider-retry-after`. <SinceVersion v="1.115.0" />

## Choosing which headers the proxy sends

<SinceVersion v="1.115.0" />

Some load balancers reset a response that carries too many header fields, and the full set of `x-litellm-*` and `llm_provider-*` headers can pass that limit. Two `litellm_settings` options trim them. `include_litellm_headers` covers the proxy's own `x-litellm-*` headers, and `include_llm_provider_headers` covers the forwarded `llm_provider-*` ones. Each takes `true` (the default, send them all), `false` (send none of them), the strings `"true"` and `"false"`, or a list of header names to keep. Headers outside the option's prefix, such as `content-type`, `retry-after`, and the unprefixed `x-ratelimit-*`, are never removed.

```yaml
litellm_settings:
  include_litellm_headers: [x-litellm-call-id]
  include_llm_provider_headers: [llm_provider-x-request-id]
```

With that config, a request like this one

```bash
curl -sD - -o /dev/null http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "my-chat-model", "messages": [{"role": "user", "content": "hi"}]}'
```

returns `x-litellm-call-id` and `llm_provider-x-request-id` as the only prefixed headers, next to the unprefixed `x-ratelimit-*` ones and the standard HTTP headers.

The list follows these rules:

| Rule | Behavior |
|---|---|
| Name matching | Case-insensitive |
| Entry without the option's prefix, such as `retry-after` in `include_llm_provider_headers` | The proxy refuses to start and names the option |
| Provider retry hints | An `include_llm_provider_headers` list always keeps `llm_provider-retry-after` and `llm_provider-retry-after-ms`. `false` drops them too |
| A value that is not `true`, `false`, `"true"`, `"false"`, or a list | The proxy logs a warning and keeps every header |
| The quoted string `"false"` | Sends none of the headers. Before v1.115.0 it counted as true and kept them all, so a config that quotes it loses those headers on upgrade |

Set both options in `config.yaml`. `/config/update` answers 400 for either one, since the proxy reads them only from the config file.

A list without `x-litellm-response-cost` hides the call's cost from the dashboard playground and from a LiteLLM SDK or proxy that calls this one, since both read the cost from that header. Pass-through routes such as `/anthropic/v1/messages` forward provider headers under their original names, so `include_llm_provider_headers` does not remove them. With `LITELLM_RUST_FIRST=1`, setting either option sends every request to the Python path.
