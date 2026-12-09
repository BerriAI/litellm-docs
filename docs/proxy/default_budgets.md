---
title: Default budgets
description: Settings that give new internal users, teams, team members, keys and customers a budget when the request that creates them sets none, and how each one applies.
---

# Default budgets

{/* keep-version-note */}

A default budget fills in a budget that nobody set on a new object. A proxy admin sets most defaults under `litellm_settings` in `config.yaml`, and each team's `team_member_budget` is the default for its own members.

## How it works

User, team and key defaults are copied onto the object when LiteLLM creates it, so changing a default later leaves existing objects alone. Team member, AI tool and customer defaults are read on each request, so a change reaches everyone who relies on them. A `max_budget` or `budget_duration` in the create request always wins over a default, and an explicit `"budget_duration": null` on `/team/new` skips the team default reset period. Keys follow the rule under [Limits](#limits).

```yaml title="config.yaml"
litellm_settings:
  max_internal_user_budget: 120
  internal_user_budget_duration: "1mo"
  default_team_params:
    max_budget: 1000
    budget_duration: "1mo"
  default_key_generate_params:
    max_budget: 25
  upperbound_key_generate_params:
    max_budget: 100
  max_end_user_budget_id: "free-tier"
```

### Set default budget for all internal users {#set-default-budget-for-all-internal-users}

`max_internal_user_budget` and `internal_user_budget_duration` are the plain defaults, and `default_max_internal_user_budget` is an older name read only when `max_internal_user_budget` is unset. `default_internal_user_params` takes `/user/new` fields such as `max_budget`, `budget_duration`, `user_role`, `models` and `teams`, and the **Default User Settings** tab of **Internal Users** in the Admin UI edits it. Which one a new user gets depends on how LiteLLM creates the user.

| How the user is created | Budget it gets |
| --- | --- |
| `/user/new` or SCIM | `default_internal_user_params` fills the fields the request leaves out, unless the request sets `user_role: proxy_admin`. `max_internal_user_budget` applies only when the request sets `user_role: internal_user` and no `max_budget` is set yet. SCIM users get `internal_user_viewer` unless `default_internal_user_params` sets `user_role` |
| First Admin UI SSO or `lite login` sign-in | `max_internal_user_budget` first, whatever the role, then `default_internal_user_params` replaces each field it names |
| `/team/member_add` or `/organization/member_add` with a user that does not exist yet | `max_budget` and `budget_duration` from `default_internal_user_params`, else `max_internal_user_budget` and `internal_user_budget_duration` |
| JWT auth with `user_id_upsert` | `default_internal_user_params` only |

These defaults set the user's [personal budget](./internal_user_budgets.md). [Set monthly allowances for SSO users](./identity_provisioning.md#set-monthly-allowances-for-sso-users-without-scim) covers SSO sign-ins that land on team keys.

## Supported scopes

| Scope | Setting | What it does |
| --- | --- | --- |
| Internal user | `max_internal_user_budget`, `internal_user_budget_duration`, `default_internal_user_params` | See [above](#set-default-budget-for-all-internal-users) |
| Team | `default_team_params`, or the **Default Team Settings** tab of **Teams** | Fills `max_budget`, `budget_duration`, `tpm_limit` and `rpm_limit` on `/team/new` <SinceVersion v="1.82.3" /> and on teams that SSO, SCIM, LDAP and JWT `team_id_upsert` create. With no `max_budget` there, LiteLLM takes one from the first entry of the older `default_team_settings` list |
| Team member | `team_member_budget` and `team_member_budget_duration` on the team | The allowance of every member without their own `max_budget_in_team`. See [Team member budgets](./team_member_budgets.md) |
| Virtual key | `default_key_generate_params`, then `upperbound_key_generate_params` | Fill `max_budget`, `budget_duration`, `tpm_limit`, `rpm_limit` and `max_parallel_requests` on keys from `/key/generate` and `/key/service-account/generate`. The upperbound also rejects larger values with 400 |
| Admin UI session key | `max_ui_session_budget` | Caps each Admin UI login session key, which runs playground and test-connection calls. $1 by default |
| Customer | `max_end_user_budget_id`, or the calling key's `end_user_budget_id` <SinceVersion v="1.103.0" /> | Names a [shared budget](./shared_budgets.md) row for every customer without a budget of its own, including one seen for the first time. [Customer budgets](./access_management/inheritance.md#customer-budget-resolution) gives the order LiteLLM picks a row in |
| AI tool | **Default per member (USD)** in the team's Per AI tool limits | Each member's limit for that tool unless they have an override. See [Per AI tool limits](./ai_tool_budgets.md) |

Organizations, projects, tags, model access groups and agent sessions have no default, and `litellm_settings.max_budget` is the [whole proxy's own budget](./proxy_budget.md). In [Customer Management](./customers.md), new organizations, apps and app groups can take a configured default budget template, and a new member takes its organization's default member template.

## Limits

`/user/update` and `/user/bulk_update` apply `max_internal_user_budget` and `internal_user_budget_duration` when they move a user to the `internal_user` role without sending `max_budget` or `budget_duration`. `litellm_settings.max_user_budget` is accepted and ignored, so use `max_internal_user_budget` for internal users.

Key defaults are written onto the key itself, so a key created with a shared `budget_id` gets the default `max_budget` instead of the row's unless the request sets its own. An explicit `"budget_duration": null` skips `default_key_generate_params`, but `upperbound_key_generate_params.budget_duration` still fills it. Keys that `/user/new` creates with a new user read neither setting.

LiteLLM caches a default customer budget row for 60 seconds by default, so an edit to it takes up to a minute to apply. A customer on a key's `end_user_budget_id` resets with the `max_end_user_budget_id` row when one is set, and with the key's row otherwise.
