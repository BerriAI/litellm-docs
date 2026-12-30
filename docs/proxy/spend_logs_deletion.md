# Maximum Retention Period for Spend Logs

This walks through how to set the maximum retention period for spend logs. This helps manage database size by deleting old logs automatically.

Retention and cleanup are open source. Every setting on this page works without an enterprise license, and the cleanup job does not check license state before it runs.

### Requirements

- **Postgres** (for log storage)
- **Redis** *(optional)*: required only if you're running multiple proxy instances and want to enable distributed locking

## Usage

### Setup

Add this to your `proxy_config.yaml` under `general_settings`:

```yaml title="proxy_config.yaml"
general_settings:
  maximum_spend_logs_retention_period: "7d"  # Keep logs for 7 days

  # Optional: prune per-tag daily spend rollups older than this
  maximum_daily_tag_spend_retention_period: "90d"

  # Optional: permanently delete per-day usage rows of users, teams, organizations, agents,
  # customer members and the global total older than this. Use 30d or longer, and a few days longer than the spend log period
  maximum_daily_spend_retention_period: "90d"

  # Optional: set how frequently cleanup should run - default is daily
  maximum_spend_logs_retention_interval: "1d"  # Run cleanup daily

  # Optional: set exact time for cleanup (Cron syntax)
  maximum_spend_logs_cleanup_cron: "0 4 * * *" # Run at 04:00 AM daily

  # Optional: bound how much work a single run may do
  maximum_spend_logs_cleanup_batch_size: 1000   # Rows per DELETE statement
  maximum_spend_logs_cleanup_max_batches: 500   # DELETE statements per table per run
  maximum_spend_logs_cleanup_run_budget: "5m"   # Wall clock for the whole run
  maximum_spend_logs_cleanup_batch_timeout: "30s" # statement_timeout and lock_timeout per batch

  # Optional: a second rule, by size. Independent of the retention period, a row goes when either rule says so
  maximum_spend_logs_size: "180GB"                 # Start cleaning when the spend-log tables hold more live data than this
  maximum_spend_logs_cleanup_target_size: "20GB"   # Delete the oldest rows until they hold less than this
  maximum_spend_logs_size_check_interval: "1d"     # How often the size is checked (ignored when the cron above is set)

  # Optional: Redis for distributed locking across multiple proxy instances
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
```

See [Coordination Redis](./coordination_redis.md) for cluster, Sentinel, and environment-variable options.

### When the job runs

The cleanup job exists only if you ask for it. It is registered at proxy startup when any of `maximum_spend_logs_retention_period`, `maximum_autorouter_session_retention_period`, `maximum_health_check_retention_period`, `maximum_daily_tag_spend_retention_period` or `maximum_daily_spend_retention_period` is set, and not otherwise; `maximum_spend_logs_size` registers the separate size check job described below. Setting one of them later through `/config/update` registers the job on the next config sync without a restart. With none set, nothing is ever deleted, no matter what the batch, budget, or interval settings say

When a retention period is set and `maximum_spend_logs_cleanup_cron` is not, the schedule is an interval rather than a time of day, taken from `maximum_spend_logs_retention_interval` (default `1d`). The schedule lives in the database, not in any one process. Every proxy worker polls the `LiteLLM_ScheduledJobRun` table every `SCHEDULED_JOB_POLL_INTERVAL_SECONDS` (default 30) and, under a Postgres advisory lock for the job's lock group, plans the next occurrence and claims it. There is one `PENDING` row per job at a time, the claiming worker flips it to `RUNNING` with its identity in `claimed_by` (`<host>:<pid>:<id>`), and the row ends as `SUCCEEDED` or `FAILED` with a `finished_at`. The next occurrence is planned one interval after that `finished_at`, so a restart does not reset the wait and a fleet of pods never runs the same occurrence twice. The first run after you enable retention lands on the next poll, about 30 seconds later, not a full interval later. Set `maximum_spend_logs_cleanup_cron` if you want the job pinned to a quiet hour instead; cron schedules are evaluated in UTC. The retention job and the size check job share one lock group, so one never starts while the other is running. Redis plays no part in this

### The size rule

