---
title: Subagents and MCP
sidebar_label: Subagents and MCP
description: Trace multi-agent chains with Okta token exchange, configure upstream MCP server credentials at LiteLLM, and redeem Okta Cross App Access (ID-JAG) assertions for managed agents.
---

# Subagents and MCP

<SinceVersion v="1.114.0" />

Once your first agent works, use this guide for three production setups: handing off work from one agent to a subagent, connecting agents to MCP tool servers with separate upstream credentials, and calling LiteLLM with Okta Cross App Access (ID-JAG).

## Multi-agent delegation (Okta `act` chains)

Suppose a chat app calls an assistant, and the assistant hands a task to a research subagent. Each hop exchanges the parent token with Okta (RFC 8693 token exchange). Okta keeps the original employee on the token and stacks each agent's ID in a nested `act` claim.

![Multi-agent delegation chain: Chat App exchanges to Assistant, Assistant exchanges to Research Subagent, and LiteLLM enforces the bound subagent's own permissions while logging up to 5 token actor IDs in agent_actor_chain.](./subagent-chain.svg)

### How LiteLLM checks a bound subagent chain

1. **Bound outermost actor owns permissions.** In the illustrated setup where the outermost `act.sub` is bound to an Okta agent, that subagent owns permissions and the token's `cid` must match it. (If the outermost `act.sub` has no binding, LiteLLM can fall back to an eligible `cid` binding.)
2. **Delegated mode required.** The subagent must use `execution_mode: "delegated"` or `"both"`.
3. **Caller access still applies.** LiteLLM checks that the signed-in employee is allowed to invoke the subagent directly or through their team.
4. **Up to 5 hops logged as audit data.** LiteLLM records up to 5 caller IDs from the token's `act` chain in `metadata.agent_actor_chain` as a comma-separated string (for example `"0oa1research,0oa1assistant,0oa1chatapp"`).

### Set up an assistant + subagent pair

1. Register the assistant with its own Okta `client_id` (`0oa1assistant`), `execution_mode: "delegated"`, and its own `object_permission`.
2. Register the subagent with its own Okta `client_id` (`0oa1research`), `execution_mode: "delegated"`, and a narrower `object_permission`.
3. Grant both `agent_id` values to the employee directly or via their team under `object_permission.agents`.

In Spend Logs, assistant calls record `metadata.actor_agent_id: <assistant-id>`. Subagent calls record `metadata.actor_agent_id: <subagent-id>`, the same `metadata.verified_human_user_id`, and `metadata.agent_actor_chain` with up to 5 hops as a comma-separated string.

## Connect agents to MCP servers

In the two credential modes below, the agent's Okta or Entra gateway admission token stops at LiteLLM. LiteLLM checks MCP permissions first, then acquires a separate upstream credential for each MCP server (other MCP auth modes can use credentials explicitly supplied for upstream use).

![MCP credential boundary at LiteLLM for per-user OAuth and Okta ID-JAG: the agent's gateway admission token stops at LiteLLM, and LiteLLM acquires per-user OAuth tokens for external MCP servers like Linear and Okta ID-JAG tokens for internal MCP servers.](./mcp-credential-boundary.svg)

### Pattern 1: External MCP server with per-user OAuth (for example Linear)

Use per-user OAuth when each employee authorizes their own account on an external tool.

1. Configure the MCP server following [MCP Per-User Auth](../../mcp_per_user_auth.md) and have the employee connect their Linear account.
2. Grant the MCP server (or its `mcp_access_groups`) to **both** the agent's `object_permission` and the employee (directly or via their team). Delegated MCP tool calls check the intersection of agent and verified-user grants.
3. When the delegated agent calls a tool, LiteLLM verifies both grants and sends the signed-in employee's stored OAuth token upstream.

### Pattern 2: Internal MCP server with Okta ID-JAG

Use Okta Cross App Access (`oauth2_id_jag`) when LiteLLM exchanges a user identity assertion for an upstream token at an internal MCP server's Okta authorization server.

Configure the MCP server in `config.yaml` with `oauth2_id_jag` and `private_key_jwt` authentication (Okta requires signed client assertions for ID-JAG exchanges, not a static `client_secret`):

```yaml
mcp_servers:
  spend_service:
    url: "https://spend-mcp.internal.example.com/mcp"
    transport: "http"
    auth_type: "oauth2_id_jag"
    token_exchange_endpoint: "https://acme.okta.com/oauth2/v1/token"
    id_jag_resource_token_endpoint: "https://acme.okta.com/oauth2/<resource-auth-server-id>/v1/token"
    audience: "https://acme.okta.com/oauth2/<resource-auth-server-id>"
    client_id: "0oa1litellmrequestor"
    client_private_key: os.environ/XAA_PRIVATE_KEY
    client_private_key_id: "<jwks_kid>"
    client_assertion_signing_alg: RS256
    scopes: ["spend:read"]
```

Outbound ID-JAG also requires a separate user identity assertion (either captured when the employee signs in via SSO or supplied explicitly for outbound exchange). An agent's gateway access token alone does not satisfy this requirement; without a user identity assertion, LiteLLM returns `412 Precondition Failed`.

Follow [LiteLLM as requesting app](../id_jag/requesting_app.md) and [MCP ID-JAG](../../mcp_id_jag.md) for the full Okta setup.

## Call LiteLLM with Okta Cross App Access (ID-JAG)

Instead of sending a custom authorization server access token on every request, an Okta agent can redeem an ID-JAG assertion at LiteLLM `POST /token` (see [LiteLLM as resource app](../id_jag/resource_app.md)).

Prerequisites for inbound ID-JAG redemption:

- The Okta org issuer (`https://acme.okta.com`) is configured in `general_settings.litellm_jwtauth.issuers` with `agent_identity_provider: okta`.
- The requesting Okta app is allowlisted for ID-JAG redemption.
- `PROXY_BASE_URL` and shared Redis are configured on LiteLLM.
- JWT-to-Virtual-Key mapping is **not** enabled on the deployment (deployments that map IdP JWTs to Virtual Keys cannot use this grant).

When a redeemed ID-JAG assertion matches a registered delegated agent binding:

1. LiteLLM verifies the assertion, checks `required_scopes`, and checks caller access for the verified employee.
2. LiteLLM stamps the issued LiteLLM access token with `agent_id` and the binding's current `revision`.
3. On every later request, LiteLLM checks that the agent is still enabled and that `binding.revision` has not changed.

If you disable the agent, subsequent calls with stamped tokens fail with `Agent execution is disabled`. If you unbind or re-bind the agent, its `revision` rotates; redeem a fresh ID-JAG assertion at `POST /token` instead of retrying a stale stamped token (which fails with `Agent binding changed; redeem a new assertion`).
