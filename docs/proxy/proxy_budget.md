---
title: Whole proxy budget
description: Cap the combined spend of every request through the LiteLLM proxy with litellm_settings.max_budget, reset on the schedule set by budget_duration.
---

# Whole proxy budget

{/* keep-version-note */}

`litellm_settings.max_budget` caps the combined spend of every request through the proxy in USD, whichever key, team or user sends it. Whoever manages the proxy's `config.yaml` sets it.

## How it works

LiteLLM keeps proxy spend on a reserved user record with the ID `litellm-proxy-budget`, and while `max_budget` is above 0 it adds the cost of every request to it. Before each LLM API request, provider pass-through routes included, LiteLLM compares that spend with `max_budget` and rejects the request once spend is over it. Management routes and `/v1/models` are not checked, and requests made with the master key or a proxy admin key are not exempt.

The proxy budget is the outermost scope. A request must also fit its organization, team, team member, key and user budgets, which [Budget precedence](./access_management/inheritance.md#budgets) lists.

At startup LiteLLM writes `max_budget` and `budget_duration` to the record but keeps the spend already counted and the current reset date. A lower cap can therefore block requests as soon as the proxy restarts, and a new `budget_duration` applies from the next reset.

## Set a budget

```yaml
litellm_settings:
  max_budget: 100
  budget_duration: 30d
```

The Admin UI has no field for it.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `litellm_settings` | Cap in USD on all proxy spend. `0`, the default, means no cap. |
| `budget_duration` | `litellm_settings` | How often proxy spend resets, such as `30d` or `1mo`. Required with `max_budget` when a database is connected, or the proxy fails to start with `budget_duration not set on Proxy`. |
| `user_info.spend`, `user_info.budget_reset_at` | `GET /user/info?user_id=litellm-proxy-budget` response | Proxy spend in the current period and when it resets. `/global/spend` adds up the last 30 days of spend logs instead, so it does not follow the reset. |

## Limits

Without a database the proxy logs a warning at startup and serves requests past `max_budget`. `/global/spend/reset` sets key and team spend to 0 but leaves proxy spend alone, so proxy spend resets only on `budget_duration`.

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