A retention period alone cannot protect a disk: a traffic spike can fill it long before any row is 30 days old, and the retention job never looks at how much space the rows take. `maximum_spend_logs_size` adds a second, independent rule. On every check the job reads what `LiteLLM_SpendLogs` and `LiteLLM_SpendLogToolIndex` take on disk (heap, indexes and TOAST, partitions included) from the Postgres catalog, the same number `SELECT pg_size_pretty(pg_total_relation_size('"LiteLLM_SpendLogs"'))` prints, and if the live data is over the limit it deletes the oldest spend logs first, with their tool-index rows, until the tables are under `maximum_spend_logs_cleanup_target_size`. With the target unset, a run stops as soon as the tables are back under the limit, so the next check may trigger again as soon as traffic pushes them over; set the target below the limit if you want quiet between runs. The two tables are the whole measurement. `LiteLLM_SpendLogGuardrailIndex` is not counted and the size rule does not delete from it, so only the retention period bounds that table. The rest of the database is not counted, so compare the number against your spend-log storage, not your total database size.

The size check has its own schedule. With `maximum_spend_logs_size` set and no cron, a `spend_log_size_check_job` runs every `maximum_spend_logs_size_check_interval` (default `1d`, plus the same random offset). A `1d` check only catches a spike a day late, so a deployment that fears spikes sets something like `"10m"`: a check is one catalog read and costs nothing when the tables are under the limit. With `maximum_spend_logs_cleanup_cron` set there is one schedule for both rules and the cron run does the size pass after the age pass.

A size-triggered run is bounded exactly like a retention run, by the same `maximum_spend_logs_cleanup_batch_size`, `maximum_spend_logs_cleanup_max_batches`, `maximum_spend_logs_cleanup_run_budget` and `maximum_spend_logs_cleanup_batch_timeout`. At the defaults that is at most 500,000 rows per run, roughly 1 GB a day at 2 KB per row, which is not enough to take a table from 180 GB to 20 GB in a useful time. Raise `maximum_spend_logs_cleanup_max_batches` and shorten the check interval when the backlog is large; the run summary's `above_target` tells you how much is left. On a partitioned table (`use_spend_logs_partitioning: true`) the size pass drops the oldest fully elapsed day partitions first, re-measuring after each, because a `DROP` returns its disk at once, and only then deletes rows.

Deleting rows does not shrink the table file. A deleted row becomes a dead tuple that still occupies its page until autovacuum turns it into free space for new rows, and even then the file keeps its size, so `pg_total_relation_size` does not move when rows are deleted and Postgres has no cheap number for how many bytes of a file are live. The job therefore keeps its own count. It stores one row in `LiteLLM_Config` (`param_name` `spend_logs_size_cleanup_state`) with the bytes it knows are reclaimable, the space inside the files that holds no live row, and rolls it forward on every check from the catalog's cumulative counters in `pg_stat_user_tables`: every row deleted since the last check (`n_tup_del`, whether by this job, the retention rule or anyone else) adds its average size, every row inserted beyond what the files grew by (`n_tup_ins`) takes it away again because it was written into free space, and a file that shrank (someone ran `VACUUM FULL`) gives the shrink back. Live bytes are the allocated bytes minus that count, which is what the limit and the target are compared against, and it does not change when autovacuum runs. On the very first check, or after the counters were reset (as after a crash), the count starts from the dead rows Postgres still knows about, so a table whose free space autovacuum reclaimed before the size rule was turned on looks fully live on that first check and may be cleaned once more than needed, within one run's `maximum_spend_logs_cleanup_max_batches`. When the row counters are entirely empty while the file holds data the job logs a warning and skips the pass; `ANALYZE "LiteLLM_SpendLogs"` repopulates them. The run summary prints `allocated_before`, `estimated_live_before`, `allocated_after`, `estimated_live_after`, `reclaimable_after`, `target`, `target_reached` and `above_target`, and when rows were deleted it reminds you that only `VACUUM FULL` or `pg_repack` on the two tables returns the allocated bytes to the filesystem. LiteLLM never runs either, because both rewrite the table under an exclusive lock.

### What gets deleted

A run prunes these tables, each on the cutoff implied by its retention setting:

