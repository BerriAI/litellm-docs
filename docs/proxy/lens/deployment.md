---
title: "Set up Lens"
description: "Connect Lens to your existing LiteLLM gateway, or try Lens locally with Docker."
slug: "/proxy/lens/deployment"
---

# Set up Lens

Start by [connecting Lens to your gateway](./deployment/litellm.md). Your team can then [explore AI usage and efficiency](./company-usage.md) or [improve an agent](./agent-development.md) from the LiteLLM dashboard with their existing permissions

Lens runs as its own service and stores its data in ClickHouse. Your agent can keep its existing model provider.

## How the pieces connect {#architecture}

```mermaid
flowchart LR
  agent["Your agent"] -- "OTLP traces with a tracing key" --> lens
  agent -- "OTLP traces with a LiteLLM key" --> litellm
  subgraph infra["Your infrastructure"]
    lens["Lens<br/>UI, API, and background workers"] <--> clickhouse[("ClickHouse")]
    litellm["LiteLLM proxy and dashboard"] -- "forwarded traces, reads, and spend records" --> lens
  end
  user["Dashboard user"] --> litellm
  lens -- "selected trace content" --> provider["Analysis model provider"]
```

Agents can send traces directly to Lens with a tracing key or through a connected LiteLLM gateway with their LiteLLM key. When you configure analysis models, Lens sends selected trace content to them. The Compose file, the release bundle and the Helm chart each include both Lens and ClickHouse.

## Choose your starting point {#new-deployment}

| Your starting point | Follow this guide |
| --- | --- |
| Use Lens with your LiteLLM gateway | [Connect Lens to your gateway](./deployment/litellm.md) |
| Try Lens locally with Docker | [Download one Compose file and run it](./deployment/local.md) |
| Docker on a server | [Deploy with Docker Compose and HTTPS](./deployment/server.md) |
| Kubernetes | [Install the Helm chart](./deployment/kubernetes.md) |

The Docker and Helm installs include ClickHouse. To use ClickHouse Cloud for storage, follow [Managed ClickHouse](./deployment/managed-clickhouse.md).

With a gateway connected, Lens reuses its users, teams, SSO and trace permissions. See [Access control](./rbac.md#gateway-permissions).

Already set up? [Send your first trace](./first-trace.md).

## Record coding agent sessions

Follow the setup for [Claude Code, Codex, or OpenCode](./coding-agents.md) using the gateway address and the key the agent uses for model calls. Run a task, then open **Traces** to see the conversation and tool calls.

## Use Lens inside LiteLLM {#configure-an-existing-proxy}

A gateway administrator [connects Lens](./deployment/litellm.md) once. Users then open **Lens** in the sidebar with their existing session. If Lens already runs, keep its address, storage and credentials. You do not need a second copy.

## Use Lens on its own

Download the [Lens Compose file](https://github.com/BerriAI/lens/blob/main/deploy/lens/compose.yaml) and run `docker compose up --wait`. It starts Lens and ClickHouse from the published image. Sign in with the generated admin token. A LiteLLM gateway and PostgreSQL are not required.

Follow the [quickstart](./deployment/local.md). You can inspect traces without an analysis model. Add [analysis models](https://github.com/BerriAI/lens/blob/main/docs/analysis.md) when you want Lens to analyze traces with a model.

## Check your first result {#check-the-installation}

Open Lens and follow [Send your first trace](./first-trace.md). Open the resulting run and inspect its content. A health check confirms that the service is ready; a stored trace confirms that your exporter can send data and you can read it.

For help from a coding agent, copy the **Set it up for me** prompt in the [Lens setup guide](https://github.com/BerriAI/lens/blob/main/docs/setup-with-agent.md). It covers standalone setup, an existing gateway, and connecting an agent.
