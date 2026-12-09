---
title: Budget reset times and timezones
description: When LiteLLM resets each budget_duration, on calendar days, weeks and months in your timezone at a time of day you pick, and how the reset job runs.
---

# Budget reset times and timezones

<SinceVersion v="1.67.7" />

A budget with a `budget_duration` resets on calendar boundaries, so `1d` resets every day, `7d` every Monday and `30d` on the 1st of the month, at midnight UTC by default. A proxy admin moves those boundaries for every budget on the proxy with `litellm_settings.timezone` and `litellm_settings.budget_reset_time`.

## How it works {#how-budget-resets-work}

LiteLLM sets `budget_reset_at` to the next boundary when a `budget_duration` is set or changed, using the timezone and reset time in effect then. A background reset job checks for due budgets about every 10 minutes. When it finds a `budget_reset_at` in the past, it sets that budget's spend back to 0, or carries overspend with [budget rollover](./budget_rollover.md), and moves `budget_reset_at` to the following boundary. A budget that ran out therefore opens again up to about 10 minutes after its boundary. A budget without a `budget_duration` never resets. `/key/info`, `/team/info` and `/user/info` return `budget_reset_at` in UTC.

| Setting | Where it is set | What it does |
| --- | --- | --- |
| `timezone` | `litellm_settings` | Timezone of every reset boundary. Default `UTC` |
| `budget_reset_time` <SinceVersion v="1.95.0" /> | `litellm_settings` | Quoted `"HH:MM"` or `"HH:MM:SS"` wall-clock time that day, week and month resets land on. Default midnight |
| `proxy_budget_rescheduler_min_time`, `proxy_budget_rescheduler_max_time` | `general_settings`, which win over the `PROXY_BUDGET_RESCHEDULER_MIN_TIME` and `PROXY_BUDGET_RESCHEDULER_MAX_TIME` environment variables | Seconds between reset job runs. Defaults 597 and 605 |
| `disable_reset_budget` | `general_settings` | `true` stops the reset job on that instance |
| `RESET_BUDGET_JOB_BATCH_SIZE`, `RESET_BUDGET_JOB_MAX_CHUNKS_PER_RUN` | Environment variables | Rows read per batch, 500 by default, and batches per run for keys, users, teams and budget rows, 100 by default |

With this config, `1d` budgets reset at 09:00 Eastern time, `7d` budgets on Monday at 09:00 and `30d` budgets on the 1st at 09:00, and the reset job runs every minute.

```yaml title="config.yaml"
litellm_settings:
  timezone: "US/Eastern"
  budget_reset_time: "09:00"
general_settings:
  proxy_budget_rescheduler_min_time: 60
  proxy_budget_rescheduler_max_time: 60
```

### Duration formats {#duration-formats}

| `budget_duration` | Resets | Follows `budget_reset_time` |
| --- | --- | --- |
| `1d` | Every day | Yes |
| `24h`, `daily` and other whole days in hours, such as `48h` | At midnight, every 1 or N/24 days | No |
| `7d`, `1w`, `weekly` | Every Monday | Yes |
| `30d`, `1mo`, `monthly` | On the 1st of every month | Yes |
| `12mo` <SinceVersion v="1.111.0" /> | On 1 January | Yes |
| Other days or weeks, such as `2d`, `14d` or `2w` | That many days after the start of the day the budget was set or last reset | Yes |
| Other hours, such as `1h`, `6h` or `hourly` | Every N hours, counted from midnight | No |
| Minutes or seconds, such as `30m` or `10s` | Every N minutes or seconds, counted from the start of the hour or minute | No |

Other month counts such as `2mo`, durations of zero and values LiteLLM cannot parse are rejected.

### Configuring the timezone {#configuring-the-timezone}

Without `timezone`, every boundary is in UTC. The reset job reads the setting when the proxy starts, so restart the proxy after changing it. Budgets keep the `budget_reset_at` they already have and use the new timezone from their next reset.

### Configuring the reset time of day {#configuring-the-reset-time-of-day}

Quote `budget_reset_time`, because YAML reads an unquoted value such as `12:00` as a number. A malformed value stops the proxy at startup instead of falling back to midnight. Durations written in hours, minutes or seconds ignore it, including `24h` and `daily`, so use `1d` for a daily budget that should reset at this time. Resets follow daylight saving time, so a reset time in the skipped hour moves later by that hour, and one in the repeated hour uses its first occurrence.

### Supported timezones {#supported-timezones}

Any [IANA timezone name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) works <SinceVersion v="1.82.0" />, read through Python's `zoneinfo`, such as `UTC`, `US/Eastern`, `US/Pacific`, `Europe/London`, `Asia/Kolkata`, `Asia/Bangkok`, `Asia/Tokyo` or `Australia/Sydney`. A name LiteLLM does not recognize falls back to UTC without an error, so check a `budget_reset_at` after you set one.

### Reset job {#reset-job}

Each instance schedules the job at startup, at a fixed interval between the two rescheduler settings with at most 30 seconds of random spread. A shorter interval reopens budgets closer to their boundary and adds database reads on every run. With Redis configured, one instance takes a lease and does each run's sweep, and without Redis every instance sweeps. A run resets keys, internal users including the whole-proxy budget, teams, then budget rows with the organizations, projects, tags, model access groups, team members and customers on them, and last `budget_limits` windows. Rows left over wait for the next run. The job needs a database, so a proxy without one never resets budgets.

## Supported scopes

### Reset budgets {#reset-budgets}

These rules cover every scope that takes a `budget_duration`, which is the whole proxy through `litellm_settings.budget_duration`, organizations, teams, team members, projects, keys, internal users, customers, tags, model access groups, and each window in [`budget_limits`](./budget_windows.md). Each [scope page](./budgets.md#choose-a-budget-scope) shows where to set it, and [default budgets](./default_budgets.md) can fill it in. [Per-model budgets](./per_model_budgets.md), [provider budgets](./provider_budget_routing.md) and `tag_budget_config` count each window from its first request, and [AI tool limits](./ai_tool_budgets.md) keep their own UTC calendar windows, so neither setting applies to them. Agent session budgets have no `budget_duration`.

## Limits

`/budget/new` accepts a `budget_reset_at` of your own for a row's first reset, and every later reset follows the rules above.
