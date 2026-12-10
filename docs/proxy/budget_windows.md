---
title: Multiple budget windows
description: Put several spend caps on one key, team, internal user or customer, such as $10 a day and $100 a month, each tracked and reset on its own schedule.
---

# Multiple budget windows

<SinceVersion v="1.83.10" />

`budget_limits` puts several spend caps on one object at once, each with its own period, such as $10 a day and $100 a month. LiteLLM rejects the next request as soon as any window is full, and each window resets on its own schedule.

## How it works

Each window keeps its own spend, next to the object's plain `max_budget` and `budget_duration`, which stay a separate cap. Before LiteLLM calls the provider, it reads every window on the key, on the key's team and, where the user's personal budget applies, on the user, and rejects the request with a [`budget_exceeded` error](./budget_exceeded_errors.md) if any of them has reached its `max_budget`. A window's period follows the calendar rules in [Duration formats](./budget_reset_and_tz.md#duration-formats), so `24h` ends at midnight, `7d` on Monday and `30d` on the 1st of the month, in `litellm_settings.timezone`. Each window stores its own `reset_at` and `window_start`. When the reset job finds a window past its `reset_at`, it advances that window to its next period and leaves the others alone. The new period starts at zero spend, or with the overage carried over when [`budget_rollover`](./budget_rollover.md) is on.

`budget_limits` is a list of `{budget_duration, max_budget}` objects, with each duration at most once. A repeated duration, a negative cap or a duration LiteLLM cannot parse returns 422. On an update the new list replaces the stored one. A window whose duration is still in it keeps its `reset_at` and spend, so raising a cap does not restart its period, and `[]` removes every window. `/key/info`, `/team/info` and `/user/info` return `budget_limits_usage` with each window's `current_spend`, keyed by its duration.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"budget_limits": [{"budget_duration": "24h", "max_budget": 10}, {"budget_duration": "30d", "max_budget": 100}]}'
```

## Supported scopes

| Scope | Where to set `budget_limits` |
| --- | --- |
| Virtual key | `/key/generate` or `/key/update`, or **Budget Windows** in the Admin UI key form under **Optional Settings**, **Budget Settings**, **Advanced Budget Settings**, which offers hourly, daily, weekly and monthly windows |
| Team | `/team/new` or `/team/update` |
| Internal user <SinceVersion v="1.111.0" /> | `/user/new`, `/user/update` or `/user/bulk_update`. Checked only where the user's [personal budget](./internal_user_budgets.md) applies |
| Customer <SinceVersion v="1.111.0" /> | The [budget object](./customer_management/api_reference.md#budget-object) of Customer Management organizations, teams, member overrides and templates |

Organizations, projects, team members, tags, model access groups and customers created with `/customer/new` have one `budget_duration` and no windows, and a `/budget/new` row that holds windows can back only Customer Management.

## Limits

LiteLLM does not compare windows with each other or with `max_budget`, so keep each shorter window's cap below the longer ones. A full key, team or user window advances on the first [reset job](./budget_reset_and_tz.md#reset-job) run after its `reset_at`, up to about 10 minutes late with default settings. With `budget_rollover` on, the overage carried into the new period can fill it again, so the window can stay full for another period.

A window added partway through its period can start with spend already in it, because LiteLLM counts the object's recorded spend since that period began.

A full window rejects a key even when `throttle_on_budget_exceeded` is on, and window checks send no [budget alerts](./budget_alerts.md). `POST /key/{key}/reset_spend` also clears every window on the key and restarts each one from that moment.