| Table | Time column | Retention setting |
| --- | --- | --- |
| `LiteLLM_SpendLogs` | `startTime` | `maximum_spend_logs_retention_period` |
| `LiteLLM_SpendLogToolIndex` | `start_time` | `maximum_spend_logs_retention_period` |
| `LiteLLM_SpendLogGuardrailIndex` | `start_time` | `maximum_spend_logs_retention_period` |
| `LiteLLM_AutoRouterSession` | `last_turn_at` | `maximum_autorouter_session_retention_period` |
| `LiteLLM_AutoRouterUserSession` | `last_turn_at` | `maximum_autorouter_session_retention_period` |
| `LiteLLM_AutoRouterDailySpend` | `date` | `maximum_autorouter_session_retention_period` |
| `LiteLLM_HealthCheckTable` | `checked_at` | `maximum_health_check_retention_period` |
| `LiteLLM_DailyTagSpend` | `date` | `maximum_daily_tag_spend_retention_period` |
| `LiteLLM_DailyUserSpend` | `date` | `maximum_daily_spend_retention_period` |
| `LiteLLM_DailyTeamSpend` | `date` | `maximum_daily_spend_retention_period` |
| `LiteLLM_DailyOrganizationSpend` | `date` | `maximum_daily_spend_retention_period` |
| `LiteLLM_DailyAgentSpend` | `date` | `maximum_daily_spend_retention_period` |
| `LiteLLM_DailyCustomerMemberSpend` | `date` | `maximum_daily_spend_retention_period` |
| `LiteLLM_DailyGlobalSpend` | `date` | `maximum_daily_spend_retention_period` |

`LiteLLM_SpendLogToolIndex` and `LiteLLM_SpendLogGuardrailIndex` rows are derived from spend logs, so they expire on the same cutoff as the log rows they point at. Auto-router session rollups carry their own retention setting and their own cutoff. Setting only `maximum_autorouter_session_retention_period` is enough to register the job, in which case spend logs are left untouched and only session rollups are pruned

`LiteLLM_SpendLogGuardrailIndex` holds one row per request for each guardrail that ran on it and backs the Logs tab of the Guardrails Monitor. Its rows are pruned from v1.112.0 onward. Pruned requests leave the Logs tab, and the overview counts are unaffected

`LiteLLM_DailyTagSpend` holds one row per tag, model and calendar day and backs the Tag Usage page. Its `date` column is a `YYYY-MM-DD` string, so the cutoff is a day: rows whose day is strictly older than the day the retention period reaches back to are deleted, and the horizon day itself is kept. With `maximum_daily_tag_spend_retention_period` unset the table is never touched, which is the pre-existing behavior. Tag budgets are enforced from lifetime counters and are unaffected by this pruning, but the Tag Usage chart can no longer show days that were deleted

### Daily usage retention

<SinceVersion v="1.117.0" />

`maximum_daily_spend_retention_period` prunes the per-day usage rows that back the Usage pages and the daily activity APIs, such as `/user/daily/activity`, `/team/daily/activity`, `/organization/daily/activity` and `/agent/daily/activity`. It follows the same day rule as the tag setting: rows whose day is strictly older than the day the period reaches back to are deleted, and the horizon day itself is kept. It has no schedule of its own. It runs inside the cleanup job above, on that job's schedule, lock, batch size and run budget, and with the setting unset none of these tables is ever touched. Sharing the run budget means the spend log rule gets less time per run once this is on, which `maximum_spend_logs_cleanup_run_budget` offsets. A large backlog drains over several runs, at most `maximum_spend_logs_cleanup_max_batches` batches per table per run, and until it is gone old days stay readable with some of their rows already deleted.

**Recommended:** set `maximum_daily_spend_retention_period` to `30d` or longer, and at least 5 days longer than `maximum_spend_logs_retention_period`. For example, keep spend logs for `30d` and daily usage for `35d`. Upgrade every proxy pod before you turn the setting on.

:::danger This deletes usage data for good

Turning this setting on permanently deletes all per-day usage data older than the retention period for users, teams, organizations, agents, customer members and the proxy-wide global total. There is no dry run and no undo, and a value set through `/config/update` starts deleting on the next cleanup run without a restart. Export older usage first if you have to keep it.

Use `6mo` for six months and `6m` for six minutes. Check the spelling before you save. The parser can ignore trailing characters, so it reads `1m0` (with a zero) as one minute. A one-minute period can delete every day before today.

:::

Three things are left alone on purpose. Budgets are enforced from the stored spend counters on keys, users, teams and customers, so pruning does not change a spend total or a budget decision. The per-day rows of customers (end users) in `LiteLLM_DailyEndUserSpend` are not deleted, because budget resets depend on them. Tag rows follow only `maximum_daily_tag_spend_retention_period`.

