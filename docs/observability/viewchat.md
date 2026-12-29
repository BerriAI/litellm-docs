---
title: "ViewChat Conversation Viewer for LiteLLM: OTLP Setup"
sidebar_label: "ViewChat"
description: "Send LiteLLM OpenTelemetry v2 traces to ViewChat over OTLP/HTTP to inspect AI conversations, tool calls, and reasoning in a live inbox."
---
# ViewChat

{/* keep-version-note */}

Send LiteLLM OpenTelemetry v2 traces to [ViewChat](https://view-chat.com/for/opentelemetry/) over OTLP/HTTP with the built-in `otel` callback. ViewChat ingests standard OTLP/HTTP traces (`http/protobuf` or `http/json`, with gzip support) at `https://api.view-chat.com/v1/traces` and groups GenAI spans into readable conversation threads showing prompts, responses, tool calls, and reasoning. For the ViewChat side of the setup, see the [ViewChat OpenTelemetry documentation](https://view-chat.com/docs/#opentelemetry).

## Prerequisites

You need a ViewChat API token from the [ViewChat dashboard](https://view-chat.com/conversations/?source=litellm). No extra Python packages are required; the `otel` callback uses the OTLP/HTTP exporter that ships with `litellm[proxy]`.

## LiteLLM Proxy

Enable the `otel` callback and keep message logging enabled in `config.yaml`:

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]
  turn_off_message_logging: false
```

Set the OpenTelemetry v2 and OTLP/HTTP environment variables in the proxy environment:

```shell title=".env"
LITELLM_OTEL_V2="true"
OTEL_EXPORTER_OTLP_ENDPOINT="https://api.view-chat.com"
OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer $VIEW_CHAT_TOKEN"
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"
```

`OTEL_EXPORTER_OTLP_ENDPOINT` is the OTLP base URL; the OTLP/HTTP exporter appends `/v1/traces` automatically. Set `OTEL_EXPORTER_OTLP_PROTOCOL` to `http/protobuf` or `http/json`; ViewChat accepts both formats, including gzip-compressed payloads.

OpenTelemetry v2 records metadata only by default. Setting `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"` alongside `turn_off_message_logging: false` records prompt and response messages on the LLM call span so ViewChat can render the full conversation. See [Capturing prompts & responses](./opentelemetry_v2#capturing-prompts--responses) for details on content capture.

Start the proxy and send a test request:

```shell
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "Hello ViewChat!"}]}'
```

Open [ViewChat](https://view-chat.com/conversations/?source=litellm) to view the conversation thread, tool calls, and reasoning steps.

## LiteLLM Python SDK

Export the same environment variables in your application process and enable `otel` in `litellm.callbacks` before calling `completion`:

```python
import os
import litellm
from litellm import completion

os.environ["LITELLM_OTEL_V2"] = "true"
os.environ["OTEL_EXPORTER_OTLP_ENDPOINT"] = "https://api.view-chat.com"
os.environ["OTEL_EXPORTER_OTLP_PROTOCOL"] = "http/protobuf"
os.environ["OTEL_EXPORTER_OTLP_HEADERS"] = f"Authorization=Bearer {os.environ['VIEW_CHAT_TOKEN']}"
os.environ["OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT"] = "span_only"

litellm.callbacks = ["otel"]

response = completion(
    model="openai/{{openai_small}}",
    messages=[{"role": "user", "content": "Hello ViewChat!"}],
)
print(response)
```

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `LITELLM_OTEL_V2` | Yes | Set to `"true"` to enable OpenTelemetry v2 |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Yes | Base URL `https://api.view-chat.com` (the OTLP/HTTP exporter appends `/v1/traces`) |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | Yes | `http/protobuf` or `http/json` (both supported with gzip) |
| `OTEL_EXPORTER_OTLP_HEADERS` | Yes | `Authorization=Bearer $VIEW_CHAT_TOKEN` |
| `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT` | Recommended | Set to `span_only` to include prompt and response messages on spans |

## Verify and troubleshoot

Send a chat completion through the proxy or SDK and confirm the thread appears in [ViewChat](https://view-chat.com/conversations/?source=litellm). If spans do not arrive, set `OTEL_EXPORTER="console"` temporarily to verify LiteLLM is emitting traces, then check that `VIEW_CHAT_TOKEN` is populated in the environment and that `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"` is set.

## See also

- [OpenTelemetry v2](./opentelemetry_v2)
- [ViewChat for OpenTelemetry](https://view-chat.com/for/opentelemetry/)
- [ViewChat OpenTelemetry documentation](https://view-chat.com/docs/#opentelemetry)
