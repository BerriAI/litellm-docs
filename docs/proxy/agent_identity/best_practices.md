---
title: Best Practices and Troubleshooting
sidebar_label: Best Practices and Troubleshooting
description: Production security practices, blocking new calls from a managed agent, retired identity protection, and exact error fixes for Okta and Microsoft Entra Agent Identity.
---

# Best Practices and Troubleshooting

Microsoft Entra <SinceVersion v="1.105.0" /> · Okta <SinceVersion v="1.114.0" />

This guide covers production security settings, how to block calls from a managed agent, common configuration pitfalls, and exact fixes for Okta and Microsoft Entra Agent Identity errors.

## Production Checklist

Follow these five practices before running Agent Identity in production:

1. **Create one IdP app per agent.** Give each agent role its own Okta app or Microsoft Entra app registration. Shared client IDs collapse audit trails and force unrelated agents to share one permission set.
2. **Lock `execution_mode`.** Set `autonomous` for background workers and `delegated` for user-facing assistants. Use `both` only when one agent runs both ways.
3. **Keep audience validation enabled and require explicit scopes or roles.** Audience validation rejects tokens minted for other APIs. `required_scopes` (Okta and delegated Entra) and `required_roles` (autonomous Entra) further restrict which permissions an agent token must carry on LiteLLM.
4. **Keep `object_permission` narrow.** Give each agent only the models and MCP tools its workflow needs. Delegated calls never widen the agent's allowlist with an employee's admin permissions.
5. **Preserve existing lists on `/team/update`.** Fetch the team's current `team_info.object_permission` before calling `POST /team/update` so you do not overwrite existing `agents` or `mcp_access_groups`.

## Block New Calls from a Managed Agent

LiteLLM validates JWT signatures locally using cached JWKS keys. If you only deactivate an app in Okta or Microsoft Entra, tokens already in flight stay valid until they expire.

To block subsequent calls from a managed agent immediately, disable the agent in LiteLLM:

```bash
curl -X PATCH "http://localhost:4000/v1/agents/<AGENT_ID>" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"enabled": false}'
```

where:

- `<AGENT_ID>` is the agent ID returned when you registered the agent.
- `<LITELLM_MASTER_KEY>` is your LiteLLM proxy master key.

### Disabling vs. Unbinding

Choose **disable** to pause an agent temporarily, or **unbind** to detach its identity permanently:

- **Disable (`{"enabled": false}`):** LiteLLM rejects subsequent requests authenticated as that managed agent on the next call. This covers direct Okta tokens, Entra tokens, and stamped ID-JAG tokens. The binding keeps its current `revision`, so setting `{"enabled": true}` later lets unexpired stamped ID-JAG tokens work again.
- **Unbind (`{"identity": null}`):** LiteLLM marks the binding inactive, rotates its `revision`, and disables the agent. While unbound, stamped ID-JAG tokens fail with `Agent execution is disabled`. Once you bind a new identity and re-enable the agent, older stamped tokens fail with `Agent binding changed; redeem a new assertion`. Redeem a fresh assertion at `POST /token` after rebinding and enabling.
- **Retired identity protection (`retired_identities`):** Once a `client_id` or Okta `workload_principal_id` is bound to an agent, LiteLLM records it in `retired_identities` for that org or tenant. Binding that same ID to a different agent returns `409 Conflict`, preventing old tokens or logs from crossing agents.

Neither disabling nor unbinding cancels a request already admitted to LiteLLM, and neither revokes the original IdP token on other services.

## Common Pitfalls

### Okta: Direct tokens from `https://<org>.okta.com` do not bind to an agent

LiteLLM resolves direct Okta access tokens only from a custom authorization server (`https://<org>.okta.com/oauth2/<server-id>`). An org authorization server (`https://<org>.okta.com`) works only for [inbound ID-JAG](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only) at `POST /token`.

### Entra: New API apps emit v1 tokens unless manifest version is set to 2

A new Microsoft Entra API app defaults to v1 access tokens even when you call the `/v2.0/token` endpoint. Open the API app's **Manifest**, set `api.requestedAccessTokenVersion` to `2`, and set `audience` in `config.yaml` to the API app's **Application (client) ID** (GUID), not `api://<LITELLM_API_APP_ID>`.

### Entra: Autonomous mode rejects the App Registration Object ID

`service_principal_id` must be the **Enterprise Application's Object ID**, not the App Registration's Object ID. Entra puts the Enterprise Application Object ID in the access token's `oid` claim.

