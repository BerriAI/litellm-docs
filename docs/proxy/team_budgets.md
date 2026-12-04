---
title: Team budgets
description: Cap everything a team spends across its keys, projects and members. Proxy admins and org admins set it, and team admins can when a proxy admin allows.
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Team budgets

{/* keep-version-note */}

A team budget caps everything spent on requests scoped to the team, in USD. That covers every key with the team's `team_id`, whoever owns it, including service account keys and keys in the team's [projects](./project_management.md), plus SSO and JWT sessions that act for the team. When the team belongs to an organization, the same spend also counts toward the [organization budget](./organization_budgets.md), even when a key sets no organization of its own.

The team budget sits below the organization and above the [team member](./team_member_budgets.md), project and [virtual key](./key_budgets.md) budgets inside it. LiteLLM checks every budget a request falls under and rejects the request when any one of them is over its cap, so a member or key with room left is still blocked once the team runs out. [Budget precedence](./access_management/inheritance.md#budgets) lists which caps apply to each kind of request.

## How it works

```mermaid
flowchart LR
  accTitle: Spend that counts toward a team budget
  accDescr: Spend from team keys, from keys in the team's projects, and from SSO or JWT sessions acting for the team all counts toward the team budget. Keys in a project count toward the project budget as well. When the team belongs to an organization, the same spend also counts toward the organization budget.
  KEYS["Team keys"] --> TEAM["Team budget<br/>max_budget"]
  PROJ["Keys in a<br/>team project"] --> PB["Project budget"] --> TEAM
  SES["SSO and JWT sessions<br/>acting for the team"] --> TEAM
  TEAM --> ORG["Organization budget<br/>if the team has one"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM records the cost of each response against the team and compares the team's spend with `max_budget` when the next request arrives. Once spend is over the cap, every request scoped to the team fails until the budget resets or someone raises it. `budget_duration` sets how often spend goes back to zero, and a team without one never resets.

## When to use it

Give each department, product or environment its own allowance, so one group's traffic cannot use up spend meant for another. A team budget is the shared pool, so pair it with [team member budgets](./team_member_budgets.md) when one person should not be able to spend the whole pool, and with [project budgets](./project_management.md) to split it between applications.

For a cap on one model inside the team, use a [per-model budget](./per_model_budgets.md#team). For one coding tool such as Claude Code or Cursor, use [AI tool budgets](./ai_tool_budgets.md). For an allowance several teams share, use an [organization budget](./organization_budgets.md).

## Set a budget {#add-budgets-to-teams}

Set `max_budget` (USD) and `budget_duration` (how often spend resets) when you create the team, or later with `/team/update`. Without `budget_duration` the budget never resets. Durations take seconds (`"30s"`), minutes (`"30m"`), hours (`"1h"`), days (`"30d"`), weeks (`"1w"`), or months (`"1mo"`), and [Budget reset times and timezones](./budget_reset_and_tz.md) covers when a reset happens.

<Tabs>
<TabItem value="api" label="API">

```shell
curl -X POST 'http://0.0.0.0:4000/team/new' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{
            "team_alias": "QA Prod Bot",
            "max_budget": 0.000000001,
            "budget_duration": "1d"
        }'
```

Response

```json
{
 "team_alias": "QA Prod Bot",
 "team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a",
 "max_budget": 1e-09,
 "budget_duration": "1d",
 "budget_reset_at": "2030-06-14T22:48:36.594000Z"
}
```

[**See the API reference**](https://docs.litellm.ai/api-reference/#tag/team~20management/new_team_team_new_post)

</TabItem>
<TabItem value="ui" label="Admin UI">

On the **Teams** page, click **Create Team** and fill in **Max Budget (USD)** and **Reset Budget**.

<Image img={require('../../img/create_team_gif_good.gif')} />

</TabItem>
</Tabs>

Create a key for the team so its requests draw on the team budget:

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a"}'
```

Once the team's spend goes over `max_budget`, requests made with any of its keys fail with a `budget_exceeded` error. The status is `422` by default, and [Budget exceeded errors](./budget_exceeded_errors.md#change-the-status-code) shows how to return `429` instead.

```json
{
 "error": {
   "message": "Budget has been exceeded! Team=de35b29e-6ca8-4f47-b804-2b79d07aa99a Current cost: 3.5e-06, Max budget: 1e-09",
   "type": "budget_exceeded",
   "param": null,
   "code": "422"
 }
}
```

A team in an organization cannot get a `max_budget` above the organization's, and anyone other than a proxy admin who creates a team outside an organization cannot give it more than their own personal `max_budget`.

The same request can set the team's other budget fields. `team_member_budget` gives each member a default allowance inside the team, as described in [Team member budgets](./team_member_budgets.md). `soft_budget`, which must be lower than `max_budget`, never blocks a request. It emails the addresses in `metadata.soft_budget_alerting_emails` once the team's spend crosses it, as [Team soft budget alerts](./ui_team_soft_budget_alerts.md) walks through, and [Soft budgets and budget alerts](./budget_alerts.md) covers email alerts at percentages of `max_budget` and Slack alerts.

## Check spend

`GET /team/info?team_id=<team_id>` returns `spend`, `max_budget`, `budget_duration` and `budget_reset_at` under `team_info`, along with `budget_limits_usage` for [budget windows](./budget_windows.md) and `model_max_budget_usage` for [per-model budgets](./per_model_budgets.md). In the Admin UI, the **Teams** list shows each team's spend against its budget, and the team's **Overview** tab shows **Budget Status** with the next reset.

### Prometheus metrics

With the [Prometheus](./prometheus.md) callback enabled, the proxy reports each team's remaining budget, maximum budget, and hours until the next reset as `litellm_remaining_team_budget_metric`, `litellm_team_max_budget_metric`, and `litellm_team_budget_remaining_hours_metric`, labelled with `team` and `team_alias`. See [Team budget metrics](./prometheus.md#team---budget).

```yaml
litellm_settings:
  callbacks: ["prometheus"]
```

```shell
litellm_remaining_team_budget_metric{team="de35b29e-6ca8-4f47-b804-2b79d07aa99a",team_alias="QA Prod Bot"} 9.699999999999992e-06
```

## Change or remove a budget

Send new values to `/team/update`. Changing `max_budget` keeps the team's current spend, so a cap lowered below what the team has already spent blocks its next request. A different `budget_duration` sets a new reset date, resending the current one leaves the date alone, and `"budget_duration": null` stops resets. Send `"max_budget": null` to remove the cap.

```shell
curl -X POST 'http://0.0.0.0:4000/team/update' \
     -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
     -H 'Content-Type: application/json' \
     -d '{"team_id": "de35b29e-6ca8-4f47-b804-2b79d07aa99a", "max_budget": 500, "budget_duration": "1mo"}'
```

In the Admin UI, open the team under **Teams**, go to **Settings**, click **Edit Settings**, change **Max Budget (USD)**, **Soft Budget (USD)** or **Reset Budget**, and click **Save Changes**.

Who can change the cap depends on their role. Org admins can only act on teams in their organization, and any `max_budget` set on a team in an organization must stay at or below the organization's.

| Caller | Set or lower `max_budget` | Raise it | Remove it |
| --- | --- | --- | --- |
| Proxy admin | Yes | Yes | Yes |
| Org admin of the team's organization | Yes | Yes | Yes |
| Team admin | Only when `team_admin_editable_team_fields` lists `max_budget` | Only when it also lists `raise_max_budget` | No |

`team_admin_editable_team_fields` is a proxy-wide list under `general_settings`, also editable in the Admin UI under Settings > UI > Team admin editable fields. A team admin who changes a field the list leaves out gets a 403. `budget_duration` cannot be on the list, so only proxy admins and org admins change a team's reset period. See [Choosing what team admins can edit](./access_control.md#choosing-what-team-admins-can-edit) for every entry, and [Self-serve budget changes](./self_serve_budgets.md) for what key owners can change on their own.

```yaml
general_settings:
  team_admin_editable_team_fields: ["max_budget", "raise_max_budget", "soft_budget"]
```

## Default budget {#default-budget-for-new-teams}

A team created without a budget has no spend limit. `litellm_settings.default_team_params` gives every new team a `max_budget` and `budget_duration` when the create request does not set them, for teams made with `/team/new`, from SSO or SCIM groups, and by JWT auth with `team_id_upsert: true`. Defaults are copied onto the team when it is created, so changing them later leaves existing teams alone.

```yaml
litellm_settings:
  default_team_params:
    max_budget: 100
    budget_duration: "30d"
```

See [Default budgets](./default_budgets.md#teams) for the other fields it fills and the older `default_team_settings` list.

## Budget features

Which budget features work on team budgets. Each feature page lists every scope it supports.

| Feature | Supported | Details |
| --- | --- | --- |
| [Shared budgets](./shared_budgets.md) | No | Teams keep `max_budget` and `budget_duration` on the team record. |
| [Default budgets](./default_budgets.md) | Yes | `default_team_params` with `max_budget` and `budget_duration`. |
| [Per-model budgets](./per_model_budgets.md) | Yes | `model_max_budget` on `/team/new` or `/team/update`. One counter per entry, shared by every key on the team. |
| [Multiple budget windows](./budget_windows.md) | Yes | `budget_limits` on `/team/new` or `/team/update`. There is no Admin UI field. |
| [Budget reset times and timezones](./budget_reset_and_tz.md) | Yes | `budget_duration` on `/team/new` or `/team/update`, and each window in its `budget_limits`. |
| [Budget rollover](./budget_rollover.md), overage carry-over | Yes | Carries over for the team's `max_budget` and for each `budget_limits` window. |
| [Budget rollover](./budget_rollover.md), unused budget carry-over | No | The team's own budget earns no credit. `team_member_rollover_max_budget` covers its members. |
| [Soft budgets and budget alerts](./budget_alerts.md) | Yes | `metadata.max_budget_alert_emails` on `/team/new` or `/team/update` for emails at percentages of `max_budget`, or the legacy `soft_budget` with `metadata.soft_budget_alerting_emails` described in [Team soft budget alerts](./ui_team_soft_budget_alerts.md). Slack and webhook alert when a request is rejected over `max_budget`. |
| [Team soft budget alerts](./ui_team_soft_budget_alerts.md) | Yes | `soft_budget` and `metadata.soft_budget_alerting_emails` on `/team/new` or `/team/update`, or **Soft Budget (USD)** and **Soft Budget Alerting Emails** in the team's settings. |
| [Budget exceeded errors](./budget_exceeded_errors.md) | Yes | `Budget has been exceeded! Team=<team_id>`, or `ExceededBudget: Team=<team_id> over 1d budget.` for a `budget_limits` window |
| [Throttle over-budget keys](./budget_throttling.md) | No | A team over its budget rejects the request. Team rate limits are never scaled. |
| [Budget fallbacks](./budget_fallbacks.md) | No | A team's per-model caps always reject. |
| [Temporary budget increase](./temporary_budget_increase.md) | No | Change the team's `max_budget` with `/team/update` |
| [Budget reservation](./budget_reservation.md) | Yes | Holds against the team's `max_budget` and each of its `budget_limits` windows. |
| [Fail-closed budget enforcement](./fail_closed_budgets.md) | Yes | `general_settings.fail_closed_budget_enforcement: true`. Covers `max_budget` and `budget_limits` windows. |
| [Free models and budgets](./free_model_budgets.md) | Yes | The team's `max_budget`, its `budget_limits` windows and its per-model budgets are not checked. |
| [Self-serve budget changes](./self_serve_budgets.md) | No | Team admins can lower the team's `max_budget` when `team_admin_editable_team_fields` lists `max_budget`, and raise it when it also lists `raise_max_budget`. See [Choosing what team admins can edit](./access_control.md#choosing-what-team-admins-can-edit) |

## Limits

A team budget earns no rollover credit and takes no temporary increase, so raise `max_budget` when a team needs more room. Overage can still carry into the next period with [budget rollover](./budget_rollover.md), which also covers the team's budget windows.

Team budgets are enforced against spend in the database, so they cap nothing on a proxy without one. A `soft_budget` with no `metadata.soft_budget_alerting_emails` sends nothing.

## Related

[Team member budgets](./team_member_budgets.md) cap each person inside the team, [Organization budgets](./organization_budgets.md) cap a group of teams, [Multi-tenant architecture](./multi_tenant_architecture.md) explains how teams relate to keys and users, and [Budgets and spend limits](./budgets.md) covers every other scope.
