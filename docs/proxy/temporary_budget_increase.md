---
title: Temporary budget increase
description: Raise a virtual key's or team member's budget by a fixed amount until an expiry time, after which the original budget applies again.
---

# Temporary budget increase

<SinceVersion v="1.58.2" />

A temporary budget increase adds a fixed amount of USD to a budget until an expiry time. You send two fields together, `temp_budget_increase` for the amount and `temp_budget_expiry` for when it stops. Until the expiry, LiteLLM checks spend against the base `max_budget` plus the increase, and from the expiry on it checks the base `max_budget` again. The base budget is never edited, so there is nothing to undo afterwards.

It works on virtual keys and on team members.

## How it works

```mermaid
sequenceDiagram
  accTitle: A temporary increase on a key with a $100 budget
  accDescr: A key with a 100 dollar budget is blocked once it has spent 100 dollars. An admin adds a 50 dollar increase that expires on January 15, 2030, and requests pass again under a 150 dollar cap. After the expiry LiteLLM checks the 100 dollar budget again and the key is blocked, with nothing run at the expiry itself.
  participant Admin
  participant Proxy as LiteLLM
  participant App as App using the key
  Note over Proxy: max_budget $100, spend $100
  App->>Proxy: request
  Proxy-->>App: rejected, over budget
  Admin->>Proxy: /key/update<br/>temp_budget_increase 50<br/>temp_budget_expiry 2030-01-15
  App->>Proxy: request before the expiry
  Proxy-->>App: allowed, cap is $150
  Note over Proxy: 2030-01-15 00:00 UTC passes
  App->>Proxy: request after the expiry
  Proxy-->>App: rejected, cap is $100 again
```

LiteLLM works out the cap on each request by comparing the expiry with the current UTC time. No job runs at the expiry, and the two fields are not cleared. They stay on the key's metadata or the member's budget row and stop counting. Spend made during the increase still counts afterwards, so a key that spent $130 under a $150 cap is over its $100 budget once the increase ends, and stays blocked until its next reset or until someone raises `max_budget`.

## When to use it

Reach for it when someone needs more room for a known, short stretch: a one-off backfill or evaluation run, a demo week, or a team member who runs out of their monthly allowance a few days before it resets. The budget goes back down by itself, so nobody has to remember to lower it again.

For a permanent change, set a new `max_budget` on the key with `/key/update`, or `max_budget_in_team` on the member with `/team/member_update`. Teams, internal users, organizations, projects and legacy customers have no temporary increase, so raise their `max_budget` and lower it again later. To carry unused budget into the next period every time, see [Budget rollover](./budget_rollover.md).

## Supported scopes

| Scope | Supported | How to set it |
| --- | --- | --- |
| Whole proxy | No | - |
| Organization | No | `/organization/new` and `/organization/update` accept the two fields but the organization budget check ignores them. Change `max_budget` instead |
| Team | No | Change the team's `max_budget` with `/team/update` |
| Team member | Yes | `temp_budget_increase` and `temp_budget_expiry` on `/team/member_update`, or **Edit member** on the team's **Members** tab in the Admin UI. Adds to the member's own budget, or to the team default when they are on it |
| Project | No | `/project/new` and `/project/update` accept the two fields but the project budget check ignores them |
| Virtual key | Yes | `temp_budget_increase` and `temp_budget_expiry` on `/key/update`. Only works on a key that has a `max_budget` |
| Internal user | No | Change the user's `max_budget` with `/user/update` |
| Customer | No | Legacy customer budgets have no temporary increase. In [Customer Management](./customer_management/api_reference.md), a member's or team's `budget_override` with `budget_override_expires_at` replaces its budget until that time |
| Tag | No | - |
| Model access group | No | - |
| AI tool | No | - |
| Agent session | No | - |

## How to use it

The examples use a proxy at `http://0.0.0.0:4000` and an admin key in `LITELLM_MASTER_KEY`.

### Virtual key

1. Create a key with a budget, or use an existing key that has a `max_budget`.

```bash
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"max_budget": 10}'
```

```json
{
  "key": "sk-your-new-key",
  "max_budget": 10.0
}
```

