---
title: AI usage & efficiency
description: Follow AI spend from the company overview to the teams, work types, models, and individual sessions that account for it.
slug: /proxy/lens/company-usage
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# AI usage & efficiency {#company-usage}

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

**What does my team spend the most on?** Follow one team from its total spend down to the individual sessions. Turn on **Demo data** to try this with sample traffic.

## 1. Choose whose usage to explore

In the **Executive** view, open **Overview**. The dashboard starts with the past 7 days and shows recorded spend, sessions, tokens, and cached input share. Use the date picker to change the period. Gateway admins and admin viewers can open **All users** and choose a team or person. Other users see their own usage.

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="The company Overview shows recorded spend, usage by team, and the work types behind it with Demo data on." maxWidth="min(100%, 960px)" />

For your own numbers, turn off **Demo data** and [connect Lens to your gateway](./deployment/litellm.md). **Overview** lists recent traces until an admin selects **Set up models** and chooses the four analysis models. **Work**, **Insights**, and **Potential Skills** stay locked until then. To record coding sessions, follow the setup for [Codex](./coding-agents.md#codex), [Claude Code](./coding-agents.md#claude-code), or [OpenCode](./coding-agents.md#opencode).

## 2. Find the work behind the spend

Open **Work** and select **Work type** and **Spend**. Rows are sorted by the selected measure, largest first. Switch to **Tokens** or **Sessions** to see whether the same category also accounts for most usage. Select **Model** to compare models.

For example, a team can spend the most on technical documentation while running more classification sessions. [See the work breakdown and choose categories](./work.md)

## 3. Open the sessions

Select a work type to open its matching **Traces**. Lens keeps the same team and date range. Open one session and inspect its messages, model calls, tool calls, and recorded cost. For a particular expensive session, **Overview > Highest-spend sessions** opens it directly. [Read a trace](./traces.md#inspect-a-run)

[Insights](./insights.md) lists estimated savings for the selected scope and period. Expand a suggestion and choose **View supporting traces** to see which sessions contributed to the estimate.

To reuse a workflow people repeat across sessions, review the suggested skill and its supporting traces in [Potential Skills](./potential-skills.md).

To follow a recurring behavior across sessions, open [Signals](./signals.md) and select **View traces** beside a signal. An admin can [turn a decision signal into a guardrail](./signal-to-guardrail.md)
