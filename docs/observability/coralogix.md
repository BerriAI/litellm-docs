---
title: "Coralogix AI Center for LiteLLM: OTLP Traces"
sidebar_label: "Coralogix"
description: "Send LiteLLM OpenTelemetry v2 traces straight to Coralogix over OTLP and see each conversation, tool call, token count and cost in AI Center."
---
# Coralogix

<SinceVersion v="1.115.0" />

Send LiteLLM traces to [Coralogix](https://coralogix.com) over OTLP and read them in AI Center, with no collector in between. OpenTelemetry v2 with the GenAI semantic-convention opt-in and content capture gives AI Center the model, provider, tokens and cost of every call, plus the conversation itself. For the Coralogix side of the setup, including the team breakdown and troubleshooting, see the [Coralogix LiteLLM guide](https://coralogix.com/docs/integrations/ai-observability/ai-apps/litellm/).

## Prerequisites

You need a Coralogix [Send-Your-Data API key](https://coralogix.com/docs/user-guides/account-management/api-keys/api-keys/) and your Coralogix domain, such as `eu1.coralogix.com`, which follows from the URL your team signs in at; the [Coralogix endpoints](https://coralogix.com/docs/integrations/coralogix-endpoints/) page maps each sign-in URL to its domain. AI Center reads traces only from your [S3 archive](https://coralogix.com/docs/user-guides/data-flow/s3-archive/connect-s3-archive/), so route LiteLLM traces to archive storage.

## Setup

```shell title=".env"
LITELLM_OTEL_V2=true
LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS=false

OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="https://ingress.<coralogix-domain>"
OTEL_HEADERS="Authorization=Bearer%20<send-your-data-api-key>"
OTEL_RESOURCE_ATTRIBUTES="cx.application.name=<application>,cx.subsystem.name=<subsystem>"

OTEL_SEMCONV_STABILITY_OPT_IN="gen_ai_latest_experimental"
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"
```

```yaml title="config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["otel"]
```

LiteLLM appends `/v1/traces` to `OTEL_ENDPOINT` itself. `OTEL_HEADERS` encodes the space after `Bearer` as `%20`, the W3C Baggage form the OTLP spec uses. `cx.application.name` and `cx.subsystem.name` decide where the traces land in Coralogix, and AI Center lists the application as `<application> - <subsystem>`. `LITELLM_OTEL_EMIT_BACKGROUND_SERVICE_SPANS=false` stops the standalone job traces a proxy with a database exports by default, such as spend flushes and their Postgres calls, from landing in your archive; see [Keeping Redis/Postgres spans out of traces](./opentelemetry_v2#keeping-redis-postgres-spans-out-of-traces).

The opt-in is what makes conversations readable in AI Center. With `OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental`, v2 writes `gen_ai.input.messages` and `gen_ai.output.messages` in the GenAI semantic-convention shape of a role and a list of parts, and tool calls become `tool_call` parts. Without it, v2 writes the OpenAI chat format, and AI Center shows the prompt and cost of each call but neither the AI response nor tool calls. Content capture is off by default in v2; `span_only` writes prompts and responses to the spans, so leave it unset if message text must stay inside your environment. See [Capturing prompts & responses](./opentelemetry_v2#capturing-prompts--responses).

AI Center prices a call by its model name, so expose models under their provider model names, as above, rather than a custom alias.

Start the proxy and send a request:

```shell
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H "Authorization: Bearer sk-your-key" -H 'Content-Type: application/json' \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "What is OpenTelemetry?"}]}'
```

## Traces

Each request is one trace: the `POST /v1/chat/completions` server span, an `auth /v1/chat/completions` span, a `route <model>` span, and a `chat <model>` span carrying the canonical [OpenTelemetry GenAI](https://opentelemetry.io/docs/specs/semconv/gen-ai/) attributes, including `gen_ai.provider.name`, which AI Center needs. In AI Center the application lists every call with its input, output, tokens, cost and model.

![LiteLLM calls in the Coralogix AI Center explorer](/img/observability/coralogix_ai_explorer.png)

The trace conversation shows the prompt and the AI response. Select the `chat <model>` span to see each turn of a tool-calling exchange in order: the user message, the tool call with its name and arguments, the tool response, and the AI response.

![A chat span in Coralogix AI Center showing the user message, tool call, tool response and AI response](/img/observability/coralogix_chat_span.png)

On a proxy with a database and virtual keys, v2 also stamps `litellm.team.alias`, `litellm.metadata.user_api_key_alias` and the other identity attributes in [Request identity on every span](./opentelemetry_v2#request-identity-on-every-span) onto the request's server, `route` and `chat` spans, so you can break usage and cost down by team and virtual key in Coralogix.
