---
title: Budget reset times and timezones
description: Choose when LiteLLM budgets reset, aligned to calendar days, weeks and months in your timezone at a time of day you pick, and tune the reset job.
---

# Budget reset times and timezones

<SinceVersion v="1.67.7" />

A budget with a `budget_duration` resets on calendar boundaries rather than counting from the moment it was created. `1d` resets every day, `7d` every Monday and `30d` on the 1st of every month, at midnight UTC by default. `litellm_settings.timezone` <SinceVersion v="1.82.0" /> moves those boundaries into your timezone, and `litellm_settings.budget_reset_time` <SinceVersion v="1.95.0" /> moves them from midnight to another time of day. Both settings apply proxy-wide, to every budget that resets on the calendar.

A background reset job applies the resets. It runs about every 10 minutes, finds every budget whose `budget_reset_at` has passed, sets its spend back to zero and schedules its next reset.

## How it works {#how-budget-resets-work}

```mermaid
flowchart LR
  accTitle: How LiteLLM schedules and applies a budget reset
  accDescr: When a budget gets a budget_duration, LiteLLM sets budget_reset_at to the next calendar boundary in the configured timezone and at the configured reset time. The reset job runs about every 10 minutes. When it finds budget_reset_at in the past, it resets the spend and moves budget_reset_at to the following boundary. Otherwise it waits for the next run.
  SET["budget_duration<br/>is set"] --> AT["budget_reset_at =<br/>next boundary in timezone,<br/>at the reset time"]
  AT --> JOB{"Reset job run:<br/>budget_reset_at<br/>has passed?"}
  JOB -->|No| WAIT["Wait about<br/>10 minutes"]
  WAIT --> JOB
  JOB -->|Yes| RESET["Spend back to 0,<br/>or overage carried"]
  RESET --> NEXT["budget_reset_at moves<br/>to the next boundary"]
  NEXT --> JOB
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

LiteLLM computes `budget_reset_at` when you set or change a `budget_duration`, using the timezone and reset time in effect at that moment, and again after each reset. A budget that has run out stays blocked until the reset job runs after `budget_reset_at`, so with default settings a reset can land up to about 10 minutes after the boundary. AI tool budgets and Customer Management `budget_limits` windows do not wait for the job, and roll over on the first request after the boundary. With [budget rollover](./budget_rollover.md) turned on, the reset carries overage into the next period instead of setting spend to zero. Each window in a [`budget_limits`](./budget_windows.md) list follows the same rules with its own `reset_at`.

## When to use it

Set `timezone` when your budgets are meant to follow your own calendar, so that a team in New York gets a fresh daily allowance at local midnight instead of at 19:00 or 20:00 the evening before. Set `budget_reset_time` to line resets up with something other than midnight, such as the start of the working day, so a daily cap that ran out overnight is back when people sit down at 09:00, or with an upstream provider's billing cutoff so LiteLLM's monthly spend matches the invoice. Tune the reset job when budgets must reopen closer to the boundary than 10 minutes, or when a very large number of budgets reset at the same moment.

Both settings are proxy-wide, so a proxy cannot reset one team in one timezone and another team in a different one. If you need a window that starts at each caller's first request rather than on a calendar boundary, [per-model budgets](./per_model_budgets.md) count their period from the first request instead. To give someone room before their next reset, use a [temporary budget increase](./temporary_budget_increase.md) rather than moving the reset.

## Supported scopes

| Scope | Supported | How to set it |
| --- | --- | --- |
| Whole proxy | Yes | `litellm_settings.budget_duration` next to `litellm_settings.max_budget`. |
| Organization | Yes | `budget_duration` on `/organization/new` or `/organization/update`. |
| Team | Yes | `budget_duration` on `/team/new` or `/team/update`, and each window in its `budget_limits`. |
| Team member | Yes | `team_member_budget_duration` on the team, or `budget_duration` on `/team/member_add` or `/team/member_update`. |
| Project | Yes | `budget_duration` on `/project/new` or `/project/update`. |
| Virtual key | Yes | `budget_duration` on `/key/generate` or `/key/update`, and each window in its `budget_limits`. Per-model budgets on the key count from their first request and ignore both settings. |
| Internal user | Yes | `budget_duration` on `/user/new` or `/user/update`, `litellm_settings.internal_user_budget_duration`, and each window in its `budget_limits`. |
| Customer | Yes | `budget_duration` on `/customer/new` or on the budget row named by its `budget_id`, or on a Customer Management budget, including its `budget_limits` windows. |
| Tag | Yes | `budget_duration` on `/tag/new` or `/tag/update`. Tag budgets in `litellm_settings.tag_budget_config` count from their first request and ignore both settings. |
| Model access group | Yes | `budget_duration` on `PUT /access_group/{access_group}/budget`. |
| AI tool | Yes | `budget_duration` of `1d`, `7d` or `30d` on `PUT /team/{team_id}/ai_tool_budgets`. The period rolls over on the first request after the boundary, not through the reset job. |
| Agent session | No | `max_budget_per_session` has no `budget_duration`. Its counter expires `LITELLM_MAX_BUDGET_PER_SESSION_TTL` seconds after the session's first spend, 3600 by default. |

## How to use it

### Choose a duration {#duration-formats}

`budget_duration` is a whole number followed by a unit, which is `s` for seconds, `m` for minutes, `h` for hours, `d` for days, `w` for weeks or `mo` for months. `hourly`, `daily`, `weekly` and `monthly` also work and mean `1h`, `24h`, `7d` and `30d`. The table shows when each kind of duration resets, using the configured timezone throughout.

| `budget_duration` | When it resets | Follows `budget_reset_time` |
| --- | --- | --- |
| `1d` | Every day | Yes |
| `24h`, `daily` and other whole days written in hours, such as `48h` | At midnight, every 1 or every N/24 days | No, always midnight |
| `7d`, `1w`, `weekly` | Every Monday | Yes |
| `30d`, `1mo`, `monthly` | On the 1st of every month | Yes |
| `12mo` | On 1 January | Yes |
| Other days or weeks, such as `2d`, `14d` or `2w` | That many days after the start of the day the budget was set or last reset | Yes |
| Other hours, such as `1h`, `6h` or `hourly` | Every N hours, the first period lined up with midnight | No |
| Minutes, such as `30m` | Every N minutes, the first period lined up with the top of the hour | No |
| Seconds, such as `10s` | Every N seconds, the first period lined up with the start of the minute | No |

Months other than `1mo` and `12mo`, such as `2mo`, and durations of zero are rejected. A budget with no `budget_duration` never resets.

### Configure the timezone {#configuring-the-timezone}

<SinceVersion v="1.82.0" />

Set the timezone for every budget reset in `config.yaml`. Without it, resets follow UTC.

```yaml title="config.yaml"
litellm_settings:
  max_budget: 100
  budget_duration: 30d
  timezone: "US/Eastern"
