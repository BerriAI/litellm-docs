---
title: Throttle over-budget keys
description: Keep an over-budget virtual key serving at a fraction of its TPM and RPM limits instead of rejecting it, and see who can turn throttling on.
---

# Throttle over-budget keys

<SinceVersion v="1.93.0" />

Throttling keeps a virtual key serving after its `max_budget` runs out, at a fraction of its TPM and RPM limits, instead of refusing it with a [`budget_exceeded` error](./budget_exceeded_errors.md). A proxy admin turns it on per key and sets the fraction for the whole proxy.

## How it works

LiteLLM decides on every request while it authenticates it. A key under its `max_budget` runs at its normal limits. A key at or over it is throttled only when `throttle_on_budget_exceeded` is on for the key, `budget_exceeded_throttle_percentage` is above 0 and at most 1, and the key has a `tpm_limit` or an `rpm_limit`. Otherwise the request is refused as usual.

A throttled request runs with the key's `tpm_limit` and `rpm_limit` multiplied by the percentage, rounded down and never below 1. LiteLLM scales the limits stored on the key for each request, so the reduction never compounds, and a request over the reduced limit gets the usual [rate limit](./rate_limits.md) 429. Spend keeps counting, so the key can end its budget period above `max_budget`. For a key that meets the conditions above, [budget reservation](./budget_reservation.md) drops the hold on the key's own budget whenever the hold would cross `max_budget`, even while the key is still under it, instead of trimming the hold or refusing the request. The throttle lifts when the key's spend resets at its `budget_duration`, or when its `max_budget` is raised above its spend.

Only a proxy admin can turn the flag on. When anyone else tries, `/key/generate` and `/key/update` return 403, and so do `/key/regenerate` and a flag sent inside `metadata` <SinceVersion v="1.114.0-rc.1" />. `/user/new` refuses the flag inside `metadata` when it creates a key <SinceVersion v="1.115.0" />. Bulk key endpoints report the refusal per key inside a 200 response. Anyone who may update the key can turn it off.

## Supported scopes

Virtual keys only, and only the key's own `max_budget`. The key's [budget windows](./budget_windows.md) and [per-model budgets](./per_model_budgets.md) still refuse, and so does every other budget the request falls under, such as its team's or user's.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `throttle_on_budget_exceeded` | The key, on `/key/generate` or `/key/update`, stored in its `metadata`. In the Admin UI, **Throttle on budget exceeded** under **Optional Settings** > **Rate Limit Settings** when you create a key, and on the key's edit page | Opts the key in |
| `budget_exceeded_throttle_percentage` | `litellm_settings` in `config.yaml`, `/config/field/update`, or **Router Settings** > **General** in the Admin UI | The fraction of `tpm_limit` and `rpm_limit` an over-budget key keeps. Unset, 0, negative or above 1 turns throttling off |
| `tpm_limit`, `rpm_limit` | The key | The limits that get scaled. A key with neither is refused, not throttled |

## Example

With `budget_exceeded_throttle_percentage: 0.1` in `litellm_settings`, this key keeps 60 requests and 20,000 tokens a minute once its $500 for the month is spent.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "key_alias": "support-bot",
    "max_budget": 500,
    "budget_duration": "1mo",
    "rpm_limit": 600,
    "tpm_limit": 200000,
    "throttle_on_budget_exceeded": true
  }'
```

## Limits

Only the key's own `tpm_limit` and `rpm_limit` are scaled. A key that has one of them is slowed on that one alone. `max_parallel_requests`, the key's per-model rate limits, and team, user and customer rate limits stay as they are. A percentage of 1 keeps an over-budget key at full speed, capped only by its other budgets, so pick a value well below 1.
