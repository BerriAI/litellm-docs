---
title: Best Practices & Troubleshooting
sidebar_label: Best Practices & Troubleshooting
description: Production security practices, instant revocation, retired identity protection, and exact error fixes for Okta and Microsoft Entra Agent Identity.
---

# Best Practices & Troubleshooting

<SinceVersion v="1.114.0" />

## Production checklist

1. **Create one IdP app per agent.** Give each agent role its own Okta app or Entra app registration. Shared client IDs collapse audit trails and force unrelated agents to share one permission set.
2. **Lock `execution_mode`.** Set `autonomous` for background workers and `delegated` for user-facing assistants. Use `both` only when one agent truly runs both ways.
3. **Require explicit scopes or roles.** Set `required_scopes` on Okta bindings (for example `["litellm.invoke"]`) and `required_roles` / `required_scopes` on Entra bindings so tokens minted for other APIs cannot call LiteLLM.
4. **Keep `object_permission` narrow.** Give each agent only the models and MCP tools its workflow needs. Delegated calls never inherit an employee's broader admin permissions.
5. **Preserve existing lists on `/team/update`.** Fetch the team's current `object_permission` before calling `POST /team/update` so you do not overwrite existing `agents` or `mcp_access_groups`.

## Instant revocation and retired identities

LiteLLM checks JWT signatures locally using cached JWKS keys. If you only deactivate an app in Okta or Entra, tokens already in flight stay valid until they expire.

To cut off an agent immediately, update the agent in LiteLLM:

```bash
curl -X PATCH "http://localhost:4000/v1/agents/<AGENT_ID>" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"enabled": false}'
```

What happens next:

- **Disable (`{"enabled": false}`):** LiteLLM rejects in-flight Okta tokens, Entra tokens, and stamped ID-JAG credentials on the next request.
- **Unbind (`{"identity": null}`):** LiteLLM marks the binding inactive, rotates its `revision`, and disables the agent until you bind a new identity.
- **No silent ID reuse (`retired_identities`):** Once a `client_id` (or Okta `workload_principal_id`) is bound to an agent, LiteLLM records it in `retired_identities` for that org or tenant. Binding that same ID to a different agent returns `409 Conflict`, which prevents old tokens or logs from crossing agents.

## Common confusions

### Okta: Direct tokens from `https://<org>.okta.com` do not bind to an agent

LiteLLM only resolves direct Okta access tokens from a custom authorization server (`https://<org>.okta.com/oauth2/<server-id>`). An org authorization server (`https://<org>.okta.com`) only works for [ID-JAG](./subagents_and_mcp.md#call-litellm-with-okta-cross-app-access-id-jag) at `POST /token`.

### Entra: Autonomous mode rejects the App Registration Object ID

`service_principal_id` must be the **Enterprise Application's Object ID**, not the App Registration's Object ID. Entra puts the Enterprise Application Object ID in the token's `oid` claim.

### Entra: Delegated calls fail until the user signs in via SSO

Every employee must complete one interactive Microsoft SSO sign-in to LiteLLM before a delegated Entra agent can call LiteLLM for them.

### Both: Admin users still get `403` through a delegated agent

An admin's own permissions do not elevate a delegated agent. Check that the employee's team lists the `agent_id` in `object_permission.agents`, and that the **agent's** `object_permission` includes the requested model or MCP tool.

## Error reference

| Error message | Status | Provider | Fix |
| --- | --- | --- | --- |
| `Add this issuer to litellm_jwtauth.issuers with an audience and agent_identity_provider: okta first` | `400` | Okta | Add `agent_identity_provider: okta`, `okta_org`, and `audience` under `general_settings.litellm_jwtauth.issuers` and restart LiteLLM. |
| `Configure trusted JWT issuer and audience validation for this Entra tenant first` | `400` | Entra | Add `https://login.microsoftonline.com/<TENANT_ID>/v2.0` with `audience` under `general_settings.litellm_jwtauth.issuers` and restart LiteLLM. |
| `Autonomous mode requires the Enterprise application service-principal object ID` | `400` | Entra | Set `identity.service_principal_id` to the Enterprise Application Object ID UUID. |
| `Delegated agents require Microsoft SSO for the same trusted tenant` | `400` | Entra | Set `MICROSOFT_TENANT` (matching `tenant_id`) and `MICROSOFT_CLIENT_ID` on LiteLLM. |
| `Bind an identity before enabling this managed agent` | `400` | Both | Supply an active `identity` object when re-enabling a previously unbound agent. |
| `Okta application was already registered to another agent` / `Entra application was already registered to another agent` | `409` | Both | That `client_id` or `workload_principal_id` is already active or in `retired_identities` for another agent. Create a new IdP app. |
| `Agent is disabled or no longer bound to an identity` | `403` | Both | Set `enabled: true` or re-bind an active identity on the agent. |
| `Agent is not enabled for this execution mode` | `403` | Okta | An autonomous token called a `delegated`-only agent, or a delegated/`act` token called an `autonomous`-only agent. |
| `Delegated token contradicts the configured agent identity or mode` / `Application token contradicts the configured agent identity or mode` | `403` | Entra | Check `execution_mode`, `service_principal_id` vs. token `oid`, and whether the token carries `scp` (delegated) or `roles` (autonomous). |
| `Token lacks the required scopes` / `Token lacks the required delegated scopes` / `Token lacks the required application roles` | `403` | Both | Grant the missing scope or app role in Okta/Entra, or update `required_scopes` / `required_roles` on the binding. |
| `Token actor does not match its client` | `403` | Okta | On an `act` token, `cid` did not match the agent bound to the outermost `act.sub`. |
| `The delegated person has no LiteLLM user` / `The delegated person has been deactivated` | `403` | Okta | Provision or reactivate the LiteLLM user matching `user_id_jwt_field` / `user_email_jwt_field`. |
| `The delegated user must first sign in through trusted Microsoft SSO` | `403` | Entra | Have the employee sign in to LiteLLM once through Microsoft SSO. |
| `Native agent-user authentication is not supported by this binding` | `403` | Entra | The token carried `xms_sub_fct` containing `13`. Use a standard delegated user token or autonomous app token. |
| `Agent binding changed; redeem a new assertion` | `403` | Okta | A stamped ID-JAG token was used after the agent binding changed. Redeem a fresh ID-JAG at `POST /token`. |
| `Agent authorization is temporarily unavailable` | `503` | Both | Database or cache lookup failed. LiteLLM fails closed until storage recovers. |
