---
title: Self-serve budget changes
description: Let key owners lower, or within limits raise, their own virtual key budgets without an admin, and see which admins can change key budgets on /key/update.
---

# Self-serve budget changes

<SinceVersion v="1.107.0" />

`general_settings.self_serve_budget_policy` lets the person who created a virtual key, and still owns it, change that key's `max_budget`, `budget_limits` and `budget_duration` without an admin. It is `disabled` by default, and the [admin rules](#team-admins-and-member_key_budgets) below decide every change the policy does not allow.

## How it works

On `/key/update`, LiteLLM compares the request with the key's stored budget and sorts the change into one of three kinds. It tightens the budget, it loosens it, or it touches a field that always needs an admin, which is `spend`, `soft_budget`, `budget_id`, or `max_budget` and `budget_duration` on a key linked to a `budget_id`. When the caller's `user_id` matches both the key's `user_id` and its `created_by`, the policy decides whether that owner may make the change. Everything else goes to the admin rules, which refuse other callers with 403. On a team key, a caller with no role in the team, or a member without `/key/update` in its `team_member_permissions`, gets 401 first. The policy also applies to budget fields sent to `/key/regenerate` <SinceVersion v="1.114.0-rc.1" />.

| Value | What the key's owner can change without an admin |
| --- | --- |
| `disabled` (default) | Nothing |
| `lower_only` | Lower `max_budget` or set one on a key that had none, add a window or lower a window's cap, or clear `budget_duration` |
| `ceiling` | Everything `lower_only` allows, plus raising or removing `max_budget`, raising, dropping or renaming a window, and setting or changing `budget_duration`, as far as `/key/generate` would let the owner. The `key_generation_settings` role gates apply, a team member who is not a team admin needs `/key/generate` in `team_member_permissions`, no cap can exceed the caller's own `max_budget`, as [Virtual key budgets](./key_budgets.md#how-it-works) describes, and `max_budget` cannot be removed while `upperbound_key_generate_params.max_budget` is set |

Under `ceiling`, a cap above the caller's own `max_budget` returns 400. A team key edited from an Admin UI session has no such ceiling, and an owner who is also an admin of the key's team or its organization takes the admin path, which has none either. Windows match by their exact `budget_duration` string, so renaming `7d` to `1w` drops a window. Sending `budget_limits` always counts as a change, even an identical list, and the policy treats it as tightening. A new `budget_duration` counts as loosening because it restarts the reset schedule <SinceVersion v="1.109.0" />, except on a key with no `max_budget`, where it is not a budget change.

Set the policy under `general_settings` in `config.yaml` or with `/config/update`. The Admin UI has no toggle for it, but the key edit form calls `/key/update` and follows it. A value other than the three above logs a warning and behaves as `disabled`. With `lower_only`, an owner can add a tighter daily window under their key's weekly one.

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $OWNER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "budget_limits": [{"budget_duration": "7d", "max_budget": 50}, {"budget_duration": "24h", "max_budget": 5}]}'
```

## Supported scopes

The policy covers virtual keys only. [Internal user](./internal_user_budgets.md), team, team member, organization and project budgets stay with admins.

### Team admins and `member_key_budgets` {#team-admins-and-member_key_budgets}

These rules for budget fields on `/key/update` apply whatever the policy is.

| Caller | Keys | Budget fields they can change |
| --- | --- | --- |
| Proxy admin | Any key | All of them |
| Team admin | Their own keys in the team, and team keys with no owner | All of them |
| Team admin with `member_key_budgets` <SinceVersion v="1.104.0" /> | Keys that other members of the team own | `max_budget`, `budget_duration`, `soft_budget` and `budget_limits`, in a request that changes no other field |
| Org admin of the team's organization | Any key in the team, when they are a team member with `/key/update` in `team_member_permissions` | All of them |
| Team member with `/key/update` | Keys they created and still own | What the policy allows |

Without `member_key_budgets`, a team admin's `/key/update` on a key another member owns returns 403, whatever it changes. A proxy admin grants the permission to every team admin on the proxy by adding `member_key_budgets` to `general_settings.team_admin_editable_team_fields`, as [Choosing what team admins can edit](./access_control.md#choosing-what-team-admins-can-edit) describes.