2. Add the increase with `/key/update`. Both fields are required, and sending only one returns a validation error.

```bash
curl -X POST 'http://0.0.0.0:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "key": "sk-your-new-key",
    "temp_budget_increase": 25,
    "temp_budget_expiry": "2030-01-15T00:00:00Z"
  }'
```

3. Send a request with the key and read the `x-litellm-key-max-budget` response header. It shows the cap in force for that request, which is the base `max_budget` plus the increase while it is active.

```bash
curl -i -X POST 'http://0.0.0.0:4000/chat/completions' \
  -H 'Authorization: Bearer sk-your-new-key' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "Hello, world!"}]
  }'
```

```text
x-litellm-key-max-budget: 35.0
```

`/key/info` still returns the base `max_budget` of 10, with the increase and its expiry under `metadata.temp_budget_increase` and `metadata.temp_budget_expiry`. The Admin UI key edit form has no fields for a temporary increase, so set it through the API.

### Team member

<SinceVersion v="1.103.0" />

A proxy admin, an admin of the team, or an org admin of the team's organization can call `/team/member_update`. Identify the member by `user_id` or `user_email`.

```bash
curl -X POST 'http://0.0.0.0:4000/team/member_update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "team-research",
    "user_id": "alice",
    "temp_budget_increase": 25,
    "temp_budget_expiry": "2030-11-01T00:00:00Z"
  }'
```

In the Admin UI, open the team's **Members** tab, click **Edit member** in the member's row, fill in **Temporary Budget Increase (USD)** and **Temporary Budget Expiry (UTC)**, and click **Save Changes**.

The increase adds to the member's own `max_budget_in_team` when they have one. A member on the team's default allowance, `team_member_budget`, stays on it when the default has no rollover cap, and the increase adds to whatever that default is at request time, so a later change to the default still reaches them. It also adds on top of any [rollover credit](./budget_rollover.md#carry-unused-budget-forward-for-team-members) the member carries. See [Update a team member's budget](./team_member_budgets.md#update-a-team-members-budget) for the rest of the member settings.

### Expiry formats

`temp_budget_expiry` is a point in time, not a duration, so a value like `30d` is rejected. It accepts an ISO 8601 date or datetime, or a Unix timestamp in seconds. A value without a UTC offset is read as UTC. A date on its own means midnight UTC at the start of that day, so `2030-01-15` ends the increase as January 15 begins, not when it ends.

| Value | Increase stops at |
| --- | --- |
| `2030-01-15` | 2030-01-15 00:00 UTC |
| `2030-01-15T18:00:00Z` | 2030-01-15 18:00 UTC |
| `2030-01-15T10:00:00-08:00` | 2030-01-15 18:00 UTC |
| `1894665600` | 2030-01-15 00:00 UTC |

### Change or end an increase early

Sending the two fields again replaces the earlier increase and expiry. Increases do not add up.

To end a key's increase before its expiry, send `temp_budget_increase: 0` with any expiry, or an expiry that has already passed. Sending `null` for both fields on `/key/update` leaves the stored increase in place. To end a team member's increase, send `null` for both fields on `/team/member_update`, or clear the two fields in the Admin UI.

## Limits

The increase only raises `max_budget`. A key's [budget windows](./budget_windows.md) in `budget_limits`, its [per-model budgets](./per_model_budgets.md), and every budget above it, such as the team, team member, internal user and organization budgets, keep their own caps, and the strictest cap still wins. A key without a `max_budget`, or a team member with neither their own budget nor a team default, has no cap to raise, so the increase has no effect.

The expiry is independent of `budget_duration`. An increase that outlasts a reset applies to the next period as well, so set the expiry to the next reset date if it should only cover the current period.

A team admin with the `member_key_budgets` permission still cannot add an increase to a key another member owns, since that permission covers only `max_budget`, `budget_duration`, `soft_budget` and `budget_limits`. Use a proxy admin key for those keys, or give the member a team member increase instead.

## Related

See [Budgets and spend limits](./budgets.md) for every budget scope, [Self-serve budget changes](./self_serve_budgets.md) for who may edit key budgets, and [Team member budgets](./team_member_budgets.md) for member allowances.
