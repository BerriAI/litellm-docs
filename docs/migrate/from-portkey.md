---
title: "Migrate from Portkey to LiteLLM"
sidebar_label: "From Portkey"
description: "Migrate from Portkey AI Gateway to self-hosted LiteLLM. Map x-portkey-config headers to config.yaml, swap SDK base URLs, and add virtual keys, budgets, and spend tracking."
---

# Migrate from Portkey to LiteLLM

{/* keep-version-note */}

Teams using Portkey's open-source gateway (`portkeyai/gateway`) often move to [LiteLLM](https://github.com/BerriAI/litellm) when they need self-hosted virtual keys, per-team budgets, rate limits, spend logging, or Prometheus metrics without adopting a proprietary control plane. LiteLLM exposes an OpenAI-compatible gateway (`/v1/chat/completions`, `/v1/messages`, `/v1/responses`, `/v1/embeddings`) backed by PostgreSQL and Redis, so most application code only changes its base URL and API key.

## Feature comparison

Portkey's open-source gateway focuses on stateless request routing via per-request `x-portkey-config` headers. Features such as API key management, budgets, rate limiting, spend logs, and metrics live in Portkey's managed platform rather than the open-source container. LiteLLM ships these capabilities in the self-hosted proxy.

| Capability | Portkey OSS (v1.15.2 tested) | LiteLLM Gateway |
|---|---|---|
| OpenAI-compatible API | Yes | Yes (`/v1/chat/completions`, `/v1/messages`, `/v1/responses`) |
| Retries, fallbacks, load balancing | Yes (via `x-portkey-config` header) | Yes (centralized in `config.yaml` or database) |
| Virtual keys and auth | No | Yes (keys, users, teams, organizations) |
| Budgets and RPM/TPM limits | No | Yes (per key, user, team, member, and deployment) |
| Spend logs and cost tracking | No | Yes (PostgreSQL spend logs, S3/GCS export, cost tables) |
| Prometheus metrics | No | Yes (`/metrics` endpoint) |
| Guardrails and PII masking | Plugins / hosted | Built-in pre-call, during-call, and post-call guardrails |
| MCP and A2A gateway | No | Yes ([MCP](/docs/mcp), [A2A](/docs/a2a)) |

## Performance at 50 RPS

In the November 2026 [Better Benchmarks](/blog/better-benchmarks) suite (50 RPS on AWS `m7i.4xlarge`, 4 dedicated cores and 16 GiB per gateway pod, 10k to 50k token prompts across 80 deployments in 20 model groups), LiteLLM Rust ran with full production features enabled (1,000 virtual keys, budgets, rate limits, dynamic rate limiter, spend logs, Prometheus metrics, S3 request logs, header hooks, and retries), while Portkey OSS 1.15.2 ran as 4 Node.js cluster processes with routing only because the open-source gateway does not implement auth, keys, limits, budgets, logs, or metrics.

| Gateway | Features enabled | Median overhead (p50) | Tail overhead (p99) | Mean CPU | Peak memory |
|---|---|---:|---:|---:|---:|
| LiteLLM Rust | Full proxy features | 0.9 ms | 1.8 ms | 0.15 cores | 357 MiB |
| Portkey OSS 1.15.2 | Routing only (no features) | 2.1 ms | 5.3 ms | 0.49 cores | 609 MiB |

All load-test configs, Kubernetes manifests, and raw CSVs are published in [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench). Track Rust gateway coverage and release status on the [Rust migration page](/rust-migration).

## Step 1: Translate `x-portkey-config` to `config.yaml`

Portkey passes routing strategy, targets, and retry rules inside a JSON `x-portkey-config` header or hosted config ID. In LiteLLM, you define deployments once in `config.yaml` (or manage them dynamically through the [Admin UI and Management API](/docs/proxy/configs)) so client apps only send a logical model name.

### Portkey config (before)

```json
{
  "strategy": {
    "mode": "fallback"
  },
  "targets": [
    {
      "provider": "openai",
      "api_key": "<OPENAI_API_KEY>",
      "override_params": {
        "model": "{{openai_small}}"
      },
      "retry": {
        "attempts": 2
      }
    },
    {
      "provider": "anthropic",
      "api_key": "<ANTHROPIC_API_KEY>",
      "override_params": {
        "model": "{{anthropic}}"
      }
    }
  ]
}
```

### LiteLLM `config.yaml` (after)

```yaml
model_list:
  - model_name: primary-chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: fallback-chat
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - primary-chat:
        - fallback-chat
```

For weighted load balancing (Portkey's `mode: "loadbalance"`), assign multiple deployments to the same `model_name` and set `routing_strategy: simple-shuffle` or `least-busy` under `router_settings`. See [Load Balancing](/docs/proxy/load_balancing) and [Reliability, Retries, and Fallbacks](/docs/proxy/reliability) for the full set of routing policies.

| Portkey concept | LiteLLM equivalent |
|---|---|
| `strategy.mode: "loadbalance"` | Multiple `model_list` entries sharing one `model_name` with `routing_strategy` |
| `strategy.mode: "fallback"` | `router_settings.fallbacks` |
| `target.weight` | `litellm_params.weight` |
| `retry.attempts` | `router_settings.num_retries` |
| `request_timeout` | `litellm_params.timeout` or `router_settings.timeout` |
| `x-portkey-trace-id` / `metadata` | `metadata` field in request body, `x-litellm-trace-id`, or `x-litellm-spend-logs-metadata` |
| Virtual key (Portkey Cloud) | [LiteLLM Virtual Keys](/docs/proxy/virtual_keys) backed by PostgreSQL |

## Step 2: Start the LiteLLM Gateway

Run the proxy locally with Docker using the `config.yaml` above:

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

For production deployments with PostgreSQL, Redis, and Helm, follow the [Docker Quickstart](/docs/proxy/docker_quick_start) or [Helm Deployment Guide](/docs/proxy/deploy/helm).

## Step 3: Update your application client

Remove the Portkey SDK or custom `x-portkey-*` headers and point the standard OpenAI SDK at your LiteLLM proxy URL.

### Before (Portkey SDK)

```python
import os
from portkey_ai import Portkey

client = Portkey(
    api_key=os.environ["PORTKEY_API_KEY"],
    virtual_key=os.environ["PORTKEY_VIRTUAL_KEY"],
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "Hello"}],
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
    model="primary-chat",
    messages=[{"role": "user", "content": "Hello"}],
)
```

Anthropic SDK clients can point `base_url` at `http://localhost:4000` and call `/v1/messages` directly without translating to OpenAI chat completions.

## Step 4: Turn on governance and observability

Once traffic flows through LiteLLM, attach PostgreSQL and Redis to enable the features that Portkey OSS leaves out: issue scoped [Virtual Keys](/docs/proxy/virtual_keys), enforce [Budgets and Rate Limits](/docs/proxy/budgets) per key, user, or team, export [OpenTelemetry traces](/docs/observability/opentelemetry_v2) or [Prometheus metrics](/docs/proxy/prometheus), and attach [Guardrails](/docs/proxy/guardrails/quick_start).
