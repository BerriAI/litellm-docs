# Roles and permissions

Who can set, change, or raise a budget depends on who created the scope and how the proxy's self-serve policy is configured.

## Default: admin only

Out of the box, only a `proxy_admin` can set or change a budget on any scope. Team admins can change budgets on their own team and on team members.

## Key owners can raise their own key budgets

A non-admin can change their own key's budget through `/key/update` if the key has `may_raise_max_budget` set to true and the proxy's `self_serve_budget_policy` is configured.

`self_serve_budget_policy` has three values:

| Value | What the key owner can do |
|---|---|
| `disabled` (default) | Nothing. Only admins change budgets. |
| `lower_only` | Add or lower limits on their own key. Cannot raise. |
| `ceiling` | Raise or remove limits on their own key, but only up to what they would have been allowed to create through `/key/generate` with that budget. |

Set the policy in `litellm_settings`:

```yaml
litellm_settings:
  self_serve_budget_policy: ceiling
```

The `ceiling` mode re-runs the same budget validation as `/key/generate` on each update, so a key owner can never raise their key past a limit they couldn't have created in the first place.

## Cross-scope enforcement toggles

Two globals decide how one scope's budget interacts with another's:

| Toggle | What it does |
|---|---|
| `enforce_user_max_budget` | When true, a user's personal `max_budget` applies to every request they make. When false, the user cap is ignored and only the team or key budget matters. |
| `apply_user_budget_to_team_keys` | When true, a user's personal `max_budget` also applies to keys the user owns under a team. When false, team-owned keys only check the team cap. |

```yaml
litellm_settings:
  enforce_user_max_budget: true
  apply_user_budget_to_team_keys: false
```

Together these let you decide whether a user's budget is their global rate limit across everything they do, or just a default for personal keys that team usage should bypass.

## Team member permissions

A team admin can grant specific permissions to team members through `team_member_permissions` on the team. Budget-related values:

| Permission | Grants |
|---|---|
| `view_spend` | Read spend on the team and on the member's own key |
| `edit_team` | Change team fields, including budgets |

A member without `edit_team` cannot change team budgets even with `self_serve_budget_policy: ceiling` on their own key. Key-level self-serve and team-level permissions are independent.

## JWT auth and SSO

When keys are issued through JWT or SSO, the `user_id` and `team_id` are read from the token on each request. A user authenticated this way inherits their stored user and membership budgets, but there is no self-serve change path — JWT and SSO tokens are stateless on the proxy side, so budget changes have to happen through the admin UI or API.
