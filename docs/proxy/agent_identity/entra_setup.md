---
title: Microsoft Entra Setup
sidebar_label: Microsoft Entra Setup
description: Click-by-click guide to connect Microsoft Entra agents to LiteLLM for autonomous and delegated workflows.
---

# Microsoft Entra Setup

<SinceVersion v="1.105.0" />

This guide walks you through connecting a Microsoft Entra AI agent to LiteLLM (shipped in v1.105.0 and available on v1.108.28 LTS). You will configure Microsoft Entra to emit v2 access tokens, connect LiteLLM to your tenant, register your agent, get an Entra token, and confirm a `200` completion with Spend Log attribution.

## Before You Begin

Make sure you have:

- LiteLLM Enterprise running with PostgreSQL (at `http://localhost:4000` in the examples below).
- Your LiteLLM master key (`<LITELLM_MASTER_KEY>`).
- Access to the **Microsoft Entra admin center** (`entra.microsoft.com`) with permission to register apps, edit app manifests, and grant admin consent.
- At least one model configured in LiteLLM (called `my-allowed-model` in the examples below).
- For **delegated** agents: working Microsoft SSO on LiteLLM for the same tenant (see [Admin UI SSO (Microsoft)](../admin_ui_sso.md)).

## Step 1: Set Up Your Apps in Microsoft Entra

### 1a. Copy Your Tenant ID

1. Sign in to the **Microsoft Entra admin center**.
2. Open **Identity > Overview**.
3. Copy your **Tenant ID** (a UUID such as `11111111-2222-3333-4444-555555555555`).

### 1b. Register an API App for LiteLLM

This app represents your LiteLLM gateway and defines the audience, access token version, and permissions that agents request.

1. Open **Identity > Applications > App registrations > New registration**.
2. Name it `litellm-gateway` and click **Register**.
3. On **Overview**, copy **Application (client) ID** (`<LITELLM_API_APP_ID>`). This GUID is the `audience` that Entra puts in v2 access tokens.
4. Open **Manifest** (Microsoft Graph app manifest), set `api.requestedAccessTokenVersion` to `2`, and click **Save**. Calling the `/v2.0/token` endpoint alone does not switch a new API app from v1 to v2 access tokens.
5. Open **Expose an API**, click **Add** next to **Application ID URI**, and accept the default (`api://<LITELLM_API_APP_ID>`). Agents use this URI when requesting scopes (`api://<LITELLM_API_APP_ID>/.default` or `api://<LITELLM_API_APP_ID>/user_impersonation`).
6. Add the permission your agent mode needs:
   - **For delegated agents:** On **Expose an API**, click **Add a scope**, set **Scope name** to `user_impersonation`, choose **Admins and users**, and click **Add scope**.
   - **For autonomous agents:** Open **App roles > Create app role**, set **Allowed member types** to **Applications**, set **Value** to `Agent.Invoke`, and click **Apply**.

### 1c. Register an App for Your Agent

1. Open **App registrations > New registration**, name it (for example `entra-batch-agent` or `entra-copilot`), and click **Register**.
2. Copy **Application (client) ID**. This is your agent's `client_id`.
3. Open **API permissions > Add a permission > My APIs > litellm-gateway**:
   - **Autonomous:** Select **Application permissions**, check `Agent.Invoke`, and click **Add permissions**.
   - **Delegated:** Select **Delegated permissions**, check `user_impersonation`, and click **Add permissions**.
4. Click **Grant admin consent for \<your tenant\>** and confirm.
5. Open **Certificates & secrets > New client secret** and copy the secret value so your agent can request tokens.
6. **Delegated agents only:** Open **Authentication > Add a platform** and add the Redirect URI your chat app uses for the OAuth 2.0 Authorization Code flow.

### 1d. Copy the Enterprise Application Object ID (Autonomous Agents Only)

Skip this step if your agent is delegated-only.

1. Open **Identity > Applications > Enterprise applications**.
2. Search for your agent app (`entra-batch-agent`) and open it.
3. On **Overview**, copy **Object ID**. This is your `service_principal_id`.

:::caution Do not use the App Registration Object ID
Entra shows one Object ID under **App registrations** and a different Object ID under **Enterprise applications**. Always copy the **Enterprise applications > Overview > Object ID** for `service_principal_id`. Entra puts that Enterprise Application Object ID in the access token's `oid` claim.
:::

## Step 2: Connect LiteLLM to Your Entra Tenant

Open your LiteLLM `config.yaml`. Enable JWT auth and add your Entra v2.0 issuer using the Tenant ID and the API app's **Application (client) ID** (`<LITELLM_API_APP_ID>`) from Step 1b:

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://login.microsoftonline.com/<TENANT_ID>/v2.0"
        jwks_url: "https://login.microsoftonline.com/<TENANT_ID>/discovery/v2.0/keys"
        audience: "<LITELLM_API_APP_ID>"
