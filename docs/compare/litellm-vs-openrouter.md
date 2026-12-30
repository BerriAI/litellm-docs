---
title: "LiteLLM vs OpenRouter"
sidebar_label: "LiteLLM vs OpenRouter"
description: "Compare LiteLLM (self-hosted open-source AI gateway) and OpenRouter (hosted model aggregator) on architecture, billing, VPC data residency, latency, and using both together."
---

import QuickStartBox from '@site/src/components/QuickStartBox';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM vs OpenRouter

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) and OpenRouter both give applications a single OpenAI-compatible API across dozens of LLM providers, but they solve different operational problems. OpenRouter is a hosted, managed aggregator that proxies traffic through `openrouter.ai` and bills centrally. LiteLLM is a self-hosted, open-source AI gateway that runs inside your own infrastructure and calls your direct provider accounts (OpenAI, Anthropic, AWS Bedrock, Azure OpenAI, Google Vertex AI, or self-hosted vLLM/SGLang) with no third-party proxy in the request path.

You do not have to choose exclusively: LiteLLM also supports [OpenRouter as a provider](/docs/providers/openrouter), so you can route long-tail models through OpenRouter while keeping LiteLLM as your central gateway for budgets, virtual keys, and direct cloud endpoints.

<QuickStartBox variant="gateway" showTitle={false} heading="Run LiteLLM locally" source="compare-openrouter">

Start the self-hosted gateway and Admin UI on `http://localhost:4000/ui` in about a minute, or follow the full [Docker Quickstart](/docs/proxy/docker_quick_start).

</QuickStartBox>

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub Repository',
      path: 'BerriAI/litellm',
      description: 'Inspect the self-hosted AI Gateway source, virtual keys, budgets, and 100+ provider integrations.',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'Releases & Changelog',
      path: 'BerriAI/litellm/releases',
      description: 'Review pinned Docker image tags, signed releases, and gateway updates.',
      href: 'https://github.com/BerriAI/litellm/releases',
    },
  ]}
/>

## Architecture and feature comparison

| Dimension | LiteLLM Gateway | OpenRouter |
|---|---|---|
| Deployment model | Self-hosted in your VPC / Kubernetes / Docker | Hosted SaaS (`openrouter.ai/api/v1`) |
| Data path | Client -> Your LiteLLM Gateway -> Provider | Client -> OpenRouter servers -> Provider |
| Provider billing | Direct to providers (use AWS EDP, Azure MACC, GCP CUD) | Prepaid credits or BYOK on OpenRouter |
| Per-token / credit markup | None (open-source gateway) | Credit fee; BYOK has a $25,000/month free allowance on Pay-as-you-go (custom on Enterprise), then a 5% fee |
| Private and self-hosted endpoints | Built-in (PrivateLink, VPC vLLM/SGLang, local Ollama) | Enterprise plan + private endpoints addon |
| Multi-tenant governance | Virtual keys, users, teams, organizations, budgets, RPM/TPM | Account/key credit limits |
| Observability and guardrails | PostgreSQL spend logs, S3, Prometheus, OpenTelemetry, inline content/PII guardrails | Dashboard, activity logs, Broadcast trace export (OTel, Datadog, S3, Langfuse, etc.), and spending/access/ZDR Guardrails (no inline content/PII filters) |
| Protocol coverage | `/v1/chat/completions`, `/v1/messages`, `/v1/responses`, [MCP](/docs/mcp), [A2A](/docs/a2a) | `/api/v1/chat/completions`, `/api/v1/messages`, `/api/v1/responses` (no MCP or A2A gateway) |
| Operational overhead | You run and scale the proxy (Docker, Helm, Terraform) | Zero infrastructure to manage |

## Latency overhead

Because OpenRouter is a hosted service, every request takes an extra hop across the public internet before reaching the upstream model provider. Self-hosted LiteLLM runs inside the same VPC or cluster as your application.

In the November 2026 [Better Benchmarks](/blog/better-benchmarks) report, a separate 20-minute latency test from Azure `eastus` at 8 RPS (500-token prompts, 50% streaming) measured OpenRouter against a mock upstream in `eastus`. OpenRouter added **61.8 ms p50** overhead (minus a direct call to the same mock) and **935 ms p99** overhead. See [Better Benchmarks](/blog/better-benchmarks) for the separate 50 RPS in-cluster self-hosted gateway sweep.

:::note Methodology caveat
OpenRouter could not run inside the private AWS Kubernetes cluster because non-enterprise OpenRouter accounts cannot configure private mock endpoints. The Azure `eastus` test used OpenRouter's legacy Azure BYOK configuration to reach a public mock endpoint over the internet, and the 935 ms p99 figure is OpenRouter's own p99 overhead without subtracting a direct-to-mock floor. As noted in [Better Benchmarks](/blog/better-benchmarks), network topology over the public internet introduces extra variance, so these numbers are directional rather than an apples-to-apples comparison with the 50 RPS in-cluster sweep.
:::

## When to choose LiteLLM vs OpenRouter

Choose **LiteLLM** when compliance or data-residency rules prevent routing prompts through a third-party SaaS proxy, when you want to burn down existing AWS/Azure/GCP cloud commits without paying an aggregator markup, when you call private or self-hosted endpoints (Bedrock over PrivateLink, internal vLLM clusters), or when you need org-wide [Virtual Keys](/docs/proxy/virtual_keys), [Budgets](/docs/proxy/budgets), [Guardrails](/docs/proxy/guardrails/quick_start), and [OpenTelemetry](/docs/observability/opentelemetry_v2) logging.

Choose **OpenRouter** when you want zero infrastructure setup and a single prepaid account to prototype across hundreds of third-party models without creating separate provider accounts.

## Using OpenRouter inside LiteLLM

Many teams use direct provider accounts (OpenAI, Anthropic, Bedrock, Vertex) for high-volume production traffic and keep OpenRouter configured inside LiteLLM for fallback capacity or long-tail open-weight models.

```yaml
model_list:
  - model_name: prod-chat
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: openrouter-fallback
    litellm_params:
      model: openrouter/openai/{{openai_small}}
      api_key: os.environ/OPENROUTER_API_KEY

router_settings:
  fallbacks:
    - prod-chat:
        - openrouter-fallback
```

See the [OpenRouter Provider Guide](/docs/providers/openrouter) for full provider parameters, or start self-hosting with the [Docker Quickstart](/docs/proxy/docker_quick_start).
