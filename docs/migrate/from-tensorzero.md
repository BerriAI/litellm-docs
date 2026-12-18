---
title: "Migrate from TensorZero to LiteLLM"
sidebar_label: "From TensorZero"
description: "Migrate from TensorZero to LiteLLM Gateway. Map tensorzero.toml functions, variants, and fallbacks to config.yaml, switch clients to OpenAI-compatible endpoints, and wire observability."
---

# Migrate from TensorZero to LiteLLM

{/* keep-version-note */}

TensorZero archived its open-source repository in June 2026. Teams that relied on TensorZero for multi-provider routing, fallbacks, observability, and experimentation can move to [LiteLLM](https://github.com/BerriAI/litellm), an actively maintained open-source AI gateway supporting 100+ providers, OpenAI- and Anthropic-compatible APIs, centralized budgets, and a [Rust fast-path migration](/rust-migration).

## Concept mapping

TensorZero organizes configuration in `tensorzero.toml` around named functions, variants, and models, with optional ClickHouse or Postgres storage for inference and feedback logs. LiteLLM organizes deployments in `config.yaml` (or PostgreSQL via the Admin UI and Management API) around logical model groups (`model_name`), routing policies, virtual keys, and pluggable logging callbacks.

| TensorZero concept | LiteLLM equivalent |
|---|---|
| `tensorzero.toml` | `config.yaml` or database-backed models ([Configuration](/docs/proxy/configs)) |
| `[models.<name>]` + `[models.<name>.providers.<p>]` | `model_list` deployment entries under a shared `model_name` |
| `[functions.<name>]` | Logical `model_name` (or [Auto Router](/docs/proxy/auto_routing)) |
| `[functions.<name>.variants.<v>]` | Weighted deployments or `fallbacks` in `router_settings` |
| `routing = ["provider_a", "provider_b"]` | `router_settings.fallbacks` or `routing_strategy` |
| ClickHouse / Postgres inference logs | PostgreSQL spend logs + [Logging Callbacks](/docs/proxy/logging) (S3, OpenTelemetry, Langfuse, ClickHouse) |
| Evaluations and datasets | [LiteLLM Evals API](/docs/evals_api) |
| Gateway HTTP endpoint (`/inference` or `/openai/v1`) | Standard `/v1/chat/completions`, `/v1/messages`, `/v1/responses` |

## Step 1: Translate `tensorzero.toml` to `config.yaml`

TensorZero defines models, providers, and variant weights in TOML. The example below maps a multi-provider model with fallback ordering and a weighted experiment across two variants into LiteLLM YAML.

### TensorZero `tensorzero.toml` (before)

```toml
[models.primary_gpt]
routing = ["openai"]

[models.primary_gpt.providers.openai]
type = "openai"
model_name = "{{openai_small}}"

[models.backup_claude]
routing = ["anthropic"]

[models.backup_claude.providers.anthropic]
type = "anthropic"
model_name = "{{anthropic}}"

[functions.support_reply]
type = "chat"

[functions.support_reply.variants.gpt_variant]
type = "chat_completion"
model = "primary_gpt"
weight = 0.8

[functions.support_reply.variants.claude_variant]
type = "chat_completion"
model = "backup_claude"
weight = 0.2
```

### LiteLLM `config.yaml` (after)

```yaml
model_list:
  - model_name: support-reply
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      weight: 0.8

  - model_name: support-reply
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      weight: 0.2

  - model_name: support-reply-fallback
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - support-reply:
        - support-reply-fallback
```

If your `tensorzero.toml` defines system prompt templates inside variants, keep those prompt templates in your application code or in LiteLLM's prompt management layer and pass the rendered `messages` array to `/v1/chat/completions`.

## Step 2: Start the LiteLLM Gateway

Boot the gateway locally against your new `config.yaml`:

```bash
docker run \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -e OPENAI_API_KEY="$OPENAI_API_KEY" \
  -e ANTHROPIC_API_KEY="$ANTHROPIC_API_KEY" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -p 4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --config /app/config.yaml
```

For production Kubernetes or multi-replica setups with PostgreSQL and Redis, see the [Docker Quickstart](/docs/proxy/docker_quick_start) and [Helm Deployment Guide](/docs/proxy/deploy/helm).

## Step 3: Update your application client

If your services already used TensorZero's OpenAI-compatible endpoint (`/openai/v1`), switch `base_url` to your LiteLLM gateway and replace `tensorzero::function_name::support_reply` with the `model_name` from `config.yaml`. If your services used the native `tensorzero` Python SDK, replace `TensorZeroGateway` with the standard OpenAI SDK.

### Before (TensorZero Python SDK)

```python
from tensorzero import TensorZeroGateway

with TensorZeroGateway.build_http(gateway_url="http://localhost:3000") as client:
    response = client.inference(
        function_name="support_reply",
        input={"messages": [{"role": "user", "content": "Where is my order?"}]},
    )
```

### After (standard OpenAI SDK via LiteLLM)

```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000/v1",
    api_key=os.environ["LITELLM_MASTER_KEY"],  # use a virtual key in production
)

response = client.chat.completions.create(
    model="support-reply",
    messages=[{"role": "user", "content": "Where is my order?"}],
)
```

## Step 4: Replace observability storage and add governance

TensorZero stored gateway inference and feedback logs in ClickHouse (or Postgres) when observability was enabled. LiteLLM decouples inference from storage: enable PostgreSQL for built-in [Virtual Keys](/docs/proxy/virtual_keys), [Budgets and Rate Limits](/docs/proxy/budgets), and spend tables, then attach any external telemetry sink through [Logging Callbacks](/docs/proxy/logging) (including [OpenTelemetry](/docs/observability/opentelemetry_v2), [Prometheus](/docs/proxy/prometheus), S3, or Langfuse). For structured dataset evaluation workflows, see the [LiteLLM Evals API](/docs/evals_api).
