---
title: Temporary budget increase
description: Raise a virtual key's or team member's budget by a fixed USD amount until an expiry time, after which LiteLLM checks the original budget again.
---

# Temporary budget increase

<SinceVersion v="1.58.2" />

A temporary budget increase adds a fixed amount of USD to a virtual key's or team member's budget until an expiry time. You send `temp_budget_increase` and `temp_budget_expiry` together, and LiteLLM never edits the base budget, so there is nothing to undo afterwards.

## How it works

LiteLLM compares the expiry with the current UTC time on each request. Before the expiry it checks spend against the base budget plus the increase, and from then on against the base budget again. No job runs at the expiry, and the two fields stay stored. Spend made during the increase still counts afterwards, so a key that spent $130 under a $100 budget with a $50 increase is over budget once the increase ends, until its next reset or a higher `max_budget`. Responses to a key's requests carry the cap in force in the `x-litellm-key-max-budget` header.

`temp_budget_expiry` is a point in time, so a duration such as `30d` returns 422. It takes an ISO 8601 date or datetime, such as `2030-01-15` or `2030-01-15T18:00:00Z`, or a Unix timestamp in seconds. A value without a UTC offset is read as UTC, and a date alone means midnight UTC at the start of that day, so `2030-01-15` ends the increase as January 15 begins. Sending both fields again replaces the earlier increase, so increases do not add up.

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "temp_budget_increase": 25, "temp_budget_expiry": "2030-01-15T18:00:00Z"}'
```

## Supported scopes

| Scope | Set with | End it early with |
| --- | --- | --- |
| Virtual key | `/key/update`. The key needs a `max_budget`, its own or from its budget row. `/key/info` keeps showing the base `max_budget`, with the increase under `metadata`, and the Admin UI key form has no fields for it | `temp_budget_increase: 0` with any expiry, or an expiry in the past. Sending `null` for both leaves the stored increase in place |
| Team member <SinceVersion v="1.103.0" /> | `/team/member_update`, which a proxy admin, a team admin or an org admin of the team's organization can call, or **Temporary Budget Increase (USD)** and **Temporary Budget Expiry (UTC)** in the member's edit form | `null` for both fields |

A team member's increase adds to their own `max_budget_in_team`, or to the team's `team_member_budget` when they are on it, plus any [rollover credit](./budget_rollover.md). A member on a team default without a rollover cap stays on that default, so a later change to it still reaches them. Teams, internal users, organizations, projects and customers have no temporary increase, and [Customer Management](./customer_management/api_reference.md#budget-increase-requests) has its own increase requests.

## Limits

The increase raises only `max_budget`. A key's [budget windows](./budget_windows.md) and [per-model budgets](./per_model_budgets.md), and every other budget that covers the request, keep their caps.

A team member with neither their own budget nor a team default gets the increase as their whole cap until the expiry, so spend they already have in the team counts against it.

The expiry ignores `budget_duration`, so an increase that outlasts a reset applies to the next period as well.

On a key that another member owns, a team admin gets a 403 for these fields, even with `member_key_budgets`.
