---
title: "cetra Tracing for LiteLLM: Python SDK and Proxy"
sidebar_label: "cetra"
description: "Send LiteLLM Python SDK and proxy traces to cetra, an open-source LLM observability platform, with the generic otel callback and an OTLP/HTTP endpoint."
---
{/* keep-version-note */}

# cetra

[cetra](https://cetra.sh) is an open-source LLM observability and evaluation platform. It runs as one binary on your own machine or as a hosted cloud, and it ingests OpenTelemetry traces over OTLP. LiteLLM sends traces to cetra with the generic `otel` callback, so no cetra-specific package is needed.

## Prerequisites

Create an `sk-cetra-...` API key in your cetra project. The endpoint is `https://eu1.cetra.sh` on cetra Cloud, or `http://localhost:8080` when you run `cetra serve` yourself. Install the OpenTelemetry packages the `otel` callback uses:

```shell
uv add litellm opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp
```

## Quick start

Set the OTLP exporter variables to point at cetra. The exporter adds `/v1/traces` to the endpoint, and cetra reads the API key from the `Authorization` header.

```shell title=".env"
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="https://eu1.cetra.sh"
OTEL_HEADERS="Authorization=Bearer sk-cetra-..."
```

Then add the `otel` callback and make a call.

```python
import litellm

litellm.callbacks = ["otel"]

response = litellm.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "What is cetra?"}],
)
```

## LiteLLM Proxy

Add `otel` to `callbacks` in `config.yaml` and set the same environment variables on the proxy.

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["otel"]
  turn_off_message_logging: false
```

Start the proxy and send a request. The trace appears in your cetra project with the model, the messages, the token counts and the cost.

For span hierarchy, redaction and the other `otel` settings, see [OpenTelemetry](./opentelemetry_integration). The cetra side of this setup is described in the [cetra LiteLLM guide](https://cetra.sh/docs/integrations/litellm-proxy/).
