---
title: Access inheritance and budget precedence
description: How organization, team, user and Virtual Key permissions combine in LiteLLM, and which budgets can block each kind of request.
---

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

A request can fall under several budgets at once. LiteLLM checks each applicable budget against its own spend and rejects the request once any one of them is used up, so the strictest active cap wins. A request's cost counts toward every scope it falls under, and no budget is carved out of another, so raising one cap never lifts a different one. When several caps are over at once, the [error](../budget_exceeded_errors.md) names one of them, and raising that cap can surface the next.

### Which budgets apply {#budget-scope-matrix}

A cell marked Yes means LiteLLM checks that budget for the request. A budget that is not set never blocks.

| Request | Key | Team | Team member | Internal user | Project | Organization |
| --- | --- | --- | --- | --- | --- | --- |
| Personal key | Yes | No | No | Yes | No | If the key names one |
| Team key owned by a member | Yes | Yes | Yes | [Opt-in](#apply-user-budget-to-team-keys) | If the key is in one | Yes |
| [Service account](../multi_tenant_architecture.md#service-accounts) key, or another team key with no owner | Yes | Yes | No | No | If the key is in one | Yes |
| Claude Code gateway or `lite login` session, or JWT, with no team | No | No | No | Yes | No | If the JWT names one |
| The same with a team | No | Yes | Yes | Opt-in | No | Yes |

The organization is the one the key or JWT names, otherwise the team's. Sign-in sessions and JWTs have no key budget, and a JWT mapped through [JWT key mapping](../jwt_key_mapping.md) runs as its key, so the key rows apply. On top of its row, a request is checked against the budget of the customer it names, each [tag](../tag_budgets.md) on the request or its key, a [model access group](../model_access_group_budgets.md) that granted the model, and the [whole proxy](../proxy_budget.md). [Per-model budgets](../per_model_budgets.md) and [agent session budgets](../../a2a_iteration_budgets.md) add checks of their own.

### Team member budgets {#team-member-budget-precedence}

A member's own `max_budget_in_team`, set on `/team/member_add` or `/team/member_update`, replaces the team's default `team_member_budget` for that member, and members without one get the default. Neither changes the team's `max_budget`, which LiteLLM checks separately against the whole team's spend. See [Team member budgets](../team_member_budgets.md).

### Personal budgets on team requests {#apply-user-budget-to-team-keys}

A request scoped to a team skips the internal user's personal `max_budget` by default, and the team and team member budgets cap it instead. The user's spend still counts those requests unless you turn that off as described below, so team spend can use up the personal budget their personal keys rely on. To check the personal budget on team keys and team sessions too, set:

```yaml
general_settings:
  apply_user_budget_to_team_keys: true
```

A service account has no user, so no personal budget applies to it either way.

To keep team requests out of the user's spend, set `general_settings.exclude_team_spend_from_user_spend: true`, as [Keep team spend out of personal spend](../internal_user_budgets.md#exclude-team-spend-from-user-spend) describes. It works with or without `apply_user_budget_to_team_keys`. With both on, the personal budget checks team keys and team sessions against the user's personal spend only.

### Customer budgets {#customer-budget-resolution}

A customer named in the `user` field or a customer header is never the authenticated user, as [Customers and internal users](../multi_tenant_architecture.md#customers-vs-internal-users) explains. Its budget is the customer's own, otherwise the requesting key's `end_user_budget_id`, which only a proxy admin can set, otherwise `litellm_settings.max_end_user_budget_id`. `litellm_settings.max_end_user_budget` accepts a dollar amount but LiteLLM never enforces it, so point `max_end_user_budget_id` at a `/budget/new` row instead. [Customer Management](../customers.md) checks its organization, team and member budgets the same way, each on its own.

### Example {#examples}

**A raised member is still blocked by the team cap.** A team has `max_budget: 1000` and `team_member_budget: 120`, and one member has `max_budget_in_team: 240`. Once the team's total spend reaches $1,000, that member's next request fails even if they have spent only $50, because LiteLLM checks the team cap on its own.

## Roles and limits

[Roles](../access_control.md) control administrative actions, such as creating keys or editing teams. Model, MCP, and agent permissions control what the key can call. [Budgets](#budgets) and [rate limits](../rate_limits.md) limit usage. A key's own limit does not override other limits that apply to the request.

For setup, see [LLM Access](./llm.md), [MCP Access](./mcp.md), and [Agent Access](./agents.md).
