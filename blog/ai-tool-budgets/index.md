---
slug: ai-tool-budgets
title: "Per AI Tool Limits in LiteLLM"
date: 2026-12-01T09:00:00-08:00
authors: [ishaan]
description: "Set separate budgets for Claude Code, Cursor, Codex and other clients in LiteLLM AI Gateway. Control team spend and member overrides."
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

One coding tool can consume a member's entire AI budget. Cutting off that member then stops their other tools, too. A platform admin needs a way to limit Cursor spend while keeping Claude Code or Codex available.

**Per AI tool limits** in LiteLLM AI Gateway let you set shared team caps, member defaults and individual overrides for each client. You can inspect spend and open Usage from the same tool row.

:::note Release availability
This post previews [PR #55520](https://github.com/BerriAI/litellm/pull/55520) and the [setup guide in PR #3369](https://github.com/BerriAI/litellm-docs/pull/3369). Both changes remain under review. No published release includes this feature yet.
:::

{/* truncate */}

## Who is this for?

AI platform admins who provide coding tools through LiteLLM. Your engineers might use Claude Code, Cursor, GitHub Copilot and Codex against the same gateway.

An AI tool here means a client application. LiteLLM identifies it from the request's `User-Agent` header. The catalog includes Claude Desktop, Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI, plus recorded custom client products.

## Set limits at the right scope

Use a shared team limit to cap a tool's spend across the team. A team key with no member attribution also counts toward that shared limit.

Set a **Default per member (USD)** amount to give each member their own allowance for the tool. Set a **Member override** when someone needs a different amount. An override replaces that member's default; the shared team cap still applies.

| Control | Example | What it limits |
| --- | --- | --- |
| Shared team limit | $200 for Claude Code | Total Claude Code spend billed to the team |
| Default per member | $50 for Claude Code | Each member's Claude Code spend, unless they have an override |
| Member override | $75 for one engineer | That engineer's Claude Code spend on this team |

Both the shared cap and the effective member cap must allow a request. Other gateway budgets and permissions still apply.

## Configure tool budgets in your AI Gateway

### Start with the team's shared limit

Open **Teams**, select a team, and find **Per AI tool limits** inside **Overview → Budget Status**. If the section is empty, choose **Set limits**, then **Add limit**. Choose **Set limit** for a tool, or **Edit limit** for an existing entry. Enter the shared amount and optional default per-member amount, then save the row.

<ProductScreenshot src="/img/ai-tool-budgets/team-xnapper.png" alt="Per AI tool limits showing shared team spend and default member allowances for coding clients">
Demo data in the LiteLLM dashboard. The shared limit pools team spend; the default amount applies to each member without an override.
</ProductScreenshot>

If a tool has no recorded spend or limit, expand **Tools with no spend or limit** and choose **Set limit**. You can configure a known client before it records any spend.

<ProductScreenshot src="/img/ai-tool-budgets/catalog-xnapper.png" alt="Available AI tools expanded to show Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Antigravity and Gemini CLI">
Choose a coding client from the tool list. LiteLLM also tracks valid custom client products after it records their usage.
</ProductScreenshot>

Choose a daily, weekly or monthly **Reset period**, or leave it at **Never** for cumulative spend. Periodic tracking starts when you configure it; earlier charges are not backfilled into that period. The tool row shows its next reset date.

A team tool's reset period applies to the shared cap. Set a member's tool reset period on that member's entry; the default dollar allowance does not copy the team's reset period. Tool budget periods operate separately from the team's overall budget.

### Adjust a member's allowance

Open **Members** and select the member's **AI tools** cell, or use the row's edit action. **Edit Member** contains **Per AI tool limits** below the overall member budget.

Set an override for the tool that needs a different allowance. Clear the override and save to restore the team default. A limit of `0` blocks requests for that tool.

<ProductScreenshot src="/img/ai-tool-budgets/member-xnapper.png" alt="Member tool limits showing Cursor at its limit and Claude Code near its limit">
In this demo, Cursor has reached its allowance. Claude Code still has budget available, although it is near its limit. These amounts are examples.
</ProductScreenshot>

### Inspect spend before raising a limit

Scan the **AI tools** column on Members for logos, spend and status dots. Open the cell for the full breakdown. Tool rows show **Near limit** at 80% and **At limit** at 100% or more.

Choose **View usage** on a row to open Usage with that tool's team and member scope. Review spend, requests and tokens over your selected dates. The tool budget view shows spend counted toward the limit; Usage shows the date range you choose.

## What happens at the limit?

LiteLLM checks recorded spend before admitting a request. Once spend reaches the tool's limit, it rejects new requests for that tool and scope with a budget-exceeded error. In the hero's example, a member has used $50 of their $50 Cursor allowance. Their next Cursor request fails the budget check; Claude Code can continue if their other applicable limits allow them.

An in-flight request can take spend past the cap. Concurrent work and spend-update timing also affect what you see. The dashboard can lag the latest enforcement counters while updates flush.

Clients supply their own `User-Agent`, so a client can spoof its tool label. Use these limits for coding clients you manage. Keep authentication, team permissions and overall budgets in place.

If you configure LiteLLM's [budget alerts](/docs/proxy/alerting), the feature can send near-limit and crossed-limit alerts per tool, scope and period. Configure that alerting path before relying on notifications.

## Key takeaways

- Set separate limits for coding clients that send requests through LiteLLM AI Gateway.
- Use shared team caps, member defaults and individual overrides together.
- Inspect scoped Usage before changing an allowance, and choose reset periods for each scope.

## FAQ

### Does a Cursor limit stop Claude Code too?

A Cursor-specific limit blocks Cursor requests in that scope. Claude Code has its own tool limit, and its requests must pass the other gateway checks, including overall member and team budgets.

### Do the limits reset?

You can choose daily, weekly or monthly periods, or cumulative spend with **Never**. The default reset boundaries use UTC midnight, Monday for a weekly period, and the first day of the month for a monthly period. Your configured global reset time and timezone can change those boundaries.

### Can I manage these limits through the API?

Authorized admins can read and update team and member tool budgets through GET and PUT endpoints. The [setup guide preview](https://github.com/BerriAI/litellm-docs/blob/008833d5329018ccaa03129a945aa3669614f428/docs/proxy/ai_tool_budgets.md) covers the request fields and clearing limits.

### Does this require LiteLLM Enterprise?

The preview does not require an Enterprise license. You need a proxy database and proxy, team or owning-organization admin access. Check release availability above before upgrading.

## Start with the tools your team uses

Review one team's client spend, set a shared cap and member defaults, then adjust the members who need a different allowance. For help operating LiteLLM AI Gateway across your organization, [talk to the LiteLLM team](https://www.litellm.ai/contact).

## Recommended reading

- [Per AI tool limits setup guide preview](https://github.com/BerriAI/litellm-docs/blob/008833d5329018ccaa03129a945aa3669614f428/docs/proxy/ai_tool_budgets.md)
- [Team budgets](/docs/proxy/team_budgets)
- [Budget resets and timezones](/docs/proxy/budget_reset_and_tz)