#### Reports and alerts that need older days

A report is wrong when it looks back further than the retention period. It does not fail or show a warning. It calculates from the days that are left. Budget periods do not matter here, only how far each report looks back.

For example, the Slack spend anomaly alert adds up a user's previous 7 days, divides by 7, and fires when today's spend is more than 3 times that average. A user who spends a steady $100 a day has an average of $100, so no alert fires. With a period of `1d`, only yesterday's $100 is left. The average becomes $100 / 7, about $14, and today's $100 looks like a spike even though the user's spend did not change.

| Report or alert | Looks back | When the period is shorter |
| --- | --- | --- |
| Slack anomaly alert | 7 days by default | The average is too low, so false alerts can fire |
| Performance alerts | 7 days | Alerts can fire early or stop |
| Spend capture rate | 9 days by default | The rate reads low and can alert |
| Slack monthly spend alert | To the first day of the month | The month's total is too low, so an alert can be missed |
| User agent analytics | 30 days | The per-user table is too low when no tag filter is set, and a user whose only requests were on deleted days is not listed |
| Model deprecation emails | 30 days | Request counts are too low, and a person whose only requests were on deleted days gets no email |
| ROI calculator | Its backfill window | Less spend is divided by the same merged work |
| Usage pages and APIs | The dates you pick | Deleted days are missing |
| Spend Per User Within Team | The dates you pick | Deleted days are missing when the card loads from daily usage |
| Cost export backfills | The dates you pick | CloudZero, Vantage and FOCUS exports miss the deleted days |
| Auto-router dashboard | The dates you pick | Total savings drop, while the per-router rows stay full |
| Gateway error activity | The dates you pick | The caller breakdown no longer adds up to its totals |
| Project model spend | The project's lifetime | `model_spend` in `/project/info` covers only the days you keep, whatever the period is |
| Key owner recovery | All days | Can find no owner, or name one owner for a key that had two |

If you raise the anomaly baseline (`spend_anomaly_baseline_days`), the spend capture window (`lookback_days` plus `settle_days`) or the ROI backfill, keep a period longer than the longest of them. The performance alerts affected are the ones for users, teams and keys.

#### Spend log listings by user or team

Spend log listings filtered by user or team (`/spend/logs/v2` and `/spend/logs/ui`) get slower when their date range reaches deleted days. So does the Spend Per User Within Team card (`/team/spend/by_user`) on versions where it still loads from spend logs. Spend logs have no index on user or team, so LiteLLM normally reads the daily usage rows to find which keys the user or team used, then fetches only those keys' logs through an index. Once the daily rows are deleted, that list of keys can miss keys that were deleted since, and their logs would disappear from the listing. LiteLLM then skips the shortcut and reads every log in the date range. The listing stays complete, but it takes longer, and it answers 503 if it passes the 30 second read timeout.

The cost depends on how many logs the range holds and on whether Postgres has them in memory. In a test with 6 million logs over 30 days (200,000 a day, 11 GB without stored prompts), listing one typical user's last 30 days took 3.6 seconds instead of 0.07 with the table in memory. Read from a disk at about 120 MB/s, it took about 100 seconds instead of 5, which is past the timeout. Short ranges are not affected: with a period of `30d`, the Logs page presets, which go up to 7 days, stay fast.

Using the same period for spend logs and daily usage does not avoid this. LiteLLM checks one day before the start of the range, so with both set to `30d`, a listing that starts 30 days ago still reaches a deleted day and reads all 30 days of logs. Keep daily usage a few days longer than spend logs instead:

| Spend log period | Daily usage period | From 30 days ago | From 90 days ago |
| --- | --- | --- | --- |
| `30d` | `30d` | Slower | Slower |
| `30d` | `35d` | Normal speed | Slower |
| `90d` | `35d` | Normal speed | Slower |
| `90d` | `95d` | Normal speed | Normal speed |

A range that starts before the daily usage period is always slower, even when the spend logs from those days are gone too. A shorter spend log period limits how many logs that slower read has to go through. If a listing times out, pick a shorter date range.

#### Upgrades and rollbacks

