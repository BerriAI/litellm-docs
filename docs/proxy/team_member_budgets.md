---
title: Team member budgets
description: Cap what each user spends inside one LiteLLM team with a team default, team_member_budget, and per-member overrides set with max_budget_in_team.
---

# Team member budgets

{/* keep-version-note */}

A team member budget caps what one user spends on requests scoped to one team, in USD. Proxy admins, the team's admins and admins of the team's organization set it.

## How it works

A member's spend in a team counts the team's keys they own and the JWT or SSO sessions where they act for the team. A user in two teams has a separate budget and separate spend in each. The [team budget](./team_budgets.md) still caps all members together, so a member under their own cap is blocked once the team runs out. See [Budget precedence](./access_management/inheritance.md#budgets).

`team_member_budget` on the team is the default for every member without their own budget. Those members share one budget row, so a change to the default reaches all of them, and their spend resets together on the default's `team_member_budget_duration` rather than on a separate date per member. A default created without `team_member_budget_duration` copies the team's own `budget_duration`. `max_budget_in_team` gives one member a budget of their own, which later changes to the default leave alone, and which resets on that member's `budget_duration`.

A team admin changes the default only when `general_settings.team_admin_editable_team_fields` lists `team_member_budget`, or `team_member_budget_duration` for its reset period. Per-member budgets need no extra permission.

### Existing spend counts against a budget added later {#existing-spend-counts-against-a-budget-added-later}

LiteLLM tracks spend for every member, including members with no budget. A member with no budget has no reset period, so that spend keeps growing. On the team's **Members** tab, **Current Period Spend (USD)** is the value checked against the budget and **Total Spend (USD)** never resets.

When you later set `team_member_budget` on the team, which links every member without a budget to it, or `max_budget_in_team` for one member, the spend already accrued counts against the new budget at once. A member who spent $500 with no budget is rejected on their next request after an admin sets a $100 budget. If the new budget has a reset period, the member is unblocked at the next reset. If it has none, they stay blocked until someone [resets their spend](#reset-a-team-members-spend).

## Set a budget

```bash
curl -X POST "$LITELLM_BASE_URL/team/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "<team_id>", "team_member_budget": 120, "team_member_budget_duration": "1mo"}'
```

### Set team member budgets in the Admin UI {#set-team-member-budgets-in-the-admin-ui}

Open the team from the **Teams** page, then set the default with **Edit Defaults** on the **Member Defaults** tab, or one member's budget with **Edit member** in their row on the **Members** tab.

### Update a team member's budget {#update-a-team-members-budget}

Send `max_budget_in_team` for one member to `/team/member_update` to give them their own budget, which applies from their next request. A member who was on the default keeps their current reset date, unless the same call sends `budget_duration`, which starts a new period. To put a member back on the default, call `POST /team/{team_id}/member/{user_id}/reset_budget` or select **Use team default** next to their budget on the **Members** tab. Their spend is kept. <SinceVersion v="1.104.0" />

### Reset a team member's spend {#reset-a-team-members-spend}

`POST /team/{team_id}/member/{user_id}/reset_spend` with `{"reset_to": 0}` sets the member's current period spend, the value checked against their budget, without changing the budget. Total spend and logs are kept, and `reset_to` cannot be above the member's current spend or budget. Proxy admins, team admins and org admins can call it. Only a proxy admin can reset their own spend, so a team admin or org admin who targets themselves gets a 403. In the Admin UI, select **Reset spend** in the member's row on the **Members** tab. Each call resets one member. <SinceVersion v="1.100.0" />

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `team_member_budget` | `/team/new`, `/team/update` | Default cap in USD for every member without their own budget. `null` removes the default. |
| `team_member_budget_duration` | `/team/new`, `/team/update` | Reset period of the default. `null` stops resets. |
| `max_budget_in_team` | `/team/member_add`, `/team/member_update` | Cap in USD for one member, replacing the default. |
| `budget_duration` | `/team/member_add`, `/team/member_update` | Reset period of one member's own budget. A budget that replaces the default on `/team/member_update` keeps the default's period. Otherwise a budget without `budget_duration` never resets. |
| `team_memberships` | `GET /team/info?team_id=<team_id>` response | Per member, `spend` in the current period, `total_spend`, the budget in `litellm_budget_table`, and `budget_source`, which is `team_default`, `custom` or `none`. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
