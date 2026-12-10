---
title: Identities and tenancy
description: What organizations, teams, projects, internal users, team members, virtual keys, service accounts and customers are in LiteLLM, and how they relate.
keywords: [multi-tenant, multi-tenancy, tenancy, identities, organizations, teams, team members, internal users, virtual keys, service accounts, customers, end users, user management hierarchy]
---

# Identities and tenancy

{/* keep-version-note */}

One LiteLLM proxy can serve many tenants inside your company, such as business units, teams and environments, and keep their model access, spend and administration apart. This page defines the identities behind each request and how they relate, and a proxy admin can delegate managing them through [roles](#roles).

## Identities {#identities}

```mermaid
flowchart TB
  accTitle: LiteLLM identities and how they relate
  accDescr: An organization contains teams, and a team can contain projects. An internal user joins a team as a team member. A key belongs to an internal user, a team, or both. A service account key belongs to a team and has no user. A request authenticates with one credential and can also name a customer, which is never an internal user.
  ORG["Organization (Enterprise)"] -->|contains| TEAM["Team"]
  TEAM -->|contains| PROJ["Project (Enterprise)"]
  USER["Internal user"] -->|joins as| MEMBER["Team member"]
  MEMBER -->|belongs to| TEAM
  USER -->|owns| PKEY["Personal key"]
  MEMBER -->|owns| TKEY["Team key"]
  TEAM -->|owns| SAKEY["Service account key"]
  PKEY & TKEY & SAKEY -->|authenticate| REQ["Request"]
  REQ -.->|names| CUST["Customer (end user)"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

| Identity | What it is | Use it for |
| --- | --- | --- |
| Organization (Enterprise) | A group of teams with its own model list, budget and org admins. | A business unit or region whose teams an org admin manages. |
| Team | A group of internal users that shares models, keys and a budget. | A project, department or environment. |
| Project (Enterprise) | A part of one team with its own models and budget. Its keys are also keys of the team. | Separate use cases inside one team. See [Project management](./project_management.md). |
| Internal user | A person with a LiteLLM account, such as an employee who signs in with SSO. Has one proxy role and an optional personal budget, and can belong to several teams. | Anyone who uses the Admin UI, signs in from a coding tool, or owns keys. |
| Team member | An internal user's membership in one team, with the team role `admin` or `user` and an optional member budget. | Capping or delegating to one person inside a team. |
| Virtual key | An API credential with its own models and limits, owned by an internal user, a team, or both. Its spend is recorded on the key and on its owner and team. | Applications and scripts. A personal key suits one developer, and a member's team key keeps individual accountability inside a team. See [Virtual keys](./virtual_keys.md) and [JWT key mapping](./jwt_key_mapping.md). |
| Service account | A team key with no owning user, created with `/key/service-account/generate`. | Production workloads that must keep running when people leave. See [Service accounts](#service-accounts). |
| Customer (end user) | Someone your application serves, named on each request. It has its own spend and budget and never authenticates. | Tracking and capping spend per customer of your product. See [Customers and internal users](#customers-vs-internal-users). |

Teams, internal users, virtual keys, service accounts and customers work in open source. Organizations and projects need an Enterprise license, so in open source the team is the top-level tenant, and assigning the team role `admin` needs one too.

Every request authenticates as one credential, a virtual key or an internal user's session or JWT, and that credential decides the internal user and team the request runs as, though a JWT client can pick one of its teams with the `x-litellm-team-id` header. When you create or update a team in an organization, LiteLLM rejects a team `max_budget` above the organization's and any team model the organization does not list. It compares each team with the organization on its own, so the organization's cap does not have to cover the sum of its teams' caps.

Deleting an internal user deletes every key they own, and removing a member from a team deletes their keys in that team, which then show up in [Deleted keys](./deleted_keys_teams.md). Service account keys survive both.

## Service accounts {#service-accounts}

A service account is a team key with no owning user. `/key/service-account/generate` sets `user_id` to null whatever the request sends, so the key never takes on a person's role, personal budget or lifecycle. See [Service accounts](./service_accounts.md) for setup.

A service account cannot hold an admin role. A key takes its proxy role from the user who owns it, so a key with no owner never acts as a proxy admin, and LiteLLM fixes a service account's team role to `user` in its own team. It can create or update that team's keys only where the team's [member permissions](./access_control.md#team-member-permissions) let members do so, and never for another team.

For admin automation, create an internal user for the tool with the proxy role it needs, such as `proxy_admin` for proxy-wide changes or `proxy_admin_viewer` for read-only jobs. To limit it to one organization or team, add that user with the `org_admin` role through `/organization/member_add` or the team role `admin` through `/team/member_add`, which both need Enterprise. Then give the tool a key with that `user_id`. Keep this user apart from any person's account, since deleting a user deletes its keys. The master key also works, but it carries every permission and cannot be scoped.

## Customers and internal users {#customers-vs-internal-users}

A customer, also called an end user, is someone your application serves, and an internal user is someone with a LiteLLM account. Your application names the customer on each request with the [Customer Management headers](./customers.md#track-customer-spend) or the [legacy end-user fields](./legacy_end_users.md#1-make-llm-api-call-w-customer-id).

The `user` request parameter names a customer, never an internal user. Personal and team member budgets are checked only against the credential's user, even when a `user_header_mappings` entry with the `internal_user` role books the spend to the user its header names. This request runs as the owner of `$ALICE_KEY` and records `bob` as its customer:

```bash
curl "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $ALICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "Hi"}], "user": "bob"}'
```

LiteLLM checks the request against every cap that applies to Alice's key and also against the customer budget for `bob`. If an internal user is also named `bob`, the request still does not run as that user, and that user's personal budget does not apply.

## Roles {#roles}

Each internal user has one proxy role, such as `proxy_admin`, `proxy_admin_viewer` or `internal_user`. An organization membership can add `org_admin` for that organization, and each team membership has the team role `admin` or `user`. A proxy admin creates organizations and teams, an org admin manages the teams in their organization, and a team admin manages their team's members and keys. See [Role-based access controls](./access_control.md) for what each role can do. [Audit logs](./audit_logs.md) record admin changes.

## Access and budgets

[LLM access](./access_management/llm.md), [MCP access](./access_management/mcp.md) and [agent access](./access_management/agents.md) set what each identity can call. [Access groups](./access_groups.md) grant models, MCP servers and agents to many teams or keys at once, and [Access inheritance](./access_management/inheritance.md) explains how a key's access combines with its team's and owner's. [Provision identities](./identity_provisioning.md) creates users, teams and memberships from your identity provider. [Budget precedence](./access_management/inheritance.md#budgets) shows which budgets apply to each kind of request, and [Budgets](./budgets.md) lists every scope.

## Common patterns

**Departments.** Give each department an organization with a team for each group inside it. In open source, use one team per group, without a department-wide cap or org admin.

**Environments.** Put production, staging and development in separate teams, so each has its own models, budget and rate limits, and development traffic cannot spend production's budget. Run production workloads on service accounts.

**Allowance tiers.** Create a team per tier, such as $120, $240 and $1,000 a month, and set each team's `team_member_budget`. Map people into tiers from their identity provider groups, as shown in [Set monthly allowances for SSO users without SCIM](./identity_provisioning.md#set-monthly-allowances-for-sso-users-without-scim).
