---
title: Organization budgets
description: Cap the combined spend of every team, project and key in a LiteLLM organization, and see how team budgets inside it are checked against that cap.
---

# Organization budgets

{/* keep-version-note */}

<EnterpriseFeature feature="An organization budget" />

An organization budget caps what every team, project and key in the organization spends together, in USD. Only a proxy admin can create an organization or change its budget.

## How it works

A request counts toward an organization when its key carries the organization's `organization_id`, or when the key's team belongs to the organization. A team key without an `organization_id` of its own still counts, and so do keys in the team's projects.

### At request time

LiteLLM checks the organization's spend on every request, on top of the budgets of the team, team member, project and key below it. Once that spend reaches `max_budget`, requests from every team and key in the organization fail, even from a team with budget left. See [Budget precedence](./access_management/inheritance.md#budgets).

### When a team is created or changed

The organization's `max_budget` also bounds each team's own `max_budget`. `/team/new` and `/team/update` reject a higher team value with a 400, `Team max_budget (...) exceeds organization's max_budget (...)`, and moving a team with a higher `max_budget` into the organization fails with a 403. This check compares one team at a time. LiteLLM never compares the sum of the teams' budgets with the organization's, so several teams can each get the organization's full amount, and lowering the organization's budget later leaves higher team budgets in place. The request-time check is what caps their combined spend.

### Per-member allowances

`/organization/member_update` accepts `max_budget_in_organization`, stores it on the membership, and LiteLLM tracks each member's spend in the organization. No request is ever rejected against it. `/organization/member_add` accepts the field but does not store it. To cap one person, use a [team member budget](./team_member_budgets.md).

## Set a budget

```bash
curl -X POST "$LITELLM_BASE_URL/organization/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"organization_alias": "<org-alias>", "max_budget": 1000, "budget_duration": "1mo"}'
```

In the Admin UI, select **+ Create New Organization** on the **Organizations** page and fill in **Max Budget (USD)** and **Reset Budget**, or change them later with **Edit Settings** on the organization's **Settings** tab.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `/organization/new`, `/organization/update` | Cap in USD on the organization's combined spend. Without it, only the budgets of its teams and keys apply. |
| `budget_duration` | `/organization/new`, `/organization/update` | How often the organization's spend resets, such as `1mo`. Without it the budget never resets. |
| `budget_id` | `/organization/new`, or `/organization/update` <SinceVersion v="1.114.0-rc.1" /> | Takes the limits from a [shared budget](./shared_budgets.md) row instead. |
| `spend`, `litellm_budget_table` | `GET /organization/info?organization_id=<organization_id>` response | Current spend, and the cap and reset date in force. Proxy admins, proxy admin viewers and the organization's admins can read it. |
| `max_budget_in_organization` | `/organization/member_update` | A per-member amount that is stored and tracked but never enforced. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