```

With this config the proxy-wide budget, and every other monthly budget, resets at midnight Eastern time on the 1st of each month. Restart the proxy after you change the timezone. Budgets keep the `budget_reset_at` they already have and switch to the new timezone from their next reset.

### Configure the reset time of day {#configuring-the-reset-time-of-day}

<SinceVersion v="1.95.0" />

Day, week and month budgets reset at midnight by default. Set `budget_reset_time` to the wall-clock time, in the configured `timezone`, that those resets should land on instead.

```yaml title="config.yaml"
litellm_settings:
  max_budget: 100
  budget_duration: 1d
  timezone: "US/Eastern"
  budget_reset_time: "09:00"
```

With this config, `1d` budgets reset at 09:00 Eastern every day, `7d` budgets on Monday at 09:00 and `30d` budgets on the 1st at 09:00. The value is a 24-hour `"HH:MM"` or `"HH:MM:SS"` string. Quote it, because YAML reads unquoted values such as `12:00` or `17:30` as numbers. A malformed value stops the proxy at startup rather than quietly falling back to midnight, so a typo shows up straight away. Durations written in hours, minutes or seconds ignore `budget_reset_time`, including `24h` and `daily`, so use `1d` for a daily budget that should reset at this time.

Resets follow daylight saving time in the configured timezone. A reset time that falls in the hour skipped when clocks go forward moves later by that hour, and one that occurs twice when clocks go back uses the first occurrence.

### Supported timezones {#supported-timezones}

Any [IANA timezone name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) works, read through Python's `zoneinfo` module. These are common ones.

| Timezone | Description |
| --- | --- |
| `UTC` | Coordinated Universal Time |
| `US/Eastern` | Eastern Time |
| `US/Pacific` | Pacific Time |
| `Europe/London` | UK Time |
| `Asia/Kolkata` | Indian Standard Time (IST) |
| `Asia/Bangkok` | Indochina Time (ICT) |
| `Asia/Tokyo` | Japan Standard Time |
| `Australia/Sydney` | Australian Eastern Time |

### Tune the reset job {#reset-job}

Each proxy instance schedules the reset job at startup, at a fixed interval between `general_settings.proxy_budget_rescheduler_min_time` and `general_settings.proxy_budget_rescheduler_max_time` seconds. The defaults are 597 and 605, and the random spread between them is at most 30 seconds. The `PROXY_BUDGET_RESCHEDULER_MIN_TIME` and `PROXY_BUDGET_RESCHEDULER_MAX_TIME` environment variables change the defaults, and the `general_settings` values win over them. This config checks for due resets every minute.

```yaml title="config.yaml"
general_settings:
  proxy_budget_rescheduler_min_time: 60
  proxy_budget_rescheduler_max_time: 60
```

A shorter interval reopens budgets closer to their boundary and adds database reads on every run. With Redis configured, one instance takes a lease and does the sweep for each run, and without Redis every instance sweeps. Each run resets keys, internal users including the proxy-wide budget, teams, then budget rows together with the organizations, projects, tags, model access groups, team members and customers that use them, and finally `budget_limits` windows. It reads `RESET_BUDGET_JOB_BATCH_SIZE` rows at a time, 500 by default. For keys, users, teams and budget rows it stops after `RESET_BUDGET_JOB_MAX_CHUNKS_PER_RUN` batches each, 100 by default, and leaves the rest to the next run.

`general_settings.disable_reset_budget: true` stops the job on that instance. Budgets then never reset unless another instance runs the job. The job needs a database, so a proxy without one never resets budgets.

### Check the next reset

`/key/info`, `/team/info` and `/user/info` return `budget_reset_at`, the time in UTC when the current period ends. Each window in a `budget_limits` list has its own `reset_at`.

```bash
curl 'http://0.0.0.0:4000/key/info?key=sk-...' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

## Limits

LiteLLM falls back to UTC without an error when it does not recognize the `timezone` name, so check a `budget_reset_at` after you set a new one.

[Per-model budgets](./per_model_budgets.md), [provider budgets](./provider_budget_routing.md) and tag budgets in `tag_budget_config` start their period at their first request and last the full duration from there, so neither setting changes when they reset.

`/budget/new` and `/customer/new` accept a `budget_reset_at` of your own for the first reset. Every reset after that follows the calendar rules above.

## Related

[Budgets and spend limits](./budgets.md) lists every scope that takes a `budget_duration`, [Multiple budget windows](./budget_windows.md) covers several periods on one object, [Budget rollover](./budget_rollover.md) covers what carries over at a reset, and the [config settings reference](./config_settings.md) lists `budget_reset_time` and the reset job settings.