Turn the setting on only after every proxy pod runs a version that has it. An older pod ignores the setting but shares the database, so it has neither safeguard: its listings by user or team can miss logs from deleted keys for pruned days, and its PTU catch-up writes pruned days back every night. The same holds after a rollback to an older version, because pruned rows do not come back.

Before a run deletes anything it records the day it is pruning before, in one `LiteLLM_Config` row (`param_name` `daily_spend_rollups_pruned_before`), and that day only ever moves forward. It stays in place when you lengthen the period or unset it, because the deleted rows do not come back, so listings that reach those days stay slower. The PTU flat cost catch-up never back-fills a day before the recorded day, so it does not recreate rows the cleanup removed.

### Configuration Options

#### `maximum_spend_logs_retention_period` (required)

How long logs should be kept before deletion. Supported formats:

- `"7d"` – 7 days
- `"24h"` – 24 hours
- `"60m"` – 60 minutes
- `"3600s"` – 3600 seconds

#### `maximum_spend_logs_retention_interval` (optional)

How often the cleanup job should run. Uses the same format as above. If not set, cleanup will run every 24 hours if and only if `maximum_spend_logs_retention_period` is set.

#### `maximum_spend_logs_cleanup_cron` (optional)

Schedule the cleanup using standard cron syntax. This takes precedence over `maximum_spend_logs_retention_interval`.

Examples:
- `"0 4 * * *"` – Run at 04:00 AM daily
- `"0 0 * * sun"` – Run at midnight every Sunday
- `"*/30 * * * *"` – Run every 30 minutes

:::warning[Use day names in the weekday field]

Use day names (`sun`, `mon`, ...) instead of numbers in the weekday field. LiteLLM schedules the cleanup with APScheduler, which numbers weekdays 0=Monday through 6=Sunday, while standard cron uses 0=Sunday through 6=Saturday. Numeric weekday values are not translated between the two conventions, so `"0 0 * * 0"` fires on Monday, not Sunday. Day names mean the same thing in both conventions and always behave as expected.

:::

The four settings below bound how much work a single run may do. Each one also has an environment variable, which sets that setting's default. The two are not interchangeable: when both are present the `general_settings` key wins, per key. Anything the duration parser rejects, and anything non-positive, falls back to the default

#### `maximum_spend_logs_size` (optional)

The size rule. A storage size such as `"180GB"`, `"512MB"` or `"1.5TB"`, in powers of 1024 like `pg_size_pretty`. When `LiteLLM_SpendLogs` plus `LiteLLM_SpendLogToolIndex` hold more live data than this, the oldest spend logs are deleted first until the tables are under `maximum_spend_logs_cleanup_target_size`. Unset means no size rule. Independent of `maximum_spend_logs_retention_period`: a row is deleted when either rule says so.

#### `maximum_spend_logs_cleanup_target_size` (optional)

The level a size-triggered run deletes down to, for example `"20GB"`. Must be below `maximum_spend_logs_size`; a target at or above it is logged at `ERROR` and the run cleans down to `maximum_spend_logs_size` instead. Unset means the same thing: the run stops as soon as the tables are back under the limit.

#### `maximum_spend_logs_size_check_interval` (optional)

How often the size rule is checked. Defaults to `1d`. Ignored when `maximum_spend_logs_cleanup_cron` is set, which then drives both the age and the size cleanup.

#### `maximum_spend_logs_cleanup_batch_size` (optional)

How many rows each `DELETE` statement removes. Default is `1000`. Environment default: `SPEND_LOG_CLEANUP_BATCH_SIZE`

#### `maximum_spend_logs_cleanup_max_batches` (optional)

How many `DELETE` statements the job issues per table per run, exactly that many and no more. Default is `500`, so at the default batch size a run removes at most 500,000 rows from each table it prunes. Environment default: `SPEND_LOG_RUN_LOOPS`

#### `maximum_spend_logs_cleanup_run_budget` (optional)

Wall-clock budget for the whole run, in the same duration format as the retention period. Default is `5m`. The budget covers every table the run touches rather than each table separately, so spend logs draw on it first and whatever is left over goes to the tool index, the guardrail index and the session rollups. When the budget is spent the run stops where it is and the remaining backlog waits for the next tick. Environment default: `SPEND_LOG_CLEANUP_RUN_BUDGET_SECONDS`, expressed in seconds

#### `maximum_spend_logs_cleanup_batch_timeout` (optional)

