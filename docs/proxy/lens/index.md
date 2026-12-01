---
slug: /proxy/lens
title: LiteLLM Lens
description: Inspect agent runs, generate reports from traces, and test changes to your agents with LiteLLM Lens.
image: /img/lens/lens_hero_labeled.gif
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# LiteLLM Lens

LiteLLM Lens records your agent’s conversations, model calls, and tool calls. Generate a report to [find out why a developer request was slow](./reports.mdx#trace-a-slow-developer-request) or look for patterns across runs.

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

Send traces from your agent to Lens. [Open a trace](./traces.md) to see the run’s inputs, responses, tool calls, latency, and cost.

<LensScreenshot src="/img/lens/traces-list-demo.png" alt="Lens Traces page showing support agent runs with inputs, duration, cost, findings, and user feedback." maxWidth="min(90%, 640px)" />

**2. Find where your agent falls short**

[Run an investigation](./investigations.md) to find recurring problems across your traces. Review the [findings](./findings.md) for examples, suggested fixes, and how often each problem occurred.

<LensScreenshot src="/img/lens/findings-demo.png" alt="Lens finding showing repeated order lookups, a suggested handoff to support, and the share of affected traces." maxWidth="min(90%, 640px)" />

**3. Turn those runs into test cases**

Save runs to a [dataset](./datasets.md) and add the responses you expect. Export the dataset to test changes to your agent's prompts, tools, or models.

<LensScreenshot src="/img/lens/datasets-demo.png" alt="Lens dataset with support requests, recorded replies, expected responses, and an Export JSONL button." maxWidth="min(90%, 640px)" />

## Feature guides

- [Generate Reports](./reports.mdx) to answer questions like “Where did this request spend its time?”
- [Set up alerts](./alerts.md) for slow runs or failed model calls.
- [Run evals](./evals.md) to test changes to your agent against saved examples.
