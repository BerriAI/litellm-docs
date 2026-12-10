---
title: Budgets and spend limits
description: Cap LiteLLM proxy spend in USD per key, user, team, organization, project, customer or tag, and see which budget features work at each scope.
keywords: [budgets, spend limits, set spend limits, spend caps]
---

# Budgets and spend limits

{/* keep-version-note */}

A budget caps what callers can spend through the LiteLLM proxy, in USD, at one of the scopes below. Budgets need a database (`DATABASE_URL`), because LiteLLM reads spend from it. Before it calls the provider, LiteLLM checks every budget that applies to a budget-enforced request, and a request over any of them is refused, by default with HTTP 422 `budget_exceeded`. Calls to [models priced at $0](./free_model_budgets.md) skip these checks, and a [throttled key](./budget_throttling.md) keeps serving at reduced limits past its own cap. See [Budget exceeded errors](./budget_exceeded_errors.md) for the response and the other exceptions.

Each budget is checked on its own, so the strictest active cap wins. [Budget precedence](./access_management/inheritance.md#budgets) lists which budgets apply to each kind of request, and [Identities and tenancy](./multi_tenant_architecture.md#identities) explains how the scopes relate.

Budgets are separate from [rate limits](./rate_limits.md), which cap tokens and requests per minute. [Budget routing](./provider_budget_routing.md) caps providers, deployments and config tags inside the router, and refuses a request with a 429 when no deployment it could use has budget left. Spend comes from LiteLLM's [cost tracking](./cost_tracking.md).

## Choose a budget scope

| Scope | Caps the spend of | Set with |
| --- | --- | --- |
| [Whole proxy](./proxy_budget.md) | Every request through the proxy | `litellm_settings.max_budget` |
| [Organization](./organization_budgets.md) (Enterprise) | Every team, project and key in the organization | `/organization/new`, `/organization/update` |
| [Team](./team_budgets.md) | Every key, project and member of the team | `/team/new`, `/team/update` |
| [Team member](./team_member_budgets.md) | One user inside one team | `team_member_budget` on the team, `max_budget_in_team` for one member |
| [Project](./project_management.md) (Enterprise) | The keys in one project, which also count toward its team | `/project/new`, `/project/update` |
| [Virtual key](./key_budgets.md) | One API key | `/key/generate`, `/key/update` |
| [Internal user](./internal_user_budgets.md) | One user's personal keys, and their team keys when `apply_user_budget_to_team_keys` is on | `/user/new`, `/user/update` |
| [Customer](./customers.md) | One end user of your application, sent as the `user` field or a customer header | Customer Management, or `/customer/new` for [legacy end users](./legacy_end_users.md) |
| [Tag](./tag_budgets.md) | Every request that carries the tag | `/tag/new`, `/tag/update` |
| [Model access group](./model_access_group_budgets.md) | Requests to the group's models from callers granted the group by name | `PUT /access_group/{access_group}/budget` |
| [AI tool](./ai_tool_budgets.md) | One coding tool, such as Claude Code, inside a team | `/budget/scope/new` (proxy admin), or **Per AI tool limits** on the team. Preview, tested on v1.114.0-dev.2 |
| [Agent session](../a2a_iteration_budgets.md) | One session of an agent | `max_budget_per_session` in the agent's `litellm_params` |

## Set your first budget

This creates a key that can spend $100 each calendar month. The proxy runs at `$LITELLM_BASE_URL`, and `$LITELLM_MASTER_KEY` holds an admin key.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"max_budget": 100, "budget_duration": "1mo"}'
```

The response holds the new `key` and its `token_id`, the key's hash. To see the budget work, send a model request with the new key, then read the key's spend with the same key. `/key/info` looks up the key in the `Authorization` header when you pass none.

```bash
curl "$LITELLM_BASE_URL/key/info" \
  -H "Authorization: Bearer <new-key>"
```

`info.spend` is what the key has spent in the current period and `info.budget_reset_at` is when that period ends. An admin who reads another key passes its hash, as in `/key/info?key=<token_id>`, which keeps the raw key out of URLs and access logs. Once `info.spend` reaches $100, the key's budget-enforced requests are refused until the budget resets or you raise `max_budget` with `/key/update`.

## Budget features

| Feature | What it does | Works on |
| --- | --- | --- |
| [Shared budgets](./shared_budgets.md) | Attaches one `/budget/new` row to many objects by `budget_id`, each counting its own spend | Organizations, projects, keys, customers, tags, model access groups |
| [Default budgets](./default_budgets.md) | Gives a new object a budget when the request that creates it sets none | Teams, team members, keys, internal users, customers, AI tools |
| [Per-model budgets](./per_model_budgets.md) (Enterprise) | Caps spend on one model under the scope's overall budget | Keys, internal users, teams, team members, legacy customers, and organizations, projects and tags <SinceVersion v="1.114.0" /> |
| [Multiple budget windows](./budget_windows.md) | Puts several caps with their own resets on one object, such as $10 a day and $100 a month | Keys, teams, internal users, Customer Management customers |
| [Budget reset times and timezones](./budget_reset_and_tz.md) | Sets when `budget_duration` resets spend, in your timezone | Every scope except AI tools and agent sessions |
| [Budget rollover](./budget_rollover.md) | Carries overspend or unused budget into the next period | Overspend on every scope except AI tools and agent sessions, unused budget on internal users and team members |
| [Soft budgets and budget alerts](./budget_alerts.md) | Sends Slack, webhook and email alerts before or when a cap is reached | Every scope except legacy customers, AI tools and agent sessions. Tags and model access groups <SinceVersion v="1.114.0" /> |
| [Budget exceeded errors](./budget_exceeded_errors.md) | Describes the 422 a caller gets and how to change its status code | Every scope except agent sessions and router-enforced budgets, which return 429 |
| [Throttle over-budget keys](./budget_throttling.md) | Serves an over-budget key at reduced TPM and RPM instead of rejecting it | Keys |
| [Budget fallbacks](./budget_fallbacks.md) | Reroutes to another model when a per-model budget runs out | Keys, and team members through router `fallbacks` |
| [Temporary budget increase](./temporary_budget_increase.md) | Raises a budget by a fixed amount until an expiry time | Keys, team members |
| [Budget reservation](./budget_reservation.md) | Holds a priceable request's estimated cost, which reduces concurrent overspend without making the cap a hard ceiling | Every scope except the whole proxy, per-model budgets, a Customer Management `max_budget` and agent sessions |
| [Fail-closed budget enforcement](./fail_closed_budgets.md) | Rejects budgeted requests with 503 when their spend cannot be read | Keys, teams, team members, internal users, organizations, projects |
| [Free models and budgets](./free_model_budgets.md) | Lets requests to $0 models through after a budget runs out | Every scope except Customer Management customers, router-enforced budgets and agent sessions |
| [Self-serve budget changes](./self_serve_budgets.md) | Lets key owners change their own key budgets within limits an admin sets | Keys |