Postgres `statement_timeout` and `lock_timeout` applied to each statement the job issues. Default is `30s`. A statement that cannot finish, or cannot take its lock, inside this window is cancelled by the database instead of holding a lock while user traffic queues behind it. Environment default: `SPEND_LOG_CLEANUP_BATCH_TIMEOUT_SECONDS`, expressed in seconds

:::warning[Keep the batch timeout above what one batch legitimately needs]

A cancelled statement counts as a batch failure, and `SPEND_LOG_CLEANUP_MAX_CONSECUTIVE_BATCH_FAILURES` failures in a row (default 3) abort the run. Set the timeout below the time a batch honestly needs and every batch is cancelled, so the run aborts having deleted nothing and logs `Aborting LiteLLM_SpendLogs cleanup after 3 consecutive batch failures; total deleted before abort: 0`. If you raise `maximum_spend_logs_cleanup_batch_size`, check that the timeout still leaves the larger statement room to finish

:::

## How it works

### Step 1. Claim and lease

Each run is one `LiteLLM_ScheduledJobRun` row. The worker that claims it holds a lease of `maximum_spend_logs_cleanup_run_budget` plus `SCHEDULED_JOB_LEASE_GRACE_SECONDS` (300s + 300s by default), recorded in `lease_expires_at`. While that row is `RUNNING`, no worker on any pod starts the retention job or the size check job. When the run completes the worker marks the row `SUCCEEDED`, or `FAILED` if it raised

If the pod dies mid-run, the row stays `RUNNING` until the lease expires. The next worker to poll then marks it `FAILED`, logs `Scheduled job spend_log_cleanup run <id> lost its lease; marked FAILED`, and plans the next occurrence from that moment. On a graceful shutdown (SIGTERM) the in-flight run is cancelled within `SCHEDULED_JOB_SHUTDOWN_FINISH_TIMEOUT_SECONDS` plus `SCHEDULED_JOB_SHUTDOWN_CANCEL_TIMEOUT_SECONDS` (5s + 5s by default), its row is marked `FAILED` right away, and the next run resumes from the same cutoff on whichever pod claims it. Nothing here needs Redis, and the same guarantees hold with one pod or twenty

To see what ran, where, and how long it took:

```sql
SELECT job_name, status, claimed_by, scheduled_for, claimed_at, finished_at
FROM "LiteLLM_ScheduledJobRun"
ORDER BY scheduled_for DESC
LIMIT 20;
```

The table keeps the last `SCHEDULED_JOB_RUN_HISTORY_LIMIT` (default 1000) finished rows per job

### Step 2. Batch Deletion

Once cleanup starts:

- It calculates the cutoff date using the configured retention period
- Deletes logs older than the cutoff in batches (default size `1000`)
- Adds a short delay between batches to avoid overloading the database

![Batch deletion of old logs](../../img/spend_log_deletion_multi_pod.jpg)  
*Batch deletion of old logs*

### Step 3. Bounds

Left unbounded, a single run against a large table is a long stream of heavy write transactions that can saturate the database it is cleaning. Every run is bounded three ways at once and stops at whichever bound it reaches first: `maximum_spend_logs_cleanup_batch_size` rows per `DELETE` (default 1000), `maximum_spend_logs_cleanup_max_batches` statements per table (default 500), and `maximum_spend_logs_cleanup_run_budget` of wall clock for the run as a whole (default `5m`). At the defaults that comes to at most 500,000 rows per table and at most five minutes of work

The budget is checked between statements, so it decides when the job stops issuing new work. What bounds a statement already in flight is `maximum_spend_logs_cleanup_batch_timeout`, applied as the Postgres `statement_timeout` and `lock_timeout` on every statement the job issues, the outstanding-rows probe included. The honest consequence of checking between statements is that a run can overrun its budget by at most one batch timeout, so size the budget knowing the real ceiling is the budget plus one timeout. Stopping early is expected. The run resumes from the same cutoff on the next tick, so a backlog drains across several runs

Each bound has an environment variable that sets its default, listed below with the two failure-handling knobs. Where a `general_settings` key exists for the same bound, that key overrides the environment default:

