---
title: Subagents & MCP
sidebar_label: Subagents & MCP
description: Trace multi-agent chains with Okta token exchange, isolate MCP server credentials at LiteLLM, and redeem Okta Cross App Access (ID-JAG) assertions for managed agents.
---

# Subagents & MCP

<SinceVersion v="1.114.0" />

Once your first agent works, use this guide for three common production setups: handing off work from one agent to a subagent, connecting agents to MCP tool servers safely, and calling LiteLLM with Okta Cross App Access (ID-JAG).

## Multi-agent delegation (Okta `act` chains)

Suppose a chat app calls an assistant, and the assistant hands a task to a research subagent. Each hop exchanges the parent token with Okta (RFC 8693 token exchange). Okta keeps the original employee on the token and stacks each agent's ID in a nested `act` claim.

![Multi-agent delegation chain: Chat App exchanges to Assistant, Assistant exchanges to Research Subagent, and LiteLLM enforces the subagent's own permissions while logging all three client IDs in agent_actor_chain.](./subagent-chain.svg)

### How LiteLLM checks a delegated chain

1. **The calling subagent owns permissions.** LiteLLM reads the outermost `act.sub` and matches it to the subagent's registered Okta binding. The token's `cid` must match that same subagent.
2. **Delegated mode required.** The subagent must use `execution_mode: "delegated"` or `"both"`.
3. **Human team grant still applies.** LiteLLM checks that the signed-in employee belongs to a team granted access to the subagent.
4. **Up to 5 hops logged.** LiteLLM records up to 5 callers in `agent_actor_chain` (for example `["0oa1research", "0oa1assistant", "0oa1chatapp"]`).

### Set up an assistant + subagent pair

1. Register the assistant with its own Okta `client_id` (`0oa1assistant`), `execution_mode: "delegated"`, and its own `object_permission`.
2. Register the subagent with its own Okta `client_id` (`0oa1research`), `execution_mode: "delegated"`, and a narrower `object_permission`.
3. Add both `agent_id` values to the employee's team under `object_permission.agents`.

In Spend Logs, assistant calls record `metadata.actor_agent_id: <assistant-id>`. Subagent calls record `metadata.actor_agent_id: <subagent-id>`, the same `metadata.verified_human_user_id`, and `metadata.agent_actor_chain` with every hop.

## Connect agents to MCP servers

An agent's Okta or Entra token stops at LiteLLM. LiteLLM never forwards the agent's token to an upstream MCP server. LiteLLM checks whether the agent is allowed to call the MCP tool, then fetches the upstream server's own credential.

![MCP credential boundary at LiteLLM: the agent's Okta or Entra token stops at LiteLLM and is never forwarded upstream. LiteLLM fetches per-user OAuth tokens for external MCP servers like Linear and Okta ID-JAG tokens for internal MCP servers.](./mcp-credential-boundary.svg)

### Pattern 1: External MCP server with per-user OAuth (for example Linear)

Use per-user OAuth when each employee authorizes their own account on an external tool.

1. Configure the MCP server following [MCP Per-User Auth](../../mcp_per_user_auth.md).
2. Add the MCP server (or its `mcp_access_groups`) to the agent's `object_permission`.
3. When a delegated agent calls a tool, LiteLLM checks the agent's grant and sends the signed-in employee's stored OAuth token upstream.

### Pattern 2: Internal MCP server with Okta ID-JAG

Use Okta Cross App Access (ID-JAG) when LiteLLM requests tokens for an internal MCP server protected by its own Okta authorization server.

Configure the MCP server in `config.yaml` with `private_key_jwt` authentication (Okta requires signed client assertions for ID-JAG exchanges, not a static `client_secret`):

```yaml
mcp_servers:
  spend_service:
    url: "https://spend-mcp.internal.example.com/mcp"
    transport: "http"
    auth_type: "id_jag"
    token_url: "https://acme.okta.com/oauth2/v1/token"
    resource_token_url: "https://acme.okta.com/oauth2/<resource-auth-server-id>/v1/token"
    client_id: "0oa1litellmrequestor"
    client_private_key: os.environ/XAA_PRIVATE_KEY
    client_private_key_id: "<jwks_kid>"
    client_assertion_signing_alg: RS256
    scopes: ["spend:read"]
```

Follow [LiteLLM as requesting app](../id_jag/requesting_app.md) and [MCP ID-JAG](../../mcp_id_jag.md) for the full Okta setup.

## Call LiteLLM with Okta Cross App Access (ID-JAG)

Instead of sending a custom authorization server access token on every request, an Okta agent can redeem an ID-JAG assertion at LiteLLM `POST /token` (see [LiteLLM as resource app](../id_jag/resource_app.md)).

When the ID-JAG issuer has `agent_identity_provider: okta` and matches a registered delegated agent:

1. LiteLLM verifies the assertion, checks `required_scopes`, and checks the employee's team grant.
2. LiteLLM stamps the issued LiteLLM access token with `agent_id` and the binding's current `revision`.
3. On every later request, LiteLLM checks that the agent is still enabled and that `binding.revision` has not changed.

If you disable or re-bind the agent, existing stamped tokens fail immediately with `Agent execution is disabled` or `Agent binding changed; redeem a new assertion`.
