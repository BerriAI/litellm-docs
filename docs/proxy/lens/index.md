---
slug: /proxy/lens
title: LiteLLM Lens
description: Inspect agent runs, generate reports from traces, and test changes to your agents with LiteLLM Lens.
image: /img/lens/lens_hero_labeled.gif
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# LiteLLM Lens

LiteLLM Lens records your agent’s conversations, model calls, and tool calls. Open a trace to inspect one run, or generate a report to answer a question across runs.

:::info Beta
Lens is in [Beta](../../development_stages.md#beta). [Join the early access list](https://forms.gle/3GC1Ner4vjthGWi18).
:::

<LensScreenshot src="/img/lens/lens_hero_labeled.gif" alt="Agent swarms flow through the LiteLLM gateway into one trace per run, and LiteLLM Lens feeds improvements back." maxWidth="min(90%, 720px)" />

## Get started

If your team already runs Lens, [send your first trace](./first-trace.md). To try Lens locally, start Docker and run this in an empty folder:

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

Open [http://localhost:4318/ui/](http://localhost:4318/ui/) and paste the setup token that the command prints. You do not need a LiteLLM gateway, Kubernetes, or a model provider key. The [standalone quickstart](./deployment/local.md) covers sign-in and the first trace.

To run Lens for a team, use [Docker Compose on a server](./deployment/server.md) or [Kubernetes](./deployment/kubernetes.md). To use your existing LiteLLM login and team permissions, [connect Lens to your gateway](./deployment/litellm.md).

## How Lens works

Turn on **Demo data** in Lens to explore the sample runs shown below.

**1. Capture your agent's traces**

Send traces from your agent to Lens. Open a run to inspect its inputs, responses, and tool calls, along with latency and cost.

<LensScreenshot src="/img/lens/traces-list-demo.png" alt="Lens Traces page showing support agent runs with inputs, duration, cost, findings, and user feedback." maxWidth="min(90%, 640px)" />

**2. Find where your agent falls short**

Run an investigation to find problems across your traces. Review findings with examples, suggested fixes, and how often each problem occurs in the traces analyzed.

<LensScreenshot src="/img/lens/findings-demo.png" alt="Lens finding showing repeated order lookups, a suggested handoff to support, and the share of affected traces." maxWidth="min(90%, 640px)" />

**3. Turn those runs into test cases**

Save runs into a dataset and add the responses you expect. Export the dataset to test changes to your agent's prompts, tools, or models.

<LensScreenshot src="/img/lens/datasets-demo.png" alt="Lens dataset with support requests, recorded replies, expected responses, and an Export JSONL button." maxWidth="min(90%, 640px)" />

## Feature guides

| Feature | What you can do |
| --- | --- |
| [Generate Reports](./reports.mdx) | Ask a question across runs and open the traces behind each recommendation. |
| [Traces and agents](./traces.md) | Read a conversation and inspect the model and tool calls that produced the answer. |
| [Coding agent sessions](./coding-agents.md) | Record work done in Claude Code, Codex, or OpenCode. |
| [Findings](./findings.md) | Review recurring problems, suggested fixes, and examples from affected runs. |
| [Investigations](./investigations.md) | Tell Lens what to check across traces, then run the review once or on a schedule. |
| [Alerts](./alerts.md) | Flag slow runs, failed model calls, or content that matches a model signal. |
| [Profiles](./profiles.md) | See which tasks account for an agent’s runs and spend. |
| [Slack notifications](./slack.md) | Send new findings and alerts to a Slack channel. |
| [Datasets](./datasets.md) | Save a run and its expected response as a reusable test case. |
| [Evals](./evals.md) | Run your agent on a fixed dataset and inspect cases that fail your criteria. |
| [Evaluate with the CLI](./cli.md) (private preview) | Compare models and agent harnesses on the same tasks from your terminal. |
| [Model optimizations](./model-optimizations.md) | Compare quality, cost, and latency on live traffic, replayed calls, or a saved dataset. |
| [Access control](./rbac.md) | Check which traces each gateway user, team, or key can read. |
| [API reference](./api.md) | Upload traces, query runs, and read findings from your application. |
| [MCP server](./mcp.md) | Give a coding agent read-only access to traces, spans, and conversations. |
