---
title: "Migrate LiteLLM from OpenTelemetry v1 to v2"
sidebar_label: "Migrating to OpenTelemetry v2"
description: "Move LiteLLM AI Gateway tracing from OpenTelemetry v1 to v2: root, guardrail and inference span changes, old attribute names, rollout and rollback."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Migrating to OpenTelemetry v2

OpenTelemetry v2 is a rewrite of LiteLLM's tracing. The HTTP server span is owned by the standard FastAPI instrumentation rather than by LiteLLM, the span model is typed, and vendor attribute vocabularies compose through a mapper chain. This guide covers what changes when you move from the [v1 OpenTelemetry integration](./opentelemetry_integration) to [v2](./opentelemetry_v2), and how to migrate without breaking your existing dashboards.

## Turn it on

If you currently use the SDK-based `langfuse` callback, follow the [Langfuse SDK to OpenTelemetry v2 migration guide](./langfuse_to_otel_v2_migration) instead. Replacing that callback changes ingestion volume, content capture and metadata semantics. The instructions here cover existing OTel callbacks.

Set the feature flag and restart the proxy:

```shell
LITELLM_OTEL_V2=true
```

Your existing `OTEL_*` environment variables and your callback keep working, so for many setups this is the only change required. The flag is read once at startup.

## What changes

None of the differences are silent; each one is something you can search for in a dashboard, so migrate the queries that depend on it.

### The root span name

The v1 logger creates the root span itself and names it `Received Proxy Server Request`. v2 lets the FastAPI instrumentation own the root span, which names it after the route, for example `POST /v1/chat/completions`, and stamps `http.route` on it. Any saved query or alert that filters on the literal `Received Proxy Server Request` needs to move to the route name or to `http.route`.

### The HTTP attribute names on the root span

