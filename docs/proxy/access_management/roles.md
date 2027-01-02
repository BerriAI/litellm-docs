---
title: Roles for MCP servers and guardrails
description: Give a person only the MCP and guardrail permissions they need, without making them a proxy admin.
keywords: [gateway permissions, custom roles, mcp admin, guardrail permissions]
---

# Roles for MCP servers and guardrails

<SinceVersion v="1.118.0" />

Roles give a person only the permissions they need for MCP servers and guardrails. They don't have to become a proxy admin.

:::info[Beta]

Roles are in [beta](../../development_stages.md#beta) and off by default, so nothing changes until you [turn them on](#turn-roles-on). Details may still change between releases.

:::

<EnterpriseFeature>

You need a license to create a role, to add permissions to one and to give one. Without a license, roles that people already hold keep working, and you can still remove permissions, take roles away and delete roles nobody holds.

</EnterpriseFeature>

Roles add to what a person can already do. They sit next to the [proxy, organization and team roles](../access_control.md), which stay as they are.

## Turn roles on

Upgrade every proxy that shares the database first. Then set `enable_custom_roles` in your config and restart the proxy:

```yaml
general_settings:
  enable_custom_roles: true
```

The **Roles** tab then shows up under **Internal Users** for proxy admins. While the setting is off, the role endpoints answer 404 and any roles you already gave have no effect.

## Templates

No role exists until a proxy admin creates one, so the **Roles** tab starts empty. LiteLLM ships five templates to start from. A template grants nothing and can't be given to a person.

| Template | What a role made from it lets the person do |
|---|---|
| MCP Viewer | See every MCP server and its tools |
| MCP Operator | See servers, their connection settings and toolsets. Run health checks and change rate limits |
| MCP Auditor | See servers, their connection settings and toolsets. Run health checks, read everyone's tool calls and see who changed what |
| MCP Security Reviewer | See servers, their connection settings and toolsets. Run health checks, and approve or reject submitted servers |
| MCP Admin | Every MCP permission below |

A saved role is an ordinary role. You can edit it, and delete it once nobody holds it. It doesn't follow its template, so permissions that a later release adds to a template don't reach roles you already saved.

## Permissions

Sensitive permissions give real power over the gateway, so grant them with care.

| Permission | What it allows | Sensitive |
|---|---|---|
| `mcp.server.read` | See every MCP server and its tools, without connection settings | |
| `mcp.server.config.read` | See a server's host, header names and sign-in settings | |
| `mcp.server.health.run` | Run a health check on any server | |
| `mcp.server.limits.update` | Change a server's rate and concurrency limits | |
| `mcp.server.metadata.update` | Change a server's description, logo and tool labels | |
| `mcp.server.connection.update` | Change a server's allowed tools, instructions, timeout and protocol settings | Yes |
| `mcp.server.create` | Add and import remote servers, and test any address the gateway can reach | Yes |
| `mcp.server.delete` | Delete a server | |
| `mcp.toolset.read` | See every toolset | |
| `mcp.toolset.create` | Create a toolset | Yes |
| `mcp.toolset.update` | Change a toolset's name, description and tools | Yes |
| `mcp.toolset.delete` | Delete a toolset | |
| `mcp.submission.read` | See submitted servers and their addresses | |
| `mcp.submission.approve` | Approve or reject a server someone else submitted | |
| `mcp.logs.read` | See everyone's tool calls, without arguments or results | |
| `mcp.audit.read` | See who changed MCP servers and toolsets | |
| `guardrail.read` | See every guardrail, without settings | |
| `guardrail.test` | Run any saved guardrail | Yes |
| `guardrail.create` | Add guardrails that run inside the gateway | Yes |
| `guardrail.update` | Change when a guardrail runs and what it blocks | Yes |
| `guardrail.delete` | Delete a guardrail | |
| `guardrail.submission.read` | See submitted guardrails and their addresses | |
| `guardrail.submission.approve` | Approve or reject a guardrail someone else submitted | |

Approving or rejecting a submission needs both permissions: `mcp.submission.read` and `mcp.submission.approve` for a server, `guardrail.submission.read` and `guardrail.submission.approve` for a guardrail. To change a server from the dashboard, a role also needs `mcp.server.read`.

## Create and edit a role in the dashboard

Sign in as a proxy admin. Open **Internal Users → Roles** and click **Create Role**. Under **Start from**, pick **Blank** or a template. A template fills in the name, description and permissions, and you can change any of them before you click **Save**.

![The Create Role form with Start from set to MCP Operator and its name, description and permissions filled in](../../../img/roles_create.png)

The same tab lists the roles you saved. Use the menu on a row to view, edit or delete one.

![The Roles tab listing two saved roles, MCP Auditor and MCP Operator](../../../img/roles_tab.png)

## Give and take roles in the dashboard

Once a role exists, open **Internal Users**, select the person, find the **Roles** card and click **Add Role**. To take a role away, click the trash icon next to it.

![The Roles card on a user's page with the Add Role menu open](../../../img/roles_add_to_user.png)

## Use the API

Only a proxy admin can call these endpoints. List your saved roles (`roles`), the templates (`templates`) and every permission (`permissions`):

```bash
curl http://localhost:4000/management/v1/roles \
  -H "Authorization: Bearer <your-master-key>"
```

Create a role. The response has its `role_id` and `version`. To create one from a template, send that template's `name`, `description` and `permissions`:

```bash
curl -X POST http://localhost:4000/management/v1/roles \
  -H "Authorization: Bearer <your-master-key>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MCP on-call",
    "description": "Checks servers and tunes limits",
    "permissions": ["mcp.server.read", "mcp.server.health.run", "mcp.server.limits.update"]
  }'
```

Give it to a person, then check what they hold:

```bash
curl -X PUT http://localhost:4000/management/v1/users/<user-id>/roles/<role-id> \
  -H "Authorization: Bearer <your-master-key>"

curl http://localhost:4000/management/v1/users/<user-id>/roles \
  -H "Authorization: Bearer <your-master-key>"
```

To edit a role, send every field and the `version` you last read. If someone else changed the role first, you get a 409 and nothing is overwritten:

```bash
curl -X PUT http://localhost:4000/management/v1/roles/<role-id> \
  -H "Authorization: Bearer <your-master-key>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "MCP on-call",
    "description": "Checks servers",
    "permissions": ["mcp.server.read", "mcp.server.health.run"],
    "version": 1
  }'
```

Take the role away, then delete it:

```bash
curl -X DELETE http://localhost:4000/management/v1/users/<user-id>/roles/<role-id> \
  -H "Authorization: Bearer <your-master-key>"

curl -X DELETE http://localhost:4000/management/v1/roles/<role-id> \
  -H "Authorization: Bearer <your-master-key>"
```

## What to know

### Call the API with a role

A role works in the dashboard and over the API. To call the API with your role, send one of these as the bearer token:

- A token from the [LiteLLM CLI](../cli_sso.md): run `lite login --pkce`, then `lite auth print-token`.
- A token from your identity provider, if your proxy uses [JWT auth](../token_auth.md).

LiteLLM API keys don't carry roles yet, including keys that belong to someone who holds a role.

Roles don't apply yet to people your proxy recognizes through [custom auth](../custom_auth.md) or a header set by an auth proxy such as oauth2-proxy.

### Turn roles on for every proxy that shares the database

Only a proxy admin can invite someone who holds a role. A proxy that runs an older version, or has roles off, doesn't check this.

### Send a new invitation if a mailed link stops working

A person you invited by email may see "Invitation link has expired" if you give them a role before they sign up. This happens when the email went out before you turned roles on, or when someone other than a proxy admin sent it. Create a new invitation for them.

### Changes apply on the next request

Giving, taking or editing a role takes effect on the person's next request. They don't need to sign in again.

### A role someone holds can't be deleted

Take it away from everyone first.

### Some actions stay with proxy admins

Only a proxy admin can manage roles. A role also never lets a person add a server that runs a local command (stdio) or is built from an OpenAPI spec, change an existing server's address or sign-in settings, set a server's access groups or open it to all keys, add a guardrail that calls an outside service, or approve their own submission.

Some existing servers also stay with proxy admins: ones that run a local command, are built from an OpenAPI spec, or sign in with the gateway's own client credentials. A role can change their limits, description and logo, but not their tools or connection, and it can't delete them.

### Roles don't give access to call tools

Seeing or managing a server is separate from using it. To call its tools, the person still needs [access to that server](./mcp.md).

### Guardrail permissions and change history work through the API

The dashboard doesn't have screens for guardrail permissions or `mcp.audit.read` yet. A person who holds them works through the API while signed in, for example with `lite auth print-token` after `lite login --pkce`. `GET /audit` returns the changes to MCP servers and toolsets.

### Changes to MCP servers are in the audit log

With [audit logs](../audit_logs.md) on, every change to an MCP server is recorded, whoever makes it. The entries also go to your audit log callbacks.