```

:::caution Nest `litellm_jwtauth` under `general_settings`
LiteLLM ignores `litellm_jwtauth` if you place it at the top level of `config.yaml`, and `/v1/agents/identity/providers` will return `[]`.
:::

If you plan to use **delegated** agents, configure Microsoft SSO on LiteLLM for that same tenant (see [Admin UI SSO (Microsoft)](../admin_ui_sso.md)). Register `<PROXY_BASE_URL>/sso/callback` as a Redirect URI on your **SSO app registration** (separate from your agent app), and set all three environment variables on LiteLLM:

```bash
export MICROSOFT_TENANT="<TENANT_ID>"
export MICROSOFT_CLIENT_ID="<SSO_APP_CLIENT_ID>"
export MICROSOFT_CLIENT_SECRET="<SSO_APP_CLIENT_SECRET>"
```

`MICROSOFT_CLIENT_SECRET` is the secret for your LiteLLM SSO app registration, not the agent app's client secret from Step 1c. Leaving `MICROSOFT_CLIENT_SECRET` unset lets agent registration succeed, but interactive Microsoft SSO sign-in fails with HTTP 500.

### Verify Step 2

Restart LiteLLM, then ask LiteLLM which agent issuers are active:

```bash
curl -s "http://localhost:4000/v1/agents/identity/providers" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

Expected output (the list includes all configured agent issuers; confirm your Entra issuer appears):

```json
["https://login.microsoftonline.com/<TENANT_ID>/v2.0"]
```

If your issuer is missing, check that `litellm_jwtauth` is indented under `general_settings`, and that `enable_jwt_auth: true` and `audience` are set, then restart LiteLLM.

## Step 3: Register Your Agent in LiteLLM

All Entra IDs (`tenant_id`, `client_id`, `service_principal_id`) must be UUIDs. Choose **Option A** for an autonomous agent or **Option B** for a delegated agent.

### Option A: Autonomous Agent (No Human)

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "entra-batch-agent",
    "execution_mode": "autonomous",
    "enabled": true,
    "identity": {
      "provider": "microsoft_entra",
      "tenant_id": "<TENANT_ID>",
      "client_id": "<AGENT_CLIENT_ID>",
      "service_principal_id": "<ENTERPRISE_APP_OBJECT_ID>",
      "required_roles": ["Agent.Invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

To also grant MCP tools, add `"mcp_access_groups": ["<GROUP_NAME>"]` inside `object_permission`. Copy the `agent_id` from the response.

### Option B: Delegated Agent (Acting for an Employee)

By default, `required_scopes` is `["user_impersonation"]`. Pass `"required_scopes": []` if you want LiteLLM to accept any non-empty scope granted for your LiteLLM API app.

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "entra-copilot",
    "execution_mode": "delegated",
    "enabled": true,
    "identity": {
      "provider": "microsoft_entra",
      "tenant_id": "<TENANT_ID>",
      "client_id": "<AGENT_CLIENT_ID>",
      "required_scopes": ["user_impersonation"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

If you set `execution_mode: "both"`, include `service_principal_id` as well.

Copy the `agent_id` from the response.

## Step 4: Sign In via Microsoft SSO and Grant Caller Access (Delegated Only)

Skip this step if you created an autonomous agent.

Delegated Entra calls require two things before the first request succeeds:

1. **One-time Microsoft SSO sign-in:** Each employee must sign in to the LiteLLM UI through Microsoft SSO at least once. That interactive sign-in links their Entra `oid` to their LiteLLM user account. Until they sign in once, delegated calls fail with `The delegated user must first sign in through trusted Microsoft SSO`.
2. **Caller grant:** Grant the `agent_id` directly to the employee or to a team they belong to. To grant via a team, fetch the team first and check `team_info.object_permission.agents`. If it is `null` or empty, pass just `["<NEW_AGENT_ID>"]`; otherwise include the existing IDs so you do not overwrite them:

```bash
curl -s "http://localhost:4000/team/info?team_id=<TEAM_ID>" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

```bash
curl -X POST "http://localhost:4000/team/update" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<TEAM_ID>",
    "object_permission": {
      "agents": ["<NEW_AGENT_ID>"]
    }
  }'
```

## Step 5: Get an Entra Token and Send a Test Request

### Get a Token

- **Autonomous agent:** Request an Entra v2.0 access token using the agent's Client ID, Client secret, and the Application ID URI scope (`api://<LITELLM_API_APP_ID>/.default`):

```bash
curl -s -X POST "https://login.microsoftonline.com/<TENANT_ID>/oauth2/v2.0/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "client_id=<AGENT_CLIENT_ID>" \
  -d "client_secret=<AGENT_CLIENT_SECRET>" \
  -d "scope=api://<LITELLM_API_APP_ID>/.default" \
  -d "grant_type=client_credentials"
```

Copy the `access_token` value from the response.

- **Delegated agent:** Have the employee sign in to your app via Entra Authorization Code flow requesting `api://<LITELLM_API_APP_ID>/user_impersonation`, and copy the returned access token.

### Call LiteLLM with the Entra Token

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer <ENTRA_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

Confirm the response returns HTTP `200` with a non-empty `choices` array.

### Verify Step 5

Check the agent's status in LiteLLM:

```bash
curl -s "http://localhost:4000/v1/agents/<AGENT_ID>/identity" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

Confirm that `identity.active` is `true` and `last_authenticated_at` matches the time of your test call. In LiteLLM Spend Logs for that request, confirm `metadata.actor_agent_id` (always set) and `metadata.verified_human_user_id` (set on delegated calls).

## Next Steps

- Connect agents to MCP servers in [Subagents and MCP](./subagents_and_mcp.md).
- Review production security and Entra error fixes in [Best practices and troubleshooting](./best_practices.md).