| Environment variable | Default | Description |
| --- | --- | --- |
| `SPEND_LOG_CLEANUP_BATCH_SIZE` | `1000` | Rows deleted per `DELETE` statement |
| `SPEND_LOG_RUN_LOOPS` | `500` | Maximum `DELETE` statements per table per run |
| `SPEND_LOG_CLEANUP_RUN_BUDGET_SECONDS` | `300` | Wall-clock budget in seconds for the whole run, shared across every table it cleans |
| `SPEND_LOG_CLEANUP_BATCH_TIMEOUT_SECONDS` | `30` | Postgres `statement_timeout` and `lock_timeout` in seconds for every statement the job issues |
| `SPEND_LOG_CLEANUP_REMAINING_COUNT_CAP` | `100000` | Upper bound on the outstanding-rows probe, so reporting the backlog cannot itself become an expensive scan |
| `SPEND_LOG_CLEANUP_MAX_CONSECUTIVE_BATCH_FAILURES` | `3` | Consecutive batch failures tolerated before the run aborts |
| `SPEND_LOG_CLEANUP_BATCH_FAILURE_BACKOFF_SECONDS` | `0.5` | Pause after a failed batch before retrying |

### Metrics

The job reports what it did through Prometheus, so you can tell a healthy steady state from a backlog that keeps growing. Every metric is labelled by `table` except the last, which is labelled by `outcome`:

| Metric | What it tells you |
| --- | --- |
| `litellm_spend_log_cleanup_rows_deleted_total` | Rows removed, per table |
| `litellm_spend_log_cleanup_batch_duration_seconds` | How long individual batches take, which is what you watch when tuning batch size |
| `litellm_spend_log_cleanup_rows_remaining` | Expired rows still waiting after the run |
| `litellm_spend_log_cleanup_batch_failures_total` | Failed batches, including statements cancelled by the batch timeout |
| `litellm_spend_log_cleanup_runs_total` | Runs by `outcome`: `completed`, `budget_exhausted`, `batch_cap_reached`, `skipped_locked`, `skipped_disabled`, or `aborted` |
| `litellm_spend_log_storage_bytes` | The spend-log tables as last measured, by `measure`: `allocated` (what the files take on disk), `estimated_live` (allocated bytes minus the reclaimable count), `above_target` (estimated live bytes still above the size target, 0 once reached) |

`rows_remaining` is the one to alert on. Flat or near zero means retention is keeping up, and a rising line means it is not. Read it together with `runs_total`: a healthy deployment sits at `completed`, while a steady stream of `budget_exhausted` or `batch_cap_reached` says the run is being cut short every tick and the knobs need raising

The probe behind `rows_remaining` is bounded by `SPEND_LOG_CLEANUP_REMAINING_COUNT_CAP` (default 100000). It stops counting at the cap so that reporting the backlog never itself becomes a full scan of a large table, which means a table with more expired rows than the cap reports exactly the cap. Treat the value as a floor once it sits at 100000

## Large tables

### Indexing

`LiteLLM_SpendLogs` ships with indexes on `startTime` and on `(startTime, request_id)`, which is what the delete batch needs, so there is nothing to add for retention on a default schema. On a seeded 2,000,000-row table the per-batch plan is an index scan on `LiteLLM_SpendLogs_startTime_idx` feeding a nested loop, about 1.8 ms for a 1000-row batch

So the batch itself is cheap, and a slow run is rarely a sign of a bad plan. What a large backlog actually costs you is WAL volume and the autovacuum load created by the dead tuples the deletes leave behind. On that same table, a run that removed roughly 500,000 rows in 111 seconds left around 1,000,000 dead tuples across the spend log and tool index tables, which is enough to keep autovacuum busy on both of them well after the run finished. Tune for that, not for the delete plan

### Sizing the knobs

Batch size trades lock duration and WAL record size against throughput. Bigger batches delete more rows per statement and spend proportionally less time in the fixed pause between batches, at the cost of holding row locks longer and giving `maximum_spend_logs_cleanup_batch_timeout` less headroom. Max batches caps how much a single run can ever delete from one table, and the run budget caps how long the whole run may hold the database's attention regardless of how the other two are set

The pause between batches, a fixed 0.1s, dominates the per-batch cost at the default batch size, which puts throughput near 10,000 rows per second and makes the 500-batch cap, not the five-minute budget, the binding limit at defaults

