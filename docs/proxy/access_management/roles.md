---
title: Roles for MCP servers and guardrails
description: Give a person only the MCP and guardrail permissions they need, without making them a proxy admin.
keywords: [gateway permissions, custom roles, mcp admin, guardrail permissions]
---

# Roles for MCP servers and guardrails

<SinceVersion v="1.117.0" />

Roles give a person only the permissions they need for MCP servers and guardrails. They don't have to become a proxy admin.

<EnterpriseFeature>

You need a license to create a role, to add permissions to one and to give one. Without a license, roles that people already hold keep working, and you can still remove permissions, take roles away and delete roles nobody holds.

</EnterpriseFeature>

Roles add to what a person can already do. They sit next to the [proxy, organization and team roles](../access_control.md), which stay as they are.

## Built-in roles

You can give these as they are. You can't edit or delete them.

| Role | ID | What the person can do |
|---|---|---|
| MCP Viewer | `mcp-viewer` | See every MCP server and its tools |
| MCP Operator | `mcp-operator` | See servers, their connection settings and toolsets. Run health checks and change rate limits |
| MCP Auditor | `mcp-auditor` | See servers, their connection settings and toolsets. Run health checks, read everyone's tool calls and see who changed what |
| MCP Security Reviewer | `mcp-security-reviewer` | See servers, their connection settings and toolsets. Run health checks, and approve or reject submitted servers |
| MCP Admin | `mcp-admin` | Every MCP permission below |

## Permissions for custom roles

Trusted permissions give real power over the gateway, so grant them with care.

| Permission | What it allows | Trusted |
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
| `mcp.toolset.write` | Create, change and delete toolsets | Yes |
| `mcp.submission.read` | See submitted servers and their addresses | |
| `mcp.submission.decide` | Approve or reject a server someone else submitted | |
| `mcp.logs.read` | See everyone's tool calls, without arguments or results | |
| `mcp.audit.read` | See who changed MCP servers and toolsets | |
| `guardrail.read` | See every guardrail and submission, without settings | |
| `guardrail.test` | Run any saved guardrail | Yes |
| `guardrail.create` | Add guardrails that run inside the gateway | Yes |
| `guardrail.update` | Change when a guardrail runs and what it blocks | Yes |
| `guardrail.delete` | Delete a guardrail | |
| `guardrail.approve` | Approve or reject a guardrail someone else submitted | |

Approving or rejecting a submitted server needs both `mcp.submission.read` and `mcp.submission.decide`. To change a server from the dashboard, a role also needs `mcp.server.read`.

## Give and take roles in the dashboard

Sign in as a proxy admin. Open **Internal Users**, select the person, find the **Roles** card and click **Add Role**. To take a role away, click the trash icon next to it.

![The Roles card on a user's page with the Add Role menu open](../../../img/roles_add_to_user.png)

## Make and edit a custom role

Open **Internal Users → Roles** and click **Create Role**. Give it a name, choose the permissions and click **Save**.

![The Create Role form with a name and three permissions selected](../../../img/roles_create.png)

The same tab lists every role. Use the menu on a row to view, edit or delete a custom role.

![The Roles tab listing a custom role and the built-in roles](../../../img/roles_tab.png)

## Use the API

Only a proxy admin can call these endpoints. List the roles and every permission:

```bash
curl http://localhost:4000/management/v1/roles \
  -H "Authorization: Bearer <your-master-key>"
```

Create a custom role. The response has its `role_id` and `version`:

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

### Roles work for signed-in people, not API keys

A role counts when its holder is signed in, for example to the dashboard, with the [CLI](../cli_sso.md) or with a token from your identity provider. Requests made with their API keys never use it.

Roles don't apply yet to people your proxy recognizes through [custom auth](../custom_auth.md) or a header set by an auth proxy such as oauth2-proxy.

### Upgrade every proxy before you give the first role

Only a proxy admin can invite someone who holds a role. Older versions don't check this, so upgrade every proxy that shares the database first.

### Send a new invitation if a mailed link stops working

A person you invited by email may see "Invitation link has expired" if you give them a role before they sign up. This happens when the email went out before the upgrade, or when your proxy has only been used with the master key and nobody has signed in to the dashboard yet. Create a new invitation for them.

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
