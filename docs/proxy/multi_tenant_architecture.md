---
title: Identities and tenancy
description: Learn which identity a LiteLLM request runs as and how organizations, teams, users, keys, service accounts and customers fit together.
keywords: [multi-tenant, multi-tenancy, tenancy, identities, organizations, teams, team members, internal users, virtual keys, service accounts, customers, end users, user management hierarchy]
---

# Identities and tenancy

One LiteLLM proxy can serve many tenants inside your company, such as business units, teams and environments, while keeping their model access, spend and administration separate. Every request runs as one credential, and that credential decides which models the request can reach, which budgets can block it and where its spend lands.

This page defines each identity and how they nest. For the budgets that apply to each kind of request, see [budget precedence](./access_management/inheritance.md#budgets). To set budgets, see [Budgets](./budgets.md).

## Identities {#identities}

```mermaid
flowchart TB
  accTitle: LiteLLM identities and how they nest
  accDescr: An organization contains teams. An internal user joins a team as a team member. A key belongs to an internal user, a team, or both. A service account key belongs to a team and has no user owner. A request can also name a customer, which is an external identity and never an internal user.
  ORG["Organization<br/>(Enterprise)"] -->|contains| TEAM["Team"]
  USER["Internal user<br/>(proxy role)"] -->|joins as| MEMBER["Team member<br/>(team role admin or user)"]
  MEMBER -->|belongs to| TEAM
  USER -->|owns| PKEY["Personal key<br/>user, no team"]
  MEMBER -->|owns| TKEY["Team key<br/>user and team"]
  TEAM -->|owns| SAKEY["Service account key<br/>team, no user"]
  PKEY & TKEY & SAKEY -->|authenticate| REQ["LLM request"]
  REQ -.->|"names, through the user field or a customer header"| CUST["Customer or end user<br/>(external)"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

| Identity | What it is | When to use it |
| --- | --- | --- |
| Organization | An Enterprise parent for teams, with its own model list, aggregate budget and org admins. | Group the teams of a business unit or tenant and delegate their administration. |
| Team | A group of internal users that shares models, permissions and an aggregate budget. A team is also a budget tier: its default per-member allowance, `team_member_budget`, caps each member inside the team. | A project or business unit whose requests share policies, or a tier of people who get the same allowance. |
| Project | An Enterprise subdivision of a team. Keys can belong to a project, which has its own models and budget. | Separate use cases inside one team. See [Project management](./project_management.md). |
| Internal user | A person with a LiteLLM account, for example an employee who signs in with SSO. Has one proxy role and an optional personal budget. | Anyone who uses the Admin UI or owns keys. |
| Team member | An internal user's membership in one team, with a team role of `admin` or `user` and an optional member budget. | Capping one person's spend inside a team while the team's aggregate cap still applies. See [team member budgets](./team_member_budgets.md). |
| Virtual key | A credential with its own access and optional limits, scoped to an internal user, a team, or both. You can also [map JWT claims to a key](./jwt_key_mapping.md). | API clients that authenticate directly to the proxy. See [Virtual keys](./virtual_keys.md). |
| Service account | A team-owned virtual key with no user owner. | Production workloads that must keep running when people leave. See [service accounts](#service-accounts). |
| Customer or end user | A person or account your application serves, named on each request. It adds spend attribution and its own budget, and never authenticates anyone. | Tracking and capping spend per customer of your product. See [customers](#customers). |
| Proxy admin | The platform-wide `proxy_admin` role on an internal user. The master key also acts as a proxy admin. | Administering the whole proxy. |

Teams, internal users, virtual keys and service accounts are available in open source. Organizations and projects need an Enterprise license, so in open source the team is the top-level tenant boundary.

An organization contains teams, and a team can contain projects. A key belongs to an internal user, a team, or both, and can also name a project or an organization directly. When an organization has a `max_budget`, LiteLLM rejects a team `max_budget` above it, and when it has a model list, LiteLLM requires the team's models to come from that list. Each team is compared with the organization on its own, so the teams' budgets can add up to more than the organization's. At request time LiteLLM checks the organization's cap against the organization's total spend, alongside the team's and the key's own caps.

## Service accounts {#service-accounts}

A service account is a team key with no user owner, created with `/key/service-account/generate` or from the Admin UI. LiteLLM clears any `user_id` sent to that endpoint, so the key never takes on a person's role, personal budget or lifecycle. Deleting an internal user deletes every key whose `user_id` is that user, so a workload on a service account keeps running when its creator leaves. See [Service Accounts](./service_accounts.md) for setup.

A service account cannot hold an admin role. A key gets its proxy role, such as `proxy_admin`, from the internal user who owns it, and a service account has no owner to inherit one from. On its own team, LiteLLM treats a service account as a member with the `user` team role. It can call `/key/generate` and `/key/update` only for its own team, and only when the team's [member permissions](./access_control.md#team-member-permissions) allow members to. Because it has no user, its requests never hit a personal or team member cap. See [budget precedence](./access_management/inheritance.md#budgets) for the caps that do apply.

For admin automation, create an internal user for the tool with the role it needs and generate a key with that `user_id`. The key acts with its owner's role: `proxy_admin` for proxy-wide changes, `proxy_admin_viewer` for read-only access, org admin for one organization, or team `admin` for one team. The master key also works, but it carries every permission and you cannot scope it.

## Customers and end users {#customers}

A customer, also called an end user, is someone your application serves. LiteLLM reads the customer ID from the request: the `x-litellm-customer-id` or `x-litellm-end-user-id` header, a header you map to the `customer` role in `general_settings.user_header_mappings`, or a body field such as the OpenAI `user` field or `metadata.user_id`.

None of these fields selects an internal user. The internal user whose caps apply always comes from the credential, which is the key's owner or the user in a JWT or SSO session. In this request, LiteLLM authenticates Alice as the owner of `$ALICE_KEY` and records `bob` as the customer:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hi"}],
    "user": "bob"
  }'
```

Alice's caps apply exactly as they would without the field, and the spend log records her as the user. `bob` is looked up as a customer, so a customer budget for `bob` can also block the request. If an internal user is also named `bob`, the request still does not run as that user and their personal budget does not apply.

For new integrations, use [Customer Management](./customers.md), which tracks customers as their own organizations, teams and members. Those customer records are separate from LiteLLM's internal organizations, teams and users. The `user` field, the customer ID headers and `/customer/*` APIs are covered in [Legacy end-user tracking](./legacy_end_users.md).

## Roles and delegation

Administration follows the same hierarchy. Proxy roles live on internal users: `proxy_admin`, `proxy_admin_viewer`, `internal_user` and `internal_user_viewer`. A user holds `org_admin` per organization through an organization membership, and team memberships carry a team role of `admin` or `user`. A proxy admin creates organizations and assigns org admins, an org admin manages the teams and users in their organization, and a team admin manages their team's members and keys plus the team settings a proxy admin lets team admins edit. See [Role-based access controls](./access_control.md) for the full matrix and [Internal user self-serve](./self_serve.md) for how users manage their own keys. [Audit logs](./audit_logs.md) record administrative changes.

## Access to models, MCP servers and agents

Teams and keys also carry access to models, MCP servers and agents. [Access groups](./access_groups.md) bundle those resources so you can grant them to many teams or keys at once. See [Access inheritance](./access_management/inheritance.md) for how a key's access combines with its team's, and the [LLM](./access_management/llm.md), [MCP](./access_management/mcp.md) and [agent](./access_management/agents.md) access pages for each resource. To create users and teams from your identity provider, see [Provision users, teams, and keys](./identity_provisioning.md).

## Common tenancy patterns

These show how the identities map onto a company. They are illustrations, not setup guides.

**Departments.** Give each department an organization, with a team for each group inside it. The organization's cap limits the department's total spend and each team's cap limits that team. In open source, use one team per group and accept that there is no department-level cap or org admin.

**Environments.** Put production, staging and development in separate teams. Each team has its own models, caps and rate limits, so development traffic cannot spend production's budget. Run production workloads on service accounts and give developers member keys.

**Allowance tiers.** To give groups of people different monthly allowances, create a team per tier and set each team's `team_member_budget`. Map people into a tier from your identity provider, as shown in [tiered SSO budgets](./identity_provisioning.md#tiered-sso-budgets).
