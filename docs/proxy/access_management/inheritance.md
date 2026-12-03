---
title: Access inheritance and budget precedence
description: Understand how organization, team, user, and Virtual Key permissions combine in LiteLLM, and which budgets can block a request.
---

import BudgetCheckpoints from '@site/src/components/IdentityBudgets/BudgetCheckpoints';

# Access inheritance and budget precedence

{/* keep-version-note */}

Permissions can be assigned to organizations, teams, users, and Virtual Keys. LiteLLM checks these permissions to decide which models, MCP servers, and agents a request can access. This page explains how permissions are inherited and checked, and which [budgets](#budgets) can block a request.

```mermaid
flowchart TD
  accTitle: Organization, team, user, and Virtual Key relationships
  accDescr: An organization contains a team. A user can belong to the team. A Virtual Key can be assigned to the team and the user.
  O["Organization"] -->|contains| T["Team"]
  U["User"] -.->|member of| T
  T -->|has| K["Virtual Key"]
  U -.->|owns, when assigned| K
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

A Virtual Key can be assigned to a team and a user. The table below shows how team, user, and organization permissions affect what the key can access.

## Keys assigned to a team

A user can belong to several teams, but a Virtual Key uses the permissions of the team assigned to it. [Agents acting for a caller](./agents.md#act-for-the-caller) can also forward that caller's user and team IDs.

| Resource | Key and team | User and organization |
| --- | --- | --- |
| **Models** | Both the key and team must allow the model. Access Groups can allow additional models, as described below. | Model restrictions for a team member can further limit access. The user's model list applies to keys without a team. LiteLLM checks organization model lists when teams are created or updated, with no separate organization model check on each request. |
| **MCP servers and tools** | The key and team must both allow the server. A key with no MCP servers configured inherits its team's servers by default. Tool permissions are also checked. | User and organization permissions can further restrict servers and tools. |
| **Agents** | The key and team must both allow the agent. A key with no agent restriction inherits its team's access. | Team keys have no additional user or organization agent restrictions. |

For example, if a team allows **Search** and **Support**, and its key allows only **Search**, that key can call only the Search agent.

### Access Groups can expand access {#access-groups-add-grants}

Authorized [Access Groups](../access_groups.md) assigned to a key can allow models and MCP servers that its team does not allow. For agents, the team must also allow the agent. When you remove access, check Access Group permissions as well as the key's own permissions.

MCP servers marked [available to all keys](../../mcp_control.md#public-mcp-servers-allow_all_keys) can also allow access. Set `general_settings.mcp_allow_all_keys_respects_mcp_scope: true` to apply a Virtual Key's MCP restrictions to these servers.

## Keys without a team

A personal key can call a model only if both the key and its user allow it. If the user has `no-default-models`, their personal keys cannot call models.

By default, a personal key does not inherit permissions from its user's teams. With `litellm_settings.personal_key_model_access_from_teams: true`, at least one of the user's teams must also allow the model. This setting also enables inheritance from the user's teams for MCP servers and agents. The MCP and agent permission checks described above still apply. This setting is off by default.

A [service account key](../service_accounts.md) belongs to a team and has no user owner. A key's owner is the user assigned to it, which can differ from the administrator who created it.

## Empty selections can restore access

Clearing a selection can remove a restriction or restore inherited access.

| Selection | Meaning |
| --- | --- |
| Empty key model list | The key adds no model restriction. Team and user restrictions still apply as described above. **All Team Models** uses the assigned team's model list. |
| No MCP selection on a key | The key inherits its team's MCP servers by default. [Require explicit MCP permissions on each key](../../mcp_control.md#require-keys-to-define-their-own-mcp-access) to turn this off. **No MCP Servers** blocks all MCP access for that key. |
| No agent restrictions on key or team | Agent access is open by default. Set `general_settings.agent_access_default_deny: true` to require explicit agent permissions for non-admin keys. |

To stop an application's requests entirely, block or delete its Virtual Key.

## Budgets {#budgets}

A request can fall under several budgets at once. LiteLLM checks each applicable scope against its own spend counter and rejects the request with a `budget_exceeded` error when any one of them is over its cap, so the strictest active cap always decides. Raising one cap does not lift another, and a proxy admin role does not exempt a request from these checks. To set each cap, see [Budgets and spend limits](../budgets.md#how-budgets-work).

### Scopes LiteLLM checks

A cap applies only when its scope resolves for the request and a cap is configured on it.

| Scope | Cap compared with spend | When it applies |
| --- | --- | --- |
| Virtual key | The key's `max_budget`, plus each window in its `budget_limits` | The request authenticates with a key. Sign-in sessions and unmapped JWTs have no key cap. |
| Team | The team's `max_budget`, plus each window in its `budget_limits` | The key or session is scoped to a team. |
| Team member | The member's own `max_budget_in_team`, otherwise the team's default `team_member_budget` | A team-scoped request whose key or session has an internal user owner. |
| Internal user | The user's personal `max_budget`, plus each window in its `budget_limits` | Requests with an internal user and no team. Team-scoped requests only with [`apply_user_budget_to_team_keys`](#apply-user-budget-to-team-keys). |
| Project | The project's `max_budget` | The key belongs to a [project](../project_management.md). |
| Organization | The organization's `max_budget` | The key names an organization, otherwise its team belongs to one. |
| Customer | The customer's budget, [resolved in order](#customer-budget-resolution) | The request carries a [customer ID](../customers.md). |
| Tag | Each tag's `max_budget` | A tag on the request, including the key's own tags, has a [budget](../tag_budgets.md). |
| Model access group | Each group's `max_budget` | A [budgeted access group](../model_access_group_budgets.md) authorized the request. |
| Proxy | `litellm_settings.max_budget` | Every inference request, when set. |

[Per-model budgets](../per_model_budgets.md) add a check for the requested model only. `model_max_budget` on a key, user or team, and the per-model caps a team sets for its members, reject requests for an exhausted model while other models keep working. A key's [budget fallbacks](../budget_fallbacks.md) can reroute such a request to another model instead.

A `soft_budget` on a key, team, or project only sends an [alert](../budget_alerts.md) and never blocks a request. Requests that cost nothing, such as a call to a model priced at zero, skip budget checks.

### Which caps apply to a request {#budget-scope-matrix}

| Request | Caps that can apply |
| --- | --- |
| Personal key with no team | The key cap and the owner's personal cap. If the key names an organization, that organization's cap too. |
| Team key owned by a member | The key cap, the team cap, the member's cap in that team, the project cap if the key belongs to a project, and the organization cap. The owner's personal cap only with [`apply_user_budget_to_team_keys`](#apply-user-budget-to-team-keys). |
| [Service account](../multi_tenant_architecture.md#service-accounts) key | The key cap, the team cap, the project cap if any, and the organization cap. No personal or member cap applies because the key has no user owner. |
| [Claude Code SSO](../../tutorials/claude_code_gateway.md#gateway-setup) session without a team | The user's personal cap. Sign-in creates no virtual key, so no key cap applies. |
| Claude Code SSO session with a team | The team cap, the member's cap, and the organization cap. The personal cap only with the opt-in. |
| JWT | The same caps as an SSO session for the user and the team the request acts for. With several matching team IDs in the token, it acts for the first, in team ID order, that can call the model; IDs that match no LiteLLM team are skipped. If none of them match, the request is rejected unless `team_claim_fallback` is on in `litellm_jwtauth`, which falls back to the user's only team. With no team claim, a user in exactly one LiteLLM team still acts for that team, so the personal cap only applies with the opt-in. With [`fallback_to_db_teams`](../jwt_user_team_auth.md#use-database-team-memberships), any of the user's database teams can be used. A JWT mapped through [JWT key mapping](../jwt_key_mapping.md) runs as that key, so the key rows apply. |
| Application key that sends a customer ID | Every cap that already applies to the key, plus the customer's cap. |

Tag, model access group, per-model, and proxy caps can apply to any row. See [identities](../multi_tenant_architecture.md#identities) for what each identity means.

Select a type of request to see the caps that LiteLLM checks. Select **Fill one cap** to see a request that LiteLLM stops.

<BudgetCheckpoints />

### Team member override and team default {#team-member-budget-precedence}

An explicit member budget, set with `max_budget_in_team` on `/team/member_add` or `/team/member_update`, replaces the team's default per-member allowance for that member. The default, set with `team_member_budget` on the team, applies to every member with no `max_budget_in_team` of their own. A temporary increase on the member (`temp_budget_increase` with `temp_budget_expiry` on `/team/member_update`) adds to whichever amount applies until it expires. Neither changes the team's aggregate `max_budget`, which LiteLLM checks separately. See [team member budgets](../team_member_budgets.md) for setup.

### Personal budgets on team requests {#apply-user-budget-to-team-keys}

By default a team-scoped request is governed by the team and team member caps, and the internal user's personal `max_budget` does not apply. To enforce the personal cap on team keys and team sessions as well, set:

```yaml
general_settings:
  apply_user_budget_to_team_keys: true
```

This setting does not give a service account key a user owner, so service account requests still skip personal and member caps.

### Customer budget resolution {#customer-budget-resolution}

A customer ID names who the application serves; it does not change the authenticated user, as described in [customers and end users](../multi_tenant_architecture.md#customers). LiteLLM uses the customer's own budget first, then the requesting key's `end_user_budget_id`, which only a proxy admin can set, then the proxy-wide `litellm_settings.max_end_user_budget_id`.

`litellm_settings.max_end_user_budget` accepts a dollar amount, but LiteLLM does not enforce it. Create a budget with `/budget/new` and point `max_end_user_budget_id` at its ID instead:

```yaml
litellm_settings:
  max_end_user_budget_id: customer-default
```

See [customer budgets](../budgets.md#customer-budgets) for setup.

### Worked examples

**A raised member is still blocked by the team cap.** A team has `max_budget: 1000` and a default `team_member_budget` of 120. An admin raises one member to 240 with `max_budget_in_team`. Once the team's combined spend reaches $1,000, that member's next request is rejected even if they have spent only $50 of their $240, because LiteLLM checks the team cap on its own.

**A personal cap and a team key.** A user has a personal `max_budget` of 50 and has already spent $60. Their requests with a team key still succeed by default, because team-scoped requests skip the personal cap. With `apply_user_budget_to_team_keys: true`, the same request is rejected.

**A customer without a budget.** The proxy sets `max_end_user_budget_id: trial`, and key A sets `end_user_budget_id: free-tier`. A customer with no budget of their own is capped by `free-tier` when calling through key A and by `trial` when calling through key B. A customer created with its own budget keeps it through either key.

When several caps are over at once, the rejection names one of them, so raising that cap can surface the next.

## Roles and limits

[Roles](../access_control.md) control administrative actions, such as creating keys or editing teams. Model, MCP, and agent permissions control what the key can call. [Budgets](#budgets) and [rate limits](../rate_limits.md) limit usage, and a key's own limit does not override other limits that apply to the request.

For setup, see [LLM Access](./llm.md), [MCP Access](./mcp.md), and [Agent Access](./agents.md).
