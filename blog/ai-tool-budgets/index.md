---
slug: ai-tool-budgets
title: "One Budget Across Your AI Tools with LiteLLM"
date: 2026-12-01T09:00:00-08:00
authors: [ishaan]
description: "Manage Claude Code, Cursor and Codex under one team budget in LiteLLM AI Gateway. Track tool spend and add per-tool limits. See the setup preview."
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

Your engineers use Claude Code, Cursor and Codex. You need one budget for their combined AI spend and a way to see which tools use it.

Route those tools through LiteLLM AI Gateway and set an overall team or member budget. With the new **Per AI tool limits** view, you can inspect spend by client and set tool-specific allowances within those overall limits.

:::note Release availability
You can set overall team and member budgets in LiteLLM. To use the per-tool view and optional caps, deploy a release containing [PR #55520](https://github.com/BerriAI/litellm/pull/55520). Follow the [setup guide](/docs/proxy/ai_tool_budgets).
:::

{/* truncate */}

## Manage a team that uses several AI tools

You provide coding tools through LiteLLM. One engineer uses Cursor; another uses Claude Code and Codex. Set a team budget for their combined gateway usage and inspect spend for each client.

An AI tool here means a client application. LiteLLM identifies it from the request's `User-Agent` header. The catalog includes Claude Desktop, Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI, plus recorded custom client products.

## Start with one budget in your AI Gateway

Set an [overall team budget](/docs/proxy/team_budgets) for the spend you want to share across tools. Use an overall member budget when you want to cap one person's combined spend on that team.

For example, give a team a $500 budget. In the demo, Claude Code uses $120, Cursor $75, Codex $48 and GitHub Copilot $23. The $266 total counts toward the same team cap.

<ProductScreenshot src="/img/ai-tool-budgets/shared-budget-xnapper.png" alt="LiteLLM Budget Status shows $266 of $500 across Claude Code, Cursor, Codex and GitHub Copilot, with individual tool caps unset">
Demo data. Four coding tools share the team's $500 budget. Their spend adds up to $266.
</ProductScreenshot>

Add a per-tool cap when you want to control how much one client can use. A $200 shared Claude Code limit caps that tool's team spend; it does not add $200 to the overall team budget. Requests must pass the overall budget check and the applicable tool checks.

## Add tool allowances within the overall budget

Use a shared team tool limit to cap one client's spend across the team. A team key with no member attribution also counts toward that tool limit.

Set a **Default per member (USD)** amount to give each member an allowance for the tool. Set a **Member override** when someone needs a different amount. An override replaces that member's default; the shared team tool cap and overall budgets still apply.

| Control | Example | What you limit |
| --- | --- | --- |
| Overall team budget | $500 for the team | Combined gateway spend billed to the team, across tools |
| Shared team tool limit | $200 for Claude Code | Claude Code spend billed to the team |
| Default per member | $50 for Claude Code | Each member's Claude Code spend, unless they have an override |
| Member override | $75 for one engineer | That engineer's Claude Code spend on this team |

## Configure the tools your team uses

### Open the team's tool breakdown

Open **Teams**, select a team, and find **Per AI tool limits** inside **Overview → Budget Status**. If the section is empty, choose **Set limits**, then **Add limit**. Choose **Set limit** for a tool, or **Edit limit** for an existing entry. Enter the shared amount and optional default per-member amount, then save the row.

<ProductScreenshot src="/img/ai-tool-budgets/team-xnapper.png" alt="Team tool spend with shared limits and default member allowances for coding clients">
Demo data in the LiteLLM dashboard. Inspect each tool's spend, then set a shared tool cap or a default allowance per member.
</ProductScreenshot>

If a tool has no recorded spend or limit, expand **Tools with no spend or limit** and choose **Set limit**. You can configure a known client before it records any spend.

<ProductScreenshot src="/img/ai-tool-budgets/catalog-xnapper.png" alt="Available AI tools including Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI">
Choose a client from the tool list. LiteLLM tracks valid custom client products after it records their usage.
</ProductScreenshot>

Choose a daily, weekly or monthly **Reset period**, or leave it at **Never** for cumulative spend. Periodic tracking starts when you configure it; earlier charges do not count toward that period. The tool row shows its next reset date.

A team tool's reset period applies to the shared tool cap. Set a member's tool reset period on that member's entry; the default dollar allowance does not copy the team's reset period. Tool budgets and the overall team budget have their own reset periods.

### Adjust a member's tool allowance

Open **Members** and select the member's **AI tools** cell, or use the row's edit action. **Edit Member** contains **Per AI tool limits** below the overall member budget.

Set an override for the tool that needs a different allowance. Clear the override and save to restore the team default. A limit of `0` blocks requests for that tool.

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Member tool spend showing Cursor at its limit and Claude Code near its limit">
In this demo, the member has spent $50 of their $50 Cursor allowance and $42 of their $50 Claude Code allowance. Overall member and team budgets also apply.
</ProductScreenshot>

### Review tool spend before changing a budget

Scan the **AI tools** column on Members for logos, spend and status dots. Open the cell for the breakdown. Tool rows show **Near limit** at 80% and **At limit** at 100% or more.

Choose **View usage** on a row to open Usage with that tool's team and member scope. Review spend, requests and tokens over your selected dates. The tool budget view shows spend counted toward the limit; Usage shows the date range you choose.

## Understand which limit blocks a request

LiteLLM checks recorded spend before admitting a request. Once spend reaches a tool's limit, LiteLLM rejects new requests for that tool and scope with a budget-exceeded error. In the member example above, the next Cursor request fails the tool budget check. Claude Code can continue if its requests pass the other applicable checks, including overall member and team budgets.

If the team reaches its overall budget, its requests fail that budget check across tools. A tool's unused allowance does not bypass the overall cap.

An in-flight request can take spend past a cap. Concurrent work and spend-update timing also affect what you see. The dashboard can lag the enforcement counters while LiteLLM flushes spend updates.

Clients supply their own `User-Agent`, so a client can spoof its tool label. Use tool-specific limits for clients you manage. Keep authentication, team permissions and overall budgets in place.

If you configure LiteLLM's [budget alerts](/docs/proxy/alerting), the feature can send near-limit and crossed-limit alerts per tool, scope and period. Configure that alerting path before you rely on notifications.

## Key takeaways

- Set one overall team or member budget for combined spend across tools that route requests through LiteLLM.
- Inspect spend by client and add tool-specific allowances where you need them.
- Review scoped Usage before you change a cap, and configure reset periods for each scope.

## FAQ

### Can Claude Code, Cursor and Codex share one budget?

Yes. Route their requests through LiteLLM and bill them to the same team or member budget. That overall budget limits their combined gateway spend. Add per-tool limits if you need to cap a client within the overall allowance.

### Does a Cursor limit stop Claude Code too?

A Cursor-specific limit blocks Cursor requests in that scope. Claude Code has its own tool limit, and its requests must pass the other gateway checks, including overall member and team budgets. If the overall budget reaches its limit, it applies across tools.

### Do tool limits reset?

You can choose daily, weekly or monthly periods, or cumulative spend with **Never**. The default reset boundaries use UTC midnight, Monday for a weekly period, and the first day of the month for a monthly period. Your configured global reset time and timezone can change those boundaries. The [setup guide](/docs/proxy/ai_tool_budgets) also covers the admin API for team and member tool budgets.

### Does this require LiteLLM Enterprise?

The per-tool preview does not require an Enterprise license. You need a proxy database and proxy, team or owning-organization admin access. Check release availability above before upgrading.

## Set your team's budget

Route your coding tools through LiteLLM and choose an overall team or member budget. Inspect tool spend, then add allowances for clients that need a cap. For help with LiteLLM AI Gateway across your organization, [talk to the LiteLLM team](https://www.litellm.ai/contact).

## Recommended reading

- [Per AI tool limits setup guide](/docs/proxy/ai_tool_budgets)
- [Team budgets](/docs/proxy/team_budgets)
- [Budget resets and timezones](/docs/proxy/budget_reset_and_tz)