v1 puts `http.request.method`, `http.response.status_code` and `url.path` on the root span. By default v2 sends the older names `http.method`, `http.status_code` and `http.target` instead, and `LITELLM_OTEL_LEGACY_COMPAT` does not change that. An alert that reads `http.response.status_code` stops matching without an error. To keep the v1 names, set `OTEL_SEMCONV_STABILITY_OPT_IN=http` when you turn v2 on. See [HTTP attribute names on the server span](./opentelemetry_v2#http-attribute-names).

### The guardrail span moves

In v1 a guardrail span is a child of the `litellm_request` span. In v2 it is a sibling of the LLM-call span, directly under the request root, because a pre-call guardrail runs before the LLM call exists. A query that finds guardrail spans by walking down from the inference span should repoint to the request root.

### The inference span name and kind

v1 names the inference span `litellm_request` by default, and `{operation} {model}` only when you opt into the experimental semantic conventions. v2 always names it `{operation} {model}`, for example `chat {{openai_large}}`, with span kind `CLIENT`.

### Vendor selection

v1 picks a vendor attribute flavor from the callback name through a branch in its attribute code. v2 composes vocabularies through a mapper chain: the canonical `genai` mapper is always present, and presets add vendor mappers on top. Configuring a preset callback is still how you choose a vendor; the mechanism underneath changed, and it now lets you layer several vocabularies onto one span.

### Identity stamping

v1 stamps team and key identity onto each span with explicit per-span code. v2 promotes a small allowlist of identity values into OpenTelemetry Baggage once, and a span processor copies them onto every span. This is usually invisible to dashboards, since the resulting keys (`litellm.team.id`, `litellm.api_key.hash`, and so on) are the same idea; the difference is that the set is now an explicit, configurable allowlist. See [Identity baggage](/docs/observability/opentelemetry_v2).

### Names legacy compat does not cover

`LITELLM_OTEL_LEGACY_COMPAT=true` does not send the v1 span attributes below, so a trace query that reads one goes empty without an error. Move these queries when you turn v2 on.

| v1 | v2 |
|---|---|
| `litellm.model_group` | `gen_ai.request.model`, which holds the model group name on v2 and the provider's model name on v1 |
| `metadata.<key>` | `litellm.metadata.<key>`, only for the keys listed in [`LITELLM_OTEL_BAGGAGE_METADATA_KEYS`](./opentelemetry_v2#request-metadata). The team ID, team alias and key hash are `litellm.team.id`, `litellm.team.alias` and `litellm.api_key.hash` |
| `error.code` | `litellm.provider.error.code` |
| `error.llm_provider` | `litellm.provider.error.llm_provider` |

Legacy compat does send `gen_ai.system` on spans, but with the v2 provider value, the same one as `gen_ai.provider.name`. Update any trace filter on these values:

| v1 `gen_ai.system` | v2 `gen_ai.system` |
|---|---|
| `azure` | `azure.ai.openai` |
| `azure_ai` | `azure.ai.inference` |
| `bedrock` | `aws.bedrock` |
| `gemini` | `gcp.gemini` |
| `vertex_ai`, `vertex_ai_beta` | `gcp.vertex_ai` |
| `mistral` | `mistral_ai` |
| `watsonx` | `ibm.watsonx.ai` |
| `xai` | `x_ai` |
| `cohere_chat` | `cohere` |
| `text-completion-openai` | `openai` |

Metrics are different: v2 metrics keep the v1 `gen_ai.system` values, and keep the key, user ID, team and organization labels under `metadata.user_api_key_*`, so leave those metric queries as they are.

### Success status

v1 sets a successful span's status to `OK`. v2 leaves it `UNSET`, the semantic-convention default that matches the FastAPI server span, and sets `ERROR` only on a genuine error. An alert keyed on status `OK` should switch to counting non-error spans.

### More than one collector

v1 has no list of collectors. Exporting to a second one from LiteLLM itself takes a Python handler per collector with `skip_set_global=True` on the extra ones, and only the first handler receives the proxy's root, auth and database spans, so the other collectors get LLM spans whose parent never arrives. v2 reads the collectors from `callback_settings.otel.exporters` in config.yaml and sends each one the complete trace; see [Send to more than one collector](./opentelemetry_v2#send-to-more-than-one-collector). When you switch, put every collector in that list, the first handler's included even if it came from `OTEL_ENDPOINT`, because the list replaces `OTEL_ENDPOINT` for traces. Then add `otel` to `litellm_settings.callbacks`, which the list needs before it is read, and drop the Python handlers. v1 ignores the list, so it does nothing until `LITELLM_OTEL_V2` is on.

## Keep the old attribute names during the cutover

v2 ships with a legacy-compatibility mapper on by default (`LITELLM_OTEL_LEGACY_COMPAT=true`) that emits the same data under the older Traceloop key names (`gen_ai.system`, `gen_ai.usage.prompt_tokens`, `gen_ai.usage.completion_tokens`, `llm.is_streaming`, and so on) alongside the canonical keys. This is what makes a gradual migration possible: turn v2 on and your dashboards that read the old token-count and provider keys keep working. Migrate each query to the canonical `gen_ai.*` keys at your own pace, then set `LITELLM_OTEL_LEGACY_COMPAT=false` to drop the duplicates.

## A safe rollout

1. Enable v2 in staging with `LITELLM_OTEL_V2=true`, leaving `legacy_compat` on (the default).
2. Confirm traces arrive and the tree looks right: one server span per request, the LLM-call span beneath it, guardrails as siblings.
3. Update dashboards and alerts for the changed span names and the success-status change.
4. Migrate attribute queries from the legacy key names to the canonical `gen_ai.*` keys.
5. Set `LITELLM_OTEL_LEGACY_COMPAT=false` and confirm nothing breaks.
6. Roll out to production.

## Rolling back

Set `LITELLM_OTEL_V2=false` (or unset it) and restart. LiteLLM falls back to the v1 logger using the same `OTEL_*` variables and callback you already had configured, so a rollback needs no other change.
