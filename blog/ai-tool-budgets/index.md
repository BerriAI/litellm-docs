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
The per-tool limits and usage views in this post show a preview that did not ship and are not available in any LiteLLM release. You can still set one overall budget for a team or a team member. The [budgets guide](/docs/proxy/budgets) and [team member budgets](/docs/proxy/team_member_budgets) cover that setup only, not per-tool limits.
:::

{/* truncate */}

## For platform admins who support several coding tools

Your engineers can choose different clients while you manage their gateway spend under one team budget. Give a member an overall allowance to cap that person's combined usage across tools.

An AI tool here means a client application. LiteLLM identifies it from the request's `User-Agent` header. The catalog includes Claude Desktop, Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI, plus recorded custom client products.

## 1. Set a budget for the team

Open **Teams**, select your team, then go to **Settings → Edit Settings**. Enter **Max Budget (USD)**, choose **Reset Budget**, and select **Save Changes**. Leave the reset at **Never resets** for a cumulative allowance, or choose a reset period.

For this example, give Engineering a **$500 budget**. Requests billed to Engineering count toward that allowance across tools. Keep shared team tool caps unset for this example.

Open **Overview → Budget Status → Per AI tool limits** to see each tool's consumption. In the demo below, Claude Code accounts for $120, GitHub Copilot for $90 and Antigravity for $56. The team has used **$266 of $500**, with $234 remaining.

<ProductScreenshot src="/img/ai-tool-budgets/shared-budget-xnapper.png" alt="Engineering has used $266 of its $500 shared budget across Claude Code, GitHub Copilot and Antigravity">
Demo data. Three coding tools share Engineering's $500 budget.
</ProductScreenshot>

## 2. Set a budget per tool for a team member

As a team admin, open the team's **Members** tab and select Alex's **AI tools** cell or use the member's edit action. Under **Edit Member → Per AI tool limits**, choose **Set limit** or **Edit limit** for Claude Code.

Enter **$60** in **Limit (USD)**, choose a **Reset period**, and select the row's **Save** button. Repeat for GitHub Copilot at **$50** and Antigravity at **$40**. Choose **Never** for a cumulative tool allowance, or select a daily, weekly or monthly reset.

These limits apply to Alex's use of each tool within Engineering. The team's $500 budget and Alex's overall $150 allowance still apply.

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Alex's member editor shows the Claude Code tool limit being changed to $60, alongside GitHub Copilot and Antigravity limits">
Demo data. Set Claude Code's limit for Alex to $60 and save the tool row.
</ProductScreenshot>

## 3. See a member's spend against each tool budget

Send traffic through LiteLLM using keys attributed to Engineering and Alex. Reopen Alex's **AI tools** breakdown to compare each tool's spend with its limit. In this example, Alex has used **$42 of $60** for Claude Code, **$41 of $50** for GitHub Copilot and **$30 of $40** for Antigravity.

<ProductScreenshot src="/img/ai-tool-budgets/member-usage-xnapper.png" alt="Alex's per-tool breakdown shows Claude Code at $42 of $60, GitHub Copilot at $41 of $50 and Antigravity at $30 of $40">
Demo data. Each row shows this member's consumption and budget for one tool.
</ProductScreenshot>

Choose **View usage** on the GitHub Copilot row to open its Usage drilldown. LiteLLM keeps the **Engineering** team and **Alex** member filters, so you can inspect the **$41** of Copilot spend, requests and tokens.

Use the member breakdown to compare spend with limits, and open Usage to inspect the requests behind a tool's spend. Match the Usage dates to the tool's budget period when comparing totals.

<ProductScreenshot src="/img/ai-tool-budgets/usage-xnapper.png" alt="GitHub Copilot Usage filtered to Engineering and Alex shows $41 in spend, requests, tokens and daily activity">
Demo data. Inspect Alex's GitHub Copilot usage with the team and member filters in place.
</ProductScreenshot>

## 4. Enforce the member's tool budget

Once Alex's recorded spend reaches **$50 of the $50 GitHub Copilot allowance**, LiteLLM rejects new Copilot requests for Alex within Engineering. The row shows **At limit** with a full red meter. Alex can continue using Claude Code and Antigravity if those requests pass the remaining tool, member and team budget checks.

<ProductScreenshot src="/img/ai-tool-budgets/enforcement-xnapper.png" alt="Alex's GitHub Copilot row shows At limit at $50 of $50, while Claude Code and Antigravity have budget remaining">
Demo data. Copilot reaches its limit; the other two tools still have allowance remaining.
</ProductScreenshot>

In this example, Alex has spent **$122 of $150** and Engineering has spent **$275 of $500**. The Copilot limit stops the request before either overall budget runs out. Requests already in flight can take spend above a cap, and the dashboard can lag spend updates.

For the overall team and member budgets that are available today, start with [team member budgets](/docs/proxy/team_member_budgets) and [team budget configuration](/docs/proxy/team_budgets).
