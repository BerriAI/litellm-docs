# Budgets or spend reset unexpectedly

Use this page when the `spend` on keys, internal users, or teams drops back to 0 when nobody expected it to: every night at midnight, or all at once shortly after a version upgrade. LiteLLM resets spend for a row only when that row has a `budget_duration`, so the cause is almost always a `budget_duration` value that does not say what the admin meant. The two cases we see most are a blank or unparseable `budget_duration`, which LiteLLM treats as a reset at the next midnight, and rows that had a `budget_duration` but had never been scheduled, which an upgrade to v1.95.0 or later starts resetting.

The reset job only lowers the `spend` counter on the row. It does not delete request logs, so the spend a reset cleared is still visible in the Usage page and in `LiteLLM_SpendLogs`.

## How resets work

Every key, user, and team row carries a `budget_duration` (such as `30d`) and a `budget_reset_at` timestamp. A background job on the proxy looks for rows whose `budget_duration` is not `NULL` and whose `budget_reset_at` has passed, sets their `spend` back to 0, and computes the next `budget_reset_at` from the `budget_duration`. Customer, organization, and budget-tier budgets in `LiteLLM_BudgetTable` follow the same rule. A row with `budget_duration` set to `NULL` is never reset. See [budget reset times and timezones](../proxy/budget_reset_and_tz#duration-formats) for every accepted format and when each one resets.

The job selects rows with `NOT budget_duration IS NULL`, so an empty string `""` or a value such as `30 days` or `month` counts as a duration. When the job cannot parse it, the proxy logs this warning and schedules the reset for the next midnight, which turns the row into a daily reset ([issue #39368](https://github.com/BerriAI/litellm/issues/39368)):

```text
Unrecognized budget_duration ''; falling back to a next-midnight reset. Use the <int><unit> format (e.g. '1h', '7d', '30d', '1mo').
```

Current releases reject an unparseable or zero `budget_duration` with a 400 on `/key/generate`, `/key/update`, `/user/new`, `/user/update`, `/team/new`, `/team/update`, and the organization, customer, and budget endpoints. Rows written by older releases, by the Admin UI of an older release, or directly in the database keep their stored value, so they keep resetting every night until you fix them.

## Step 1: Search the proxy logs

Search the proxy logs for `Unrecognized budget_duration` and `Unparseable budget_duration`. Either message means at least one row has a value the reset job cannot read, and the quoted value tells you what to look for in Step 2. If you see neither message and the reset happened right after an upgrade, go to [Step 3](#step-3-check-for-a-one-time-reset-after-an-upgrade).

## Step 2: Find rows with a blank or invalid `budget_duration`

With thousands of rows the database is the fastest place to look. These queries list every row whose `budget_duration` is set but does not match `<number><unit>` with a unit of `s`, `m`, `h`, `d`, `w`, or `mo`, or one of the words `hourly`, `daily`, `weekly`, and `monthly`:

```sql
SELECT 'key' AS kind, token AS id, key_alias AS name, budget_duration, budget_reset_at, spend
FROM "LiteLLM_VerificationToken"
WHERE budget_duration IS NOT NULL
  AND budget_duration !~ '^[0-9]+(s|m|h|d|w|mo)$'
  AND lower(trim(budget_duration)) NOT IN ('hourly', 'daily', 'weekly', 'monthly')
UNION ALL
SELECT 'user', user_id, user_email, budget_duration, budget_reset_at, spend
FROM "LiteLLM_UserTable"
WHERE budget_duration IS NOT NULL
  AND budget_duration !~ '^[0-9]+(s|m|h|d|w|mo)$'
  AND lower(trim(budget_duration)) NOT IN ('hourly', 'daily', 'weekly', 'monthly')
UNION ALL
SELECT 'team', team_id, team_alias, budget_duration, budget_reset_at, spend
FROM "LiteLLM_TeamTable"
WHERE budget_duration IS NOT NULL
  AND budget_duration !~ '^[0-9]+(s|m|h|d|w|mo)$'
  AND lower(trim(budget_duration)) NOT IN ('hourly', 'daily', 'weekly', 'monthly')
UNION ALL
SELECT 'budget', budget_id, NULL, budget_duration, budget_reset_at, NULL
FROM "LiteLLM_BudgetTable"
WHERE budget_duration IS NOT NULL
  AND budget_duration !~ '^[0-9]+(s|m|h|d|w|mo)$'
  AND lower(trim(budget_duration)) NOT IN ('hourly', 'daily', 'weekly', 'monthly');
```

The `token` column holds the hash of the key, which `/key/info` and `/key/update` accept in place of the raw key. A duration of zero, such as `0d`, passes this filter but is also invalid, so look for those by eye in a `SELECT DISTINCT budget_duration` on each table.

To check one row through the API instead, read it back with the master key or an admin key and look at `budget_duration` and `budget_reset_at` in the response. A `budget_reset_at` at the next midnight next to a blank `budget_duration` confirms this case.

```bash
curl -s "http://localhost:4000/user/info?user_id=alice@example.com" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
curl -s "http://localhost:4000/team/info?team_id=<team_id>" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
curl -s "http://localhost:4000/key/info?key=<hashed_token>" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

Also check where new rows get their values. `default_internal_user_params` in `litellm_settings` seeds users created through SSO, JWT, or `/user/new`, so a blank `budget_duration` there gives every new user a daily reset. Remove the field or set it to a valid duration, and restart the proxy so the new value is loaded.

## Step 3: Check for a one-time reset after an upgrade

Before v1.95.0, a user or team that had a `budget_duration` but a `NULL` `budget_reset_at` was never picked up by the reset job, so its spend grew for the life of the row. Users created from `default_internal_user_params` or through `/user/new` were often stored this way. [PR #33623](https://github.com/BerriAI/litellm/pull/33623), shipped in the [v1.95.0 release](/release_notes/v1.95.0/v1-95-0), treats those rows as due. The first reset run after upgrading past it sets their spend to 0 and schedules the next reset from their `budget_duration`, so many users can reset at the same moment. From then on they reset on the schedule their `budget_duration` describes.

That is the configured behavior. If you did not want these users to reset, the `budget_duration` itself is the setting to change, as in Step 4. To see which durations your users carry and when the next reset is due for each, group them by `budget_duration`, and run the same query against `"LiteLLM_TeamTable"` for teams:

```sql
SELECT budget_duration, count(*) AS users, min(budget_reset_at) AS next_reset
FROM "LiteLLM_UserTable"
WHERE budget_duration IS NOT NULL
GROUP BY budget_duration;
```

## Step 4: Fix the value

Set each affected row to the duration you meant, or to `null` if it should never reset. Both are accepted by the update endpoints, and setting `null` also clears `budget_reset_at`:

```bash
curl -s -X POST http://localhost:4000/user/update \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "alice@example.com", "budget_duration": "30d"}'

curl -s -X POST http://localhost:4000/team/update \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"team_id": "<team_id>", "budget_duration": null}'

curl -s -X POST http://localhost:4000/key/update \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<hashed_token>", "budget_duration": "30d"}'
```

The update endpoints also compute `budget_reset_at` for the new duration, which is why they are the safer route. For thousands of rows with a blank value that should never reset, one statement per table is practical. Take a database backup first, and run it against the same tables the Step 2 query found rows in:

```sql
UPDATE "LiteLLM_UserTable"
SET budget_duration = NULL, budget_reset_at = NULL
WHERE trim(budget_duration) = '';
```

Do not set a new duration directly in SQL, since `budget_reset_at` would not be recomputed; use the update endpoints for that. Fixing the duration does not bring back the spend a reset already cleared from the counter, but `LiteLLM_SpendLogs` still holds the per-request spend for that period.

## Step 5: Confirm the fix

Run the Step 2 query again; it should return no rows. Read a fixed user or team back through `/user/info` or `/team/info`: a row set to `null` shows `"budget_duration": null` and `"budget_reset_at": null`, and a row set to `30d` shows a `budget_reset_at` that matches the [`30d` schedule](../proxy/budget_reset_and_tz#duration-formats) rather than the next midnight. After the next midnight passes, the `Unrecognized budget_duration` warning should no longer appear in the logs and `spend` on the fixed rows should still be climbing.
