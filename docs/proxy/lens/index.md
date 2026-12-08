---
slug: /proxy/lens
title: LiteLLM Lens
description: See how your company uses AI. Follow spend from a team to a work type or session, and turn patterns you find in traces into gateway guardrails.
image: /img/lens/company-usage-demo.png
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# LiteLLM Lens

:::info Beta
Lens is in [Beta](../../development_stages.md#beta).
:::

Lens has two views of the same workspace. The **Developer** view is for developers building agents: inspect traces, track Signals, manage prompts, datasets, and evals, and compare models. The **Executive** view is for leaders who want to understand their AI usage: follow spend from a team to the work behind it, find savings, and spot workflows worth turning into skills. Switch between them from the top bar at any time; both read the same traces.

The Developer view makes no background model calls, so it costs nothing beyond storing traces. The Executive view classifies traces in the background only after an administrator configures analysis models, and **Settings > Background analysis** turns that off again.

See how teams use AI and where the money goes. Start with company spend, drill into the work behind it, and open the session that explains it. [Explore AI usage and efficiency](./company-usage.md)

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="The company dashboard shows daily AI spend, a breakdown by work type, and usage by team." maxWidth="min(94%, 960px)" />

<span id="feature-guides" />

## AI usage & efficiency {#how-lens-works}

In a new workspace, an administrator selects **I want to understand how my company uses AI.** To see your first coding session, [connect a coding agent](./coding-agents.md), run one task, and open **Traces**.

**[Follow spend to the work](./company-usage.md).** In **Overview**, choose a team or person. Use **Work** to compare activities by cost, then open a category to see its traces.

**[Explore savings in Insights](./insights.md).** See how much a change could save and inspect the sessions behind the estimate.

**[Turn a repeated workflow into a skill](./potential-skills.md).** Review the steps people repeat across sessions and download a skill your team can reuse.

**[Build a guardrail from a signal](./signal-to-guardrail.md).** Find a behavior in recorded traces, check the matches, then use the same question to screen new requests in the gateway.

## Get started

**[Connect Lens to your gateway](./deployment/litellm.md)** to see spend by user and team with your existing LiteLLM permissions. Gateway admins can also turn trace signals into guardrails.

<span id="try-lens-locally" />

To try Lens with sample sessions first, follow the [standalone Docker quickstart](./deployment/local.md) and turn on **Demo data**.

## Working on an agent?

Choose **I want to improve agents I’m building.** to inspect runs, investigate failures, and test a change against saved examples. [Agent development guide](./agent-development.md)

## Switch views {#change-workspaces}

Select **Developer** or **Executive** in the top bar, in standalone Lens and inside the gateway. The dropdown beside the navigation follows the view: it filters by agent in the Developer view and by organization, team, or user in the Executive view. **Documentation** opens the [agent development guide](./agent-development.md) from the Developer view and the [AI usage guide](./company-usage.md) from the Executive view.
