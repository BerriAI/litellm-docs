---
title: Team budgets
description: Cap everything a LiteLLM team spends across its keys, projects and members with max_budget, and see who can set it and how it fits under an organization.
---

# Team budgets

{/* keep-version-note */}

A team budget caps everything spent on requests scoped to the team, in USD. Proxy admins and admins of the team's organization set it, and team admins can change it when a proxy admin allows it.

## How it works

Every request scoped to the team counts toward it. That covers any key with the team's `team_id` whoever owns it, service account and [project](./project_management.md) keys included, and JWT or SSO sessions that act for the team. Once the team's spend goes over `max_budget`, every request scoped to the team fails until the budget resets or someone raises it.

The team budget sits below the [organization budget](./organization_budgets.md) and above the [team member](./team_member_budgets.md), project and [key](./key_budgets.md) budgets inside it. Each one is checked on its own, so a member or key with room left is still blocked once the team runs out. See [Budget precedence](./access_management/inheritance.md#budgets).

A team in an organization cannot get a `max_budget` above the organization's. A caller who is not a proxy admin cannot create a team outside an organization with a `max_budget` above their own personal `max_budget`.

Team admins change the cap only when `general_settings.team_admin_editable_team_fields` lists `max_budget`, and raise it only when the list also has `raise_max_budget`. They can never remove the cap or change `budget_duration`. See [Choosing what team admins can edit](./access_control.md#choosing-what-team-admins-can-edit).

## Set a budget {#add-budgets-to-teams}

```bash
curl -X POST "$LITELLM_BASE_URL/team/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_alias": "<team-alias>", "max_budget": 500, "budget_duration": "1mo"}'
```

In the Admin UI, select **Create Team** on the **Teams** page and fill in **Max Budget (USD)** and **Reset Budget**, or change them later with **Edit Settings** on the team's **Settings** tab.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `/team/new`, `/team/update` | Cap in USD on the team's combined spend. `null` removes it. |
| `budget_duration` | `/team/new`, `/team/update` | How often the team's spend resets, such as `1mo`. Without it the budget never resets. |
| `soft_budget` | `/team/new`, `/team/update` | Alert threshold below `max_budget` that never blocks. See [Soft budgets and budget alerts](./budget_alerts.md). |
| `team_member_budget` | `/team/new`, `/team/update` | Default cap for each member. See [Team member budgets](./team_member_budgets.md). |
| `team_info.spend`, `team_info.budget_reset_at` | `GET /team/info?team_id=<team_id>` response | Team spend in the current period and when it resets. |
| `litellm_remaining_team_budget_metric` | [Prometheus](./prometheus.md#team---budget) | Remaining budget per team, next to `litellm_team_max_budget_metric` and `litellm_team_budget_remaining_hours_metric`. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
