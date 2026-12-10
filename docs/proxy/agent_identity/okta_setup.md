---
title: Okta Setup
sidebar_label: Okta Setup
description: Click-by-click guide to connect Okta agents to LiteLLM for autonomous and delegated workflows.
---

# Okta Setup

<SinceVersion v="1.114.0" />

Use this guide to connect an Okta app to a LiteLLM agent and send a test model request. LiteLLM does not automatically import agents from Okta or sync changes to existing agents. Register a new agent with its Okta app, or bind the app to an agent you already registered.

For an introduction to autonomous and delegated agents, see [Agent Identity](./overview.md).

## Before you begin

Make sure you have:

- LiteLLM Enterprise running with PostgreSQL (at `http://localhost:4000` in the examples below).
- Your LiteLLM master key (`<LITELLM_MASTER_KEY>`).
- Access to the **Okta Admin Console** with permission to create apps and edit an Authorization Server.
- At least one model configured in LiteLLM (called `my-allowed-model` in the examples below).

## Step 1: Set Up Your Authorization Server and App in Okta

### 1a. Copy Your Authorization Server Details

1. Sign in to the **Okta Admin Console**.
2. Open **Security > API > Authorization Servers**.
3. Click your custom authorization server (for example **default**).
4. Copy two values from the **Settings** tab:
   - **Issuer URI** (for example `https://acme.okta.com/oauth2/default`)
   - **Audience** (for example `api://litellm-gateway`)

:::tip Custom authorization server required for direct tokens
Direct Okta access tokens require a custom authorization server URL with `/oauth2/<server-id>` (such as `https://acme.okta.com/oauth2/default`). An org URL without `/oauth2/<server-id>` (`https://acme.okta.com`) only works for [inbound Okta Cross App Access (ID-JAG)](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only).
:::

### 1b. Add a Scope for LiteLLM

1. Inside that same Authorization Server, open the **Scopes** tab.
2. Click **Add Scope**.
3. Set **Name** to `litellm.invoke`, then click **Create**.
4. Open the **Access Policies** tab, open your policy rule (for example **Default Policy > Default Policy Rule**), and make sure **Client Credentials** (for autonomous) or **Authorization Code** (for delegated) is checked and **Scopes requested** allows `litellm.invoke` (or **Any scopes**).

### 1c. Create an Okta App for Your Agent

Open **Applications > Applications > Create App Integration**:

- **For an autonomous agent (no human):** Select **API Services**, name it (for example `nightly-triage-agent`), and click **Save**. Copy **Client ID** (`0oa...`) and **Client secret**.
- **For a delegated agent (acting for an employee):** Select **OIDC - OpenID Connect** (Web or Native App), enable **Authorization Code**, configure your chat app's **Sign-in redirect URI**, assign the employees or groups who will use it, and click **Save**. Copy **Client ID** (`0oa...`).

## Step 2: Connect LiteLLM to Your Okta Server

Open your LiteLLM `config.yaml`. Enable JWT auth and add the Okta issuer you copied in Step 1a:

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://acme.okta.com/oauth2/default"
        jwks_url: "https://acme.okta.com/oauth2/default/v1/keys"
        audience: "api://litellm-gateway"
        agent_identity_provider: okta
        okta_org: "acme.okta.com"
        user_id_jwt_field: "sub"
```

:::caution Nest `litellm_jwtauth` under `general_settings`
LiteLLM ignores `litellm_jwtauth` if you place it at the top level of `config.yaml`, and `/v1/agents/identity/providers/okta` will return `[]`.
:::

What each field means:

- `issuer`: the **Issuer URI** from Step 1a.
- `jwks_url`: your Issuer URI with `/v1/keys` at the end. LiteLLM uses this URL to check Okta token signatures.
- `audience`: the **Audience** from Step 1a. Do not disable audience validation; LiteLLM refuses to start if you turn it off on an Okta agent issuer.
- `agent_identity_provider: okta`: tells LiteLLM that Okta tokens from this server can authenticate registered agents.
- `okta_org`: your Okta domain with no spaces or slashes (for example `acme.okta.com`).
- `user_id_jwt_field`: the token claim that matches the signed-in employee's LiteLLM `user_id` on delegated calls (for example `sub` or `uid`). Only add `user_email_jwt_field: "sub"` if your Okta token's `sub` claim is an email address; otherwise set `user_email_jwt_field` to the claim holding the email (or omit it).

### Verify Step 2

Restart LiteLLM, then ask LiteLLM which Okta issuers are active:

```bash
curl -s "http://localhost:4000/v1/agents/identity/providers/okta" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>"
```

Expected output:

```json
["https://acme.okta.com/oauth2/default"]
```

If you get `[]`, check that `litellm_jwtauth` is indented under `general_settings`, and that `enable_jwt_auth: true`, `audience`, `agent_identity_provider: okta`, and `okta_org` are all set, then restart LiteLLM.

## Step 3: Register or update your agent in LiteLLM

For a new agent, choose **Option A** for a background agent or **Option B** for an employee-facing assistant. If the agent already exists in LiteLLM, skip to [Bind an Okta app to an existing agent](#bind-an-okta-app-to-an-existing-agent).

### Option A: Autonomous Agent (No Human)

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "nightly-triage-agent",
    "execution_mode": "autonomous",
    "enabled": true,
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/default",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

To also grant MCP tools, add `"mcp_access_groups": ["<GROUP_NAME>"]` inside `object_permission`. If your agent uses an Okta Workload Identity Principal, add `"workload_principal_id": "wlp..."` inside `identity`.

Copy the `agent_id` from the response.

### Option B: Delegated Agent (Acting for an Employee)

```bash
curl -X POST "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "eng-assistant",
    "execution_mode": "delegated",
    "enabled": true,
    "identity": {
      "provider": "okta",
      "issuer": "https://acme.okta.com/oauth2/default",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    },
    "object_permission": {
      "models": ["my-allowed-model"]
    }
  }'
