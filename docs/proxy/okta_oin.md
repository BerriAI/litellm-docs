---
title: Configure LiteLLM Gateway with Okta
sidebar_label: Okta OIN setup
description: Configure the LiteLLM Gateway Okta catalog integration for OIDC SSO, Just-In-Time provisioning, and Cross App Access resource permissions.
---

{/* keep-version-note: This guide combines existing SSO, JIT, and XAA features rather than introducing one feature release. */}

# Configure LiteLLM Gateway with Okta

Configure the LiteLLM Gateway integration from the Okta Integration Network (OIN) for your organization's LiteLLM Admin UI. Each deployment uses its own Okta app instance and client credentials.

:::info Catalog availability

The catalog setup below applies when **LiteLLM Gateway** is available in your Okta app catalog. If it is not available, use the [custom Okta OIDC app setup](./admin_ui_sso.md#step-1-create-an-oidc-application-in-okta). OIN reviewers with a generated test instance can continue with [Configure LiteLLM SSO](#2-configure-litellm-sso) using that instance's credentials.

:::

## Prerequisites

You need an Okta administrator who can add applications and assign users, and a LiteLLM administrator who can update the gateway configuration and restart the deployment. LiteLLM must already run with a database, master key, and Admin UI at a stable HTTPS URL. SSO for more than five users requires a LiteLLM Enterprise license; XAA resource access also requires an Enterprise license.

Use an Okta test user with a populated first name, last name, and email address. The user's email domain and role must satisfy any sign-in restrictions configured in LiteLLM. Keep an administrator recovery method available while you test the setup.

The examples use `https://litellm.example.com` for the LiteLLM deployment and `https://your-org.okta.com` for the Okta org. Replace these with your own values. Use the Okta sign-in domain, not the Admin Console domain that contains `-admin`.

## Supported features

| Feature | Behavior |
| --- | --- |
| SP-initiated OIDC SSO | Users start sign-in from the LiteLLM Admin UI. |
| IdP-initiated OIDC SSO | Users select the LiteLLM Gateway tile on their Okta dashboard; LiteLLM starts the OIDC authorization flow. |
| Just-In-Time provisioning | The first successful SSO sign-in creates the user's LiteLLM account when it does not already exist. |
| XAA resource access | An approved application can request access to LiteLLM LLM or MCP APIs on a user's behalf. Configure this separately using the resource-app guide linked below. |

This integration uses the authorization code flow and Okta's org authorization server. It does not include SCIM provisioning, group push, or Single Logout. Removing an Okta assignment prevents subsequent SSO sign-ins; it does not delete the LiteLLM user or revoke existing LiteLLM sessions and credentials. Manage those in LiteLLM as part of your offboarding process.

## 1. Add LiteLLM Gateway in Okta

1. In the Okta Admin Console, open **Applications and Resources > Applications** (or **Applications > Applications**), then select **Browse App Catalog**.
2. Search for **LiteLLM Gateway**, open the integration, and select **Add Integration**.
3. In **LiteLLM hostname (without https:// or trailing slash)**, enter only your deployment hostname, for example `litellm.example.com`. Do not enter a scheme, a path such as `/ui`, or a trailing slash.
4. Complete the app creation flow. On the app's **Sign On** tab, copy its **Client ID** and **Client secret** to your deployment's secret manager. These credentials belong to this customer's Okta app instance.
5. Open **Assignments** and assign the users or groups that can sign in to LiteLLM. Keep the app tile visible for users who need IdP-initiated sign-in.

The hostname determines these SSO URLs:

| Purpose | Example |
| --- | --- |
| Sign-in callback | `https://litellm.example.com/sso/callback` |
| Initiate sign-in from Okta | `https://litellm.example.com/sso/key/generate` |
| LiteLLM Admin UI | `https://litellm.example.com/ui` |

Choose the final hostname before configuring XAA. Its resource authorization server issuer must match the deployed gateway URL exactly.

## 2. Configure LiteLLM SSO

Set the following environment variables in the LiteLLM deployment. Inject the client secret from your secret manager; the example contains placeholders only. Use the credentials from the **LiteLLM Gateway** app instance created above.

```dotenv
PROXY_BASE_URL="https://litellm.example.com"
GENERIC_CLIENT_ID="<client-id-from-the-LiteLLM-Gateway-Okta-app>"
GENERIC_CLIENT_SECRET="<client-secret-from-the-same-Okta-app>"
GENERIC_AUTHORIZATION_ENDPOINT="https://your-org.okta.com/oauth2/v1/authorize"
GENERIC_TOKEN_ENDPOINT="https://your-org.okta.com/oauth2/v1/token"
GENERIC_USERINFO_ENDPOINT="https://your-org.okta.com/oauth2/v1/userinfo"
GENERIC_SCOPE="openid profile email"
GENERIC_INCLUDE_CLIENT_ID="false"
GENERIC_CLIENT_USE_PKCE="true"
GENERIC_USER_ID_ATTRIBUTE="sub"
GENERIC_USER_EMAIL_ATTRIBUTE="email"
GENERIC_USER_DISPLAY_NAME_ATTRIBUTE="name"
GENERIC_USER_FIRST_NAME_ATTRIBUTE="given_name"
GENERIC_USER_LAST_NAME_ATTRIBUTE="family_name"
```

Leave `GENERIC_CLIENT_STATE` unset so LiteLLM generates a fresh state for each login. Restart the gateway using your normal deployment procedure after updating the configuration. If SSO settings are already saved through the Admin UI, reconcile them with the deployment configuration so that LiteLLM uses this same client and these same endpoints.

For this catalog integration, use the org endpoints shown above. The `/oauth2/default` endpoints belong to a custom authorization server and are not used for OIN SSO. Do not add `offline_access` or the XAA API scopes to `GENERIC_SCOPE`.

The claim mapping is:

| Okta claim | LiteLLM use |
| --- | --- |
| `sub` | Stable identity for the LiteLLM user. |
| `email` | User email address. |
| `name` | Display name, stored as the user's alias. |
| `given_name`, `family_name` | First and last name received during sign-in; LiteLLM can combine them for the alias when a suitable display name is absent. |

LiteLLM stores the user's combined display name in `user_alias`; this guide does not require separate first-name and last-name database fields. Keep `sub` as the identity mapping so changes to a person's email or name do not change the configured identity key. For an existing deployment, review existing user mappings before changing this setting.

Configure LiteLLM roles, team membership, and model or MCP permissions using [SSO permissions](./access_management/sso_permissions.md). Successful sign-in alone does not grant proxy administrator privileges or access to every model and tool.

## 3. Test SP-initiated SSO

1. Open `https://litellm.example.com/ui` in a fresh browser session and select **SSO**.
2. Complete authentication on your Okta sign-in page using an assigned user, including the authentication methods required by your organization's policy.
3. Confirm that you return to the LiteLLM Admin UI as the intended user. Check the displayed identity and email.

The direct sign-in entry point is `https://litellm.example.com/sso/key/generate`.

## 4. Test IdP-initiated SSO

1. In a fresh browser session, sign in to your Okta End-User Dashboard as an assigned user.
2. Select the **LiteLLM Gateway** app tile.
3. Confirm that the LiteLLM Admin UI opens as that user with the expected identity and email.

## 5. Verify Just-In-Time provisioning

1. Choose an assigned Okta user who does not yet have a LiteLLM account. Confirm that the user's first name, last name, and email are populated in Okta, and that LiteLLM's sign-in restrictions permit the user.
2. Complete either sign-in flow above. You do not need to pre-create the user's LiteLLM account.
3. As a LiteLLM administrator, open **Internal Users** and confirm that a new user record exists with the expected email and combined display name. With the mapping above, the new user's identity comes from the Okta `sub` claim.
4. Sign out and repeat sign-in for the same user. Confirm that the existing account is used and that its permissions are appropriate.

JIT creates a LiteLLM user during interactive SSO. For XAA resource access, the user must already exist in LiteLLM and have the model or MCP permissions needed for the requested operation.

## Configure XAA resource access

To let another application call LiteLLM on a user's behalf, follow [LiteLLM as resource app: Okta setup](https://docs.litellm.ai/docs/proxy/id_jag/resource_app?idp=okta#okta). This is a separate setup from Admin UI sign-in and requires JWT authentication, a database, shared Redis for assertion replay protection, and an allowed requesting-app registration in LiteLLM.

The resource issuer and ID-JAG audience are the gateway's bare HTTPS origin, for example `https://litellm.example.com`. LiteLLM exposes its token endpoint at `/token` and authorization server metadata at `/.well-known/oauth-authorization-server`.

| XAA scope | API access |
| --- | --- |
| `litellm:llm` | LLM API routes, subject to the user's LiteLLM permissions. |
| `litellm:mcp` | MCP gateway routes, subject to the user's LiteLLM permissions. |
| `litellm:llm litellm:mcp` | Both route sets. |

Enable Cross App Access on the LiteLLM resource app, connect the calling AI agent to it, and select the scopes that the agent needs. The connection's client ID must identify the requesting app's registration at LiteLLM. The client credentials for that resource registration are distinct from the LiteLLM Gateway OIDC SSO credentials used above; follow the resource guide for the full registration and exchange sequence.

Request both scopes when the application needs both LLM and MCP access. Use the bare gateway origin as the resource identifier for that combined access; an MCP-only resource identifier ending in `/mcp` restricts access to MCP routes.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Okta reports an invalid redirect URI | The hostname in the Okta app and `PROXY_BASE_URL` must refer to the same deployment. The callback is exactly `https://<hostname>/sso/callback`. |
| Sign-in returns `invalid_client` or `invalid_client_secret` | Copy the client ID and active secret from the same LiteLLM Gateway Okta app instance. Check for stale secrets or conflicting saved SSO settings. |
| User cannot open the app or the app tile is absent | Check the user's Okta app assignment, tile visibility, and applicable Okta policies. |
| Okta authentication succeeds but LiteLLM denies access | Check LiteLLM email-domain restrictions, UI access mode, user role, database connectivity, and license. |
| A new user is not created | Check the gateway logs, database availability, and whether the user already exists. Confirm that the assigned user is permitted by LiteLLM's sign-in restrictions. |
| Name or email is missing | Request `openid profile email`, populate the Okta profile, and use the explicit claim mappings above. Existing manually set aliases can remain unchanged. |
| XAA rejects the audience or resource | Check the issuer registered for the LiteLLM resource app, the gateway's `PROXY_BASE_URL`, and the ID-JAG audience. Use the same stable origin throughout. |
| XAA authorizes only one API category | Confirm that the resource connection and token request include the intended scopes. Combined LLM and MCP access requires both scopes and the bare-origin resource identifier. |

For additional sign-in troubleshooting, see the [LiteLLM OIDC SSO guide](./admin_ui_sso.md#troubleshooting). Contact your LiteLLM administrator or your existing LiteLLM Enterprise support contact for deployment-specific help. Include the LiteLLM version, affected flow, and error message; omit client secrets, tokens, and passwords.
