---
title: Internal user budgets
description: Cap what one LiteLLM internal user spends on their personal keys with max_budget, apply that cap to their team keys too, or keep team spend out of it.
---

# Internal user budgets

{/* keep-version-note */}

An internal user budget is one user's personal cap in USD, set with `max_budget` on the user. It covers the user's personal keys and is skipped on team-scoped requests unless `general_settings.apply_user_budget_to_team_keys: true`, although by default those requests still add to the user's spend, as [Budget precedence](./access_management/inheritance.md#budgets) explains. To keep them out of it, see [Keep team spend out of personal spend](#exclude-team-spend-from-user-spend). New internal users can get a default personal budget from `litellm_settings.max_internal_user_budget`, which [Default budgets](./default_budgets.md) describes.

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

## Keep team spend out of personal spend {#exclude-team-spend-from-user-spend}

<SinceVersion v="1.117.0" />

By default a team-scoped request adds to the user's spend even when the personal `max_budget` does not check it, so heavy team usage can use up the budget the user's personal keys rely on. Turn on `exclude_team_spend_from_user_spend` to keep team requests out of the user's spend, their `max_budget` and their [budget windows](./budget_windows.md).

```yaml
general_settings:
  exclude_team_spend_from_user_spend: true
```

A proxy admin can also turn it on from the **General** tab of **Settings > Router Settings** in the Admin UI. When `config.yaml` sets it, the config file wins and the Admin UI cannot change it.

With the setting on, a request counts as team spend when its key belongs to a team or a JWT's team claim names one. A `lite login` session tied to a team counts too, including one that got the user's first team because none was picked. Team spend still adds to the key, the team, the team member and the organization, and spend logs and the user's daily activity still show it. The `litellm_remaining_user_budget_metric` Prometheus gauge leaves it out.

Requests with no team still add to the user's spend. So do Admin UI session requests, which run under the `litellm-dashboard` team, and MCP calls whose team comes only from the trusted `x-litellm-team-id` header of [team attribution on passthrough servers](../mcp_oauth_passthrough.md#team-attribution-on-passthrough-servers). [Per-model budgets](./per_model_budgets.md) on the user are unchanged.

The setting works on its own or together with `apply_user_budget_to_team_keys`. With both on, the personal `max_budget` still checks team keys and team sessions, but only against personal spend, so team requests keep working until the user's own personal requests use up the budget.

Turning the setting on does not move spend that is already recorded, so a user who is already over budget stays blocked until the budget resets or an admin raises it. Budget windows that LiteLLM rebuilds from spend logs follow the current value, so a window rebuilt after you turn it on also leaves out team requests made before the change.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `/user/new`, `/user/update` | Personal cap in USD. `null` removes it. |
| `budget_duration` | `/user/new`, `/user/update` | How often the user's spend resets, such as `1mo`. Without it the budget never resets. |
| `user_info.spend`, `user_info.budget_reset_at` | `GET /user/info?user_id=<user-id>` response | The user's spend in the current period, and when it resets. Team-scoped requests are included unless [`exclude_team_spend_from_user_spend`](#exclude-team-spend-from-user-spend) is on. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
