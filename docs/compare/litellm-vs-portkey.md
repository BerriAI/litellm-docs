---
title: "LiteLLM vs Portkey"
sidebar_label: "LiteLLM vs Portkey"
description: "Compare LiteLLM (self-hosted open-source AI gateway) and Portkey OSS on virtual keys, budgets, spend logs, 50 RPS benchmarks, and migrating from Portkey."
---

import QuickStartBox from '@site/src/components/QuickStartBox';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs Portkey

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) and Portkey (`portkeyai/gateway`) both provide an OpenAI-compatible gateway across multiple LLM providers, with retries, fallbacks, and load balancing. Portkey's open-source gateway is a stateless Node.js router configured via per-request `x-portkey-config` headers, while key management, budgets, rate limiting, spend logs, and metrics live in Portkey's hosted platform. LiteLLM ships virtual keys, per-team and per-user budgets, Redis-backed rate limits, PostgreSQL spend logs, Prometheus metrics, and a [Rust fast path](/rust-migration) in the self-hosted open-source gateway.

<QuickStartBox variant="gateway" showTitle={false} heading="Run LiteLLM locally" source="compare-portkey">

Start the gateway and Admin UI on `http://localhost:4000/ui` in about a minute, or follow the step-by-step [Migrate from Portkey guide](/docs/migrate/from-portkey).

</QuickStartBox>

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub Repository',
      path: 'BerriAI/litellm',
      description: 'Inspect the open-source AI Gateway, virtual keys, budgets, and 100+ provider integrations.',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'AI Gateway Benchmarks',
      path: 'BerriAI/ai-gateway-bench',
      description: 'Reproduce the 50 RPS gateway benchmarks with Kubernetes manifests, configs, and raw CSV data.',
      href: 'https://github.com/BerriAI/ai-gateway-bench',
    },
  ]}
/>

## Feature and architecture comparison

The table below compares the self-hosted open-source gateways side by side.

| Capability | LiteLLM Gateway | Portkey OSS (v1.15.2 tested) |
|---|---|---|
| Deployment model | Self-hosted in Docker, Kubernetes, or VPC | Self-hosted stateless Node.js container (control plane is hosted SaaS) |
| Routing configuration | Centralized in `config.yaml` or database + Admin UI | Per-request `x-portkey-config` JSON header or hosted config ID |
| OpenAI-compatible endpoints | `/v1/chat/completions`, `/v1/messages`, `/v1/responses`, `/v1/embeddings` | OpenAI-compatible chat and embeddings routing |
| Virtual keys and auth | Built-in (keys, users, teams, organizations) | Not in OSS (hosted platform) |
| Budgets and RPM/TPM limits | Built-in (per key, user, team, member, deployment) with Redis shared state | Not in OSS (hosted platform) |
| Spend logs and cost tracking | Built-in PostgreSQL spend logs, S3/GCS export, cost tables | Not in OSS (hosted platform) |
| Prometheus metrics | Built-in `/metrics` endpoint + OpenTelemetry export | Not in OSS (hosted platform) |
| Guardrails and PII masking | Built-in pre-call, during-call, and post-call guardrails | Plugins / hosted platform |
| MCP and A2A gateway | Built-in ([MCP](/docs/mcp), [A2A](/docs/a2a)) | Not in OSS |
| Python SDK (embedded, no proxy) | Yes (`litellm.completion`) | Gateway SDK wrapping Portkey headers |

## Benchmark comparison (50 RPS)

In the November 2026 [Better Benchmarks](/blog/better-benchmarks) suite (50 RPS on AWS `m7i.4xlarge`, 4 dedicated cores and 16 GiB per gateway pod, 10k to 50k token prompts across 80 deployments in 20 model groups), LiteLLM Rust ran with full production features enabled (1,000 virtual keys, budgets, rate limits, dynamic rate limiter, spend logs, Prometheus metrics, S3 request logs, header hooks, and retries). Portkey OSS 1.15.2 ran as 4 Node.js cluster processes with routing only because the open-source gateway does not implement auth, keys, limits, budgets, logs, or metrics.

| Gateway | Features enabled | Median overhead (p50) | Tail overhead (p99) | Mean CPU | Peak memory |
|---|---|---:|---:|---:|---:|
| LiteLLM Rust | Full proxy features | 0.9 ms | 1.8 ms | 0.15 cores | 357 MiB |
| Portkey OSS 1.15.2 | Routing only (no features) | 2.1 ms | 5.3 ms | 0.49 cores | 609 MiB |

Full Kubernetes manifests, configs, and raw data are published in [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench).

## When to choose LiteLLM vs Portkey

Choose **LiteLLM** when you want self-hosted [Virtual Keys](/docs/proxy/virtual_keys), [Budgets](/docs/proxy/budgets), Redis-backed multi-replica rate limits, PostgreSQL spend logs, [Prometheus metrics](/docs/proxy/prometheus), [Guardrails](/docs/proxy/guardrails/quick_start), and [MCP](/docs/mcp) inside your own VPC without moving control-plane state to a third-party SaaS.

Choose **Portkey OSS** when you only need a stateless Node.js routing proxy configured via per-request `x-portkey-config` headers, or when you already rely on Portkey's managed SaaS control plane.

## Migrating from Portkey

If you already run `portkeyai/gateway`, the [Migrate from Portkey guide](/docs/migrate/from-portkey) maps `x-portkey-config` fallback and load-balancing headers directly to LiteLLM `config.yaml` and standard OpenAI SDK calls. You can also start fresh with the [Docker Quickstart](/docs/proxy/docker_quick_start).