Take a deployment ingesting 5,000,000 spend log rows a day with 30 day retention. In steady state each daily run has to delete about a day of rows, so the default cap of 500,000 leaves retention permanently behind and the table grows without bound. Raising `maximum_spend_logs_cleanup_batch_size` to `5000` and `maximum_spend_logs_cleanup_max_batches` to `2000` lifts the ceiling to 10,000,000 rows and takes the run to roughly 110 seconds for 5,000,000 rows, comfortably inside the default `5m` budget, with each statement still finishing far inside the 30s batch timeout. Check `litellm_spend_log_cleanup_rows_remaining` after a few days: if it trends flat you are keeping up, and if it climbs run the cleanup more often with `maximum_spend_logs_retention_interval` rather than making batches larger still

### Draining a large backlog

Turning retention on for the first time against a table that already holds months of history is the case worth planning. A run stops at its budget and picks up from the same cutoff on the next tick, so the backlog does drain on its own, just over many runs. Left at the defaults with a daily interval, a 100,000,000-row backlog would take months

To drain it faster, raise `maximum_spend_logs_cleanup_run_budget` and `maximum_spend_logs_cleanup_max_batches` during a maintenance window, watch replication lag and autovacuum on the spend log tables while it runs, then put both back to their defaults. Draining in a window you control is much easier to reason about than discovering the same work in the middle of a peak hour

If the table is large because volume is genuinely high, rather than because retention was off, converting it to a partitioned table is the better answer. Retention then drops whole partitions instead of deleting rows, which frees disk immediately and leaves no dead tuples to vacuum, and none of the batch or budget knobs matter for the data that a partition drop reclaims. See below

## Partitioning for high-volume deployments

At high request volume (millions of rows per day), retention via `DELETE` becomes a problem. Deleting rows does not return disk to the operating system; it leaves dead tuples ("tombstones") that autovacuum has to reclaim later. When writes outpace autovacuum, the table keeps growing on disk even though the logical row count is bounded, and `LiteLLM_SpendLogs` can reach hundreds of GB in a month.

The fix is native Postgres range partitioning on `startTime`. With a partitioned table, retention drops whole partitions with `DROP TABLE`, an instant metadata operation that frees disk immediately, with no tombstones and no vacuum. With `general_settings.use_spend_logs_partitioning: true` set and the table actually partitioned, the same cleanup job switches from batched deletes to dropping expired partitions, and it pre-creates upcoming partitions on each run so writes always have a partition to land in; both conditions are required, detection alone does not flip the behavior.

This is opt-in. The default schema is not partitioned, so existing deployments are unaffected until you convert the table.

Only `LiteLLM_SpendLogs` can be partitioned. The tool index and guardrail index tables are always pruned with batched deletes.

Partition maintenance interacts with the run budget in one way worth knowing. The job only starts partition maintenance while the run still has budget left, and a run that is already over skips it until the next tick. Once a drop is running the budget cannot cut it short, because dropping a partition is DDL that holds an `ACCESS EXCLUSIVE` lock and has to run to completion. Everything else the job does is interruptible between statements, so this is the single piece of work a budget cannot bound mid-flight

### Converting the table

Partitioning a populated table cannot be done in place, so the conversion renames the existing table aside and creates a fresh partitioned table. The partition key must be part of the primary key, so the primary key becomes the composite `("request_id", "startTime")`; LiteLLM's spend-log write path uses `INSERT ... ON CONFLICT DO NOTHING`, which is compatible with this.

Run the runbook in [`db_scripts/partition_spend_logs.sql`](https://github.com/BerriAI/litellm/blob/main/litellm/scripts/db/partition_spend_logs.sql) against your database (test on a staging copy and take a backup first). It creates the partitioned parent, the composite primary key, the `startTime` index, and a `DEFAULT` partition as a safety net for any out-of-range rows.

After converting, set a retention period as shown above and the cleanup job manages partitions for you.

### Tuning

| Environment variable | Default | Description |
| --- | --- | --- |
| `SPEND_LOG_PARTITION_INTERVAL` | `day` | Partition granularity: `day`, `week`, or `month`. Use `day` for high-volume tables so retention is precise and individual partitions stay manageable. |
| `SPEND_LOG_PARTITION_PRECREATE_AHEAD` | `7` | How many future partitions to pre-create on each cleanup run. |

A partition is only dropped once its entire time range is older than the retention cutoff, so effective retention is rounded up to the partition granularity.
