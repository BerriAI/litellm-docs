---
title: "LogBrew Tracing for LiteLLM: Python SDK and Proxy"
sidebar_label: "LogBrew"
description: "Send LiteLLM Python SDK and proxy traces to LogBrew with the otel callback, then read model, tokens, cost and failed calls next to your app errors and logs."
---
{/* keep-version-note */}

# LogBrew

[LogBrew](https://logbrew.co) is an observability platform for errors, logs, traces and metrics, with a generous free tier and no card needed. It ingests OpenTelemetry traces over OTLP, so LiteLLM sends traces to LogBrew with the built-in `otel` callback and you install no LogBrew package.

## Prerequisites

Create a `server` ingest key in your LogBrew project. Then install the OpenTelemetry packages that the `otel` callback uses:

```shell
pip install litellm opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp
```

## Quick start

Point the OTLP exporter at LogBrew. Set the base endpoint; the exporter adds `/v1/traces` to it.

```shell title=".env"
OTEL_EXPORTER_OTLP_ENDPOINT="https://api.logbrew.co"
OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
OTEL_EXPORTER_OTLP_COMPRESSION="gzip"
OTEL_EXPORTER_OTLP_HEADERS="x-logbrew-key=<your-logbrew-ingest-key>"
OTEL_SERVICE_NAME="llm-gateway"
OTEL_ENVIRONMENT_NAME="production"
```

LiteLLM sets the trace environment from `OTEL_ENVIRONMENT_NAME`. Add the `otel` callback and make a call:

```python
import litellm

litellm.callbacks = ["otel"]

response = litellm.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Name 1 cause of a checkout timeout."}],
)
print(response.choices[0].message.content)
```

A trace of the service `llm-gateway` shows in your LogBrew project, with a `litellm_request` span and a `raw_gen_ai_request` child span.

## LiteLLM Proxy

Add `otel` to `callbacks` in `config.yaml`:

```yaml title="config.yaml"
model_list:
  - model_name: support-model
    litellm_params:
      model: openai/{{openai_small}}

litellm_settings:
  callbacks: ["otel"]
```

Start the proxy in a shell that has the same environment variables:

```shell
litellm --config config.yaml
```

Each proxy request is 1 trace with the root span `POST /v1/chat/completions` and the child spans `auth`, `router`, `litellm_request` and `raw_gen_ai_request`.

## What you see in LogBrew

Each LLM span carries the model and provider in `gen_ai.request.model`, `gen_ai.system` and `litellm.provider.model`, the prompt and response in `gen_ai.input.messages` and `gen_ai.output.messages`, and the token counts and cost in `gen_ai.usage.*` and `gen_ai.cost.*`. A failed call sets the span status to error, and LogBrew opens an issue for it, such as `litellm.exceptions.NotFoundError`.

To keep prompts and responses out of LogBrew, set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=false`. The model, the token counts and the timing still arrive.

Any AI coding agent can read the same traces through the LogBrew MCP server at `https://logbrew.co/mcp`, for example to find the model that failed most often in the last hour.

## Troubleshooting

If no trace shows, check that `litellm.callbacks` or `litellm_settings.callbacks` has `otel` and that the variables are set in the shell that starts LiteLLM. A `401` from the exporter means the ingest key is missing or not valid. A `404` means the endpoint has a path; set `OTEL_EXPORTER_OTLP_ENDPOINT` to `https://api.logbrew.co`.

For span hierarchy and the other `otel` settings, see [OpenTelemetry](./opentelemetry_integration). The LogBrew side of this setup, including the CLI commands that read traces back, is in the [LogBrew LiteLLM guide](https://docs.logbrew.co/guides/litellm).
