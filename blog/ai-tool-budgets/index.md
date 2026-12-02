---
slug: ai-tool-budgets
title: "One Budget Across Your AI Tools with LiteLLM"
date: 2026-12-01T09:00:00-08:00
authors: [ishaan]
description: "Set one budget across Claude Code, GitHub Copilot and Antigravity. Give team members allowances, track usage and enforce limits with LiteLLM."
tags: [ai-gateway, spend-tracking, teams]
hide_table_of_contents: true
custom_hero: true
image: /img/ai-tool-budgets/hero.png
---

import ToolBudgetsHero, {ProductScreenshot} from './ToolBudgetsHero';
import {PostByline} from '@theme/BlogPostPage';
import styles from './launch.module.css';

<ToolBudgetsHero />
<PostByline horizontal className={styles.byline} />

Give your team one budget for Claude Code, GitHub Copilot and Antigravity. Route their model requests through LiteLLM AI Gateway, set the team's allowance, and track how much each member and tool uses.

:::note Release availability
You can use one overall team or member budget in LiteLLM. The new per-tool view and optional caps target the upcoming [LiteLLM 1.113.0 release](https://github.com/BerriAI/litellm/releases). Follow the [setup guide](/docs/proxy/ai_tool_budgets) for configuration.
:::

{/* truncate */}

## For platform admins who support several coding tools

Your engineers can choose different clients while you manage their gateway spend under one team budget. Give a member an overall allowance to cap that person's combined usage across tools.

An AI tool here means a client application. LiteLLM identifies it from the request's `User-Agent` header. The catalog includes Claude Desktop, Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI, plus recorded custom client products.

## 1. Set a budget for the team

Open **Teams**, select your team, then go to **Settings → Edit Settings**. Enter **Max Budget (USD)**, choose **Reset Budget**, and select **Save Changes**. Leave the reset at **Never resets** for a cumulative allowance, or choose a reset period.

For this example, give Engineering a **$500 budget**. Requests billed to Engineering count toward that allowance across tools. Leave tool caps unset to share the $500 across tools.

Open **Overview → Budget Status → Per AI tool limits** to see each tool's consumption. In the demo below, Claude Code accounts for $120, GitHub Copilot for $90 and Antigravity for $56. The team has used **$266 of $500**, with $234 remaining. You can add a tool-specific cap here if you need one.

<ProductScreenshot src="/img/ai-tool-budgets/shared-budget-xnapper.png" alt="Engineering has used $266 of its $500 shared budget across Claude Code, GitHub Copilot and Antigravity">
Demo data. Three coding tools share Engineering's $500 budget.
</ProductScreenshot>

## 2. Give a team member an allowance

Open the team's **Members** tab and use a member's edit action, or select their **AI tools** cell. In **Edit Member**, enter **Team Member Budget (USD)**, choose a **Budget Reset Period**, and select **Save Changes**.

Give Alex a **$150 allowance**. Alex can use that amount across coding tools within Engineering's $500 budget. In this example, Alex has spent $42 through Claude Code, $41 through GitHub Copilot and $30 through Antigravity: **$113 in total**.

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Edit Member shows Alex's $150 team-member budget and $113 combined spend across three coding tools">
Demo data. Set one member allowance above the tool breakdown.
</ProductScreenshot>

## 3. Run traffic and review Usage

Configure each coding tool to send requests through LiteLLM using keys attributed to the team and member. Those requests count toward the budgets you set.

Choose **View usage for all AI tools** from the breakdown. In Usage, select **Engineering** under **Usage scope** and choose a date range. Keep **Team member** at **All members** to review the team's consumption, or select **Alex** to inspect that person's requests, tokens and spend.

For the demo period, Engineering has spent **$266**. Select Alex and you see **$113**.

<ProductScreenshot src="/img/ai-tool-budgets/usage-xnapper.png" alt="LiteLLM Usage filtered to Engineering and Alex shows $113 spend, requests, tokens and daily usage">
Demo data. Filter Usage by team, then by a specific team member.
</ProductScreenshot>

## 4. Enforce the budget across tools

LiteLLM checks recorded spend before admitting a request. After more traffic, suppose Alex's recorded spend reaches **$151 against the $150 allowance**, while Engineering has used **$304 of $500**. LiteLLM rejects new requests for Alex within Engineering across tools. Other members can continue if they have allowance remaining and pass the team's budget checks.

<ProductScreenshot src="/img/ai-tool-budgets/enforcement-xnapper.png" alt="Team budget meter shows $304 of $500 while the member's red meter shows $151 against a $150 allowance">
Demo data. Alex has exceeded the member allowance; the team still has budget remaining.
</ProductScreenshot>

Once Engineering's recorded spend exceeds $500, LiteLLM rejects new requests billed to the team, whichever tool sends them. Requests already in flight can take spend above a cap, and the dashboard can lag spend updates.

Start with the [AI tool budgets setup guide](/docs/proxy/ai_tool_budgets) and [team budget configuration](/docs/proxy/team_budgets).
