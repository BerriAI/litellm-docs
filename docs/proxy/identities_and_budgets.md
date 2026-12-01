---
title: Identities and budgets
description: Identify who a LiteLLM request runs as, which budgets can block it, and how to set monthly limits for SSO users without SCIM.
---

import IdentityMap from '@site/src/components/IdentityBudgets/IdentityMap';
import BudgetCheckpoints from '@site/src/components/IdentityBudgets/BudgetCheckpoints';

# Identities and budgets

Each request to LiteLLM has an internal identity. A request can also have a customer.

**Internal identity.** The internal identity is the owner of the key or the session. The owner is an internal user, a team, or both. LiteLLM uses this identity to find the budgets for the request.

**Customer.** A customer is a person or an account that uses your application. A customer does not have a LiteLLM account. LiteLLM uses the customer ID to record spend and to apply customer budgets. The ID does not change the internal identity.

## Which identity should I use?

| Identity | What it means and when to use it |
| --- | --- |
| Internal user | A person with a LiteLLM account, for example an employee who signs in with SSO. Use a personal budget for that person's requests outside team scope. |
| Team | A group that shares model access, permissions and an aggregate budget. Use it for a project or business unit whose requests should share those policies. |
| Team member | An internal user in a specific team. Use a member budget to cap one person's spend in that team while keeping the team's aggregate cap. |
| Organization | An optional parent for teams, with its own aggregate budget and delegated administration. Use it to group teams under a business unit or tenant. |
| Customer or end user | A person or account your application serves. In legacy tracking, the application can send its customer's ID in the request body as `user`; newer [Customer Management](./customers.md) uses separate customer records. Neither sets the authenticated internal user. |
| Virtual key | A credential with its own access and optional limits, scoped to a user, a team, or both. Use it for API clients that authenticate directly to the proxy. |
| Service account | A team-owned virtual key with no internal user owner. Use it for a production workload that should not depend on an employee's account. |
| Proxy admin | A platform-wide role on an internal user account. Use it to administer the proxy across teams and organizations. |

Select an identity to see what it is and when to use it.

<IdentityMap />

A [service-account key](./service_accounts.md) has no user owner from whom to inherit the [proxy admin role](./access_control.md#proxy-admin---full-access). It can perform team operations the team grants it without gaining proxy-wide admin permissions.

## Which budget wins?

**Every applicable hard cap must pass.** Raising one cap does not bypass another. For example, raising a member's allowance from $120 to $240 does not let that member make requests after the team exhausts its shared budget.

An explicit member budget replaces the team's **default per-member allowance** for that person. The aggregate team cap still applies. By default, a team-scoped request skips the internal user's personal cap. Set `general_settings.apply_user_budget_to_team_keys: true` to enforce the personal cap alongside the team and member caps for requests with an internal user. This setting does not add a user owner to a service account.

The table and the diagram below show the main scopes for budgeted inference. A cap only applies where its scope resolves and a cap is configured. A proxy-wide cap can also apply to every row, and policies such as model-specific budgets can add more checks.

| Request | Caps that can apply |
| --- | --- |
| Personal key with no team | The key's own cap and the owner's personal cap. An organization explicitly associated with the key can also have a cap. |
| Team key owned by a member | The key cap, the shared team cap, the member's cap within that team, and the applicable organization cap. The personal cap also applies if the opt-in is on. |
| Service-account key | The key cap, the shared team cap, and the applicable organization cap. No personal or team-member cap applies because the key has no user owner. |
| Native Claude Code SSO | With no team, the internal user's personal cap. With a team, the shared team cap, the member's cap and the applicable organization cap, plus the personal cap if the opt-in is on. No separate virtual-key cap is created by sign-in. |
| Application key with a legacy customer ID in `user` | The caps that already apply to the application key, plus the customer's cap. The customer cap comes from the customer's own budget, otherwise the key's `end_user_budget_id`, otherwise the proxy's `max_end_user_budget_id`. |

Select a type of request to see the caps that LiteLLM checks. Select **Fill one cap** to see a request that LiteLLM stops.

<BudgetCheckpoints />

If your application also sends a customer ID, LiteLLM checks the customer budget in addition to these caps. See the last row of the table.

## Set monthly allowances for SSO users without SCIM

For personal usage, set the default when LiteLLM creates an account with the `internal_user` role. Set `default_internal_user_params.user_role` if your SSO provider does not supply that role. An existing account needs a user update.

```yaml title="config.yaml"
litellm_settings:
  max_internal_user_budget: 120
  internal_user_budget_duration: "1mo"
```

Use `/user/update`, `/user/bulk_update`, or the Internal Users page to set `max_budget` to 240 or 1000 for exceptions. Set `budget_duration` to `"1mo"` on existing accounts that do not already reset monthly. A personal user budget takes a dollar amount, not a reusable `budget_id`.

For team-scoped usage, use an existing team's [member budgets](./users.md#team-members) and set exceptions with `max_budget_in_team`. If each tier also needs a separate team, give those teams default `team_member_budget` amounts of 120, 240, and 1000 and a monthly `team_member_budget_duration`. Set a separate team `max_budget` only if you also want an aggregate cap. Assign memberships in LiteLLM or [sync Entra groups at sign-in](../tutorials/msft_sso.md) without SCIM provisioning.

[Native Claude Code SSO](../tutorials/claude_code_gateway.md#gateway-setup) issues a session without creating a virtual key. The session has no team if the user has none and uses their only team if they have one. Members of multiple teams pick one at sign-in <SinceVersion v="1.109.0" />. Older releases use the first team the proxy finds. Check the session's team scope before deciding whether to set a personal or team-member allowance.
