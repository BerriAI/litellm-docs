---
slug: /proxy/lens
title: LiteLLM Lens
description: Lens is LiteLLM's tracing product. Inspect agent runs in the Developer view and follow AI spend by team and work type in the Executive view.
image: /img/lens/company-usage-demo.png
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';
import {LensHero} from '@site/blog/litellm_lens_launch/LensHero';

# LiteLLM Lens

:::info Beta
Lens is in [Beta](../../development_stages.md#beta).
:::

Lens is the intelligence layer for your LiteLLM gateway. [Set up tracing](./first-trace.md) to record agent runs and coding sessions as [traces](./traces.md) with their messages, model calls, tool calls, timing, and cost. Use those traces to inspect failures, compare changes, and apply what you learn. Connected to LiteLLM, Lens shows spend by user and team with your existing permissions, matches model calls to gateway spend logs, and lets an admin turn a behavior found in traces into a gateway guardrail.

<LensHero />

Lens has two views of the same traces. The **Developer** view is for people building agents. The **Executive** view is for people who need to know how their company uses AI and what it costs. [Switch between them](#change-workspaces) from the top bar at any time.

<span id="feature-guides" />

## Developer view

Inspect what an agent did, save the runs that matter, and test a change against them. The view opens on **Traces**. [Developer view guide](./agent-development.md)

<LensScreenshot src="/img/lens/evals-demo.png" alt="An eval run shows its verdict, the result of each test case, and the recorded conversation for the selected case." maxWidth="min(94%, 960px)" />

**[Send your first trace](./first-trace.md).** Open **Agents > Connect agent**, choose your framework, and run your agent once.

**[Inspect a run](./traces.md#inspect-a-run).** Read the conversation in **Thread**, then open **Steps** for each model and tool call with its input, output, and timing.

**[Flag runs with a signal](./alerts.md).** In **Signals**, flag a run that exceeds a duration, has a failed model call, or matches a condition you describe, such as prompt injection.

**[Manage and release prompts](./prompt-management.md).** Version prompts and model settings together, test drafts, and promote or roll back without redeploying your application.

**[Test a change with an eval](./evals.md).** Save representative runs to a [dataset](./datasets.md), add the response you expect, and run the same cases after you change the prompt, tools, or model.

**[Compare models](./model-optimizations.md).** Compare answer quality, cost, and latency on your agent's work before you change its default model.

<span id="how-lens-works" />

## Executive view

See how teams use AI and where the money goes. Start with company spend, drill into the work behind it, and open the session that explains it. The view opens on **Overview**. [AI usage and efficiency guide](./company-usage.md)

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="The company dashboard shows daily AI spend, a breakdown by work type, and usage by team." maxWidth="min(94%, 960px)" />

**[Follow spend to the work](./company-usage.md).** In **Overview**, choose a team or person. Use **Work** to compare activities by cost, then open a category to see its traces.

**[Explore savings in Insights](./insights.md).** See how much a change could save and inspect the sessions behind the estimate.

**[Turn a repeated workflow into a skill](./potential-skills.md).** Review the steps people repeat across sessions and download a skill your team can reuse.

**[Build a guardrail from a signal](./signal-to-guardrail.md).** Find a behavior in recorded traces, check the matches, then use the same question to screen new requests in the gateway.

To see your first coding session here, [connect a coding agent](./coding-agents.md), run one task, and open **Traces**.

## Get started

**[Connect Lens to your gateway](./deployment/litellm.md)** to see spend by user and team with your existing LiteLLM permissions. Gateway admins can also turn trace signals into guardrails.

<span id="try-lens-locally" />

To try Lens with sample sessions first, follow the [standalone Docker quickstart](./deployment/local.md) and turn on **Demo data**.

## Switch views {#change-workspaces}

Select **Developer** or **Executive** in the top bar, in standalone Lens and inside the gateway. Lens remembers your choice in the browser. The scope dropdown follows the view: it filters by agent in the Developer view and by team or person in the Executive view. The documentation link in the sidebar opens the [Developer view guide](./agent-development.md) from the Developer view and the [AI usage guide](./company-usage.md) from the Executive view.

## Background analysis {#background-analysis}

Both views read recorded traces, which needs no model. Work types, Potential Skills, and decision signals come from the analysis models. An administrator chooses which analyses can make model calls: open **Settings > Background analysis**, set **Run analysis for** to **Company usage only**, **Agent development only**, or **Both experiences**, and select **Save changes**. The choice applies to everyone in the workspace.

The setting also decides what each view can save. With **Company usage only**, Lens refuses changes to signals, datasets, evals, and model optimizations in the Developer view and answers **Enable developer analysis in workspace Settings**. With **Agent development only**, Lens stops classifying work, drafting Potential Skills, and evaluating decision signals in the Executive view. To use both views, choose **Both experiences**.

A new installation has neither enabled. Setting up the four analysis models in the Executive view turns on **Company usage only**. An upgraded installation that already had tracing keys or signal settings starts as **Agent development only**.
