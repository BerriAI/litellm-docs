---
title: Company usage
description: See AI spend, sessions, and work types by team or user. Open a savings opportunity and inspect the traces behind its estimate.
slug: /proxy/lens/company-usage
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';

# Company usage

{/* keep-version-note: Lens ships independently of the LiteLLM gateway. */}

Open **Overview** to see recorded spend, sessions, tokens, and cached input share. The date picker starts at the past 30 days. Gateway admins and admin viewers can choose **All users**, a team, or a person. Other users see their own usage.

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="Lens Overview with All users selected, daily spend, work breakdown, and spend by team." caption="Company usage with Demo data on." maxWidth="min(94%, 960px)" />

## Find a change worth making

Open **Opportunities** and expand a suggestion. Lens shows the estimated savings for the selected period, how it calculated them, and how many sessions contributed. Select **View supporting traces** to inspect those sessions before changing a model, tool, or prompt.

## Explore your usage

| If you want to know… | Open |
| --- | --- |
| Which tasks or models account for the most spend? | **Work**. Choose **Work type** or **Model**, compare **Spend**, **Tokens**, or **Sessions**, and select a row to see its traces. |
| What happened in one expensive session? | **Overview > Highest-spend sessions**. Select a session to [inspect its model and tool calls](./traces.md). |
| Which sessions match a pattern I care about? | **Signals**. Select **View traces** beside a signal. Admins can add a rule based on metadata, such as tool errors, or ask a decision model a question. |

Spend and token totals use recorded usage. For work categories, decision signals, and model-based savings estimates, an admin selects **Configure models**, chooses a lightweight model, and selects **Save model**. Admins can customize work types in **Work > Edit categories**. Metadata-based opportunities, such as billed failures, can appear without a model.

For team and user attribution, [connect Lens to your LiteLLM gateway](./deployment/litellm.md). To record your own sessions, follow the tracing instructions for [Codex](./coding-agents.md#codex), [Claude Code](./coding-agents.md#claude-code), or [OpenCode](./coding-agents.md#opencode). To include older sessions when enabling company usage, select **Analyze historical traces too** in [workspace settings](./index.md#change-workspaces).
