---
title: "LiteLLM vs New API"
sidebar_label: "LiteLLM vs New API"
description: "Technical comparison of LiteLLM and QuantumNous/new-api: Rust fast path, enterprise guardrails, MCP and A2A gateways, Python SDK, domestic APAC providers, and deployment models."
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs New API

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) and [New API](https://github.com/QuantumNous/new-api) are both open-source, self-hosted AI gateways that expose OpenAI- and Anthropic-compatible endpoints in front of multiple model providers. New API (written in Go, descended from `one-api`) is widely adopted in Chinese developer communities for single-container deployment, quota and subscription management, and a multilingual web console. LiteLLM combines an embedded Python SDK with a production AI Gateway running a [Rust fast path](/rust-migration), 100+ provider integrations, [MCP](/docs/mcp) and [A2A](/docs/a2a) gateways, and enterprise guardrails and observability.

## Architecture and capability comparison

The table below reflects the documented capabilities of LiteLLM and the current `QuantumNous/new-api` source tree.

| Capability | LiteLLM | New API (`QuantumNous/new-api`) |
|---|---|---|
| Core runtime | Python + [Rust fast path](/rust-migration) (0.9 ms p50, 1.8 ms p99, 357 MiB at 50 RPS) | Go single binary |
| Embedded SDK (no proxy required) | Yes (`litellm.completion` in Python; used by OpenHands, CrewAI, Aider, OpenAI Agents SDK, Google ADK) | Gateway-only |
| Text protocols | OpenAI Chat Completions and Responses, Anthropic `/v1/messages`, Gemini, Bedrock, Vertex, Azure | OpenAI Chat Completions and Responses, Anthropic `/v1/messages`, Gemini, Realtime WebSocket |
| Provider coverage | 100+ providers including AWS Bedrock, Vertex AI, Azure, Anthropic, OpenAI, DeepSeek, DashScope (Qwen), Moonshot (Kimi), Z.AI (GLM), Volcengine, and MiniMax | OpenAI, Anthropic, Gemini, Azure, Bedrock, Vertex AI, DeepSeek, Qwen, and compatible channels |
| MCP and A2A gateway | Native [MCP Gateway](/docs/mcp) and [A2A Gateway](/docs/a2a) with tool auth and per-key permissions | JavaScript task plugins for async image and video workflows |
| Guardrails and content safety | Built-in [Guardrails](/docs/proxy/guardrails/quick_start) framework (PII masking, prompt injection, Lakera, Bedrock, Presidio, custom hooks) | Upstream and channel-level controls |
| Multi-tenant budgets and rate limits | Key, user, team, and team-member budgets, RPM/TPM limits, `max_parallel_requests`, dynamic rate limiter, and deployment cooldowns | Users, groups, quotas, subscriptions, expression-based pricing, and per-key restrictions |
| Multi-replica shared state | PostgreSQL + Redis shared state for routing, budgets, and rate limits | SQLite (single node), MySQL, or PostgreSQL + optional Redis for shared rate limits |
| Observability and logging | OpenTelemetry, Prometheus, Langfuse, Datadog, S3/GCS cold storage, and PostgreSQL spend logs | Built-in usage and audit logs; optional separate log database (`LOG_SQL_DSN` / ClickHouse) |
| Web console and localization | Admin UI for virtual keys, teams, models, guardrails, MCP servers, and spend analytics | Web console with playground, model square, and 7 UI languages (EN, zh-CN, zh-TW, FR, JA, RU, VI) |

## Performance on the Rust fast path

Historical comparisons between Go gateways and LiteLLM often benchmark LiteLLM's legacy Python proxy path. In the November 2026 [Better Benchmarks](/blog/better-benchmarks) run on AWS `m7i.4xlarge` (4 dedicated cores, 16 GiB memory, 50 RPS of 10k to 50k token requests across 80 deployments, 1,000 virtual keys, 100 users, and 10 teams), LiteLLM's Rust fast path held **0.9 ms p50** and **1.8 ms p99** overhead at **0.15 CPU cores** and **357 MiB** peak memory, compared to **79.3 ms p50** and **9,553 MiB** on the 4-worker Python path. Full Kubernetes manifests and raw data are published in [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench).

## When to choose LiteLLM vs New API

Choose **LiteLLM** when you need an enterprise AI gateway or unified Python SDK across 100+ providers, native [MCP](/docs/mcp) and [A2A](/docs/a2a) tool governance, pluggable [Guardrails](/docs/proxy/guardrails/quick_start), OpenTelemetry and Langfuse observability, or multi-level team and organization budgets with Redis-backed multi-replica routing. LiteLLM also fits teams standardizing on Python agent frameworks (OpenHands, CrewAI, Aider, Google ADK, OpenAI Agents SDK) or routing Claude Code across both global cloud providers (Bedrock, Vertex, Azure, Anthropic) and domestic APAC models (DeepSeek, Qwen, Kimi, GLM, Volcengine, MiniMax).

Choose **New API** when you want a lightweight single-container Go relay with SQLite out of the box, a built-in multilingual web console (including Simplified and Traditional Chinese) for user quotas and subscriptions, or expression-based channel pricing and JavaScript async task plugins.

## Quickstart with APAC providers on LiteLLM

Create a `config.yaml` pointing at domestic or global providers such as DeepSeek, Qwen (DashScope), Kimi (Moonshot), and GLM (Z.AI):

```yaml
model_list:
  - model_name: deepseek-v4-pro
    litellm_params:
      model: deepseek/deepseek-v4-pro
      api_key: os.environ/DEEPSEEK_API_KEY

  - model_name: qwen-plus
    litellm_params:
      model: dashscope/qwen-plus
      api_key: os.environ/DASHSCOPE_API_KEY
      # Set api_base for your key region (or use DASHSCOPE_API_BASE):
      # China/Beijing: https://dashscope.aliyuncs.com/compatible-mode/v1
      # International: https://dashscope-intl.aliyuncs.com/compatible-mode/v1
      api_base: os.environ/DASHSCOPE_API_BASE

  - model_name: kimi-k3
    litellm_params:
      model: moonshot/kimi-k3
      api_key: os.environ/MOONSHOT_API_KEY
      # China: https://api.moonshot.cn/v1 | International: https://api.moonshot.ai/v1
      api_base: os.environ/MOONSHOT_API_BASE

  - model_name: glm-4.7
    litellm_params:
      model: zai/glm-4.7
      api_key: os.environ/ZAI_API_KEY
```

Export your provider keys and set `DASHSCOPE_API_BASE` and `MOONSHOT_API_BASE` to match your key region (`https://dashscope.aliyuncs.com/compatible-mode/v1` and `https://api.moonshot.cn/v1` for mainland China keys, or `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` and `https://api.moonshot.ai/v1` for international keys), then start the LiteLLM Gateway locally with Docker:

```bash
docker run \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -e DEEPSEEK_API_KEY="$DEEPSEEK_API_KEY" \
  -e DASHSCOPE_API_KEY="$DASHSCOPE_API_KEY" \
  -e DASHSCOPE_API_BASE="$DASHSCOPE_API_BASE" \
  -e MOONSHOT_API_KEY="$MOONSHOT_API_KEY" \
  -e MOONSHOT_API_BASE="$MOONSHOT_API_BASE" \
  -e ZAI_API_KEY="$ZAI_API_KEY" \
  -p 127.0.0.1:4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --config /app/config.yaml
```

When connecting Claude Code, set `ANTHROPIC_MODEL` and `ANTHROPIC_SMALL_FAST_MODEL` (or pass `--model`) to one of the `model_name` entries from `config.yaml` so both chat and background requests resolve through the gateway:

```bash
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
export ANTHROPIC_MODEL="deepseek-v4-pro"
export ANTHROPIC_SMALL_FAST_MODEL="deepseek-v4-pro"
claude --model deepseek-v4-pro
```

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub Repository',
      path: 'BerriAI/litellm',
      description: 'Explore the AI Gateway source, Rust fast path, and 100+ provider integrations.',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'AI Gateway Benchmarks',
      path: 'BerriAI/ai-gateway-bench',
      description: 'Reproduce the 50 RPS Rust fast-path benchmarks with Kubernetes manifests and raw data.',
      href: 'https://github.com/BerriAI/ai-gateway-bench',
    },
  ]}
/>

See the [Docker Quickstart](/docs/proxy/docker_quick_start), [DeepSeek Provider Guide](/docs/providers/deepseek), [DashScope (Qwen) Guide](/docs/providers/dashscope), and [Benchmarks](/docs/benchmarks) for production deployment and sizing.
