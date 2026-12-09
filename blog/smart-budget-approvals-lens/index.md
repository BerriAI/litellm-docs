---
slug: smart-budget-approvals-lens
title: "Introducing Smart Budgets on LiteLLM AI Gateway: Out-of-the-Box ROI Insights for $1M+/Month AI Spend"
date: 2026-12-08T09:00:00-08:00
authors: [ishaan]
description: "Introducing Smart Budgets on LiteLLM AI Gateway. Manage $1M+/month in AI spend with out-of-the-box Lens insights on who should get more budget and how productive they are."
tags: [lens, spend-management, ai-gateway, teams, finops]
hide_table_of_contents: true
custom_hero: true
image: /img/smart-budget-approvals/hero.png
---

import {PostByline} from '@theme/BlogPostPage';
import {SmartApprovalsHero, ProductScreenshot, InboundSlackRequests} from './diagrams';

<SmartApprovalsHero />
<PostByline horizontal />

*Last Updated: December 2026*

Enterprise engineering organizations are now managing upwards of **$1 million per month** in AI spend across Claude Code, Cursor, internal agents, and production APIs, and those budgets keep climbing. Hard dollar caps stop runaway bills, yet every week leaders get flooded with budget-increase pings in Slack with no way to tell who should get more budget or how productive that spend actually is.

Today we are introducing **Smart Budgets on LiteLLM AI Gateway**. Smart Budgets pair Gateway-enforced budget requests (`Approve`, `Deny`, `Assign Autorouter`) with out-of-the-box productivity intelligence from **LiteLLM Lens**, so you see immediately what someone's spend looks like and the exact action LiteLLM recommends.

:::note Release availability
Budget caps and spend tracking are available today in LiteLLM. Smart Budgets (`Access Control -> Budget Requests`) and the Lens Spend Insights API target the upcoming [LiteLLM 1.114.0 release](https://github.com/BerriAI/litellm/releases).
:::

{/* truncate */}

## Before: information overload and blind budget approvals

At $1M+/month in AI spend across 200 or 1,000 developers, raw proxy logs cannot answer a basic executive question: "What is this spend buying us?" A single active coding-agent user generates roughly 1 GB of raw prompts and tool outputs every three days, and budget requests arrive as unstructured Slack pings with zero behavioral context.

<InboundSlackRequests />

Without productivity context tied to your AI Gateway, managers are stuck between rubber-stamping unchecked spend or blocking high-output engineers mid-sprint.

## After: out-of-the-box insights and a recommended fix

When a developer hits their monthly cap in Claude Code or via API, LiteLLM returns an actionable HTTP `429 (budget_exceeded)` link to submit a budget increase request. That request lands in **AI Gateway -> Access Control -> Budget Requests**, separated into clean **Users**, **Teams**, **Organizations**, and **Virtual Keys** tabs with sortable **Budget Request**, **Cost / PR**, and **Requested** columns.

<ProductScreenshot
  src="/img/smart-budget-approvals/gateway-budget-requests.png"
  alt="LiteLLM AI Gateway Budget Requests queue under Access Control with separate Users, Teams, Organizations, and Virtual Keys tabs"
>
  Demo data. AI Gateway -> Access Control -> Budget Requests: separate entity tabs, sortable columns, and live AI Utilization and Cost per PR powered by LiteLLM Lens.
</ProductScreenshot>

Click **Review ->** on any request and you hit the magic moment immediately: what this person's spend actually looks like, how their Cost per PR compares against the rest of your engineering base, what they use AI for, and the exact action LiteLLM recommends.

<ProductScreenshot
  src="/img/smart-budget-approvals/smart-budget-review.png"
  alt="Smart Budget review showing AI Utilization Score, Cost per PR vs Engineering Base, Usage Profile, Avoidable Spend Drivers, and recommended action"
>
  Demo data. Clicking Review surfaces AI Utilization (2/5), Cost per PR ($118 vs. $38.40 org median), Usage Profile, Avoidable Spend Drivers ($246 / 52%), the $52.40 5:04 PM Opus spike, and one-click Gateway actions (Assign Autorouter, Approve, or Deny).
</ProductScreenshot>

## Two real decisions from the same $500 cap

Raw monthly spend totals hide massive efficiency gaps. Both Maya Lin ($485 spent) and Alex Rivera ($472 spent) are sitting at the same $500 cap, yet their Smart Budget insights point to opposite actions.

| Engineer | Monthly Spend | AI Utilization | Cost / PR | Avoidable Waste | Recommended Action |
| --- | --- | --- | --- | --- | --- |
| **Maya Lin** (Core Platform) | $485 / $500 | **5 / 5** (19 PRs) | **$25.50** (34% below median) | $28 (6%) | **Approve $750 limit** |
| **Alex Rivera** (Checkout) | $472 / $500 | **2 / 5** (4 PRs) | **$118.00** (3.1x median) | $246 (52%) | **Assign Autorouter** |

For **Maya Lin**, approving the $750 cap takes seconds: she ships 19 merged PRs at $25.50/PR (lowest in the org) with 84% cache hit rate and only 6% avoidable waste. For **Alex Rivera**, LiteLLM spots $246 (52%) in avoidable waste from running Opus on routine research and grep loops, so one click on **Assign Autorouter** routes routine turns to Sonnet before raising the cap. If LiteLLM Lens is not connected yet, Gateway actions (`Approve` and `Deny`) still work out of the box while a dashed **Demo Data** preview shows what connecting Lens unlocks.

## How developers request an increase from Claude Code or API

When a virtual key, user, or team hits `max_budget`, the AI Gateway returns both the UI link and CLI command directly in the `429 (budget_exceeded)` response:

```text
Error 429 (budget_exceeded): Monthly budget cap reached ($500.00 / $500.00)
for key-checkout-alex (team: Checkout & Payments).

Request a budget increase (attaches Lens usage insights for your manager):
  UI:  https://gateway.company.com/budget-approvals?view=submit
  CLI: curl -X POST https://gateway.company.com/v1/management/budget_increase_requests \
       -H "Authorization: Bearer $LITELLM_API_KEY" \
       -d '{"scope": "user", "requested_max_budget": 750, "justification": "Unblock OAuth failover tests"}'
```

## Key Takeaways

Smart Budgets turn $1M+/month AI spend management from guesswork into a 20-second ROI decision. LiteLLM AI Gateway owns budget caps, request routing, and enforcement (`Approve`, `Deny`, `Assign Autorouter`), while LiteLLM Lens provides read-only behavioral intelligence (`GET /lens/company/spend-insights`) covering AI Utilization Score, Cost per PR vs. your org median, Usage Profile, and Avoidable Waste.

---

### Frequently Asked Questions

### How does LiteLLM Lens compute Spend Insights without storing gigabytes of raw logs?

Lens summarizes sessions into compact behavioral signals (task type, model split, cache hit rate, difficulty rating, and avoidable waste opportunities) and serves them to the AI Gateway through the read-only `GET /lens/company/spend-insights` endpoint.

### Does Smart Budgets work if we have not connected LiteLLM Lens yet?

Yes. The AI Gateway auto-detects whether Lens is connected. Without Lens, admins still review justifications, current spend, and approve or deny requests in `Access Control -> Budget Requests`, while a clearly bordered **Demo Data** preview illustrates the Spend Insights available when Lens is enabled.

### Can an admin override the recommended action?

Yes. Every request exposes **Approve**, **Assign Autorouter**, and **Deny** directly in the AI Gateway, so managers can always unblock an urgent deadline even when LiteLLM recommends optimizing first.
