---
title: Agent development
description: Inspect an agent run, investigate recurring problems, and test a change with saved traces in the Lens agent development workspace.
slug: /proxy/lens/agent-development
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Agent development

{/* keep-version-note: This overview links existing Lens features that ship independently of the LiteLLM gateway. */}

Open **Traces**, choose an agent, and open a run. Look at the messages, tool calls, latency, and cost to see what happened. If the list is empty, turn on **Demo data** to explore a sample or [send your first trace](./first-trace.md).

## Investigate a failure

[Run an investigation](./investigations.md) to find a recurring problem. Open a [finding](./findings.md) to see how often it occurred, a suggested fix, and the traces that support it.

<LensScreenshot src="/img/lens/findings-demo.png" alt="A Lens finding shows repeated order lookups, a suggested fix, and the affected runs." caption="An agent finding with Demo data on." maxWidth="min(94%, 800px)" />

## Test a fix

Save a representative run to a [dataset](./datasets.md), add the response you expect, and [run an eval](./evals.md) after changing the prompt, tools, or model.

| If you want to… | Open |
| --- | --- |
| Understand one slow request | [Reports](./reports.mdx#trace-a-slow-developer-request) |
| Get notified when runs fail or slow down | [Alerts](./alerts.md) |
| Compare quality, cost, and latency across models | [Model optimizations](./model-optimizations.md) |
