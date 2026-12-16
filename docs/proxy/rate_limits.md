---
title: Rate limits
description: Cap requests and tokens per minute and concurrent requests on LiteLLM keys, users, teams, agents and customers, overall or per model, across instances.
---

# Rate limits

{/* keep-version-note */}

Rate limits cap how fast callers send traffic through the proxy, in requests per minute (RPM), tokens per minute (TPM) and requests in flight at once. A proxy admin can set any of them, and other roles set them where [their permissions](./access_control.md) allow. To cap spend in USD instead, see [Budgets](./budgets.md).

Tags, MCP servers and deployments carry limits of their own, which [tag rate limits](./tag_budgets.md#setting-tag-rate-limits), [MCP server rate limits](../mcp_control.md#rate-limiting-per-mcp-server) and [deployment rate limits](./load_balancing.md#enforce-model-rate-limits) describe. [Rate limit tiers](./rate_limit_tiers.md) give many keys the limits of one budget, [dynamic rate limits](./dynamic_rate_limit.md) share a model's capacity by priority, and [ITPM and OTPM limits](./io_token_rate_limits.md) cap input and output tokens separately.

## Set rate limits {#set-rate-limits}

Every limit that applies to a request is checked on its own, and the first one that is full rejects the request. Each limit counts over a 60 second window, and `LITELLM_RATE_LIMIT_WINDOW_SIZE` sets a different length in seconds.

The limiter never checks the caller's role, only the limits the caller's identity carries. The master key carries no key, user, team or organization limits of its own. A JWT carries no key limits unless it maps to a virtual key, and a proxy admin's JWT drops the admin's user limits as well. Without a `master_key`, the proxy does not look up virtual keys, so their key, user and team limits do not apply. Test limits with a virtual key that has them set.

Keys take limits on `/key/generate` and `/key/update`, internal users on `/user/new` and `/user/update`, teams on `/team/new` and `/team/update`, team members on `/team/member_update`, organizations on `/organization/new` and `/organization/update`, and agents on `POST /v1/agents` and `PATCH /v1/agents/{agent_id}`. Projects take only per-model limits, on `/project/new` and `/project/update`. Customer limits live on the customer's budget, which [Customer Management](./customers.md) covers, and [legacy end users](./legacy_end_users.md#setting-customer-budgets) take `tpm_limit` and `rpm_limit` from a `/budget/new` row.

| Field | Where it is set | What it does |
| --- | --- | --- |
| `rpm_limit` | Key, internal user, team, organization (Enterprise), agent, customer | Requests per window |
| `tpm_limit` | Key, internal user, team, organization (Enterprise), agent, customer | Tokens per window, counted as [`token_rate_limit_type`](#tpm-rate-limit-type) says |
| `max_parallel_requests` | Key | Requests in flight at once. Users, organizations, projects, customers and tags accept the field but never enforce it |
| `model_rpm_limit`, `model_tpm_limit` | Key, team, organization (Enterprise), project (Enterprise), customer | RPM and TPM for each model, as a map of model name to limit. See [Per-model rate limits](#add-model-specific-limits-to-keys) |
| `team_member_rpm_limit`, `team_member_tpm_limit` | Team | Default RPM and TPM for each member of the team. `rpm_limit` and `tpm_limit` on `/team/member_update` set them for one member |
| `session_rpm_limit`, `session_tpm_limit` | Agent | RPM and TPM for each session of the agent. See [Agent rate limits](#agent-rate-limits) |
| `default_estimated_output_tokens`, `default_estimated_output_tokens_per_model` | Key, team, by a proxy admin only | Output tokens reserved for a request without `max_tokens`. See [Estimated output tokens](#estimated-output-tokens-requests-without-max_tokens) |
| `token_rate_limit_type` | `general_settings` | Whether TPM counts `input`, `output` or `total` tokens |
| `disable_fallbacks_on_per_model_rate_limits` | `general_settings` | Makes per-model limits return 429 instead of trying fallbacks. See [Per-model rate limits and fallbacks](#per-model-rate-limits-and-fallbacks) |
| `fail_closed_rate_limit_enforcement` | `general_settings` | Rejects requests with 503 while Redis cannot verify the counters. See [Hard rate limit enforcement](#hard-rate-limit-enforcement-fail-closed) |

A user's limits count every key the user owns, team keys included. A team's or organization's limits are shared by all of its keys. `/user/new` also writes the limits it gets onto the key it creates, which is the only place a user's `max_parallel_requests`, `model_rpm_limit` and `model_tpm_limit` take effect.

This key allows 60 requests and 100,000 tokens a minute, 10 requests a minute on one model, and at most 5 requests in flight.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"rpm_limit": 60, "tpm_limit": 100000, "max_parallel_requests": 5, "model_rpm_limit": {"{{openai_large}}": 10}}'
```

A request over a limit gets HTTP 429 with a `retry-after` header, and [Which 429 is this?](./error_reference.md#which-429-is-this) shows the error body, which names the limit. A successful response carries `x-ratelimit-<scope>-remaining-requests`, `x-ratelimit-<scope>-remaining-tokens` and matching `x-ratelimit-<scope>-limit-*` headers for each limit that applied, for example `x-ratelimit-api_key-remaining-requests` or `x-ratelimit-model_per_key-remaining-tokens`.

### TPM rate limit type {#tpm-rate-limit-type}

TPM limits count input plus output tokens. Set `general_settings.token_rate_limit_type` to `input` or `output` to count only one side. `total` is the default, and any other value also counts as `total`. The setting applies to every `tpm_limit` and `model_tpm_limit`. Cache-read input tokens are left out of the count, except for a team's `model_tpm_limit` on the models its `model_tpm_limit_counts_cached_tokens` map sets to `true`.

### Estimated output tokens (requests without `max_tokens`) {#estimated-output-tokens-requests-without-max_tokens}

<SinceVersion v="1.98.0" />

LiteLLM enforces a TPM limit by reserving a request's estimated tokens before the call and replacing the reservation with real usage after it. A request without `max_tokens` or `max_completion_tokens` has no stated output size, so LiteLLM reserves its input estimate plus an output estimate, the larger of that input estimate and 1,024 tokens (a quarter of 4,096), for every key, team and model alike. When a model emits more than that, concurrent requests are admitted against too small a reservation and overrun the limit once they finish. When it emits far less, the reservation blocks requests the limit could serve.

`default_estimated_output_tokens` declares what your models emit, and `default_estimated_output_tokens_per_model` declares it per model name. A proxy admin sets them on a key or a team, through the management endpoints or the key and team settings pages in the Admin UI. Other callers get a 403. The output part of the reservation is the request's `max_tokens` or `max_completion_tokens` when it has one, else the key's per-model value, then the key's value, the team's per-model value, the team's value, and last the built-in estimate. Values must be positive integers, and the endpoints reject anything else with a 422 that names the field. A malformed value written straight into `metadata` is skipped with a warning, and the next one in the order applies. Embedding requests reserve no output tokens.

Size the value around the p95 of what the model really emits, not its maximum output. A value that is too large throttles traffic the limit could serve. When it plus the input estimate is above the smallest TPM limit the request is charged against, every such request is refused, and the proxy logs the reservation and the limit at debug level. A value below what the model emits lets concurrent requests overrun the limit. Because it replaces the built-in estimate, it does more harm than declaring nothing only when it is also below that estimate.

When the smallest TPM limit that applies to a request without an output cap is under 4,096, the proxy also writes a `max_tokens` of a quarter of that limit into the request. `NO_MAX_TOKENS_TPM_RESERVATION_FRACTION` changes the quarter here and in the built-in estimate. A declared value above that cap raises it, and one below it is ignored, so a declaration never truncates a response.

## Per-model rate limits {#add-model-specific-limits-to-keys}

`model_rpm_limit` and `model_tpm_limit` map each model name that clients send, the `model_name` in `model_list`, to its limit. Keys, teams, organizations and projects store them in `metadata`, so `metadata.model_rpm_limit` and `metadata.model_tpm_limit` work too. Per-model limits on a team, organization, project or customer are shared by all of its traffic.

For a key, LiteLLM picks one map, separately for RPM and TPM. It takes the key's own `model_rpm_limit` or `model_tpm_limit` when set, else the `rpm_limit` or `tpm_limit` entries in the key's `model_max_budget`, then the team's per-model map, and last `default_api_key_rpm_limit` or `default_api_key_tpm_limit` from the deployment's `litellm_params`. It looks the model up in that map alone, so a model the map leaves out has no per-key limit even when a later source sets one. A key's own limit for a model also replaces the team's shared limit for that model on the key's requests.

In the Admin UI, the same limits are the **Per-Model Rate Limits** field on the key create and edit forms. The older `x-litellm-key-remaining-requests-<model>` and `x-litellm-key-remaining-tokens-<model>` headers come only from the legacy limiter that `LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` selects.

### Per-model rate limits and fallbacks {#per-model-rate-limits-and-fallbacks}

When a request goes over a per-model limit and `router_settings.fallbacks` lists a fallback for the model, LiteLLM retries the request on the fallback, which is admitted against the caller's own per-model limits for that model. <SinceVersion v="1.111.0" /> The client gets a 200 from the fallback, and the [fallback headers](./response_headers.md#retry-fallback-headers) name the limit that sent it there. A limit that is not per model, such as a key's or a customer's `tpm_limit`, refuses the fallback too, so the client still gets the 429.

`general_settings.disable_fallbacks_on_per_model_rate_limits: true` makes per-model limits a hard cap that returns 429 without trying fallbacks, and changes nothing for other rate limits. <SinceVersion v="1.108.0" />

## Agent rate limits {#agent-rate-limits}

An agent registered with the [Agent Gateway](../a2a.md) takes `tpm_limit` and `rpm_limit`, which cap all of its sessions together, and `session_tpm_limit` and `session_rpm_limit`, which cap each session. They count calls that invoke the agent through the gateway, calls made with a key that belongs to the agent, and calls that name it in `metadata.agent_id`. The session is the session ID the proxy resolves for the request, as [request headers](./request_headers.md#litellm-headers) explains. A request without one gets only the agent-wide limits, unless `general_settings.missing_session_id: generate` gives it a new session of its own. To cap the calls or the spend of one session, see [agent session budgets](../a2a_iteration_budgets.md).

## Rate limits for video generation {#rate-limits-for-video-generation}

Every call on the `/v1/videos` routes counts as one request against each `rpm_limit` that applies, status checks and content downloads included, and reports 0 tokens, so it uses up no `tpm_limit`, though a `tpm_limit` that other traffic has already filled still refuses it. A client that polls for status every few seconds sends many more requests than the videos it creates, so size `rpm_limit` for the polling rate.

## Multi-instance rate limiting {#multi-instance-rate-limiting}

Across several workers or proxy instances, the RPM, TPM and `max_parallel_requests` counters live in Redis, and each request increments them there before it is admitted, so every worker enforces the same limit. LiteLLM uses `general_settings.coordination_redis`, then the Redis of `litellm_settings.cache`, then the `REDIS_*` environment variables when that Redis answers at startup. Without Redis, each worker counts on its own, so a limit admits up to its value on every worker.

### Hard rate limit enforcement (fail closed) {#hard-rate-limit-enforcement-fail-closed}

<SinceVersion v="1.105.0" />

While Redis is unreachable, each worker falls back to its own counters and keeps serving, so a key with `rpm_limit: 2` gets up to 2 requests on every worker until Redis is back. `fail_closed_rate_limit_enforcement: true` rejects those requests with a 503 instead, which clients and load balancers can tell apart from a 429. Requests that carry no rate limit are unaffected, and accounting after a request stays best effort, so an admitted request never fails afterwards. Without Redis the setting has no effect and the proxy logs a warning at startup, and the legacy limiter that `LEGACY_MULTI_INSTANCE_RATE_LIMITING=true` selects ignores it.
