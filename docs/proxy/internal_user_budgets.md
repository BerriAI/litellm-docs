---
title: Internal user budgets
description: Cap what one LiteLLM internal user spends on their personal keys with max_budget, and see when that personal cap also applies to their team keys.
---

# Internal user budgets

{/* keep-version-note */}

An internal user budget is one user's personal cap in USD, set with `max_budget` on the user. It covers the user's personal keys and is skipped on team-scoped requests unless `general_settings.apply_user_budget_to_team_keys: true`, although those requests still add to the user's spend, as [Budget precedence](./access_management/inheritance.md#budgets) explains. New internal users can get a default personal budget from `litellm_settings.max_internal_user_budget`, which [Default budgets](./default_budgets.md) describes.

## How it works

A request counts toward the user when it uses a key they own, such as one created with `/key/generate` and their `user_id`, or a JWT or SSO session that acts as them. Once the user's spend reaches `max_budget`, requests on their personal keys and sessions fail until the budget resets or someone raises it. Inside a team, a [team member budget](./team_member_budgets.md) caps the user instead.

Only a proxy admin can change an existing user's budget. `/user/update` is a proxy-admin route, so an internal user who calls it gets a 401. A change takes effect at once on the proxy instance that handles it, and Redis broadcasts it to the other instances. Without Redis, the other instances keep enforcing the old value until their cached copy of the user expires, 60 seconds by default.

## Set a budget

```bash
curl -X POST "$LITELLM_BASE_URL/user/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<user-id>", "max_budget": 10, "budget_duration": "1mo"}'
```

In the Admin UI, open the user from the **Internal Users** page and use **Edit Settings** on the **Details** tab to set **Max Budget (USD)** and **Reset Budget**, or select **Unlimited Budget** to remove the cap.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `/user/new`, `/user/update` | Personal cap in USD. `null` removes it. |
| `budget_duration` | `/user/new`, `/user/update` | How often the user's spend resets, such as `1mo`. Without it the budget never resets. |
| `user_info.spend`, `user_info.budget_reset_at` | `GET /user/info?user_id=<user-id>` response | The user's spend in the current period, team-scoped requests included, and when it resets. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
