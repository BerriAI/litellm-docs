---
title: Okta Setup
sidebar_label: Okta Setup
description: Click-by-click guide to connect Okta agents to LiteLLM for autonomous and delegated workflows.
---

# Okta Setup

<SinceVersion v="1.114.0" />

Use this guide to connect an Okta app to a LiteLLM agent and verify a model request. If you manage Okta, complete Step 1 and share the issuer URI, audience, and client ID with the person who manages LiteLLM. If you manage LiteLLM, use those values in Steps 2–5. Share any client secret through your secret manager, not alongside the setup values.

LiteLLM does not import or sync agents from Okta. In Step 3, register a new agent or [bind the app to an existing agent](#bind-an-okta-app-to-an-existing-agent). This guide covers direct Okta access tokens. For token exchange, see [Okta Cross App Access](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only).

{/* TODO: Add a Loom walkthrough of the Okta console and LiteLLM setup. */}

## Before you begin

Make sure you have:

- A LiteLLM Enterprise gateway with Okta Agent Identity support and PostgreSQL. See [Agent Identity](./overview.md) for supported versions.
- Access to the **Okta Admin Console** with permission to create apps and edit a custom authorization server.
- `curl`, your gateway URL, and the LiteLLM master key. Set `LITELLM_MASTER_KEY` in your shell from your secret manager. Replace `http://localhost:4000` in the commands with your gateway URL if needed.
- A model configured in LiteLLM. Replace `my-allowed-model` in each example with its model alias.

Choose one path and use it throughout the guide:

| If the agent runs… | Choose this mode | Configure in Okta | Continue after registration |
| --- | --- | --- | --- |
| In the background, without a signed-in employee | `autonomous` | API Services app with Client Credentials | Skip to [Step 5](#step-5-get-an-okta-token-and-send-a-test-request). |
| On behalf of a signed-in employee | `delegated` | OpenID Connect app with Authorization Code | Complete [Step 4](#step-4-provision-the-employee-and-grant-caller-access-delegated-only), then Step 5. |

## Step 1: Set up your authorization server and app in Okta

### 1a. Copy your authorization server details

1. Sign in to the **Okta Admin Console**.
2. Open **Security > API > Authorization Servers**.
3. Click your custom authorization server (for example **default**).
4. Copy two values from the **Settings** tab:
   - **Issuer URI** (for example `https://acme.okta.com/oauth2/default`)
   - **Audience** (for example `api://litellm-gateway`)

:::tip Custom authorization server required for direct tokens
Direct Okta access tokens need a custom auth server URL with `/oauth2/<server-id>` (e.g. `https://acme.okta.com/oauth2/default`). An org URL without `/oauth2/<server-id>` (i.e. `https://acme.okta.com`) will only work for [inbound Okta Cross App Access (ID-JAG)](./subagents_and_mcp.md#call-litellm-with-inbound-okta-cross-app-access-id-jag-okta-only). LiteLLM will reject the creation of an Okta agent in `autonomous` mode on an org URL, or the switching of an agent to that setup, with a 400 <SinceVersion v="1.117.0" />. You need to use a custom auth server issuer or set `execution_mode` to `delegated` or `both`.
:::

### 1b. Add a scope for LiteLLM

1. Inside that same Authorization Server, open the **Scopes** tab.
2. Click **Add Scope**.
3. Set **Name** to `litellm.invoke`, then click **Create**.
4. On the **Access Policies** tab, open the rule that applies to your app. Confirm that the rule allows the grant type you chose and includes `litellm.invoke` under **Scopes requested**. A rule set to **Any scopes** also permits `litellm.invoke`.

### 1c. Create an Okta app for your agent

Open **Applications > Applications > Create App Integration**:

- **Autonomous:** Select **API Services**, name the app, and select **Save**. Copy **Client ID** and store the **Client secret** in your secret manager.
- **Delegated:** Select **OIDC - OpenID Connect** and choose **Web Application** or **Native Application** to match your app. Enable **Authorization Code**, enter your app's **Sign-in redirect URI**, and assign the employees or groups who can sign in. Select **Save** and copy **Client ID**.

## Step 2: Connect LiteLLM to your Okta server

In `config.yaml`, enable JSON Web Token (JWT) authentication and add the Okta issuer to the existing `issuers` list. Keep any other issuers already configured:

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

where:

- `issuer`: the **Issuer URI** from Step 1a.
- `jwks_url`: your Issuer URI with `/v1/keys` at the end. LiteLLM uses this URL to check Okta token signatures.
- `audience`: the **Audience** from Step 1a. Do not disable audience validation; LiteLLM refuses to start if you turn it off on an Okta agent issuer.
- `agent_identity_provider: okta`: tells LiteLLM that Okta tokens from this server can authenticate registered agents.
- `okta_org`: your Okta domain with no spaces or slashes (for example `acme.okta.com`).
- `user_id_jwt_field`: for delegated calls, the name of the token field that holds the employee's LiteLLM `user_id`, such as `sub`. To match by email, use `user_email_jwt_field` with the name of the field that holds the email address.

### Verify Step 2

Restart LiteLLM, then ask LiteLLM which Okta issuers are active:

```bash
curl --fail-with-body "http://localhost:4000/v1/agents/identity/providers/okta" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY"
```

where `LITELLM_MASTER_KEY` is your gateway's master key.

Expect a list that contains your exact issuer URI. For example:

```json
["https://acme.okta.com/oauth2/default"]
```

If the issuer is missing, check that `litellm_jwtauth` is under `general_settings`. Verify `enable_jwt_auth: true`, `audience`, `agent_identity_provider: okta`, and `okta_org`, then restart LiteLLM.

## Step 3: Register or update your agent in LiteLLM

For a new agent, choose **Option A** for a background agent or **Option B** for an employee-facing assistant. If the agent already exists in LiteLLM, skip to [Bind an Okta app to an existing agent](#bind-an-okta-app-to-an-existing-agent).

### Option A: Autonomous agent (no human)

```bash
curl --fail-with-body "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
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

where:

- `LITELLM_MASTER_KEY` is your gateway's master key.
- `https://acme.okta.com/oauth2/default` is the issuer URI from Step 1a.
- `OKTA_CLIENT_ID` is the API Services app's client ID from Step 1c.
- `my-allowed-model` is the LiteLLM model alias to allow for the agent.

Expect a response with an `agent_id`. Copy it and continue to [Check the agent before sending a request](#check-the-agent-before-sending-a-request).

### Option B: Delegated agent (acting for an employee)

```bash
curl --fail-with-body "http://localhost:4000/v1/agents" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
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

where:

- `LITELLM_MASTER_KEY` is your gateway's master key.
- `https://acme.okta.com/oauth2/default` is the issuer URI from Step 1a.
- `OKTA_CLIENT_ID` is the OpenID Connect app's client ID from Step 1c.
- `my-allowed-model` is the LiteLLM model alias to allow for the agent. The employee also needs access to this alias.

Expect a response with an `agent_id`. Copy it and continue to [Check the agent before sending a request](#check-the-agent-before-sending-a-request).

### Bind an Okta app to an existing agent

Keep the agent's existing ID and attach the Okta app with `PATCH /v1/agents/{agent_id}`. Binding an app leaves the agent's enabled state unchanged. This example uses delegated mode for an employee-facing assistant. Use `autonomous` for a background agent.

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

### Check the agent before sending a request

Use the agent ID from registration or from the existing agent:

```bash
curl --fail-with-body "http://localhost:4000/v1/agents/<AGENT_ID>/identity" \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY"
```

where:

- `AGENT_ID` is the LiteLLM agent ID.
- `LITELLM_MASTER_KEY` is the environment variable that holds your LiteLLM master key.

For an agent that is ready to accept calls, expect a response containing these fields:

```json
{
  "enabled": true,
  "execution_mode": "delegated",
  "identity": {
    "active": true,
    "provider": "okta",
    "issuer": "https://acme.okta.com/oauth2/default",
    "client_id": "<OKTA_CLIENT_ID>"
  }
}
```

where:

- `delegated` is the selected mode. Expect `autonomous` for a background agent.
- `https://acme.okta.com/oauth2/default` is the issuer URI from Step 1a.
- `OKTA_CLIENT_ID` is the client ID of the Okta app from Step 1c.

If LiteLLM rejects the issuer, repeat [Verify Step 2](#verify-step-2) and use the exact URI returned by the gateway. If `identity.active` is `false` or the binding does not match your app, repeat the binding step with the correct issuer and client ID.

If `enabled` is `false`, review the agent's model and tool grants before enabling it. To enable the agent, repeat the PATCH request with only `{"enabled": true}` as the request body. Run the identity check again and confirm that `enabled` is `true`.

Continue to [Step 4](#step-4-provision-the-employee-and-grant-caller-access-delegated-only) for a delegated agent or skip to [Step 5](#step-5-get-an-okta-token-and-send-a-test-request) for an autonomous agent.

## Step 4: Provision the employee and grant caller access (delegated only)

Skip this step if you created an autonomous agent.

The employee needs a LiteLLM user record, permission to invoke the agent, and access to the model alias. The agent's own model grant does not give the employee model access.

### Match the Okta employee to a LiteLLM user

If you match users by ID, confirm that the employee's LiteLLM `user_id` equals the value of the configured Okta token claim. If you need an access token to check the claim, follow [Get a token](#get-a-token) for the delegated path, then return here before sending a model request.

If the user does not exist, create a test user. The example uses `sub` and creates no virtual key:

```bash
curl --fail-with-body "http://localhost:4000/user/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "<OKTA_USER_SUB>",
    "user_email": "alice@acme.com",
    "auto_create_key": false
  }'
```

where:

- `LITELLM_MASTER_KEY` is your gateway's master key.
- `OKTA_USER_SUB` is the value of `sub` in the employee's Okta access token. If you configured a different ID claim, use that claim's value.
- `alice@acme.com` is the employee's email address. If you match users by email, check that the stored `user_email` equals the configured email claim instead.

Expect the response to contain the employee's `user_id`. If the user already exists, check their record rather than creating a duplicate.

### Grant a team permission to invoke the agent

You can grant the agent to the employee directly or through one of their teams. This example grants access through a team. Use a team the test employee already belongs to. Get its current agent grants first:

```bash
curl --fail-with-body "http://localhost:4000/team/info?team_id=<TEAM_ID>" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

where `TEAM_ID` is the employee's LiteLLM team ID and `LITELLM_MASTER_KEY` is your gateway's master key.

Find `team_info.object_permission.agents` in the response. Include any existing agent IDs in the update below so they stay allowed. If the list is empty or missing, include only the new agent ID:

```bash
curl --fail-with-body "http://localhost:4000/team/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "<TEAM_ID>",
    "object_permission": {
      "agents": ["<AGENT_ID>"]
    }
  }'
```

where:

- `LITELLM_MASTER_KEY` is your gateway's master key.
- `TEAM_ID` is the same team ID you just looked up.
- `AGENT_ID` is the LiteLLM agent ID from Step 3.

Run the team lookup again. Confirm that `team_info.object_permission.agents` contains the agent ID and all previous entries. Before signing in as the employee, confirm that the employee can use the model alias selected in Step 3.

## Step 5: Get an Okta token and send a test request

### Get a token

**Autonomous agent:** Request a token directly from Okta using the client ID and client secret from Step 1c:

```bash
curl --fail-with-body "<OKTA_ISSUER>/v1/token" \
  --user "<OKTA_CLIENT_ID>:$OKTA_CLIENT_SECRET" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&scope=litellm.invoke"
```

where:

- `OKTA_ISSUER` is the issuer URI from Step 1a.
- `OKTA_CLIENT_ID` is the API Services app's client ID from Step 1c.
- `OKTA_CLIENT_SECRET` is the app's client secret. Set it in your shell from your secret manager.

Expect an `access_token` in the response. If Okta returns `The NHI Authentication Tokens SKU is not enabled`, your Okta organization needs that feature to use Client Credentials with an API Services app.

**Delegated agent:** Sign in to your app as the test employee. The app must use Authorization Code with the redirect URI from Step 1c and request `litellm.invoke`. Use the returned access token, not the ID token. If sign-in fails, check the app assignment and confirm the request uses the registered redirect URI.

### Call LiteLLM with the Okta token

Set `OKTA_ACCESS_TOKEN` in your shell to the access token you just obtained. Use the Okta token instead of the master key for this request:

```bash
curl --include --fail-with-body "http://localhost:4000/v1/chat/completions" \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "my-allowed-model",
    "messages": [{"role": "user", "content": "Say hello."}]
  }'
```

where `OKTA_ACCESS_TOKEN` is the access token from Okta and `my-allowed-model` is the model alias from Step 3.

Expect HTTP `200` and a response body with a non-empty `choices` array. Copy the `x-litellm-call-id` response header to find the matching spend log. If the request fails, use the [troubleshooting guide](./best_practices.md) and check the permission for the selected mode.

### Verify Step 5

Run the [agent status check](#check-the-agent-before-sending-a-request) again. Confirm `last_authenticated_at` reflects your test call. Then [open the spend log by call ID](../customer_management/track-customer-spend.md#7-debug-a-request-in-spend-logs). Confirm that `metadata.actor_agent_id` matches the agent. For a delegated call, also confirm that `metadata.verified_human_user_id` matches the employee's LiteLLM user ID.

## What's next?

- [Track agent spend for customers](./spend_tracking_customers.md).
- [Track agent spend for internal users](./spend_tracking_internal_users.md).
- [Set up subagents and MCP tools](./subagents_and_mcp.md).
