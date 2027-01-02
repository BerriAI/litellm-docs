---
keywords: [opentelemetry, otel observability, gateway otel tracing]
title: "OpenTelemetry v2 Tracing for LiteLLM AI Gateway"
sidebar_label: "OpenTelemetry v2"
description: "Get one trace per request from the LiteLLM AI Gateway with OpenTelemetry v2: HTTP, auth, guardrail and LLM spans, sent to any OTLP collector."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# OpenTelemetry v2

OpenTelemetry v2 (OTel v2) is LiteLLM Proxy's next-generation tracing. It gives you **one clean trace per request** covering the incoming HTTP call, authentication, guardrails, the LLM call itself, and the internal database/cache work, all nested in a single tree.

It follows standard [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/), so the traces it produces are readable in any OTel backend (Grafana Tempo, Jaeger, Honeycomb, Datadog, …) and come with ready-made presets for popular LLM observability tools (Arize, Phoenix, Langfuse, Weave, Langtrace, Levo, AgentOps, SigNoz, Mixpanel).

:::info[Opt-in feature]

OTel v2 is **off by default**. Nothing in it runs until you set `LITELLM_OTEL_V2=true`. It is separate from the existing [OpenTelemetry integration](./opentelemetry_integration), so pick one. If you are moving from v1, see [Migrating to OpenTelemetry v2](./opentelemetry_v2_migration).

:::

## What you get

A single request to your proxy produces **one trace** that looks like this:

```
POST /v1/chat/completions                  ← HTTP request (server span)
├── auth /v1/chat/completions              ← authentication
│   ├── postgres get_key_object            ← DB lookups during auth
│   └── postgres get_team_membership
├── execute_guardrail presidio-pii         ← each guardrail that runs
├── chat {{openai_large}}                     ← the LLM call (model, tokens, cost)
└── batch_write_to_db                      ← spend/usage written to DB
```

Highlights:

- **One trace, end to end** — the HTTP request, auth, guardrails, the LLM call, and DB writes all live in the same trace, correctly nested.
- **Rich GenAI attributes** — every LLM-call span carries `gen_ai.*` attributes: model, provider, token usage, cost, finish reasons, request parameters, and more.
- **Standards-based** — built on the official OpenTelemetry GenAI semantic conventions, so it works with any OTel-compatible backend.
- **Vendor presets** — one line to ship traces to Arize, Phoenix, Langfuse, Weave, Langtrace, Levo, AgentOps, SigNoz, or Mixpanel in the format each tool expects.
- **Safe by default** — prompts and responses are **not** captured unless you explicitly opt in. Noisy routes (health checks, metrics scrapes, UI assets) are excluded automatically.
- **Distributed tracing** — if your client sends a `traceparent` header, LiteLLM's spans nest inside your existing trace.

### Retries and fallbacks

When the router retries a request or falls back to another deployment, every provider attempt gets its own LLM-call span in the same trace. A failed attempt's span ends with ERROR status and carries that attempt's error type and message and its destination in `server.address` and `server.port`. Each LLM-call span starts when its own upstream call starts, so the spans line up with the attempts on the timeline. A request whose first deployment fails four times before the fallback answers looks like this:

```
POST /v1/chat/completions
├── auth /v1/chat/completions
├── chat {{openai_large}}       ERROR      ← attempt 1, first deployment
├── chat {{openai_large}}       ERROR      ← attempt 2
├── chat {{openai_large}}       ERROR      ← attempt 3
├── chat {{openai_large}}       ERROR      ← attempt 4
├── chat {{openai_large}}                  ← fallback deployment answers
└── batch_write_to_db
```

This holds for the generic OTLP exporter and for every preset, since they all run on the same v2 logger. Spend logs, metrics and other callbacks still record the request once; only the trace gains a span per failed attempt. Span volume therefore grows with the number of retries, and with the Langfuse preset each failed attempt arrives as one more generation in the same trace.

## Getting started

For Auto Router configuration identity, selected models and recovered classifier failures, see [Auto Router OTEL Telemetry](/docs/auto_router/telemetry).

Set `LITELLM_OTEL_V2=true` in the proxy environment, then pick a destination below.

### 1. Send traces to any OTLP collector

This path sends spans over OTLP (the OpenTelemetry Protocol) to a collector or backend you are already running at the endpoint below; if you do not have one yet, stay on the console exporter from the Quickstart until you do. Set the feature flag plus the standard `OTEL_*` environment variables in the proxy's environment. No config change is needed.

<Tabs>

<TabItem value="otlp-http" label="OTLP HTTP collector">

```shell
LITELLM_OTEL_V2=true
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="http://localhost:4318"
```

</TabItem>

<TabItem value="otlp-grpc" label="OTLP gRPC collector">

```shell
LITELLM_OTEL_V2=true
OTEL_EXPORTER="otlp_grpc"
OTEL_ENDPOINT="http://localhost:4317"
```

> gRPC export needs `grpcio`. Install with `pip install grpcio`.

</TabItem>

</Tabs>

Pass auth headers your backend needs via `OTEL_HEADERS`:

```shell
OTEL_HEADERS="api-key=your-key,x-tenant=acme"
```

Then start the proxy as usual:

```shell
litellm --config config.yaml
```

Make a request, and you'll see one trace per request in your backend.

#### Send to more than one collector

`OTEL_ENDPOINT` holds a single URL. To send every trace to several collectors at once, for example a Datadog Agent and Grafana Tempo, list them under `callback_settings.otel.exporters` in config.yaml and add `otel` to `callbacks`:

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]

callback_settings:
  otel:
    exporters:
      - kind: otlp_http
        endpoint: http://datadog-agent:4318
      - kind: otlp_grpc
        endpoint: http://tempo:4317
      - kind: otlp_http
        endpoint: https://collector.example.com
        headers: os.environ/COLLECTOR_HEADERS
```

Each entry becomes its own exporter, and every one of them receives the complete trace for each request, root span included. An entry takes a `kind` (`otlp_http`, `otlp_grpc`, or `http/json` for collectors that cannot decode protobuf), an `endpoint`, and optionally `headers` as comma-separated `key=value` pairs; `os.environ/VAR` keeps a header value out of the file. An `otlp_http` endpoint is a base URL that gets `/v1/traces` appended, so when a collector serves traces on another path, set `traces_endpoint` to the complete URL instead.

The list is read only when `otel` is in `callbacks`; without it the proxy falls back to the `OTEL_*` variables, or prints spans to stdout when those are unset. Once the list is set it replaces `OTEL_EXPORTER`, `OTEL_ENDPOINT` and `OTEL_HEADERS` for traces, while [metrics](#metrics) and events keep going to the single `OTEL_*` destination. The list applies proxy-wide; a key or team cannot add a generic collector of its own (see [Per-key / per-team credentials](#per-key--per-team-credentials-multi-tenant)). OpenTelemetry v1 ignores the list.

If you would rather keep one endpoint in LiteLLM, point `OTEL_ENDPOINT` at an [OpenTelemetry Collector](https://opentelemetry.io/docs/collector/) and list your backends as exporters in its `traces` pipeline; the collector then copies each trace to all of them.

### 2. Send traces to a specific tool (presets)

For LLM observability tools, use a **preset**. A preset knows the tool's endpoint and emits attributes in the schema that tool expects. To enable one, add its name to `callbacks` in your config and set the tool's credentials as env vars.

<Tabs>

<TabItem value="arize" label="Arize">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["arize"]
```

```shell
LITELLM_OTEL_V2=true
ARIZE_SPACE_ID="your-space-id"
ARIZE_API_KEY="your-api-key"
ARIZE_PROJECT_NAME="your-project-name"   # recommended: names the project traces land in
```

</TabItem>

<TabItem value="phoenix" label="Arize Phoenix">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["arize_phoenix"]
```

```shell
LITELLM_OTEL_V2=true
PHOENIX_API_KEY="your-api-key"
PHOENIX_COLLECTOR_ENDPOINT="https://app.phoenix.arize.com/v1/traces"
PHOENIX_PROJECT_NAME="my-project"   # optional
```

</TabItem>

<TabItem value="langfuse" label="Langfuse">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["langfuse_otel"]
```

```shell
LITELLM_OTEL_V2=true
LITELLM_OTEL_LANGFUSE_SPAN_SCOPE=llm_only    # model calls only
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only
LANGFUSE_PUBLIC_KEY="pk-..."
LANGFUSE_SECRET_KEY="sk-..."
LANGFUSE_HOST="https://cloud.langfuse.com"   # or your self-hosted URL
```

OTel v2 captures no message content by default, so without `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only` Langfuse shows each generation's model, tokens and timing with an empty input and output. See [Capturing prompts & responses](#capturing-prompts--responses).

:::warning[Leaving out `LITELLM_OTEL_LANGFUSE_SPAN_SCOPE` sends every proxy span to Langfuse]

