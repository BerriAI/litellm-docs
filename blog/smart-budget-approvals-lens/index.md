---
slug: smart-budget-approvals-lens
title: "A preview of Smart Budgets on LiteLLM AI Gateway"
date: 2026-12-08T09:00:00-08:00
authors: [ishaan]
description: "Preview how admins can review budget increase requests alongside spend and usage in LiteLLM AI Gateway."
tags: [lens, spend-management, ai-gateway, teams, finops]
hide_table_of_contents: true
custom_hero: true
image: /img/smart-budget-approvals/hero.png
---

import {PostByline} from '@theme/BlogPostPage';
import {SmartApprovalsHero, ProductScreenshot, InboundSlackRequests} from './diagrams';

<SmartApprovalsHero />
<PostByline horizontal />

# A preview of Smart Budgets on LiteLLM AI Gateway

Smart Budgets is designed to give Gateway admins one place to review budget increase requests, see why someone needs a higher cap, and compare their spend and usage before deciding what to do. This preview shows how LiteLLM Lens could add context to that review.

:::note Release availability
[Budget caps](/docs/proxy/users#set-budgets) and [spend tracking](/docs/proxy/cost_tracking) are available now. Smart Budgets is planned for an upcoming LiteLLM release. The screens in this post are mockups with sample data.
:::

{/* truncate */}

## What happens when someone reaches a cap

When the Gateway refuses a request because a configured budget cap has been reached, it returns a `budget_exceeded` error with HTTP status `422` by default. Set `litellm_settings.budget_exceeded_status_code` to `429` to use that status instead.

If developers ask for increases in Slack, admins may have to find the relevant spend and usage separately before they can assess a request.

<InboundSlackRequests />

## A single place to review requests

The Gateway mockup shows **Budget Requests** under **Access Control**, with tabs for **Users**, **Teams**, **Organizations**, and **Virtual Keys**. The queue groups requests by what the budget applies to, and admins can sort the sample requests by **Budget Request**, **Cost / PR**, or **Requested**.

<ProductScreenshot
  src="/img/smart-budget-approvals/gateway-budget-requests.png"
  alt="Mockup of the Gateway Budget Requests queue with Users, Teams, Organizations, and Virtual Keys tabs"
>
  Mockup with sample requests. Cost per PR and AI utilization values in the queue are illustrative.
</ProductScreenshot>

The review mockup shows the requested cap and the requester's justification next to a usage profile, a cost-per-PR comparison, and estimates of avoidable spend. The screen illustrates options to approve, deny, or assign an Autorouter. Those controls do not change budgets or routing in the preview.

<ProductScreenshot
  src="/img/smart-budget-approvals/smart-budget-review.png"
  alt="Mockup of Alex Rivera's request review with utilization, cost per PR, usage profile, and estimates of avoidable spend"
>
  Mockup with sample data. The routing and savings shown here are illustrative.
</ProductScreenshot>

## Two example decisions from the same $500 cap

Maya Lin and Alex Rivera are both close to a $500 monthly cap in this example. They ask for the same increase, but their usage gives the reviewer different reasons to consider it.

| Engineer | Monthly Spend | AI Utilization | Cost / PR | Estimated Avoidable Spend | Example Decision |
| --- | --- | --- | --- | --- | --- |
| **Maya Lin** (Core Platform) | $485 / $500 | **5 / 5** (19 PRs) | **$25.50** (34% below median) | $28 (6%) | **Approve $750 limit** |
| **Alex Rivera** (Checkout) | $472 / $500 | **2 / 5** (4 PRs) | **$118.00** (3.1x median) | $246 (52%) | **Review routing before raising the limit** |

An admin could approve Maya's request after reviewing her justification. For Alex, the example shows a higher share of spend on routine research, so the admin could look at routing first. Cost per merged PR is one clue: it does not capture incident response, research, or other work that does not end in a PR.

For now, use the Gateway's spend reports alongside the request before deciding whether to change the cap.
