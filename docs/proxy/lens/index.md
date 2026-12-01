---
slug: /proxy/lens
title: LiteLLM Lens
description: Trace agent runs and investigate recurring failures with LiteLLM Lens.
image: /img/lens/lens_hero_labeled.gif
---

# LiteLLM Lens

:::info Beta
LiteLLM Lens is in Beta. Try it with your team and tell us what would make it easier to investigate agent behavior. Read our [Beta policy](../../development_stages.md#beta) before relying on Lens in production.
:::

<p>
  <a className="button button--primary button--sm" href="https://forms.gle/3GC1Ner4vjthGWi18">Early access</a>
</p>

![Agent swarms flow through the LiteLLM gateway into one trace per run, and LiteLLM Lens feeds improvements back.](/img/lens/lens_hero_labeled.gif)

Once your agents are in production, you cannot manually review every trace.

LiteLLM Lens uses AI agents to analyze your agent traces and find recurring problems. You specify the expected behavior. Lens investigates failures, groups similar problems, and links each finding to the original traces.

Use **Lens > Reports** to ask an ad-hoc question across your agent traces and get ranked recommendations with citations. Use **Lens > Traces** to inspect individual runs, and **Lens > Findings** to track recurring problems automatically.

Before setup, turn on **Demo data** at the top right of Lens to explore sample traces, investigations, and linked evidence. Turn it off to return to your own workspace. To see the fields of a finding before you set anything up, read the [sample finding](./api.md#read-findings) in the API reference.

## Get started

Lens runs on its own. Start Docker, then run this in an empty folder:

```sh
curl -fsSLO https://raw.githubusercontent.com/BerriAI/lens/main/deploy/lens/compose.yaml && docker compose up --wait && docker compose logs -n1 credentials
```

Open [http://localhost:4318/ui/](http://localhost:4318/ui/) and paste the setup token that the command prints. You do not need a LiteLLM gateway, Kubernetes, or a model provider key. The [standalone quickstart](./deployment/local.md) covers sign-in and the first trace.

Already run a LiteLLM gateway? [Add Lens to it](./deployment/litellm.md). People sign in with their LiteLLM login, and the users, teams and permissions you already set up in the gateway [carry over to Lens](./rbac.md#gateway-permissions), so there is nothing to set up twice.

If your team already runs Lens, [send your first trace](./first-trace.md). Choose your framework, give the agent a name, and run the example.

For a team, deploy Lens on [a server](./deployment/server.md) or [Kubernetes](./deployment/kubernetes.md), or [add it to your LiteLLM dashboard](./deployment/litellm.md). If Lens already runs, [connect that deployment to your gateway](./deployment/litellm.md#1-get-the-lens-address). Each guide ends with a connection check and a first trace.

**See your coding agent sessions:** start Lens, generate a tracing key, then install the Lens plugin for [Claude Code](./coding-agents.md#claude-code) or [Codex](./coding-agents.md#codex). Open **Traces** to see the recorded activity.

Once traces are available, [generate a report](./reports.mdx), [run an investigation](./investigations.md), or use the [API reference](./api.md).

Use [Model optimizations](./model-optimizations.md) to compare models on live traffic or a saved dataset. Choose Live, Shadow, or Offline and inspect quality, cost, latency, and individual answers.

## How Lens works

**1. Capture your agent's traces**

Send traces from your agent to Lens. Open a run to inspect its inputs, responses, and tool calls, along with latency and cost.

![Lens Traces page showing support agent runs with inputs, duration, cost, findings, and user feedback.](/img/lens/traces-list-demo.png)

**2. Find where your agent falls short**

Run an investigation to find problems across your traces. Review findings with examples, suggested fixes, and how often each problem occurs in the traces analyzed.

![Lens finding showing repeated order lookups, a suggested handoff to support, and the share of affected traces.](/img/lens/findings-demo.png)

**3. Turn those runs into test cases**

Save runs into a dataset and add the responses you expect. Export the dataset to test changes to your agent's prompts, tools, or models.

![Lens dataset with support requests, recorded replies, expected responses, and an Export JSONL button.](/img/lens/datasets-demo.png)

## Feature guides

The guides cover setup, a first useful result, and what to check when no results appear. Screenshots show demo data in the Lens UI preview

| Task | Guide |
| --- | --- |
| Ask a question across traces | [Reports](./reports.mdx) |
| Inspect an agent run | [Traces and agents](./traces.md) |
| Review recurring problems | [Findings](./findings.md) and [Investigations](./investigations.md) |
| Flag individual runs | [Alerts](./alerts.md) |
| Understand task usage and spend | [Profiles](./profiles.md) |
| Save examples for testing | [Datasets](./datasets.md) |
| Catch regressions in agent changes | [Evals](./evals.md) |
| Compare model quality, cost, and latency | [Model optimizations](./model-optimizations.md) |
| Send findings or alerts to a channel | [Slack notifications](./slack.md) |
| Let a coding agent read Lens | [MCP connectors](./mcp.md) |