Without `LITELLM_OTEL_LANGFUSE_SPAN_SCOPE=llm_only` the scope is `full`, so every request also sends its HTTP, auth, Postgres, Redis, guardrail and spend-write spans to Langfuse, and admin API calls such as `/model/info` arrive as traces of their own. This can raise the volume ingested into Langfuse by an order of magnitude or more, which shows up directly in Langfuse Cloud usage and cost. See [Send only the model calls to Langfuse](#send-only-the-model-calls-to-langfuse).

:::

</TabItem>

<TabItem value="weave" label="Weave (W&B)">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["weave_otel"]
```

```shell
LITELLM_OTEL_V2=true
WANDB_API_KEY="your-api-key"
WANDB_PROJECT_ID="your-entity/your-project"
```

</TabItem>

<TabItem value="langtrace" label="Langtrace">

Langtrace does not accept litellm's OTLP spans directly. It ingests JSON-encoded OTLP at a custom path (`/api/trace`) with an `x-api-key` header, whereas litellm v2 sends protobuf to `/v1/traces`. Run an OpenTelemetry Collector between them: litellm exports to the collector, and the collector re-encodes the spans to JSON and forwards them to Langtrace. The `langtrace` callback still applies Langtrace's attribute schema; the collector only handles delivery.

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["langtrace"]
```

```shell
LITELLM_OTEL_V2=true
OTEL_ENDPOINT="http://otel-collector:4318"
```

Collector config (`otel-collector-config.yaml`), with `LANGTRACE_API_KEY` set in the collector's environment:

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318
exporters:
  otlphttp/langtrace:
    encoding: json
    compression: none
    traces_endpoint: https://app.langtrace.ai/api/trace
    headers:
      x-api-key: ${env:LANGTRACE_API_KEY}
      Content-Type: application/json
service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [otlphttp/langtrace]
```

</TabItem>

<TabItem value="levo" label="Levo">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["levo"]
```

```shell
LITELLM_OTEL_V2=true
LEVOAI_API_KEY="your-api-key"
LEVOAI_ORG_ID="your-org-id"
LEVOAI_WORKSPACE_ID="your-workspace-id"
LEVOAI_COLLECTOR_URL="your-levo-collector-url"   # contact Levo support for this
```

</TabItem>

<TabItem value="agentops" label="AgentOps">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["agentops"]
```

```shell
LITELLM_OTEL_V2=true
AGENTOPS_API_KEY="your-api-key"
```

</TabItem>

<TabItem value="signoz" label="SigNoz">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["signoz"]
```

```shell
LITELLM_OTEL_V2=true
SIGNOZ_INGESTION_ENDPOINT="https://ingest.<region>.signoz.cloud:443"   # or your self-hosted collector, e.g. http://signoz-otel-collector:4318
SIGNOZ_INGESTION_KEY="your-ingestion-key"                              # omit for self-hosted SigNoz
```

</TabItem>

<TabItem value="mixpanel" label="Mixpanel">

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["mixpanel"]
```

```shell
LITELLM_OTEL_V2=true
MIXPANEL_PROJECT_TOKEN="your-mixpanel-project-token"
MIXPANEL_REGION="us"   # optional: "us" (default), "eu", or "in"
```

</TabItem>

</Tabs>

:::tip[Send to several backends at once]

To send the same traces to multiple vendors, list each preset in `callbacks` and set each one's env vars. For example, Langfuse and Arize together:

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["langfuse_otel", "arize"]
```

Each preset adds its own destination, so your spans reach all of them in parallel, each in that tool's native format. For several generic OTLP collectors rather than vendor tools, see [Send to more than one collector](#send-to-more-than-one-collector).

:::

### Preset reference

Every preset turns into one exporter on a single shared tracer. The table lists, for each one, the callback name you put in `callbacks`, the credentials it reads, where it sends, the attribute vocabulary it adds on top of the canonical `gen_ai.*` keys, and whether it supports per-request (per-team/key) credentials.

| Preset | Callback | Required env vars | Optional env vars | Destination | Vocabulary | Per-request creds |
|---|---|---|---|---|---|---|
| Arize AX | `arize` | `ARIZE_SPACE_ID` (`ARIZE_SPACE_KEY` deprecated), `ARIZE_API_KEY` | `ARIZE_PROJECT_NAME` (names the project traces land in), `ARIZE_ENDPOINT` (gRPC, default `https://otlp.arize.com/v1`), `ARIZE_HTTP_ENDPOINT` (HTTP) | Arize AX platform | OpenInference | Yes |
| Arize Phoenix | `arize_phoenix` | `PHOENIX_API_KEY` (Phoenix Cloud only; self-hosted needs none) | `PHOENIX_COLLECTOR_HTTP_ENDPOINT` or `PHOENIX_COLLECTOR_ENDPOINT` (protocol inferred from the value), `PHOENIX_PROJECT_NAME` | Phoenix (self-hosted or Phoenix Cloud) | OpenInference | No |
| Langfuse | `langfuse_otel` | `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` | `LANGFUSE_HOST` (or `LANGFUSE_OTEL_HOST`; default `https://us.cloud.langfuse.com`, EU is `https://cloud.langfuse.com`), `OTEL_IGNORE_CONTEXT_PROPAGATION` (set `true` to drop inbound `traceparent`) | Langfuse Cloud or self-hosted | Langfuse | Yes |
| Weave (W&B) | `weave_otel` | `WANDB_API_KEY`, `WANDB_PROJECT_ID` (`<entity>/<project>`) | `WANDB_HOST` (default `https://trace.wandb.ai`) | Weights & Biases Weave | OpenInference + Weave | Yes |
| Langtrace | `langtrace` | none of its own | — | Langtrace, via an OpenTelemetry Collector (Langtrace ingests JSON-only OTLP) | Langtrace | No |
| Levo | `levo` | `LEVOAI_API_KEY`, `LEVOAI_ORG_ID`, `LEVOAI_WORKSPACE_ID`, `LEVOAI_COLLECTOR_URL` | — | Levo collector | canonical `gen_ai.*` only | No |
| AgentOps | `agentops` | `AGENTOPS_API_KEY` | `AGENTOPS_SERVICE_NAME` (default `agentops`), `AGENTOPS_ENVIRONMENT` (no default) | AgentOps (`https://otlp.agentops.ai/v1/traces`) | canonical `gen_ai.*` only | No |
| SigNoz | `signoz` | `SIGNOZ_INGESTION_ENDPOINT` (OTLP base URL; `/v1/traces` is appended) | `SIGNOZ_INGESTION_KEY` (sent as `signoz-ingestion-key`; omit for self-hosted) | SigNoz Cloud or self-hosted SigNoz, OTLP HTTP | canonical `gen_ai.*` only | Yes |
| Mixpanel | `mixpanel` | `MIXPANEL_PROJECT_TOKEN` | `MIXPANEL_REGION` (`us` default, `eu`, or `in`), `MIXPANEL_ENDPOINT` | Mixpanel OTLP traces (`https://ingestion-<region>.mixpanel.com/v1/ai/otel/traces`) | canonical `gen_ai.*` + `user.id` | Yes |

Notes:

- **Arize AX vs Arize Phoenix**: use `arize` for the full-featured AX platform and `arize_phoenix` for Phoenix local or self-hosted workflows. They use different credentials and endpoints, so pick the callback for the backend you actually run. For product-specific setup, see the dedicated [Arize AX](./arize_integration) and [Arize Phoenix](./phoenix_integration) guides.
- **Langtrace** ingests JSON-only OTLP at a custom path, so litellm v2 (which sends protobuf to `/v1/traces`) cannot export to it directly. Route through an OpenTelemetry Collector that re-encodes to JSON; the `langtrace` preset only adds the Langtrace attribute schema to your spans. See the Langtrace tab above for the collector config.
- Vocabulary is additive: every preset's spans always carry the canonical OpenTelemetry `gen_ai.*` attributes; the listed vocabulary is layered on top so the destination tool reads its native schema.

## Seeing your traces

Once a backend is configured with its preset, each request shows up in that tool's UI as a `chat <model>` span under the request root. Each tab below covers the vendor-specific gotchas (project mapping, endpoint variants, metadata keys) that trip people up.

<Tabs>

<TabItem value="arize-shot" label="Arize">

#### What Arize renders

Open your Arize project; the trace appears under the project named by `ARIZE_PROJECT_NAME`, or by `arize_project_name` on a team or key that has its own Arize credentials (see [Send a team's or key's traces to its own project](./arize_integration#send-a-teams-or-keys-traces-to-its-own-project)). The `openinference` mapper stamps the OpenInference vocabulary onto the LLM-call span alongside the canonical `gen_ai.*` keys, so Arize reads its native schema without dropping the canonical ones.

#### Attributes added by the `openinference` mapper

| Attribute | Restates |
|---|---|
| `openinference.span.kind` | Fixed `LLM` |
| `llm.model_name`, `llm.provider` | model, provider |
| `llm.token_count.prompt`, `completion`, `total` | usage split |
| `llm.invocation_parameters` | JSON blob of request params |
| `llm.input_messages.{idx}.message.role`, `content` | prompt (content capture on), [capped](#chat-messages-are-capped) |
| `llm.output_messages.{idx}.message.role`, `content` | response (content capture on), [capped](#chat-messages-are-capped) |
| `llm.output_messages.{idx}.message.tool_calls.{idx}.tool_call.id`, `.tool_call.function.name`, `.tool_call.function.arguments` | assistant tool calls (content capture on), see [OpenInference tool calls and metadata](#openinference-tool-calls-and-metadata) |
| `metadata` | JSON of the allowlisted request metadata, see [OpenInference tool calls and metadata](#openinference-tool-calls-and-metadata) |
| `input.value`, `output.value` | JSON arrays of every message's role and text, tool calls included (content capture on) |
| `llm.tools.{idx}.tool.name`, `description`, `json_schema` | tool definitions, [capped](#tool-definitions-are-capped) |

See the full [OpenInference spec](https://github.com/Arize-ai/openinference/blob/main/spec/semantic_conventions.md) for the definitive vocabulary.

#### Setup notes

- `ARIZE_SPACE_KEY` is the deprecated name for `ARIZE_SPACE_ID`; the preset still reads it for backward compatibility, but prefer `ARIZE_SPACE_ID` in new configs.

![LiteLLM trace in Arize](/img/observability/otel_v2_arize.png)

</TabItem>

<TabItem value="phoenix-shot" label="Arize Phoenix">

#### What Phoenix renders

Open Phoenix; the project comes from `PHOENIX_PROJECT_NAME` (default `default`), stamped as the `openinference.project.name` resource attribute. Phoenix uses the same OpenInference vocabulary as Arize AX.

On the proxy you can send a team's or key's LLM spans to a different Phoenix project on the same collector. Set `phoenix_project_name` on the team or key; see [Route traces to a Phoenix project per team or key](./phoenix_integration#route-traces-to-a-phoenix-project-per-team-or-key).

#### Attributes added by the `openinference` mapper

Same as the Arize tab above.

#### Setup notes

Phoenix has more than one collector endpoint shape, and picking the wrong one is the most common Phoenix setup mistake. Point `PHOENIX_COLLECTOR_HTTP_ENDPOINT` (or `PHOENIX_COLLECTOR_ENDPOINT`, which takes over when the first is unset) at the shape that matches your deployment. Neither variable is tied to a protocol: litellm infers it from the value, exporting over gRPC only for a `grpc://` endpoint or a `:4317` one without a `/v1/traces` path, and over HTTP otherwise.

| Deployment | Endpoint |
|---|---|
| Phoenix Cloud (Spaces) | `https://app.phoenix.arize.com/s/<space-name>/v1/traces` |
| Phoenix Cloud (legacy) | `https://app.phoenix.arize.com/legacy/v1/traces` |
| Phoenix Cloud (old) | `https://app.phoenix.arize.com/v1/traces` |
| Self-hosted | `http://localhost:6006/v1/traces` |

![LiteLLM trace in Phoenix](/img/observability/otel_v2_phoenix.png)

</TabItem>

<TabItem value="langfuse-shot" label="Langfuse">

#### What Langfuse renders

Open the Langfuse traces view; the LLM-call span appears as a Langfuse **generation**, filterable by team, key, user and end user. Endpoint resolution is `LANGFUSE_OTEL_HOST`, then `LANGFUSE_HOST`, then the US cloud default, with `/api/public/otel` appended for a self-hosted host.

#### Attributes added by the `langfuse` mapper

| Attribute | Purpose |
|---|---|
| `langfuse.observation.type` | Fixed `generation` so this span appears as a model call |
| `langfuse.observation.model.name` | Model shown on the generation |
| `langfuse.observation.model.parameters` | JSON of request params (temperature, top_p, max_tokens, penalties, seed) |
| `langfuse.observation.id` | Same as `litellm.call_id` |
| `langfuse.observation.input` / `output` | Prompt and response bodies (content capture on) |
| `langfuse.observation.usage_details` | Input/output/total token counts |
| `langfuse.observation.cost_details` | Total cost |
| `langfuse.release` / `langfuse.version` | From the request's `metadata.trace_release` and `metadata.trace_version` |
| `langfuse.trace.metadata.team_id`, `team_alias` | Filterable team identity |
| `langfuse.observation.metadata` | JSON of the caller identity, shown as the generation's own Metadata fields: `user_api_key_alias`, `user_api_key_user_id`, `user_api_key_end_user_id`, `user_api_key_team_id`, `user_api_key_team_alias` and `user_api_key_org_id` |
| `langfuse.trace.metadata.user_api_key_*` | The same identity fields as trace metadata, so you can filter traces by key, user, end user, team or org |

These are set by the preset from the request and response, not from a client-supplied metadata dict, so you get them without extra config.

The key alias, user, team and org come from the virtual key the proxy authenticated, and the end user is the one the proxy resolved for the request, the same value spend tracking uses; a caller cannot set any of them through request `metadata`. A field with no value is left out, such as `user_api_key_org_id` for a key outside an organization. The team ID and alias are always sent. The key alias, user, end user and org follow the metadata allowlist in [Request identity on every span](#request-identity-on-every-span), so removing one from `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` also removes it here. Setting `redact_user_api_key_info: true` under `litellm_settings` drops all of them, as it does for the `langfuse` callback. Other exporters next to Langfuse, such as a plain `otel` collector or Arize, do not receive these keys on LiteLLM's spans.

#### Setup notes

- Auth is HTTP Basic, `Authorization: Basic <base64(public_key:secret_key)>`; the preset builds this from `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` so you never set the header directly.
- If your client already sends a W3C `traceparent` and Langfuse is picking up the wrong parent, set `OTEL_IGNORE_CONTEXT_PROPAGATION=true` in the proxy environment to drop inbound context.
- `LANGFUSE_TRACING_ENVIRONMENT` sets the Langfuse environment. A key or team can set its own with `langfuse_environment` in its `langfuse_otel` callback.
- Set `LITELLM_OTEL_LANGFUSE_SPAN_SCOPE=llm_only` to keep just the generations. Without it your Langfuse project receives the whole request tree, which can multiply the volume ingested into Langfuse; see [Send only the model calls to Langfuse](#send-only-the-model-calls-to-langfuse).
- This is a Langfuse-flavored path; for a general-purpose OTel backend, use the [generic OTLP setup](#1-send-traces-to-any-otlp-collector) instead.

![LiteLLM trace in Langfuse](/img/observability/otel_v2_langfuse.png)

</TabItem>

<TabItem value="weave-shot" label="Weave (W&B)">

#### What Weave renders

Open the Weave project at `wandb.ai/<entity>/weave`. Weave consumes OpenInference plus a small Weave overlay, so the `weave_otel` preset composes both mappers on the same span.

#### Attributes added by the `weave` mapper

The `openinference` mapper (see the Arize tab) runs first, then the `weave` mapper adds:

| Attribute | Purpose |
|---|---|
| `weave.display_name` | `"{operation} {model}"` (e.g. `chat {{openai_large}}`) |
| `weave.call_id` | Same as `litellm.call_id` |
| `weave.output` | JSON array of choices (content capture on) |

#### Setup notes

- `WANDB_PROJECT_ID` must be in `entity/project` form, which is the most common setup mistake.
- The `weave_otel` preset is the OTel-based Weave integration and is unrelated to the older `wandb` success-callback logger (which uses the `wandb` Python package and writes to W&B directly, not through OTel); see the [W&B legacy page](./wandb_integration) if you're looking for that one.

![LiteLLM trace in Weave](/img/observability/otel_v2_weave.png)

</TabItem>

<TabItem value="agentops-shot" label="AgentOps">

#### What AgentOps renders

Open the AgentOps dashboard. AgentOps does not add a vendor mapper, so spans arrive in the canonical `gen_ai.*` schema (plus `legacy` if enabled).

#### Attributes added by the AgentOps preset

No vendor mapper is added, so the LLM-call span carries only the canonical keys listed in [Span attributes](#span-attributes). The preset controls two resource-level labels on the traces:

| Attribute | Purpose |
|---|---|
| `service.name` | From `AGENTOPS_SERVICE_NAME` (default `agentops`) |
| `deployment.environment` | From `AGENTOPS_ENVIRONMENT`; only stamped when set |

#### Setup notes

- AgentOps mints its auth token on the first span export rather than at startup, so the very first export can look briefly delayed; this happens once per process and is expected.
- Set `AGENTOPS_SERVICE_NAME` / `AGENTOPS_ENVIRONMENT` if you want to separate environments in the AgentOps UI.

![LiteLLM trace in AgentOps](/img/observability/otel_v2_agentops.png)

</TabItem>

<TabItem value="langtrace-shot" label="Langtrace">

#### What Langtrace renders

Open the Langtrace UI; the spans flow through your OpenTelemetry Collector carrying the `langtrace.*` and `llm.*` keys.

#### Attributes added by the `langtrace` mapper

| Attribute | Restates |
|---|---|
| `langtrace.service.name` | provider |
| `llm.model`, `gen_ai.response.model`, `gen_ai.response_id`, `gen_ai.system_fingerprint` | request/response identifiers |
| `llm.temperature`, `top_p`, `top_k`, `max_tokens`, `frequency_penalty`, `presence_penalty` | request params |
| `llm.stream` | streaming flag |
| `llm.token.counts.prompt`, `completion`, `total` | usage split |
| `llm.prompts`, `llm.completions` | JSON arrays (content capture on) |

#### Setup notes

Langtrace ingests JSON-only OTLP at a custom path, so litellm exports through an OpenTelemetry Collector that re-encodes to JSON. See the [Langtrace tab under Getting started](#2-send-traces-to-a-specific-tool-presets) for the collector configuration.

![LiteLLM trace in Langtrace](/img/observability/otel_v2_langtrace.png)

</TabItem>

<TabItem value="levo-shot" label="Levo">

#### What Levo renders

Open the Levo dashboard. Levo does not add a vendor mapper, so spans arrive in the canonical `gen_ai.*` schema (plus `legacy` if enabled).

#### Attributes added by the Levo preset

No vendor mapper is added. Traces carry only the canonical keys from [Span attributes](#span-attributes). The preset routes spans to `LEVOAI_COLLECTOR_URL` with `Authorization: Bearer $LEVOAI_API_KEY`, plus `x-levo-organization-id` and `x-levo-workspace-id` headers built from `LEVOAI_ORG_ID` and `LEVOAI_WORKSPACE_ID`.

#### Setup notes

- The collector URL is used as-is, no path manipulation, so provide the exact URL Levo gave you.
- To label spans with an environment, set `OTEL_ENVIRONMENT_NAME`; the Levo preset reads no environment variable of its own beyond the four required ones.

</TabItem>

<TabItem value="signoz-shot" label="SigNoz">

#### What SigNoz renders

Open **Traces** and filter by the service named in `OTEL_SERVICE_NAME` (default `litellm`). Each request is one trace with the server span at the root and the `chat <model>` span under it; the span detail view lists the `gen_ai.*` and `litellm.*` attributes, and the **Related Logs** button opens log lines correlated by trace id.

#### Attributes added by the SigNoz preset

No vendor mapper is added. Spans carry only the canonical keys from [Span attributes](#span-attributes), which is what SigNoz's LLM views and its [LiteLLM dashboard templates](https://signoz.io/docs/dashboards/dashboard-templates/litellm-proxy-dashboard/) read.

#### Setup notes

- `SIGNOZ_INGESTION_ENDPOINT` is the OTLP base URL for both SigNoz Cloud (`https://ingest.<region>.signoz.cloud:443`) and a self-hosted collector (`http://<host>:4318`). The preset appends `/v1/traces`; a value that already ends in `/v1/traces` is used as is. An unset or empty value fails at startup with an error naming the variable, and nothing is exported.
- `SIGNOZ_INGESTION_KEY` is optional. When set it is sent as the `signoz-ingestion-key` header; when unset no auth header is sent, which is the self-hosted case.
- Per-team and per-key routing is supported, including a per-tenant endpoint. See [SigNoz](./signoz#per-team-and-per-key-routing).

</TabItem>

<TabItem value="mixpanel-shot" label="Mixpanel">

#### What Mixpanel renders

Open Mixpanel; spans arrive at Mixpanel's regional OTLP traces endpoint (`/v1/ai/otel/traces`) with standard `gen_ai.*` attributes and `user.id` mapped to Mixpanel's `distinct_id`.

#### Attributes added by the `mixpanel` mapper

| Attribute | Purpose |
|---|---|
| `user.id` | End-user identifier mapped to Mixpanel `distinct_id` on every span |

#### Setup notes

- Auth is HTTP Basic (`Authorization: Basic <base64(project_token:)>`), built automatically from `MIXPANEL_PROJECT_TOKEN`.
- Mixpanel requires a non-empty `user.id` attribute on every span and drops spans without one. LiteLLM adds `user.id` to the spans it sends to Mixpanel, and to no other backend, from the sources listed in [Setting `user.id`](./mixpanel#setting-userid).
- Set `MIXPANEL_REGION` to `us` (default), `eu`, or `in` to select `https://ingestion-<region>.mixpanel.com/v1/ai/otel/traces`.
- Per-team and per-key routing is supported via `mixpanel_project_token` and `mixpanel_region`. See [Mixpanel](./mixpanel).

</TabItem>

<TabItem value="generic-shot" label="Generic OTLP">

#### What a generic OTLP backend renders

Whatever your backend's UI shows for standard OTel GenAI spans. The `generic` preset (and the plain env-var OTLP path from [Getting started section 1](#1-send-traces-to-any-otlp-collector)) does not add a vendor mapper.

#### Attributes added

None beyond the canonical `gen_ai.*` and `litellm.*` keys listed in [Span attributes](#span-attributes), plus the `legacy` Traceloop keys if `LITELLM_OTEL_LEGACY_COMPAT=true`.

#### Setup notes

Use this path for Jaeger, Grafana Tempo, Honeycomb, Datadog, Splunk Observability Cloud, and any other backend that consumes standard OTLP. SigNoz has its own `signoz` preset with per-team ingestion keys; see [SigNoz](./signoz). If a backend is not listed above and there is no dedicated tab, this is the one to use. For Grafana Cloud specifically, see [Grafana Cloud](./grafana_cloud), which covers the OTLP gateway's auth format and the prebuilt GenAI dashboards. For ViewChat, see [ViewChat](./viewchat), which covers OTLP/HTTP setup and prompt/response capture for inspecting conversations.

</TabItem>

</Tabs>

## Capturing prompts & responses

By default, OTel v2 records **metadata only** (model, tokens, cost, timing) and **never** writes prompt or response text to your traces. This is intentional, and it keeps sensitive content out of your observability backend.

To capture message content, opt in explicitly:

```shell
# no_content (default) — never capture prompts/responses
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="no_content"

# span_only — write prompts/responses as attributes on spans
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"

# event_only — write prompts/responses on log events instead of span attributes
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="event_only"

# span_and_event — write content to both spans and events
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_and_event"
```

The gate is enforced centrally, so it applies to **every** backend at once. A user request can never force its prompt into your backend while capture is disabled.

## Span attributes

Attributes come from a chain of mappers stamped onto each span in order. The canonical `genai` mapper is always applied first, the `legacy` compatibility mapper is on by default, and each preset adds one vendor mapper on top. Later mappers can override earlier ones; the same span therefore carries several vocabularies describing the same call.

The first two tables cover the LLM-call span in the canonical vocabulary. Sections below list the other span kinds, then what each vendor mapper adds.

### LLM-call span, canonical `gen_ai.*` + `litellm.*`

Request-side keys:

| Attribute | When set |
|---|---|
| `gen_ai.operation.name` | always (`chat`, `text_completion`, `embeddings`); a route under `pass_through_endpoints` reads `litellm.passthrough`, and any pass-through target can name its own with [`x-litellm-operation-name`](../proxy/pass_through_cost_tracking#naming-the-operation) |
| `gen_ai.provider.name` | always |
| `gen_ai.request.model` | always (the user-facing model group name, or the provider model with [`provider_model_as_request_model`](#provider-model-as-request-model)) |
| `litellm.model_group` | the user-facing model group name, only with [`provider_model_as_request_model`](#provider-model-as-request-model) |
| `gen_ai.request.temperature`, `top_p`, `top_k`, `max_tokens` | when set on the request |
| `gen_ai.request.frequency_penalty`, `presence_penalty`, `seed` | when set |
| `gen_ai.request.stop_sequences` | when set (string array) |
| `gen_ai.tool.{idx}.name`, `description`, `parameters` | one set per tool definition, for the leading tools only ([why](#tool-definitions-are-capped)) |
| `litellm.request.tools.declared` | when the request declares tools; the full count, capped or not |
| `server.address`, `server.port` | when the provider endpoint is known |

#### Report the provider model as the request model {#provider-model-as-request-model}

<SinceVersion v="1.118.0" /> By default `gen_ai.request.model` on the LLM-call span is the model group name the caller asked for. Turn on `provider_model_as_request_model` to report the model LiteLLM sent to the provider instead, without the provider prefix, and to put the group name in `litellm.model_group`:

```yaml title="config.yaml"
callback_settings:
  otel:
    provider_model_as_request_model: true
```

For a group `support-bot` that points at `openai/gpt-4o-mini`:

| Attribute | Default | Setting on |
|---|---|---|
| `gen_ai.request.model` | `support-bot` | `gpt-4o-mini` |
| `litellm.model_group` | not set | `support-bot` |
| `litellm.provider.model` | `openai/gpt-4o-mini` | `openai/gpt-4o-mini` |

This matches what [OpenTelemetry v1](./opentelemetry_integration) spans and the v2 metrics report. Dashboards that group LLM-call spans by `gen_ai.request.model` need to group by `litellm.model_group` once it is on. The span name, the attributes a vendor mapper adds, and the `gen_ai.request.model` that [other spans in the request](#request-identity-on-every-span) carry keep the group name.

On a [pass-through](../pass_through/intro) call, the span reports the model named in the request. If the provider answers with a more specific name, such as `claude-haiku-4-5-20251001` for `claude-haiku-4-5`, v1 spans and the v2 metrics can report that name instead.

You can also set it with `LITELLM_OTEL_PROVIDER_MODEL_AS_REQUEST_MODEL=true`, which applies to every destination. The YAML key applies to the `otel` callback and wins there if both are set, so use the environment variable when you list a preset such as `arize` or `langfuse_otel` in `callbacks`.

#### Tool definitions are capped

Only the leading declared tools get `gen_ai.tool.{idx}.*` attributes. Tool definitions are an unbounded attribute family, one entry per tool per field per active vocabulary, and OpenTelemetry caps a span at 128 attributes by default. An agent that declares a hundred or more tools would otherwise blow past that ceiling, and because the limit evicts the oldest attributes first, the `gen_ai.*` attributes above would be the ones discarded, leaving a span carrying nothing but tool schemas. The cap keeps model, token usage, and cost on the span no matter how many tools a request declares.

The ceiling is span-wide, not per vocabulary. Tool definitions may claim a quarter of the span's attribute budget in total, and that allowance is split across the vocabularies that emit them, so the number of tools detailed depends on how many are active: 5 tools each under the default `genai` plus `legacy` pair, 3 tools each once a vendor vocabulary such as `openinference` is layered on. Splitting it this way is what stops three vocabularies spelling the same tools out from summing back past the limit.

`litellm.request.tools.declared` always carries the true total, so you can tell when the per-tool detail was truncated. Requests declaring fewer tools than the allowance keep full detail.

#### Chat messages are capped

The `openinference` mapper's `llm.input_messages.{idx}.*` and `llm.output_messages.{idx}.*` keys are the other unbounded family: two attributes per message, prompt and response alike. Past a few dozen turns they alone would exceed the 128-attribute default and evict the `gen_ai.*` model, usage, cost, and finish-reason attributes written before them. They are therefore fitted to the budget the span has left: its tracer provider's attribute count limit (`OTEL_SPAN_ATTRIBUTE_COUNT_LIMIT`, or the `SpanLimits` of an injected or per-request routed provider) minus every other attribute on the span, `error.*` included. A conversation that fits is indexed in full. One that does not loses whole messages, role and content together, least valuable first: middle prompt turns, then extra response choices, then message 0 and the newest turn, and last the first choice. Surviving messages keep their original indices, so message 0 and the newest turns stay addressable even when `OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT` clips the `input.value` blob before the end of the conversation. With `genai` plus `openinference` and `LITELLM_OTEL_LEGACY_COMPAT=false`, a 60-turn conversation with one reply at the default limit indexes `llm.input_messages.0`, `.18` through `.59`, and `llm.output_messages.0`; the default `legacy` mapper adds keys of its own, so fewer middle turns survive with it on.

The cap only touches the per-index convenience keys. `input.value` and `output.value` still list every message's role and text, and the canonical `gen_ai.input.messages` and `gen_ai.output.messages` blobs carry the full message objects (tool calls and non-text parts included), so the whole conversation stays on the span and Arize keeps rendering it. Those blobs are single strings, so `OTEL_SPAN_ATTRIBUTE_VALUE_LENGTH_LIMIT` (unlimited by default) can truncate them on a long conversation; the surviving per-index keys then still show the opener and the newest turns. Phoenix compacts the per-index keys into a dense list when it renders a span, so a gap in indices shows up there as a shorter message list, in the same order.

Response, usage, cost, identity:

| Attribute | When set |
|---|---|
| `gen_ai.response.id`, `gen_ai.response.model` | on success |
| `gen_ai.response.finish_reasons` | on success (string array) |
| `gen_ai.response.cached` | `true` when the reply came from the LiteLLM response cache; not set on a cache miss |
| `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens` | on success |
| `gen_ai.input.messages`, `gen_ai.output.messages` | content capture on |
| `gen_ai.system_instructions` | content capture on, when a system prompt is present |
| `litellm.call_id` | always |
| `litellm.provider.model` | always (the model string actually sent to the provider) |
| `litellm.request.streaming` | when true |
| `litellm.request.route` | on the proxy (the same route the root span reports as `http.route`: the FastAPI route template, e.g. `/v1/responses/{response_id}`, or the literal path on a passthrough prefix such as `/openai/...`; when no server span exists, for example the route is in `OTEL_PYTHON_FASTAPI_EXCLUDED_URLS` or the FastAPI instrumentation is not installed, it falls back to the route the proxy recorded at auth) |
| `litellm.cost.total` | on success, and as `0` on most failed calls |
| `litellm.cost.input`, `output`, `cache_read`, `cache_creation`, `tool_usage` | when the source reported the breakdown |
| `litellm.cost.original`, `discount_amount`, `discount_percent`, `margin_fixed_amount`, `margin_percent`, `margin_total_amount` | when reported |
| `litellm.used_client_oauth_token` | on the proxy (`true` when the call went to Anthropic with the caller's own OAuth token, such as a Claude Code subscription, and `false` when it used the deployment's credentials) |

Status and errors:

- **On failure:** the span records the standard `exception` event (`exception.type`, `exception.message`), sets `error.type` from the exception class, and sets its status to `ERROR`.
- **On success:** the status is left `UNSET` (the semconv default, matching the FastAPI server span). Only a genuine error sets `ERROR`, so do not key an alert on a status of `OK`.

### Other span kinds

**Guardrail span**, which uses the `litellm.guardrail.*` namespace: `name`, `mode`, `status`, `provider`, `action`, `response`, `violation_categories`, `confidence_score`, `risk_score`, `masked_entity_count`, `duration`, `id`, `policy_template`, `detection_method`. `status` is one of `success`, `guardrail_intervened`, `guardrail_failed_to_respond`, or `not_run`; a blocking `guardrail_intervened` or `guardrail_failed_to_respond` also sets span status to `ERROR`.

**Datastore span** (redis, postgres): `db.system.name`, `db.operation.name`, `litellm.service.name`, `litellm.service.call_type`.

**Internal service span**: the `litellm.service.*` keys only (no `db.*`).

**MCP tool-call span**: `gen_ai.operation.name=execute_tool`, `mcp.method.name`, `mcp.session.id`, `gen_ai.tool.name`, `litellm.mcp.server.name`, `litellm.call_id`, `litellm.cost.total`. `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result` are gated by the same content-capture setting as prompt content.

**Root HTTP server span**: the HTTP semconv keys `http.method`, `http.route`, `http.status_code`, `http.target`, stamped by the FastAPI instrumentation (not by any of LiteLLM's mappers). To get the current OpenTelemetry names instead, set [`OTEL_SEMCONV_STABILITY_OPT_IN=http`](#http-attribute-names). The span also carries the [request identity](#request-identity-on-every-span) attributes and any `spend_logs_metadata` keys you list in [`server_span_metadata_keys`](#spend-logs-metadata-on-the-server-span).

#### HTTP attribute names on the server span {#http-attribute-names}

The FastAPI instrumentation uses the older OpenTelemetry HTTP names by default. Set this variable on the proxy and restart it to switch the server span to the current names:

```shell
OTEL_SEMCONV_STABILITY_OPT_IN=http
```

| Default | With `OTEL_SEMCONV_STABILITY_OPT_IN=http` |
|---|---|
| `http.method` | `http.request.method` |
| `http.status_code` | `http.response.status_code` |
| `http.target` | `url.path` |
| `http.scheme` | `url.scheme` |
| `http.route` | `http.route` |

The new names replace the old ones, so update any query that reads the old names when you set it. The variable takes a comma-separated list, so add `http` to any value you already set.

#### Which guardrails ran {#which-guardrails-ran}

v2 has no `metadata.applied_guardrails` attribute. Each guardrail run that LiteLLM records is an `execute_guardrail <name>` span under the server span, with `litellm.guardrail.name`, `litellm.guardrail.mode` and `litellm.guardrail.status`. Many built-in guardrails also list themselves in the `x-litellm-applied-guardrails` response header. A custom guardrail that records neither leaves no sign that it ran.

Each vendor preset also composes one vendor-specific mapper on top of these canonical keys, so the destination reads the trace in its native schema. Those per-vendor tables live under the matching [Seeing your traces](#seeing-your-traces) tab.

## Attribute conventions

LiteLLM emits one canonical set of GenAI attributes and layers other vocabularies on top by adding a mapper; the active set is controlled by `mapper_names`, with `genai` always first. The `legacy` mapper is on by default (`LITELLM_OTEL_LEGACY_COMPAT=true`) and re-emits the same data under the older semconv-ai / Traceloop names, so dashboards built against those keep working through a migration. Turn it off with `LITELLM_OTEL_LEGACY_COMPAT=false` once your queries use the canonical keys. Vendor mappers (`openinference`, `langfuse`, `weave`, `langtrace`) are added by their presets and never replace the canonical keys.

`mapper_names` itself defaults to `genai` alone, so on the [generic OTLP path](#1-send-traces-to-any-otlp-collector) a span carries only the canonical names until you add more. Set it with the `MAPPER_NAMES` env var, comma-separated (`MAPPER_NAMES=genai,openinference`), which every path reads, or as `callback_settings.otel.mapper_names` in config.yaml, a YAML list read on the `otel` callback path. The values stack: list two and every span carries both name sets, with `genai` moved to the front whatever order you write. The presets stamp their own mapper on top of whatever you set, so `arize`, `arize_phoenix`, and `weave_otel` carry `openinference` with no extra setting. Naming `openinference` yourself is what gets tool calls and metadata rendered natively in Arize and Phoenix; see [OpenInference tool calls and metadata](#openinference-tool-calls-and-metadata).

The most common keys line up across vocabularies as follows:

| Canonical (`genai`) | Legacy (Traceloop) | OpenInference |
|---|---|---|
| `gen_ai.usage.input_tokens` | `gen_ai.usage.prompt_tokens` | `llm.token_count.prompt` |
| `gen_ai.usage.output_tokens` | `gen_ai.usage.completion_tokens` | `llm.token_count.completion` |
| `gen_ai.provider.name` | `gen_ai.system` | `llm.provider` |
| `litellm.request.streaming` | `llm.is_streaming` | n/a |
| `gen_ai.request.model` | n/a | `llm.model_name` |

## OpenInference tool calls and metadata

With the `openinference` mapper active, each LLM-call span carries the model's output tool calls as structured attributes and a `metadata` attribute holding the allowlisted request metadata, on top of the keys in the [Arize table above](#seeing-your-traces). Before, Arize and Phoenix showed a tool-calling reply as `{"role": "assistant", "content": null}` and left the span's metadata panel empty: the tool call lived only as text inside the `input.value` blob, and the request's metadata only under the `litellm.metadata.*` namespace.

![Before: the tool call is visible only as text inside the input.value blob, with no structured fields and no metadata attribute](https://raw.githubusercontent.com/BerriAI/litellm/assets-pr43698/assets/pr43698/pr43698-arize-before-tool-call-1126ca21921b.png)

### Tool calls on output messages

Each assistant tool call is written as its own indexed attribute family, so Arize and Phoenix render the tool name and its arguments as first-class fields you can read, filter, and group by. One tool call on the first output message looks like this:

```text
llm.output_messages.0.message.tool_calls.0.tool_call.id = "call_uXEPx7V2yQk5IwXzzGxL0mf9"
llm.output_messages.0.message.tool_calls.0.tool_call.function.name = "lookup_weather"
llm.output_messages.0.message.tool_calls.0.tool_call.function.arguments = "{\"city\": \"Paris\"}"
```

`tool_call.function.arguments` is a JSON string of the arguments the model produced. A value Python cannot JSON-encode falls back to that value's `repr` string, so the attribute is always present. Tool calls in the prompt's earlier turns stay inside the `input.value` and `gen_ai.input.messages` blobs rather than getting their own indexed keys, because indexing the whole history would crowd out the keys above on long conversations. Whichever surface the caller used, `/v1/chat/completions`, `/v1/responses`, or `/v1/messages`, the reply's tool calls land in the same `llm.output_messages.*` keys. Like the message `role` and `content` keys, the tool-call keys are written when content capture is on (`span_only` or `span_and_event`).

![After: the chat completion's tool call rendered from the indexed attributes](https://raw.githubusercontent.com/BerriAI/litellm/assets-pr43698/assets/pr43698/pr43698-chat-tool-call-completion-1bef719681bf.png)

![After: a /v1/responses call carrying its tool call on the final span](https://raw.githubusercontent.com/BerriAI/litellm/assets-pr43698/assets/pr43698/pr43698-recorded-responses-call-final-d438e0784b49.png)

![After: the tool result and the model's answer that follows it](https://raw.githubusercontent.com/BerriAI/litellm/assets-pr43698/assets/pr43698/pr43698-recorded-tool-result-and-answer-875a942c3efb.png)

### The metadata attribute

The span also carries a `metadata` attribute: a JSON object holding only the promoted, allowlisted subset of the request's metadata, the same allowlist that feeds the `litellm.metadata.*` namespace documented in [Request identity on every span](#request-identity-on-every-span). The raw `metadata` dict a caller sends is never written whole, and `litellm.metadata.*` keeps exactly the shape it had before. With the default allowlist, `metadata` holds `user_api_key_org_id`, `user_api_key_user_id`, `user_api_key_alias`, `user_api_key_end_user_id`, and `requester_ip_address`:

```text
metadata = {"user_api_key_alias": "demo-key-alias", "requester_ip_address": "203.0.113.7"}
```

To promote your callers' own keys into it, use the same `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` setting (a dotted `requester_metadata.trace_marker` reads the caller's nested `metadata.trace_marker`). Arize and Phoenix show this attribute as the span's Metadata panel and let you filter and group traces by it. Note that the default allowlist names the caller's IP address and key alias; if that is more than you want in your observability backend, set the allowlist explicitly.

![After: allowlisted metadata riding the span, rendered in the metadata panel](https://raw.githubusercontent.com/BerriAI/litellm/assets-pr43698/assets/pr43698/pr43698-recorded-allowlisted-metadata-23279e75a073.png)

A response-cache hit opens no LLM-call span, so a served-from-cache reply shows neither the tool calls nor `metadata` in Arize or Phoenix; the request that populated the cache carried both.

### The mapper, not just the endpoint

Setting the Arize or Phoenix OTLP endpoint gets spans delivered, and both tools accept them, but on the generic OTLP path they arrive carrying only the canonical `gen_ai.*` names and render as plain spans: no per-message rows, no structured tool calls, no metadata panel. The two settings answer two different questions. The endpoint decides where spans go; `mapper_names` decides which attribute names get written on them.

To get native rendering while shipping through your own collector or the plain OTLP path, name the `openinference` mapper next to the endpoint. Self-hosted Phoenix:

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]

callback_settings:
  otel:
    mapper_names: ["genai", "openinference"]
```

```shell
LITELLM_OTEL_V2=true
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="http://localhost:6006"
```

Arize AX over its default gRPC endpoint (`pip install grpcio` for gRPC export), with the credentials as OTLP headers:

```shell
LITELLM_OTEL_V2=true
OTEL_EXPORTER="otlp_grpc"
OTEL_ENDPOINT="https://otlp.arize.com/v1"
OTEL_HEADERS="space_id=your-space-id,api_key=your-api-key"
MAPPER_NAMES=genai,openinference   # env alternative to the YAML list above
```

If you use the `arize` or `arize_phoenix` preset you already have this: the presets stamp `openinference` onto every span with no extra setting, which is the configuration behind the screenshots above. Spans that do not carry the `openinference` mapper are byte-for-byte what they were before, so generic-OTLP setups that add nothing see no change.

### Attribute budget

The indexed OpenInference keys add up: with `openinference` on, count roughly 18 extra attributes per LLM-call span, measured on a single-turn chat call. The span-wide 128-attribute cap, and how the per-index message keys are fitted into the budget the span has left, is covered in [Chat messages are capped](#chat-messages-are-capped) and [Tool definitions are capped](#tool-definitions-are-capped); the tool-call keys count against that same budget. When a span is tight, the mapper sheds the later tool-call groups first, then middle-message indexes, and `metadata` only after every indexed message attribute. Very long conversations still lose middle-message indexes; the full conversation, tool calls included, always survives in the `input.value` and `output.value` blobs.

## Request identity on every span

LiteLLM writes a small allowlist of request-identity values into standard OpenTelemetry [Baggage](https://opentelemetry.io/docs/specs/otel/baggage/) as soon as the caller's key is authenticated. A custom span processor then copies those values onto every span started later in the request, so a guardrail, datastore, or service span is filterable by team or key without LiteLLM re-stamping each one by hand.

### Attributes and the setting that controls each

| Attribute | Value | Controlled by | On by default |
|---|---|---|---|
| `litellm.team.id` | Team UUID | `baggage_promoted_keys` | yes |
| `litellm.team.alias` | Team display name | `baggage_promoted_keys` | yes |
| `litellm.team.metadata` | JSON object holding the allowlisted sub-keys of the team's stored metadata | `baggage_promoted_keys` and `baggage_team_metadata_keys` | listed, but the sub-key allowlist is empty, so nothing is sent |
| `litellm.api_key.hash` | Hash of the caller's virtual key | `baggage_promoted_keys` | yes |
| `litellm.end_user.id` | End user the proxy resolved for the request | `baggage_promoted_keys` | no |
| `gen_ai.request.model` | User-facing model group name | `baggage_promoted_keys` | yes |
| `litellm.provider.model` | Model dispatched to the provider | `baggage_promoted_keys` | yes |
| `litellm.metadata.<key>` | One attribute per allowlisted request-metadata key | `baggage_metadata_keys` | `user_api_key_org_id`, `user_api_key_user_id`, `user_api_key_alias`, `user_api_key_end_user_id`, `requester_ip_address` |

`litellm.provider.model` is only known once routing has picked a deployment, so it is missing from the spans that start before that point. The LLM-call span always carries it from its own attributes. A key or sub-key with no value for the request is left out instead of being sent empty.

Two defaults stay conservative for privacy. The end-user id is promotable but off by default at the top level, since it identifies an individual; it still appears under `litellm.metadata.user_api_key_end_user_id` through the metadata allowlist. A team's free-form metadata is never emitted whole; only the sub-keys you allowlist leave the process, and that allowlist is empty by default.

### Settings

| Env var | YAML key under `callback_settings.otel` | Default | What it controls |
|---|---|---|---|
| `LITELLM_OTEL_BAGGAGE_PROMOTED_KEYS` | `baggage_promoted_keys` | `litellm.team.id`, `litellm.team.alias`, `litellm.team.metadata`, `litellm.api_key.hash`, `gen_ai.request.model`, `litellm.provider.model` | Which of the identity attributes above are stamped. Names outside that table are ignored. |
| `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` | `baggage_metadata_keys` | `user_api_key_org_id`, `user_api_key_user_id`, `user_api_key_alias`, `user_api_key_end_user_id`, `requester_ip_address` | Which request-metadata keys become `litellm.metadata.<key>`. See [Request metadata](#request-metadata). |
| `LITELLM_OTEL_BAGGAGE_TEAM_METADATA_KEYS` | `baggage_team_metadata_keys` | none | Which sub-keys of the team's stored metadata go into `litellm.team.metadata`. See [Team metadata](#team-metadata). |

Env vars take a comma-separated list and the YAML keys take a YAML list. Each setting replaces its default list instead of adding to it. Setting `LITELLM_OTEL_BAGGAGE_METADATA_KEYS=requester_metadata.correlation_id` therefore stops sending `litellm.metadata.user_api_key_org_id` and the other defaults, so list every key you want to keep:

```bash
LITELLM_OTEL_BAGGAGE_METADATA_KEYS=user_api_key_org_id,user_api_key_user_id,user_api_key_alias,user_api_key_end_user_id,requester_ip_address,requester_metadata.correlation_id
```

When `otel` is the only OTel v2 callback in `callbacks` and a setting appears both in `callback_settings.otel` and as an env var, the YAML value wins. The presets, such as `arize` or `langfuse_otel`, read these three settings from the env vars only, and so does an `otel` callback listed next to a preset, so set them as env vars whenever a preset is in `callbacks`.

These are proxy-wide settings that the operator controls, and destinations added with `/team/{team_id}/callback` or a key's logging settings use the proxy's lists. A key or team cannot change these lists, but its own destination can export extra request-metadata keys. See [Add request metadata keys for one team or key](#add-request-metadata-keys-for-one-team-or-key).

### Request metadata

Request metadata is set per call: it is the `metadata` object a caller sends in the request body. The proxy keeps the caller's own object under `requester_metadata`, next to the proxy-set fields such as `user_api_key_user_id` and `requester_ip_address`. To promote a key the caller sends, allowlist it as `requester_metadata.<key>`. LiteLLM drops the `requester_metadata.` prefix when it names the attribute, so `requester_metadata.correlation_id` is emitted as `litellm.metadata.correlation_id`. A nested value uses a dotted path, for example `requester_metadata.agent.id` for `{"agent": {"id": "..."}}`, emitted as `litellm.metadata.agent.id`. Because the caller's keys always live under `requester_metadata`, a caller cannot overwrite a proxy-set field such as `litellm.metadata.user_api_key_user_id` by sending a key with the same name.

<SinceVersion v="1.102.1" />

With this setting:

```bash
LITELLM_OTEL_BAGGAGE_METADATA_KEYS=user_api_key_org_id,user_api_key_user_id,user_api_key_alias,user_api_key_end_user_id,requester_ip_address,requester_metadata.correlation_id
```

and this request:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4o",
    "messages": [{"role": "user", "content": "hi"}],
    "metadata": {"correlation_id": "corr-123", "tenant_id": "t-9"}
  }'
```

the request's spans carry `litellm.metadata.correlation_id = "corr-123"` along with the default `litellm.metadata.*` keys. `tenant_id` is not allowlisted, so it is not sent.

### Team metadata

Team metadata is set per team: it is the `metadata` object stored on the team with `/team/new` or `/team/update`, and every request made with one of that team's keys carries the same values. It does not come from the request body. Allowlisted sub-keys are emitted together as one attribute, `litellm.team.metadata`, whose value is a JSON object with the keys sorted. Sub-keys that the team does not have are skipped, and the attribute is left out when none of the allowlisted sub-keys are present. `litellm.team.metadata` must also stay in `baggage_promoted_keys`, which it does by default.

For a team created with:

```bash
curl http://localhost:4000/team/new \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_alias": "ml-platform", "metadata": {"cost_center": "cc-42", "owner": "ml-platform", "region": "eu"}}'
```

setting `LITELLM_OTEL_BAGGAGE_TEAM_METADATA_KEYS=cost_center,region` puts `litellm.team.metadata = {"cost_center": "cc-42", "region": "eu"}` on the team's spans. `owner` is not allowlisted, so it is not sent.

### Which spans carry the attributes

Identity is attached right after the key is authenticated, and the root HTTP server span, which started earlier, is stamped directly at that point. The proxy's pre-call hook then adds the request's `litellm.metadata.*` keys and stamps the server span again. Every span that starts afterwards in the same request inherits the attributes, including the router span, the LLM-call span, guardrail spans, datastore (Redis and Postgres) spans, and internal service spans. The `auth` span and the datastore lookups made while authenticating start before the key is known, so they carry none of these attributes, and neither do background database writes, such as spend log flushes, that run outside any request. When a request is rejected after its key was looked up, for example for an exceeded budget, the server span still carries the team and key attributes.

Datastore spans also set `litellm.metadata.table_name` and `litellm.metadata.db_operation` themselves. Those two come from the span mapper, not from `baggage_metadata_keys`, so they appear whatever the allowlist holds.

## Spend logs metadata on the server span {#spend-logs-metadata-on-the-server-span}

<SinceVersion v="1.117.0" /> List `spend_logs_metadata` keys in `server_span_metadata_keys` to copy them onto the request's root HTTP server span. Nothing is copied by default.

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]

callback_settings:
  otel:
    server_span_metadata_keys:
      - spend_logs_metadata.cost_center
      - spend_logs_metadata.guardrail_decision
```

Each listed key lands on the server span, and on no other span, as `litellm.spend_logs_metadata.<key>`. The value comes from the request's `spend_logs_metadata`, whoever set it: the caller (request body or `x-litellm-spend-logs-metadata` header), the key or team's stored metadata, or a guardrail.

Unlike [`baggage_metadata_keys`](#request-metadata), which reads metadata once at auth, this setting reads it after the guardrails run:

| Request | Values as of |
|---|---|
| Non-streaming | After the post-call guardrails, before the response is sent |
| Streaming | When the stream starts, and again after the last chunk. A post-call guardrail that runs after the stream is sent is too late |
| Blocked or failed | When it failed, so the blocking guardrail's decision is included |

For example, with the config above and a pre-call guardrail that sets `guardrail_decision` to `allow`, this request:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gpt-4o",
    "messages": [{"role": "user", "content": "hi"}],
    "metadata": {"spend_logs_metadata": {"cost_center": "cc-42", "note": "not listed"}}
  }'
```

gives a server span with `litellm.spend_logs_metadata.cost_center = "cc-42"` and `litellm.spend_logs_metadata.guardrail_decision = "allow"`. `note` isn't listed, so it isn't sent.

:::caution
A caller can send a listed key too, and the span keeps the caller's value when no guardrail overwrites it, for example when the guardrail skipped the request. Treat a key as a guardrail's decision only when the trace has that guardrail's `execute_guardrail <name>` span ending before the server span, or set the key from a pre-call guardrail that runs before any guardrail that can block.
:::

Details:

- A guardrail must write to the metadata field the route logs from: `litellm_metadata` when the request has one, for example on `/v1/messages`, and `metadata` otherwise.
- `spend_logs_metadata.guardrail.rule` reads the nested value `{"guardrail": {"rule": "..."}}`. To read a key that contains a dot, escape it: `spend_logs_metadata.guardrail\.rule`. The attribute keeps the backslash.
- Numbers and booleans are sent as text, such as `"3"` and `"True"`. Lists, objects and empty strings are skipped.
- Values are sent whole. Set `OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT` if your collector refuses long values.
- An entry not written as `spend_logs_metadata.<key>` is logged and ignored.
- `LITELLM_OTEL_SERVER_SPAN_METADATA_KEYS` sets the same list, comma-separated. The YAML wins if both are set. Preset destinations such as `arize` and `langfuse_otel` read only the env var unless `otel` is in `callbacks` too.

Routes that run the proxy's post-call step get the values: chat completions, `/v1/messages`, `/v1/responses`, embeddings, image generation, files, and batches. Pass-through routes get only what their post-call guardrails write, and MCP and realtime routes get the values only when a request fails. A request refused at auth, or sent with `no-log`, gets none.

To see which guardrails ran, read the guardrail spans. See [Which guardrails ran](#which-guardrails-ran).

## Metrics

Alongside traces, OTel v2 can emit GenAI **client metrics**: histograms for call latency, token usage, and cost that your backend aggregates across requests. Like the rest of OTel v2 they stay off until you turn them on.

Set the flag in the proxy environment next to `LITELLM_OTEL_V2`:

```shell
LITELLM_OTEL_V2=true
LITELLM_OTEL_INTEGRATION_ENABLE_METRICS=true
```

Metrics ship through the exporter you already configured for traces. `OTEL_EXPORTER` (`console`, `otlp_http`, `otlp_grpc`), `OTEL_ENDPOINT`, and `OTEL_HEADERS` decide where the metric stream goes exactly as they do for spans, so the collector that receives your traces receives the metrics too. A `callback_settings.otel.exporters` list does not change this: it routes traces only, and metrics keep following the `OTEL_*` variables.

### How often metrics are exported

<SinceVersion v="1.114.0" /> LiteLLM exports metrics every 5 seconds by default. With the default cumulative temporality, each proxy worker's export resends every series that worker has recorded so far, so on a backend that bills per datapoint the cost grows with the export rate, the number of series, and the number of workers. Set the standard `OTEL_METRIC_EXPORT_INTERVAL` variable, in milliseconds, to export less often, and see [Control metric attribute cardinality](#control-metric-attribute-cardinality) to keep the number of series down:

```shell
OTEL_METRIC_EXPORT_INTERVAL=60000
```

An unset or empty value keeps the 5 second default. Any other value that is not a finite number of at least `1000` keeps it too and logs a warning. So `OTEL_METRIC_EXPORT_INTERVAL=60`, meant as a minute, keeps exporting every 5 seconds and warns that the value is in milliseconds. A value of `1000` or more is always read as milliseconds, so `3600` meant as an hour exports every 3.6 seconds. The same variable sets the interval for the [v1 OpenTelemetry integration](./opentelemetry_integration), and a value already set for other services applies to LiteLLM too.

When the app already set up its own OpenTelemetry `MeterProvider`, for example under `opentelemetry-instrument`, LiteLLM reuses it. That provider's own reader then sets the interval, so the 5 second default and the fallback rules above do not apply. The reader `opentelemetry-instrument` sets up reads `OTEL_METRIC_EXPORT_INTERVAL` itself, with the OpenTelemetry SDK's 60 second default and no 1 second minimum.

### What's recorded

Each successful LLM call records the standard OpenTelemetry GenAI client metrics:

| Metric | Unit | What it measures |
|---|---|---|
| `gen_ai.client.operation.duration` | `s` | Wall-clock time for the whole LLM call |
| `gen_ai.client.token.usage` | `{token}` | Tokens consumed, split into input and output by the `gen_ai.token.type` attribute |
| `gen_ai.usage.cost` | `USD` | LiteLLM's computed cost for the call |
| `gen_ai.server.time_to_first_token` | `s` | Time to the first streamed token (streaming calls) |
| `gen_ai.server.time_per_output_token` | `s` | Average time per output token |
| `gen_ai.client.response.duration` | `s` | Provider-side generation time |

:::note[Renamed in this release]

`gen_ai.usage.cost`, `gen_ai.server.time_to_first_token`, and `gen_ai.server.time_per_output_token` were previously emitted as `gen_ai.client.token.cost`, `gen_ai.client.response.time_to_first_token`, and `gen_ai.client.response.time_per_output_token`. The older spellings are not GenAI semantic conventions and no vendor dashboard queries them, so nothing prebuilt could chart LiteLLM's cost or latency. If you hand-built panels or alerts against the old names, repoint them at the names above

:::

Every sample carries the same identity attributes as the matching span (operation, provider/system, request model, framework, and selected `metadata.*` fields), so you can group the histograms by model, provider, key, or team. These are the same six metrics the [v1 OpenTelemetry integration](./opentelemetry_integration) emits, with identical names and units, so a dashboard built for one reads the other.

### Control metric attribute cardinality

By default every metric sample is stamped with the full identity attribute set, which includes per-request fields such as `hidden_params` and several `metadata.*` values. Those are close to unique per request, so each one multiplies the number of time series your backend tracks (one series per distinct attribute combination). At volume this explodes metric cardinality, and some backends, for example Splunk Observability Cloud, start throttling or dropping the metrics.

v2 reads the same filter v1 does, from `callback_settings.otel.attributes` in your config. Nest an `attributes` block there with either an `include_list` (allowlist; emit only the listed attributes) or an `exclude_list` (denylist; emit everything except the listed attributes). The two are mutually exclusive. The filter applies to metrics only; spans keep their full attribute set, so traces stay rich while metric cardinality stays bounded.

The block sits under `callback_settings.otel`. With `LITELLM_OTEL_V2` set, listing `otel` in `callbacks` builds the v2 logger and reads this block (it builds the legacy v1 logger only when the flag is off); the block is also read on the default path when no `otel` callback is listed.

Unlike v1, v2 has no per-instance `attributes` field, so this global block is the only source. v2 also resolves the filter lazily on the first metric a request records rather than at boot, so a bad config (both lists set, or a forbidden name) surfaces on that first recorded request and editing the lists takes effect only after a restart. The filter is read only on the default OTLP path (callback name `otel` or unset); preset destinations such as `arize`, `arize_phoenix`, and `langfuse_otel` emit their metrics with the full attribute set, the same as in v1.

```yaml title="config.yaml"
callback_settings:
  otel:
    attributes:
      exclude_list:
        - hidden_params
        - metadata.requester_metadata
        - metadata.requester_ip_address
        - metadata.spend_logs_metadata
        - metadata.mcp_tool_call_metadata
        - metadata.vector_store_request_metadata
        - metadata.prompt_management_metadata
```

When you want the smallest, most predictable attribute set, list exactly the attributes to keep with `include_list`. Anything not listed is dropped from metrics:

```yaml title="config.yaml"
callback_settings:
  otel:
    attributes:
      include_list:
        - gen_ai.operation.name
        - gen_ai.system
        - gen_ai.request.model
        - gen_ai.framework
        - metadata.user_api_key_team_id
        - metadata.user_api_key_org_id
```

`gen_ai.token.type` is never filtered out. It is stamped on `gen_ai.client.token.usage` after the filter runs, so the input/output split survives whatever list you set, and naming it in either `include_list` or `exclude_list` is rejected.

v2 doesn't support a path inside a metadata field, such as `metadata.requester_metadata.component`, which [v1 accepts in `include_list`](./opentelemetry_integration#emit-one-value-from-a-metadata-field). v2 logs a warning, ignores the path, and emits the metrics without it. Use [`metric_metadata_keys`](#add-caller-metadata-keys-to-metrics) instead.

### Add caller metadata keys to metrics

<SinceVersion v="1.115.0" /> To break metrics down by a value your callers send in request `metadata`, such as `{"metadata": {"component": "gateway"}}`, list the key in `metric_metadata_keys`. Nothing is added by default.

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]

callback_settings:
  otel:
    metric_metadata_keys:
      - requester_metadata.component
```

Each listed key goes on every metric, failed calls included, as `litellm.metadata.<key>`, which Prometheus shows as `litellm_metadata_<key>`. A request that doesn't send the key gets no label for it. Use a dotted path for a nested value: `requester_metadata.service.name` reads `{"metadata": {"service": {"name": "..."}}}`. Numbers and booleans are sent as text, and lists, objects and empty strings are skipped. You can also set the list with `LITELLM_OTEL_METRIC_METADATA_KEYS`, comma-separated. The YAML wins if both are set, and preset destinations such as `arize` and `langfuse_otel` read only the env var.

Your callers choose these values and every new value starts a new time series, so only list keys whose values come from a small, fixed set. To keep the series count bounded, each worker labels only the first 100 distinct label sets it sees, where a label set is the listed values plus the metric's other labels such as model, key and team. After that, requests with a new label set are recorded without the listed keys, and the worker logs one warning. The setting therefore adds at most 100 series per metric, or 200 for token usage, which records input and output separately. The 100 are shared by every caller until the worker restarts, so one caller sending many values, or a proxy with more than 100 key and model pairs, can fill them up. Values over 128 characters are dropped. LiteLLM takes at most 20 keys and ignores entries that aren't `requester_metadata.<key>`, that look like proxy identity fields such as `requester_metadata.user_api_key_alias`, or that point at request headers.

`include_list` and `exclude_list` don't apply to these keys. Don't name `litellm.metadata.<key>` in either list, since an unknown name there turns off the metrics.

If you used v1's `include_list: [metadata.requester_metadata.component]`, the Prometheus label changes from `metadata_requester_metadata_component` to `litellm_metadata_component`, so update dashboards that group by it.

## Which routes are traced

High-frequency, non-LLM routes are **excluded by default** so they don't flood your traces: health checks (`/health*`), the Prometheus scrape (`/metrics`), and static UI/docs assets (`/ui`, `/docs`, `/scalar`, `/_next`, `/openapi.json`, favicons, …).

To change the set, use the standard OpenTelemetry env var (comma-separated paths, substring-matched):

```shell
# Trace everything, including health checks
OTEL_PYTHON_FASTAPI_EXCLUDED_URLS=""

# Exclude only your own custom paths
OTEL_PYTHON_FASTAPI_EXCLUDED_URLS="/health,/internal"
```

Excluding a route drops its server span only. `/health/liveliness` and `/health/readiness` make no model calls and send nothing, but `/health` checks each model with a real call, so every check is still traced as a model-call span under an `auth /health` root. A Langfuse project on `llm_only` drops the auth span and still receives the model calls.

## Per-key / per-team credentials (multi-tenant)

One proxy can serve many tenants: a team or a virtual key carries its own backend credentials, so its traces land in that tenant's own Langfuse project, Arize space, Weave project, New Relic account, SigNoz account, or Mixpanel project instead of the proxy-wide one. The credentials come from the key and the team the proxy resolved at auth, never from the request body, so a caller cannot pick another tenant's backend.

This is the same key/team callback mechanism described in [Team/Key based logging](../proxy/team_logging); v2 applies it to the OTel presets. There is no separate admin-owned "destination" object, and `/credentials` holds LLM provider credentials, not logging ones.

### Which presets support per-request credentials

| Preset | Callback | Fields on the key or team | What varies per tenant |
|---|---|---|---|
| Langfuse | `langfuse_otel` | `langfuse_public_key`, `langfuse_secret_key`, `langfuse_host` | The Langfuse project traces land in, and the server they are sent to |
| Arize AX | `arize` | `arize_space_id` (or the deprecated `arize_space_key`), `arize_api_key`, optionally `arize_project_name` | The Arize space, and the project in it ([per key or team](./arize_integration#send-a-teams-or-keys-traces-to-its-own-project)) |
| Weave (W&B) | `weave_otel` | `wandb_api_key`, `weave_project_id` | The W&B account and Weave project |
| New Relic | `newrelic` | `newrelic_api_key`, `newrelic_region` (`us` or `eu`, default `us`) | The New Relic account and its data center |
| SigNoz | `signoz` | `signoz_ingestion_key`, `signoz_ingestion_endpoint` | The SigNoz account, and optionally the SigNoz Cloud region or self-hosted collector it is sent to |
| Mixpanel | `mixpanel` | `mixpanel_project_token`, `mixpanel_region` (`us`, `eu`, or `in`, default `us`) | The Mixpanel project and regional ingestion endpoint |

Every other preset (`arize_phoenix`, `langtrace`, `levo`, `agentops`) and the plain `otel` OTLP exporter has no per-request credentials, so those always export with the proxy-wide configuration. For Phoenix, split tenants by project instead of by backend, with [`phoenix_project_name` on the team or key](./phoenix_integration#route-traces-to-a-phoenix-project-per-team-or-key). To keep one backend but label a tenant's spans with its own `service.name`, set `otel_service_name` in the key's or team's `metadata` instead.

### Set it on a team

Register the callback on the team; every key on that team then exports with these credentials:

```shell
curl -X POST 'http://localhost:4000/team/<team-id>/callback' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "callback_name": "langfuse_otel",
    "callback_type": "success",
    "callback_vars": {
      "langfuse_public_key": "pk-lf-...",
      "langfuse_secret_key": "sk-lf-..."
    }
  }'
```

`GET /team/<team-id>/callback` reads back what a team has registered, `DELETE /team/<team-id>/callback/<callback_name>` removes one integration, and `POST /team/<team-id>/disable_logging` removes all of them.

### Set it on a key

A key can carry its own credentials in `metadata.logging`, including a key with no team:

```shell
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "metadata": {
      "logging": [{
        "callback_name": "arize",
        "callback_type": "success",
        "callback_vars": {"arize_space_id": "...", "arize_api_key": "..."}
      }]
    }
  }'
```

Existing keys take the same field on `/key/update`. You can also fill both of these in from the Admin UI, on the team's or the key's logging settings.

### What the tenant receives

A key or team that names its own backend gets the **whole trace** under one root: the HTTP request, the auth step, the model call with its tokens and cost, and the spend write. Before, it received a single loose span with no request around it.

Your own exporter for that same backend stops receiving those requests. If a team points `langfuse_otel` at its own project, your Langfuse project holds nothing for that team; exporters on other backends, a plain `otel` collector for instance, still receive everything.

The tenant's copy is stripped of your side of the request: the proxy's database endpoint, exception text and stack traces, an unreachable guardrail's error, and the query string on any URL.

If the tenant's backend is unreachable, its spans are not re-routed to your exporters. The point of the override is that you stop holding that team's traffic.

### Keep your own copy as well

Switch the mode to `additive` and your exporter keeps every request too, so an org-wide view stays complete:

```yaml
litellm_settings:
  otel_tenant_destination_mode: additive   # default: "override"
```

`LITELLM_OTEL_TENANT_DESTINATION_MODE=additive` does the same. When a team happens to name a project you already export to, the request is written once, not twice.

### Send a tenant to its own Langfuse host

`langfuse_host` on a key or team moves that tenant's traces to their own Langfuse server. Pass it with the key pair it belongs to, because a host on its own is ignored. Allowlist the host too, or the proxy logs a warning and leaves the request on your exporters:

```yaml
litellm_settings:
  provider_url_destination_allowed_hosts: ["langfuse.acme.com"]
```

Your own `LANGFUSE_HOST` needs no allowlist entry. SigNoz works the same way: `signoz_ingestion_endpoint` on a key or team, passed together with `signoz_ingestion_key`, moves that tenant's traces to its own SigNoz Cloud region or collector, and its host must be allowlisted; an endpoint without a key or off the allowlist is ignored with a warning. See [SigNoz per-team routing](./signoz#per-team-and-per-key-routing). The other presets take their endpoint from the proxy's environment; only the credentials vary per tenant, plus New Relic's region, picked from a fixed us/eu table.

### Send only the model calls to Langfuse

By default a Langfuse project, yours or a tenant's, receives the whole request tree: the HTTP request root, the auth step, database and cache lookups, every guardrail run, MCP tool calls, the model call and the spend write. If you only want the generations in Langfuse, set the scope to `llm_only`. The proxy keeps the model-call spans and stops forwarding every other span of that request to that Langfuse project. A model-call span is the one the proxy emits for each provider call it made on the caller's behalf, whatever the route: chat and text completions, Responses API calls, embeddings, image, audio and OCR generation, moderation, vector store calls and agent messages all count. They are the spans carrying `gen_ai.operation.name`, minus MCP tool calls. The generation keeps its trace id, so Langfuse still groups the generations of one request under one trace, and it keeps the caller's `langfuse.trace.name`, `user.id`, `session.id` and `langfuse.trace.tags`. Since the request root is no longer sent, that Langfuse project receives the generation as the root of the trace, and when the caller set no `langfuse_trace_name` or `metadata.trace_name` the trace takes the generation's own name, `chat claude-3-5-haiku` for instance, instead of showing up unnamed. Only that project's copy of the span is changed; a `full` project or a plain collector receiving the same request still sees the generation under the request span. When a tenant's `full` project is the same Langfuse account as your own `llm_only` exporter, that account gets the whole tree once and the generation stays in its place under the request span

A team or key sets it in its `langfuse_otel` callback next to its credentials:

```shell
curl -X POST 'http://localhost:4000/team/<team-id>/callback' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "callback_name": "langfuse_otel",
    "callback_type": "success",
    "callback_vars": {
      "langfuse_public_key": "pk-lf-...",
      "langfuse_secret_key": "sk-lf-...",
      "langfuse_span_scope": "llm_only"
    }
  }'
```

The Admin UI shows the same field as a `langfuse span scope` pick between `full` and `llm_only` next to the Langfuse OTEL credentials of a team or key

Your own Langfuse exporter has a separate switch in the proxy environment:

```shell
LITELLM_OTEL_LANGFUSE_SPAN_SCOPE=llm_only   # recommended; unset means full
```

:::warning[`full` sends significantly more data to Langfuse]

Under `full`, which applies whenever the scope is unset, each proxy request adds its HTTP, auth, Postgres, Redis, guardrail and spend-write spans to the model call, and admin API calls such as `/model/info` become traces of their own. On a busy proxy this can raise the volume ingested into Langfuse by an order of magnitude or more, which shows up directly in Langfuse Cloud usage and cost. Use `llm_only` unless you need those spans in Langfuse.

:::

The two are independent. A tenant's `llm_only` narrows only that tenant's project, and the operator setting narrows only the exporter built from `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY`, whichever mode `otel_tenant_destination_mode` is in. Neither touches a plain `otel` collector or any other preset, so a Datadog or Grafana view of the same request stays complete. The accepted values are `full` and `llm_only`, and a key or team callback with any other value is rejected when it is saved. The setting applies to the `langfuse_otel` preset only: saving a `langfuse_span_scope` on a legacy `langfuse` callback or on another backend's callback is rejected as well, since nothing there would read it

To give every key and team Langfuse project the same default, set `LITELLM_OTEL_LANGFUSE_DESTINATION_SPAN_SCOPE` on the proxy, or `callback_settings.otel.langfuse_destination_span_scope` in the config file. A `langfuse_otel` callback without its own `langfuse_span_scope` uses that value, and one with an explicit `full` or `llm_only` keeps it. Unset means `full`, so tenant projects keep the whole tree until you opt in. An invalid value logs a warning and falls back to `full`. This setting is separate from `LITELLM_OTEL_LANGFUSE_SPAN_SCOPE`, which still applies only to your own exporter. The value is read once at startup, so restart the proxy after changing it

```shell
LITELLM_OTEL_LANGFUSE_DESTINATION_SPAN_SCOPE=llm_only   # default for key and team langfuse_otel callbacks
```

Guardrail and MCP spans are dropped under `llm_only`, so a guardrail block that failed the request before any model was called leaves nothing in that Langfuse project. Keep `full` where you rely on Langfuse to see those

### Choose prompt capture per tenant

A team or key can choose whether its own destination receives prompts and responses, independent of what the proxy captures globally. Set `capture_message_content` in a `langfuse_otel`, `arize`, `weave_otel`, `newrelic` or `mixpanel` callback next to its credentials:

```shell
curl -X POST 'http://localhost:4000/team/<team-id>/callback' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "callback_name": "langfuse_otel",
    "callback_type": "success",
    "callback_vars": {
      "langfuse_public_key": "pk-lf-...",
      "langfuse_secret_key": "sk-lf-...",
      "capture_message_content": "span_only"
    }
  }'
```

| Team value | What that tenant's destination receives |
|------------|------------------------------------------|
| `span_only` | Prompts and responses, even when global capture is `no_content` |
| `no_content` | No prompt or response content, even when global capture is on |
| omitted | The mode of your own callback for the same backend when the proxy loads one, otherwise the global mode |

The global mode is `callback_settings.otel.capture_message_content`, or `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` when that is not set (see [Capturing prompts & responses](#capturing-prompts--responses)). For an omitted value, "your own callback for the same backend" means a team `langfuse_otel` entry follows the proxy's own `langfuse_otel` exporter, a team `arize` entry follows the proxy's own `arize`, and so on; a team `arize` entry on a proxy that exports only to Langfuse follows the global mode. The order of `litellm_settings.callbacks` does not change the result. The proxy's own `langfuse_otel` and `arize` exporters read `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` only, so a team entry that follows them gets `no_content` unless that env var turns capture on

The value changes only that tenant's copy. With global capture on `no_content`, a `span_only` tenant gets prompts and responses while your own exporters, a plain `otel` collector and other tenants still get metadata only. With global capture on, a `no_content` tenant gets metadata only while everyone else keeps the content

`no_content` removes the content attributes of every vocabulary the proxy writes: `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`, the MCP `gen_ai.tool.call.arguments` and `gen_ai.tool.call.result`, `langfuse.observation.input` and `output`, the OpenInference `input.value`, `output.value` and `llm.input_messages.*` / `llm.output_messages.*` keys, Langtrace's `llm.prompts` and `llm.completions`, and `weave.output`. The spans themselves still arrive with their trace and span ids, their place in the tree, model, token usage, cost and declared tool definitions. When a `no_content` tenant destination is the same account as one of your own exporters, that account gets one copy and it has no content

The accepted values are `no_content` and `span_only`. `event_only` and `span_and_event` stay proxy-wide values, since OTel v2 writes content to span attributes only. The team callback route, `/key/generate` and `/key/update` reject any other value, the field on a callback that is not one of the four above, the field on a failure-only entry, the field on any callback while the proxy runs without `LITELLM_OTEL_V2=true`, and two entries for the same backend that disagree. Entries for different backends may use different values. A caller cannot set it per request

When upgrading, a stored team or key entry with no value used to receive whatever the first OTel callback in `litellm_settings.callbacks` captured. On a proxy that also loads the same callback itself, for example `callbacks: ["otel", "langfuse_otel"]`, that entry now follows the proxy's own exporter for that backend. Set `capture_message_content: span_only` on each entry that should keep prompts and responses

### Add request metadata keys for one team or key

<SinceVersion v="1.111.0" />

Set `baggage_metadata_keys` in a destination's `callback_vars` to send more of the caller's request metadata to that destination. The value is a comma-separated list of `requester_metadata.<key>` paths, written the same way as in [Request metadata](#request-metadata). These keys are added on top of the global `baggage_metadata_keys` list, and only that destination's spans carry them as `litellm.metadata.<key>`. Your own exporters and other tenants' destinations do not receive them.

```shell
curl -X POST 'http://localhost:4000/team/<team-id>/callback' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "callback_name": "newrelic",
    "callback_type": "success",
    "callback_vars": {
      "newrelic_api_key": "<team ingest license key>",
      "baggage_metadata_keys": "requester_metadata.correlation_id,requester_metadata.tenant_id"
    }
  }'
```

A request from one of this team's keys that sends `"metadata": {"correlation_id": "corr-123", "tenant_id": "t-9"}` then puts `litellm.metadata.correlation_id` and `litellm.metadata.tenant_id` on the spans that reach the team's New Relic account.

The callback is rejected when it is saved if an entry does not start with `requester_metadata.`, if it would overwrite a proxy identity field such as `requester_metadata.user_api_key_user_id` or `requester_metadata.requester_ip_address`, if it points at a request header under `requester_metadata.headers`, or if it lists more than 20 distinct keys. Only the proxy-wide `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` can export request headers. Like `excluded_services`, the setting requires `LITELLM_OTEL_V2=true`, a `langfuse_otel`, `arize`, `weave_otel` or `newrelic` callback, and a `success` or `success_and_failure` entry. It works the same way in a key's logging callbacks, and two entries for the same backend must list the same keys, in any order.

### Good to know

The key wins outright over the team. If a key has any `metadata.logging` entry, the team's callbacks are not consulted at all rather than merged with the key's, so a key that overrides one backend has to restate the others it still wants.

Credentials scope to the exporter their own preset contributed. A request carrying one tenant's Arize key never rewrites the headers of a co-configured Langfuse or self-hosted collector exporter, so a tenant's key cannot leak to a backend it was not meant for. Exporters on backends the tenant did not name do still receive the request's spans, with their own proxy-wide credentials.

The proxy caches one tracer provider per distinct credential set, up to 256 at a time, and flushes the least recently used one when it evicts. Tenant churn costs an exporter rebuild, not a lost span.

`os.environ/...` references are rejected in key and team `callback_vars`; pass the resolved value. Field names must be known callback params, and an unknown name fails the whole entry.

This routing applies to traces only. The GenAI client metrics (see [Metrics](#metrics)) always go to the proxy-wide exporter.


## Distributed tracing

If the incoming request has a W3C `traceparent` header, LiteLLM continues that trace instead of starting a new one. Your LiteLLM spans then appear inline inside whatever distributed trace your application already has, so you can follow a request from your app, through the proxy, to the LLM provider, in one view.

### Start a new trace for every request

Set `OTEL_IGNORE_CONTEXT_PROPAGATION=true` in the proxy environment when the proxy's own span has to be the root of every trace, for example when callers you do not control send a `traceparent`. A request that sends `traceparent` then gets a server span with no parent and a new trace ID, and all of the request's spans sit in that trace. The caller's sampling decision is ignored too, so the proxy's own sampler decides whether the request is recorded. By default that records every request, including ones a caller marked as not sampled (`-00`), so set `OTEL_TRACES_SAMPLER=parentbased_traceidratio` and `OTEL_TRACES_SAMPLER_ARG` if callers sample out part of their traffic. A `trace_id` in the request metadata still names the trace.

Calls the proxy makes upstream, such as pass-through routes, MCP servers, and A2A `message/send` and `message/stream` calls, carry the proxy's trace, so the upstream's spans join it. That holds even when a route forwards the caller's `traceparent` or sets one in its headers. The only `tracestate` that goes with the proxy's trace is `litellm-caller=<trace id>`, the trace ID of the caller the request did not continue, and nothing when the caller sent no `traceparent`. One the route or MCP server sets or forwards is dropped. An agent or tool that calls the proxy back with both headers keeps that caller's LiteLLM trace ID and spend log session, so the whole flow stays one session. The `litellm-caller` entry and the callback's session are in place <SinceVersion v="1.118.0" />; earlier releases send no `tracestate` with the proxy's trace. Headers a call copies as sent still carry the caller's values: `forward_traceparent_to_llm_provider`, A2A agents served through a model provider (`custom_llm_provider`), A2A `tasks/get`, and A2A `tasks/resubscribe`. Set `preserve_trace_context: true` on a pass-through route to send the caller's trace context as is.

Everything else reads the caller's `traceparent` and `baggage` as it does without the flag. LiteLLM's request trace ID, the spend log's session, and the `langfuse` callback's trace keep the caller's trace ID, and a `session.id` in `baggage` still sets the session. MCP `_meta` trace context is handled as it is without the flag.

This is the same variable OpenTelemetry v1 reads, where it detaches only the `litellm_request` span. Only `true`, in any letter case, turns it on, so `1` or `yes` leave it off.

If your proxy already runs OpenTelemetry v2 with `OTEL_IGNORE_CONTEXT_PROPAGATION=true` set, for example from the Langfuse setup above, upgrading turns this behavior on: earlier versions of v2 did not read the variable and continued the caller's trace. Unset it before you upgrade to keep your spans in the caller's trace.

<span id="keep-redis-and-postgres-spans-out-of-tenant-traces"></span>
<span id="override-exclusions-for-one-team-or-key"></span>

## Keeping Redis/Postgres spans out of traces {#keeping-redis-postgres-spans-out-of-traces}

Filter LiteLLM's Redis and Postgres spans while keeping the rest of the OpenTelemetry v2 request trace, including auth, routing, cache phases, and model calls

| Environment variable | YAML key under `callback_settings.otel` | What it controls |
| --- | --- | --- |
| `LITELLM_OTEL_EXCLUDED_SERVICES` | `excluded_services` | Datastores to exclude, including within requests. Use `redis,postgres` in env or a YAML list. Defaults to empty. |
| `LITELLM_OTEL_EXCLUDED_SERVICES_SCOPE` | `excluded_services_scope` | <SinceVersion v="1.115.0" /> `tenant` (default): key/team destinations only. `operator`: proxy-wide exporters only. `all`: both. |
| `LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS` | `emit_background_service_spans` | Independently set to `false` to suppress standalone service and job spans, including post-response roots, for both operator and tenant. Defaults to `true`. |

For example, exclude Redis and Postgres from both destinations:

```yaml
callback_settings:
  otel:
    excluded_services: ["redis", "postgres"]
    excluded_services_scope: all
```

YAML takes precedence over env. Omit the YAML list to inherit env; `[]` clears it, as does `null` with `operator` or `all`. A blank or null scope inherits env; LiteLLM logs an invalid nonblank scope and uses `tenant`. The list accepts `redis`, `postgres`, `postgresql`, `batch_write_to_db`, and `redis_*` names, regardless of case, and logs and ignores unknown names. Restart the proxy after changing these settings

A key or team can replace its own list with `callback_vars.excluded_services` (a comma-separated list or `"none"` to exclude nothing) on a supported [trace destination](#per-key--per-team-credentials-multi-tenant), without changing the global scope

Operator filtering covers LiteLLM-managed OTel v2 exporters, including generic OTLP, Langfuse, and Arize. It does not cover OTel v1, third-party instrumentation, or caller-supplied tracer providers. A shared backend can still receive a span through the tenant route if that destination allows it, or if SDK limits remove the attributes used by tenant filtering. In the latter case a surviving Postgres span may retain endpoint metadata. If you embed LiteLLM, use the same policy across operator loggers to avoid dropping a shared-backend copy

## Configuration reference

All values are environment variables. Boolean flags accept `true`/`false`.

| Variable | Default | Purpose |
|---|---|---|
| `LITELLM_OTEL_V2` | `false` | **Master switch.** OTel v2 does nothing until this is `true`. |
| `LITELLM_OTEL_TENANT_DESTINATION_MODE` | `override` | `additive` keeps your own exporter's copy of a request a key or team routed to its own account. |
| `LITELLM_OTEL_LANGFUSE_SPAN_SCOPE` | `full` | `llm_only` sends just the model-call spans to your own Langfuse exporter and is the recommended setting; `full` can multiply the volume ingested into Langfuse. Tenants set theirs with `langfuse_span_scope` on the key or team. See [Send only the model calls to Langfuse](#send-only-the-model-calls-to-langfuse). |
| `LITELLM_OTEL_LANGFUSE_DESTINATION_SPAN_SCOPE` | `full` | Default `langfuse_span_scope` for key and team `langfuse_otel` callbacks that do not set one. `callback_settings.otel.langfuse_destination_span_scope` overrides it. See [Send only the model calls to Langfuse](#send-only-the-model-calls-to-langfuse). |
| `OTEL_EXPORTER` (alias `OTEL_EXPORTER_OTLP_PROTOCOL`) | `console` | Exporter kind: `console`, `otlp_http`, `otlp_grpc`. |
| `OTEL_ENDPOINT` (alias `OTEL_EXPORTER_OTLP_ENDPOINT`) | none | OTLP collector URL. Setting an endpoint implies `otlp_http` unless you override `OTEL_EXPORTER`. For traces, a `callback_settings.otel.exporters` list replaces it; see [Send to more than one collector](#send-to-more-than-one-collector). |
| `OTEL_HEADERS` (alias `OTEL_EXPORTER_OTLP_HEADERS`) | none | Comma-separated `key=value` auth headers for your backend. |
| `OTEL_SERVICE_NAME` | `litellm` | `service.name` resource attribute shown in your backend. |
| `OTEL_ENVIRONMENT_NAME` | none | `deployment.environment` resource attribute (e.g. `production`). |
| `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` | `no_content` | Prompt/response capture: `no_content`, `span_only`, `event_only`, `span_and_event`. |
| `OTEL_IGNORE_CONTEXT_PROPAGATION` | `false` | `true`, in any letter case, starts every request's server span as the root of a new trace. See [Start a new trace for every request](#start-a-new-trace-for-every-request). |
| `OTEL_PYTHON_FASTAPI_EXCLUDED_URLS` | health/metrics/UI routes | Comma-separated paths to exclude from tracing (substring match). Set to `""` to trace everything. |
| `OTEL_SEMCONV_STABILITY_OPT_IN` | none | Set to `http` to put the current HTTP names, such as `http.response.status_code`, on the server span. See [HTTP attribute names](#http-attribute-names). |
| `LITELLM_OTEL_INTEGRATION_ENABLE_METRICS` | `false` | Also emit the GenAI client metrics (duration, token usage, cost, streaming timings). See [Metrics](#metrics). |
| `OTEL_METRIC_EXPORT_INTERVAL` | `5000` | How often metrics are exported, in milliseconds. See [How often metrics are exported](#how-often-metrics-are-exported). |
| `LITELLM_OTEL_LEGACY_COMPAT` | `true` | Also emit attributes under the older Traceloop key names. See [Attribute conventions](#attribute-conventions). |
| `LITELLM_OTEL_BAGGAGE_PROMOTED_KEYS` | see [Settings](#settings) | Identity attributes stamped on every span, comma-separated. Also `callback_settings.otel.baggage_promoted_keys`. |
| `LITELLM_OTEL_BAGGAGE_METADATA_KEYS` | see [Settings](#settings) | Request-metadata keys stamped as `litellm.metadata.<key>`, comma-separated. Also `callback_settings.otel.baggage_metadata_keys`. |
| `LITELLM_OTEL_BAGGAGE_TEAM_METADATA_KEYS` | none | Team-metadata sub-keys stamped in `litellm.team.metadata`, comma-separated. Also `callback_settings.otel.baggage_team_metadata_keys`. |
| `LITELLM_OTEL_SERVER_SPAN_METADATA_KEYS` | none | `spend_logs_metadata.<key>` entries stamped on the server span as `litellm.spend_logs_metadata.<key>`, comma-separated. Also `callback_settings.otel.server_span_metadata_keys`. See [Spend logs metadata on the server span](#spend-logs-metadata-on-the-server-span). |
| `MAPPER_NAMES` | `genai` | Attribute vocabularies written on each span, comma-separated, for example `genai,openinference`. Also `callback_settings.otel.mapper_names` in config.yaml. See [Attribute conventions](#attribute-conventions) and [OpenInference tool calls and metadata](#openinference-tool-calls-and-metadata). |

The full set of keys on each span kind is in [Span attributes](#span-attributes).

## Troubleshooting

**No traces showing up?**

1. Confirm `LITELLM_OTEL_V2=true` is set in the proxy's environment.
2. Try `OTEL_EXPORTER="console"` first. If spans print to stdout, the problem is your exporter endpoint/headers, not LiteLLM.
3. Make sure you hit an LLM route (e.g. `/v1/chat/completions`). Health checks and UI routes are excluded by default.
4. Check that `opentelemetry-instrumentation-fastapi` is installed (see Requirements).

**Only see the LLM call but no `auth`/`postgres`/server span?** Those server and DB spans require the FastAPI instrumentation package, so install `opentelemetry-instrumentation-fastapi`.

**I see metadata but no prompts/responses.** That's the default. Set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only` to capture content.

## Support

For questions, open an issue at [BerriAI/litellm](https://github.com/BerriAI/litellm/issues).
