---
title: Fail-closed budget enforcement
description: Reject budgeted requests with a 503 when their spend cannot be verified against Redis or the database, so a budget stays a hard ceiling during outages.
---

# Fail-closed budget enforcement

<SinceVersion v="1.90.0" />

`fail_closed_budget_enforcement` makes every budgeted request verify its spend against Redis or the database, and rejects it with a 503 when neither can answer, so a budget stays a hard ceiling while Redis is down or stale. A proxy admin turns it on in `config.yaml`, and it is off by default.

## How it works

Budget checks read spend from a counter in Redis that every worker shares, and the database catches up in the background. A Redis restart from an old snapshot can bring a counter back lower than the spend already recorded. By default LiteLLM reads the database only when the counter is missing, when it reads below the spend LiteLLM already has cached for that budget, or for a [budget window](./budget_windows.md). If Redis is unreachable, it admits the request on whatever spend it can read, including the worker's in-memory copy.

With the setting on, a budget that still reads below its cap is also checked against its recorded spend in the database, cached for 5 seconds per worker, and the higher of the two counts. A request over the cap gets a [`budget_exceeded` error](./budget_exceeded_errors.md) as usual. If Redis answered and only the database read fails, the request is checked against the higher of the Redis counter and the worker's cached spend. If Redis is unreachable and the database read fails too, the request gets a 503 even though the worker still holds a cached spend value, unless that worker read the same budget from the database in the last 5 seconds.

The setting also makes [budget reservation](./budget_reservation.md) strict. A request whose estimated cost does not fit the remaining budget is refused up front <SinceVersion v="1.101.0" />, where the default admits it with a smaller hold, and the message adds `Estimated request cost`. A hold that cannot be written returns a 503 <SinceVersion v="1.95.0" />, where the default skips it. Both kinds of 503 carry `Budget enforcement unavailable` in the message, so a client can retry them with backoff.

## Supported scopes

The setting covers keys, teams, team members, internal users, organizations and projects, including their budget windows. A user with no membership row in a team that has a default member budget is rejected with a 403 until a team admin adds them with `/team/member_add` <SinceVersion v="1.111.0" />. Tags, model access groups and legacy end users read their spend together with their database row, so for them only the reservation becomes strict. Customer Management budget windows and [AI tool budgets](./ai_tool_budgets.md) return a 503 when their spend cannot be read even without the setting, with `Customer budget window spend is unavailable` or `Budget scope spend is unavailable` in the message. A request that falls under an AI tool budget always reserves strictly. The whole proxy's `litellm_settings.max_budget`, [per-model budgets](./per_model_budgets.md) and agent session budgets read spend on their own paths, which the setting does not change.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `fail_closed_budget_enforcement` | `general_settings` in `config.yaml` | `true` turns on the checks above for every budgeted request |
| `disable_budget_reservation` | `general_settings` in `config.yaml` | Leave it unset. With reservation off, concurrent requests can pass a budget that only some of them fit, even with this setting on |

## Example

```yaml title="config.yaml"
general_settings:
  fail_closed_budget_enforcement: true
```

With this on, a team at $9.50 of a $10 budget refuses a request estimated at $1 with a 422 and a message such as `Budget has been exceeded! Team=<team_id> Current cost: 9.5, Estimated request cost: 1.0, Max budget: 10.0`.

## Limits

The setting adds up to one database read per budget the request falls under, at most once per budget per worker every 5 seconds. Without Redis, every worker depends on those reads, so while the database is unreachable, requests under their caps get a 503. The strict reservation prices each request at its [output cap](./budget_reservation.md#how-it-works), so near a budget's limit a request can be refused even when its real cost would fit.
