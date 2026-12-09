---
title: Agent development
description: Inspect an agent run, flag runs with signals, and test a change with saved traces in the Lens Developer view.
slug: /proxy/lens/agent-development
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Agent development

{/* keep-version-note: This overview links existing Lens features that ship independently of the LiteLLM gateway. */}

In the **Developer** view, open **Traces**, choose an agent, and open a run. Look at the messages, tool calls, latency, and cost to see what happened. If the list is empty, turn on **Demo data** to explore a sample or [send your first trace](./first-trace.md).

<LensScreenshot src="/img/lens/traces-demo.png" alt="A captured support conversation in Thread view, with Steps available for detailed inspection." caption="A support agent run with Demo data on." maxWidth="min(94%, 800px)" />

## Flag the runs to look at

Open **Signals** and choose **Configure alerts**. A rule flags a run that exceeds a duration or has a failed model call. A model signal checks captured content for a condition you describe, such as prompt injection. Open a match and choose **Open trace** to see the run behind it. [Set up your first alert](./alerts.md#set-up-your-first-alert)

## Test a fix

Save a representative run to a [dataset](./datasets.md), add the response you expect, and [run an eval](./evals.md) after changing the prompt, tools, or model.

| If you want to… | Open |
| --- | --- |
| Find where one slow request spent its time | [Traces](./traces.md#check-request-timings) |
| Send matching runs to a Slack channel | [Slack notifications](./slack.md) |
| Compare quality, cost, and latency across models | [Model optimizations](./model-optimizations.md) |
