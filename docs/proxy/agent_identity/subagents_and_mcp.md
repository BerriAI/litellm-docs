---
title: Subagents and MCP
sidebar_label: Subagents and MCP
description: Configure multi-agent delegation with Okta token exchange, upstream MCP server credentials, and inbound Okta Cross App Access (ID-JAG) for managed agents.
---

# Subagents and MCP

Microsoft Entra per-user MCP OAuth <SinceVersion v="1.105.0" /> · Okta agent chains and ID-JAG <SinceVersion v="1.114.0" />

This guide is for platform administrators who already have a working Okta or Microsoft Entra agent in LiteLLM. Use the following table to see which sections apply to your identity provider:

| Pattern | Okta | Microsoft Entra |
| --- | --- | --- |
| [Connect an External MCP Server with Per-User OAuth](#connect-an-external-mcp-server-with-per-user-oauth-okta-and-microsoft-entra) | Supported | Supported |
| [Delegate Work to Subagents with Okta `act` Chains](#delegate-work-to-subagents-with-okta-act-chains-okta-only) | Supported | Not supported |
| [Connect an Internal MCP Server with Okta ID-JAG](#connect-an-internal-mcp-server-with-okta-id-jag-okta-only) | Supported | Not supported |
| [Call LiteLLM with Inbound Okta Cross App Access (ID-JAG)](#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only) | Supported | Not supported |

If you have not registered your first agent yet, complete [Okta Setup](./okta_setup.md) or [Microsoft Entra Setup](./entra_setup.md) first.

## Before You Begin

Make sure you have:

- A working LiteLLM Enterprise proxy with PostgreSQL and Agent Identity enabled.
- Your LiteLLM master key (`<LITELLM_MASTER_KEY>`).
- At least one registered agent from [Okta Setup](./okta_setup.md) or [Microsoft Entra Setup](./entra_setup.md).

## Delegate Work to Subagents with Okta `act` Chains (Okta Only)

When a chat app calls an assistant and the assistant calls a research subagent, each hop exchanges the parent token with Okta using RFC 8693 token exchange. Okta keeps the original employee on the token and stacks each calling agent's client ID inside a nested `act` claim.

![Multi-agent delegation chain: Chat App exchanges to Assistant, Assistant exchanges to Research Subagent, and LiteLLM enforces the bound subagent's own permissions while logging up to 5 token actor IDs in agent_actor_chain.](./subagent-chain.svg)

### How LiteLLM Checks a Bound Subagent Chain

When LiteLLM receives a token with an `act` chain, it runs the following checks:

1. **Bound actor ownership:** When the outermost `act.sub` matches a bound Okta agent, that subagent owns permissions and the token's `cid` must match it. If the outermost `act.sub` has no binding, LiteLLM can fall back to an eligible `cid` binding.
2. **Delegated mode:** The subagent must use `execution_mode: "delegated"` or `"both"`.
3. **Caller access:** The signed-in employee must have permission to invoke the subagent, either directly on their user account or through their team.
4. **Audit chain logging:** LiteLLM records up to 5 caller IDs from the token's `act` claim in Spend Logs under `metadata.agent_actor_chain`. LiteLLM stores this field as a comma-separated string, for example `"0oa1research,0oa1assistant,0oa1chatapp"`.

### Register an Assistant and Subagent Pair

To configure a two-hop assistant and subagent flow, follow these steps:

1. Register the assistant with its own Okta `client_id` (`0oa1assistant`), `execution_mode: "delegated"`, and its own `object_permission`.
2. Register the subagent with its own Okta `client_id` (`0oa1research`), `execution_mode: "delegated"`, and a narrower `object_permission`.
3. Grant both `agent_id` values to the employee directly, or add both IDs to `object_permission.agents` on a team the employee belongs to.

### Verify Subagent Spend Logs

Send a request through the assistant and a second request through the subagent, then inspect LiteLLM Spend Logs:

- Assistant calls record `metadata.actor_agent_id` set to the assistant's `agent_id`.
- Subagent calls record `metadata.actor_agent_id` set to the subagent's `agent_id`, the same `metadata.verified_human_user_id`, and `metadata.agent_actor_chain` with up to 5 hops as a comma-separated string.

## Connect Agents to MCP Servers

In the two credential modes below, LiteLLM checks MCP permissions first and then acquires a separate upstream credential for the MCP server. The upstream MCP server receives that acquired resource token rather than the agent's gateway token.

This guide covers per-user OAuth and Okta `oauth2_id_jag`. Other MCP auth modes can use credentials explicitly supplied for upstream use.

![MCP credential boundary at LiteLLM for per-user OAuth and Okta ID-JAG: LiteLLM checks agent and user MCP permissions, acquires a separate upstream credential (per-user OAuth or Okta ID-JAG resource token), and sends that acquired token to the MCP server.](./mcp-credential-boundary.svg)

### Connect an External MCP Server with Per-User OAuth (Okta and Microsoft Entra)

Use per-user OAuth when each employee authorizes their own account on an external tool such as Linear or GitHub.

1. Configure the MCP server by following [MCP Per-User Auth](../../mcp_per_user_auth.md), and have the employee connect their external account.
2. Grant the MCP server or its `mcp_access_groups` to the agent's `object_permission`.
3. Grant that same MCP server or `mcp_access_groups` to the employee directly or through their team. Delegated MCP tool calls require both the agent and the verified employee to have access.
4. Send a tool call through the delegated agent. LiteLLM verifies both grants and sends the employee's stored OAuth token to the MCP server.

### Connect an Internal MCP Server with Okta ID-JAG (Okta Only)

Use Okta Cross App Access (`oauth2_id_jag`) when LiteLLM exchanges a user identity assertion for an upstream token at an internal MCP server's Okta authorization server.

1. Add the MCP server to `config.yaml` using `oauth2_id_jag` and `private_key_jwt` authentication. Okta requires signed client assertions for ID-JAG exchanges rather than a static `client_secret`:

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

where:

- `token_exchange_endpoint` is your Okta org authorization server token endpoint for leg 1.
- `id_jag_resource_token_endpoint` is the MCP server's resource authorization server token endpoint for leg 2.
- `audience` is the resource authorization server identifier.
- `client_private_key` and `client_private_key_id` are the PEM private key and key ID for LiteLLM's requesting app.

2. Ensure a user identity assertion is available for the leg-1 token exchange with Okta, either captured when the employee signs in through SSO or supplied explicitly for outbound exchange.

Note the boundary between the IdP token exchange and the MCP server call:

- On the `oauth2_id_jag` tools path, LiteLLM's resolver can extract an inbound bearer token as the exchange subject before checking the SSO assertion store.
- An agent's gateway access token is not the user ID token that Okta expects for leg 1, so do not rely on it as the subject assertion.
- On a single-server MCP request with no available subject assertion, LiteLLM returns `412 Precondition Failed`.

For the full Okta requesting-app configuration, see [LiteLLM as requesting app](../id_jag/requesting_app.md) and [MCP ID-JAG](../../mcp_id_jag.md).

## Call LiteLLM with Inbound Okta Cross App Access (ID-JAG) (Okta Only)

Instead of sending a custom authorization server access token on every request, an Okta agent can redeem an ID-JAG assertion at LiteLLM `POST /token`. For the org JWKS URL and client authentication configuration, see [LiteLLM as resource app](../id_jag/resource_app.md).

### Prerequisites for Inbound ID-JAG

Verify all of the following before redeeming assertions at `POST /token`:

- **Okta org issuer configured:** Add your Okta org issuer (`https://acme.okta.com`) under `general_settings.litellm_jwtauth.issuers` with `agent_identity_provider: okta`, `okta_org`, and a validated `audience`. This org issuer is separate from the custom authorization server (`https://acme.okta.com/oauth2/default`) used for direct Okta access tokens. Omitting `okta_org` or `audience` fails issuer-config validation.
- **Requesting app allowlisted:** List the requesting Okta app under `general_settings.litellm_jwtauth.id_jag_requesting_apps`.
- **Gateway URL and Redis set:** Configure `PROXY_BASE_URL` and shared Redis on LiteLLM.
- **No JWT-to-Virtual-Key mapping:** Disable JWT-to-Virtual-Key mapping on the deployment. Deployments that map IdP JWTs to Virtual Keys cannot use this grant.
- **Matching resource and scopes:** The `litellm.invoke` scope from a direct Okta binding alone does not pass inbound redemption for chat calls. Request the bare `PROXY_BASE_URL` resource and include `litellm:llm` alongside any binding-required scopes in the assertion, or register a separate binding with matching scope expectations.

### How LiteLLM Stamps and Validates Redeemed Tokens

When an inbound ID-JAG assertion matches a registered delegated agent binding, LiteLLM runs the following steps:

1. LiteLLM verifies the assertion, checks `required_scopes`, and checks caller access for the verified employee.
2. LiteLLM stamps the issued LiteLLM access token with the `agent_id` and the binding's current `revision`.
3. On every subsequent request using that stamped token, LiteLLM checks that the agent is enabled and that `binding.revision` still matches.

### Disabling vs. Unbinding for Inbound ID-JAG

Disabling an agent and unbinding its identity have different effects on stamped ID-JAG tokens:

| Action | API payload | Effect on binding `revision` | Error on next call | How to restore access |
| --- | --- | --- | --- | --- |
| **Disable** | `{"enabled": false}` | Keeps the current `revision` | `Agent execution is disabled` | Set `{"enabled": true}`. Existing unexpired stamped tokens work again. |
| **Unbind** | `{"identity": null}` | Marks binding inactive, disables the agent, and rotates `revision` | `Agent execution is disabled` while unbound; `Agent binding changed; redeem a new assertion` after rebinding | Bind a new identity, set `{"enabled": true}`, and redeem a fresh ID-JAG assertion at `POST /token`. |

Neither action cancels a request already admitted to LiteLLM or revokes the original IdP token on other services.

## What's Next?

- Review production security and error fixes in [Best Practices and Troubleshooting](./best_practices.md).
- Configure full Okta Cross App Access in [LiteLLM as resource app](../id_jag/resource_app.md) and [LiteLLM as requesting app](../id_jag/requesting_app.md).