```

Copy the `agent_id` from the response.

### Bind an Okta app to an existing agent

Keep the agent's existing ID and attach the Okta app with `PATCH /v1/agents/{agent_id}`. This example uses delegated mode for an employee-facing assistant. Use `autonomous` for a background agent.

```bash
curl --fail-with-body --request PATCH "http://localhost:4000/v1/agents/<AGENT_ID>" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header "Content-Type: application/json" \
  --data '{
    "execution_mode": "delegated",
    "identity": {
      "provider": "okta",
      "issuer": "<OKTA_ISSUER>",
      "client_id": "<OKTA_CLIENT_ID>",
      "required_scopes": ["litellm.invoke"]
    }
  }'
```

where:

- `AGENT_ID` is the existing LiteLLM agent ID. Copy it from the agent's details in the Admin UI or from `GET /v1/agents`.
- `LITELLM_MASTER_KEY` is the environment variable that holds your LiteLLM master key.
- `OKTA_ISSUER` is the Issuer URI from Step 1a, such as `https://acme.okta.com/oauth2/default`.
- `OKTA_CLIENT_ID` is the Client ID of the Okta app from Step 1c.

In Admin UI versions that offer **Okta** under **Identity Provider**, open **Agentic > Agents** and select your agent. Open **Settings > Edit Settings**. Under **Agent Identity**, select **Okta**, choose the trusted issuer, and enter the client ID and required scope. Set the execution mode to match the Okta grant, then select **Save Changes**. If the UI lacks the Okta option, use the API request.

Run `GET /v1/agents/{agent_id}/identity` with your master key, as shown in [Verify Step 5](#verify-step-5). Confirm that `identity.provider` is `okta`, `identity.client_id` matches your app, and `identity.active` is `true`. If LiteLLM rejects the issuer, repeat [Verify Step 2](#verify-step-2) and use the exact URI returned by the gateway.

Before sending a test request, confirm that the agent has permission to call the model you configured. Continue with Step 4 for a delegated agent or skip to Step 5 for an autonomous agent.

## Step 4: Provision the Employee and Grant Caller Access (Delegated Only)

Skip this step if you created an autonomous agent.

For a delegated agent, two things must be true for the signed-in employee:

1. **Active LiteLLM user:** The employee exists in LiteLLM with `user_id` (or `user_email`) matching the claim configured in `user_id_jwt_field` (or `user_email_jwt_field`). If the employee does not exist yet, create a test user with `"auto_create_key": false` so LiteLLM does not mint an extra Virtual Key:

```bash
curl -X POST "http://localhost:4000/user/new" \
  -H "Authorization: Bearer <LITELLM_MASTER_KEY>" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<OKTA_USER_SUB>",
    "user_email": "alice@acme.com",
    "auto_create_key": false
  }'
```

2. **Caller grant:** Grant the `agent_id` directly to the employee or to a team they already belong to (if needed, add the employee to the team first via `POST /team/member_add` or the Admin UI). To grant via a team, fetch the team first and check `team_info.object_permission.agents`. If it is `null` or empty, pass just `["<NEW_AGENT_ID>"]`; otherwise include the existing IDs so you do not overwrite them:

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

## Step 5: Get an Okta Token and Send a Test Request

### Get a Token

- **Autonomous agent:** Request a token directly from Okta using the Client ID and Client secret from Step 1c:

```bash
curl -s -X POST "https://acme.okta.com/oauth2/default/v1/token" \
  -u "<OKTA_CLIENT_ID>:<OKTA_CLIENT_SECRET>" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&scope=litellm.invoke"
```

Copy the `access_token` value from the response. If Okta returns `The NHI Authentication Tokens SKU is not enabled`, your Okta org needs that SKU enabled for `client_credentials` on API Services apps.

- **Delegated agent:** Have the employee sign in to your app via Okta Authorization Code flow (using the redirect URI from Step 1c and requesting `litellm.invoke`) and copy the returned Okta access token.

### Call LiteLLM with the Okta Token

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer <OKTA_ACCESS_TOKEN>" \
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

## What's next?

- [Track agent spend for customers](./spend_tracking_customers.md).
- [Track agent spend for internal users](./spend_tracking_internal_users.md).
- [Set up subagents and MCP tools](./subagents_and_mcp.md).
