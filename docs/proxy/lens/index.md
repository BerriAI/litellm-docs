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

## Change workspaces

Upgraded installations with existing traces or configuration open in agent development. An administrator can open **Settings > Workspace experience > Run analysis for**, choose **Company usage only**, **Agent development only**, or **Both experiences**, and select **Save changes**. Lens only runs the analyses you enable. With both enabled, each person selects **My view** in the same settings.
