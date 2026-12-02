---
slug: ai-tool-budgets
title: "One Budget Across Your AI Tools with LiteLLM"
date: 2026-12-01T09:00:00-08:00
authors: [ishaan]
description: "Share one budget across Claude Code, GitHub Copilot and Antigravity with LiteLLM AI Gateway. Track usage and set optional tool limits."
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

Your engineers use Claude Code, GitHub Copilot and Antigravity. You need one budget for their combined AI spend and a way to see each tool's share.

Route their model requests through LiteLLM AI Gateway and set a team or member budget. In **Per AI tool limits**, you can inspect consumption by client and add tool-specific caps within that overall allowance.

:::note Release availability
You can use one overall team or member budget in LiteLLM. The new per-tool view and optional caps target the upcoming [LiteLLM 1.113.0 release](https://github.com/BerriAI/litellm/releases). Follow the [setup guide](/docs/proxy/ai_tool_budgets) for configuration.
:::

{/* truncate */}

## For platform admins who support several coding tools

Your engineers can choose different clients while you manage their gateway spend under one team budget. Give a member an overall allowance to cap that person's combined usage across tools.

An AI tool here means a client application. LiteLLM identifies it from the request's `User-Agent` header. The catalog includes Claude Desktop, Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI, plus recorded custom client products.

## Set one budget in your AI Gateway

Open your team and set an [overall team budget](/docs/proxy/team_budgets). Requests that you bill to that team count toward the same cap, including requests from other clients. Leave individual tool caps unset to use the overall allowance.

In the demo, the team has a $500 budget and has spent $120 through Claude Code, $90 through GitHub Copilot and $56 through Antigravity. The team has used $266, or 53.2% of its budget, and has $234 remaining.

<ProductScreenshot src="/img/ai-tool-budgets/shared-budget-xnapper.png" alt="LiteLLM Budget Status shows $266 of $500 across Claude Code, GitHub Copilot and Antigravity, with individual tool caps unset">
Demo data. The team tracks spend from three coding tools against one $500 budget.
</ProductScreenshot>

## Add optional tool allowances

Set a shared team tool limit when you want to cap one client's usage. For example, set a $200 Claude Code cap within the $500 team budget. Requests must pass both checks. Claude Code requests from a team key with no member attribution count toward the shared tool cap.

Use **Default per member (USD)** to give each member an allowance for that tool. Set a **Member override** when someone needs a different amount. The override replaces that member's tool default; overall member and team budgets remain in effect.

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
Separate setup demo. Set a shared tool cap or a default allowance per member after you inspect the client's spend.
</ProductScreenshot>

If a tool has no recorded spend or limit, expand **Tools with no spend or limit** and choose **Set limit**. You can configure a known client before it records spend.

<ProductScreenshot src="/img/ai-tool-budgets/catalog-xnapper.png" alt="Available AI tools including Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI">
Choose a client from the tool list. LiteLLM tracks valid custom client products after it records their usage.
</ProductScreenshot>

Choose a daily, weekly or monthly **Reset period**, or leave it at **Never** for cumulative spend. Periodic tracking starts when you configure it; earlier charges do not count toward that period. The tool row shows the next reset date.

A team tool's reset period applies to the shared tool cap. Set a member's tool reset period on that member's entry; the default dollar allowance does not copy the team's reset period. Tool budgets and the overall team budget have their own reset periods.

### Adjust a member's tool allowance

Open **Members** and select the member's **AI tools** cell, or use the row's edit action. **Edit Member** contains **Per AI tool limits** below the overall member budget.

Set an override for the tool that needs a different allowance. Clear the override and save to restore the team default. A limit of `0` blocks requests for that tool.

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Member tool spend showing Cursor at its limit and Claude Code near its limit">
Separate member example. This member has spent $50 of their $50 Cursor allowance and $42 of their $50 Claude Code allowance. Overall member and team budgets apply to both clients.
</ProductScreenshot>

### Review consumption before changing a budget

Scan the **AI tools** column on Members for logos, spend and status dots. Open the cell for the breakdown. Tool rows show **Near limit** at 80% and **At limit** at 100% or more.

Choose **View usage** on a row to review requests, tokens and spend for that tool's team and member scope. The tool budget view shows spend counted toward the limit; in Usage, you choose the date range.

## Understand which limit blocks a request

LiteLLM checks recorded spend before admitting a request. At a tool's limit, LiteLLM rejects new requests for that tool and scope with a budget-exceeded error. In the member example above, the next Cursor request fails its tool budget check. Claude Code requests can continue if they pass the other applicable checks.

At the overall team cap, LiteLLM rejects new requests billed to that team across tools. A client with unused tool allowance must pass the overall budget check.

An in-flight request can take spend past a cap. Concurrent work and spend-update timing affect what you see, and the dashboard can lag the enforcement counters while LiteLLM flushes spend updates.

Clients supply their own `User-Agent`, so a client can spoof its tool label. Use tool-specific limits for clients you manage. Keep authentication, team permissions and overall budgets in place.

If you configure LiteLLM's [budget alerts](/docs/proxy/alerting), LiteLLM can send near-limit and crossed-limit alerts per tool, scope and period.

## Key takeaways

- Set one team or member budget for combined spend across tools that route requests through LiteLLM.
- Inspect consumption by client and add tool caps where you need them.
- Review scoped Usage before you change a cap, and configure reset periods for each scope.

## FAQ

### Can Claude Code, GitHub Copilot and Antigravity share one budget?

Route their requests through LiteLLM and bill them to the same team or member budget. That overall budget limits their combined gateway spend. Add a per-tool cap when you need to limit one client within the overall allowance.

### Does a Cursor limit stop Claude Code too?

A Cursor-specific limit blocks Cursor requests in that scope. Claude Code requests must pass their own tool checks and the overall member and team budget checks. At the overall cap, LiteLLM blocks requests across tools in that scope.

### Do tool limits reset?

Choose daily, weekly or monthly periods, or cumulative spend with **Never**. Set reset periods for tool and team budgets. The [budget reset guide](/docs/proxy/budget_reset_and_tz) covers reset times and timezones, and the [tool setup guide](/docs/proxy/ai_tool_budgets) covers the admin API.

### Does this require LiteLLM Enterprise?

The per-tool controls do not require an Enterprise license. You need a proxy database and proxy, team or owning-organization admin access. Check release availability above before upgrading.

## Set your team's budget

Route your coding tools through LiteLLM and choose an overall team or member budget. Inspect consumption by tool, then add caps for clients that need them. For help with LiteLLM AI Gateway across your organization, [talk to the LiteLLM team](https://www.litellm.ai/contact).

## Recommended reading

- [Per AI tool limits setup guide](/docs/proxy/ai_tool_budgets)
- [Team budgets](/docs/proxy/team_budgets)
- [Budget resets and timezones](/docs/proxy/budget_reset_and_tz)