### Entra: Delegated calls fail until Microsoft SSO is configured and the user signs in

LiteLLM requires `MICROSOFT_TENANT`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, and `<PROXY_BASE_URL>/sso/callback` registered on your SSO app. Each employee must also complete one interactive Microsoft SSO sign-in to LiteLLM before a delegated Entra agent can call LiteLLM for them.

### Both: Admin users still get `403` through a delegated agent

An admin's own permissions never widen a delegated agent's allowlist. Check all three of the following:

1. The employee has access to the agent, either directly or through `object_permission.agents` on their team.
2. The agent's own `object_permission` includes the requested model or MCP tool.
3. For delegated MCP tool calls, the employee also has access to that MCP server.

## Error Reference

Use the following table to resolve exact errors returned by LiteLLM:

| Error message | Status | Provider | Fix |
| --- | --- | --- | --- |
| `Add this issuer to litellm_jwtauth.issuers with an audience and agent_identity_provider: okta first` | `400` | Okta | Add `agent_identity_provider: okta`, `okta_org`, and `audience` under `general_settings.litellm_jwtauth.issuers` and restart LiteLLM. |
| `Configure trusted JWT issuer and audience validation for this Entra tenant first` | `400` | Entra | Add `https://login.microsoftonline.com/<TENANT_ID>/v2.0` with `audience: "<LITELLM_API_APP_ID>"` under `general_settings.litellm_jwtauth.issuers` and restart LiteLLM. |
| `Autonomous mode requires the Enterprise application service-principal object ID` | `400` | Entra | Set `identity.service_principal_id` to the Enterprise Application Object ID UUID. |
| `Delegated agents require Microsoft SSO for the same trusted tenant` | `400` | Entra | Set `MICROSOFT_TENANT` (matching `tenant_id`), `MICROSOFT_CLIENT_ID`, and `MICROSOFT_CLIENT_SECRET` on LiteLLM, and register `<PROXY_BASE_URL>/sso/callback`. |
| `Bind an identity before enabling this managed agent` | `400` | Both | Supply an active `identity` object when re-enabling a previously unbound agent. |
| `Okta application was already registered to another agent` / `Entra application was already registered to another agent` | `409` | Both | That `client_id` or `workload_principal_id` is already active or in `retired_identities` for another agent. Create a new IdP app. |
| `Agent is disabled or no longer bound to an identity` | `403` | Both | Set `enabled: true` or rebind an active identity on the agent. |
| `Agent execution is disabled` | `403` | Okta | A stamped ID-JAG token called a disabled or unbound agent. Set `enabled: true` (or rebind and enable, then redeem a new assertion). |
| `Agent is not enabled for this execution mode` | `403` | Okta | An autonomous token called a `delegated`-only agent, or a delegated/`act` token called an `autonomous`-only agent. |
| `Delegated token contradicts the configured agent identity or mode` / `Application token contradicts the configured agent identity or mode` | `403` | Entra | Check `execution_mode`, `service_principal_id` vs. token `oid`, and whether the token carries `scp` (delegated) or `roles` (autonomous). |
| `Token lacks the required scopes` / `Token lacks the required delegated scopes` / `Token lacks the required application roles` | `403` | Both | Grant the missing scope or app role in Okta or Entra, or update `required_scopes` / `required_roles` on the binding. |
| `Token actor does not match its client` | `403` | Okta | On an `act` token, `cid` did not match the agent bound to the outermost `act.sub`. |
| `The delegated person has no LiteLLM user` / `The delegated person has been deactivated` | `403` | Okta | Provision or reactivate the LiteLLM user matching `user_id_jwt_field` or `user_email_jwt_field`. |
| `The delegated user must first sign in through trusted Microsoft SSO` | `403` | Entra | Have the employee sign in to LiteLLM once through Microsoft SSO. |
| `Native agent-user authentication is not supported by this binding` | `403` | Entra | The token carried `xms_sub_fct` containing `13`. Use a standard delegated user token or autonomous app token. |
| `Agent binding changed; redeem a new assertion` | `403` | Okta | A stamped ID-JAG token was used after the agent was unbound and rebound. Redeem a fresh ID-JAG assertion at `POST /token`. |
| `Agent authorization is temporarily unavailable` | `503` | Both | Database or cache lookup failed. LiteLLM fails closed until storage recovers. |
