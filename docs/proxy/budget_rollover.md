---
title: Budget rollover
description: Carry overspend into the next budget period with budget_rollover, or carry unused budget forward as credit up to a ceiling with rollover_max_budget.
---

# Budget rollover

<SinceVersion v="1.100.0" />

By default a reset starts the next period at zero spend, so overspend is forgiven and unused budget is lost. `budget_rollover` carries overspend into the next period for every budget the reset job resets, and `rollover_max_budget` <SinceVersion v="1.112.0" /> carries unused budget forward as credit for internal users and team members.

## How it works

With `litellm_settings.budget_rollover: true`, spend above the cap at a reset stays on the budget as the next period's starting spend, so a $100 budget that ended its period at $110 starts the next one at $10. The cap is `max_budget` plus any credit, never a [temporary budget increase](./temporary_budget_increase.md). Spend ends a period above its cap when a request costs more than the room left, or when a key is [throttled](./budget_throttling.md) instead of blocked. When `config.yaml` does not set `budget_rollover`, a proxy admin can switch it on the **General** tab of **Router Settings** in the Admin UI, which stores it in the database.

`rollover_max_budget` is a ceiling on the base budget plus carried credit. At each reset the unused amount, which is `max_budget` plus the current credit minus the period's spend, becomes the new credit, kept between 0 and the ceiling minus `max_budget`. A user with `max_budget: 100` and `rollover_max_budget: 150` who spent $40 starts the next period with $150 available, because $60 went unused and $50 of it fits under the ceiling. A period that ends over its cap leaves no credit.

The ceiling must be above `max_budget`, `max_budget` must be above 0, and the budget needs a `budget_duration`, or the change returns 400. `"rollover_max_budget": null` turns credit off and drops any credit already earned. `/user/info` returns `rollover_credit` and `effective_max_budget`, which is `max_budget` plus the credit, and `/team/info` returns both for each entry in `team_memberships`.

```bash
curl -X POST "$LITELLM_BASE_URL/user/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<user-id>", "max_budget": 100, "budget_duration": "1mo", "rollover_max_budget": 150}'
```

## Supported scopes

| Setting | Where it is set | Scopes it covers |
| --- | --- | --- |
| `budget_rollover` | `litellm_settings`, or **Router Settings** in the Admin UI | The whole proxy, organizations, teams, team members, projects, keys, internal users, customers created with `/customer/new`, [Customer Management](./customers.md) budgets, tags and model access groups, plus the `budget_limits` windows of keys, teams and internal users |
| `rollover_max_budget` | `/user/new`, `/user/update` or `/user/bulk_update`, or **Rollover Cap (USD)** in the user's edit form | Internal users |
| `team_member_rollover_max_budget` | `/team/new` or `/team/update`, or **Member Rollover Cap (USD)** in the team's member defaults | Team members |

Neither setting covers [per-model budgets](./per_model_budgets.md), AI tool limits, `tag_budget_config` or agent sessions.

## Limits

A user's credit raises the cap of their [personal budget](./internal_user_budgets.md), so it applies only where that budget does, and it does not raise the user's `budget_limits` windows. Team admins can change `team_member_rollover_max_budget` only when a proxy admin lists it in `team_admin_editable_team_fields`, as described in [Choosing what team admins can edit](./access_control.md#choosing-what-team-admins-can-edit).

LiteLLM keeps a `budget_limits` window's carried overspend only in its spend counter, which lives in Redis or in each worker's memory, so losing that counter during the period drops it.

A budget without a `budget_duration` never resets, so neither setting changes it.
