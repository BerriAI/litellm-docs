---
title: Per-model budgets
description: Cap what a key, user, team, team member, customer, organization, project or tag spends on individual models, each model with its own limit and reset window.
---

# Per-model budgets

<SinceVersion v="1.55.8" />

<EnterpriseFeature feature="Per-model budgets" />

`model_max_budget` caps what one scope spends on individual models, under that scope's overall budget. Each entry names a model, a `*` pattern or a model access group and gives it a USD limit with its own reset window.

## How it works

Each scope keeps one spend counter per entry. A window opens when the first successful request on the entry finishes, even one that costs $0, and lasts `time_period` from that moment, so neither calendar boundaries, the [reset job](./budget_reset_and_tz.md#reset-job) nor the scope's own `budget_duration` touch it. A `1mo` window ends at the same UTC time on the same day of the next month, or on that month's last day when it is shorter. Before LiteLLM calls the provider, it checks recorded spend against every per-model cap that covers the request, on the key, its owner, team, team member, customer, organization, project and tags, and rejects the request with a [`budget_exceeded` error](./budget_exceeded_errors.md) once any of them is reached. The scope's other models keep working, and spend on a capped model still counts toward every overall budget.

`/key/info`, `/user/info` and `/team/info` return `model_max_budget_usage`, with each entry's `current_spend` from the same counter that enforcement reads and its `budget_reset_at` <SinceVersion v="1.107.0" />, the UTC time the current window ends. `budget_reset_at` is `null` while no window is open, and an entry with a missing or invalid `time_period` is left out. To test a key's cap, use a key with no [budget fallback](./budget_fallbacks.md) for the model, send requests on the capped model with it and read `info.model_max_budget_usage` from `/key/info`, as in [Set your first budget](./budgets.md#set-your-first-budget). Once an entry's `current_spend` reaches its `budget_limit`, the next request on that model gets the `budget_exceeded` error while the key's other models keep working. With a fallback configured, that request goes to the fallback model instead.

### Entry format {#genericbudgetinfo}

| Field | Meaning |
| --- | --- |
| `budget_limit` | USD the scope can spend on the entry's models in one window. `max_budget` is accepted as the same field |
| `time_period` | Window length, such as `30s`, `30m`, `1h`, `1d`, `1w` or `1mo`. `budget_duration` is accepted as the same field. An entry without one is stored but never enforced, and team endpoints reject it |
| `tpm_limit`, `rpm_limit` | Keys only. Used as that model's [rate limits](./rate_limits.md) when the key sets no `model_tpm_limit` or `model_rpm_limit`. Team endpoints reject them |

### How LiteLLM matches model names {#how-litellm-matches-model-names}

For each scope LiteLLM uses the first entry that matches the requested model. An entry named after the model comes first, then one named after a [model access group](./model_access_groups.md) that serves it, then the most specific `*` pattern, which is the one with the most literal characters. A model also matches an entry for its name without the provider prefix, so an entry for `{{anthropic_large}}` covers `anthropic/{{anthropic_large}}`. For a Bedrock model priced in the cost map it matches the Bedrock base model and the bare family name too, so one entry covers the `us.` and `eu.` cross-region ids, and a `router_settings.model_group_alias` name matches entries for the group it points to.

Every model that a pattern or access group entry covers draws from that entry's one counter <SinceVersion v="1.109.0" />, and a model with an entry of its own is charged only to that entry. Name entries after the `model_name` values in `model_list`.

## Supported scopes

| Scope | Where to set `model_max_budget` |
| --- | --- |
| Virtual key | `/key/generate` or `/key/update`, or the row its `budget_id` points at when the key sets none of its own |
| Internal user <SinceVersion v="1.99.0" /> | `/user/new`, `/user/update`, or `/user/bulk_update` (enforcing the enterprise license check on `/user/update` and `/user/bulk_update` <SinceVersion v="1.114.0" />) |
| Team <SinceVersion v="1.103.0" /> | `/team/new` or `/team/update`. One counter per entry covers the whole team |
| Team member <SinceVersion v="1.107.0" /> | `team_member_model_max_budget` on `/team/new` or `/team/update` for every member, or `model_max_budget` on `/team/member_update` for one member, where `{}` puts them back on the team default |
| Customer <SinceVersion v="1.82.0" /> | The customer's [budget row](./shared_budgets.md) or the [default customer budget](./default_budgets.md), or `model_max_budget` on `/customer/new` with an enterprise license <SinceVersion v="1.114.0" />. [Customer Management](./customers.md) budgets do not take it |
| Organization, project, tag <SinceVersion v="1.114.0-rc.1" /> | `/organization/new`, `/organization/update`, `/project/new`, `/project/update`, `/tag/new` or `/tag/update`, or the budget row they point at |

Model access groups, agent sessions and the whole proxy have no per-model cap of their own, though an entry on another scope can name a model access group. [Budget routing](./provider_budget_routing.md) caps a deployment for every caller. The Admin UI edit forms for keys, internal users, teams and team members have a **Per-Model Budgets** section.

### Virtual key {#add-model-specific-budgets-to-keys}

This key gets $100 a month in total, with at most $40 on `{{openai_large}}` per 30-day window and $10 a day on models matching `claude-opus*`. In the Admin UI, the key form has **Per-Model Budgets** under **Optional Settings**, **Budget Settings**, **Advanced Budget Settings**.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "max_budget": 100,
    "budget_duration": "30d",
    "model_max_budget": {
      "{{openai_large}}": {"budget_limit": 40, "time_period": "30d"},
      "claude-opus*": {"budget_limit": 10, "time_period": "1d"}
    }
  }'
```

A key's own entry named after the requested model replaces the team's entry of that name, which then neither caps nor counts that key's requests, while the team's pattern and access group entries still apply. [Budget fallbacks](./budget_fallbacks.md) can send a request whose key cap is spent to another model instead of rejecting it.

### Internal user {#internal-user-model-specific}

A user's per-model budget applies on every key the user owns, team keys included, so the user cannot get around it with another key. A request on a key that has its own per-model budget counts toward both caps. Users who are not proxy admins cannot change their own `model_max_budget`. `/user/new` also copies `model_max_budget` onto the key it creates, unless `auto_create_key` is `false`, and that key keeps its copy when you later change the user's caps.

## Limits

LiteLLM checks the spend already recorded and adds a request's cost after the response, without reserving it first, so the request that crosses a cap completes and concurrent requests can overshoot it.

Without Redis, instances share each window's spend through the database <SinceVersion v="1.109.0" />, so another instance sees new spend after the next batch write, usually within about 20 seconds with the default `proxy_batch_write_at` of 10 seconds. Customer windows are never shared that way, so without Redis each instance enforces its own copy of a customer's cap.

When a team member's cap on the requested model is spent, LiteLLM tries the router `fallbacks` for that model and rewrites the request to the first one the member can still afford, unless the request sets `disable_fallbacks`.
