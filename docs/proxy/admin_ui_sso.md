import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# OpenID Connect (OIDC) SSO

Sign in to the Admin UI with OpenID Connect (OIDC), the identity layer built on OAuth 2.0. For SAML providers, use [SAML SSO](./saml_sso.md).

For the **LiteLLM Gateway integration in the Okta Integration Network (OIN)**, follow the [Okta OIN setup guide](./okta_oin.md). It covers the catalog app, deployment configuration, IdP- and SP-initiated sign-in, Just-In-Time provisioning, and XAA resource access.

<EnterpriseFeature feature="SSO">From v1.76.0, SSO is free for up to 5 users. Beyond that, an enterprise license is required.</EnterpriseFeature>

## How it works

The Admin UI redirects the user to your identity provider. After sign-in, LiteLLM receives the provider's response at `/sso/callback`, identifies the user, and starts their UI session. Configure roles, team membership, and sign-in restrictions in [SSO permissions](./access_management/sso_permissions.md).

## Prerequisites

- A running LiteLLM proxy with a master key and database connection.
- An application registered with your identity provider, with a client ID and secret.
- The public proxy URL, including `https://` (or `http://` for local development).

<a id="step-3-set-proxy_base_url-in-your-env"></a>

Set the base URL so LiteLLM generates the correct callback URL:

```bash
PROXY_BASE_URL="https://litellm.yourcompany.com"
```

## Setup

<a id="usage-google-microsoft-okta-etc"></a>

Choose your provider and register `<PROXY_BASE_URL>/sso/callback` as its sign-in redirect URI.

<Tabs>
<TabItem value="okta" label="Okta SSO">

Use the [Okta OIN setup guide](./okta_oin.md) for the LiteLLM Gateway catalog integration. The steps below configure a custom Okta OIDC application.

#### Video Walkthrough

<iframe width="100%" height="415" src="https://www.loom.com/embed/cac5be90f2714ceaa95d7f89cf4ac548" frameBorder="0" allowFullScreen></iframe>

#### Step 1: Create an OIDC Application in Okta

In your Okta Admin Console, create a new **OIDC Web Application**. See [Okta's guide on creating OIDC app integrations](https://help.okta.com/en-us/content/topics/apps/apps_app_integration_wizard_oidc.htm) for detailed instructions.

When configuring the application:
- **Sign-in redirect URI**: `https://<your-proxy-base-url>/sso/callback`
- **Sign-out redirect URI** (optional): `https://<your-proxy-base-url>`

<Image img={require('../../img/okta_redirect_uri.png')} />

After creating the app, copy your **Client ID** and **Client Secret** from the application's General tab:

<Image img={require('../../img/okta_client_credentials.png')} />

#### Step 2: Assign Users to the Application

Ensure users are assigned to the app in the **Assignments** tab. If Federation Broker Mode is enabled, you may need to disable it to assign users manually.

#### Step 3: Set Environment Variables

Set the following environment variables. The only difference between the two Okta authorization servers is the endpoint URLs:

**Org Authorization Server** (available on all Okta plans, no additional SKU required):
```bash
GENERIC_CLIENT_ID="<your-client-id>"
GENERIC_CLIENT_SECRET="<your-client-secret>"
GENERIC_AUTHORIZATION_ENDPOINT="https://<your-okta-domain>/oauth2/v1/authorize"
GENERIC_TOKEN_ENDPOINT="https://<your-okta-domain>/oauth2/v1/token"
GENERIC_USERINFO_ENDPOINT="https://<your-okta-domain>/oauth2/v1/userinfo"
PROXY_BASE_URL="https://<your-proxy-base-url>"
```

**Custom Authorization Server** (requires the Okta API Access Management SKU):
```bash
GENERIC_CLIENT_ID="<your-client-id>"
GENERIC_CLIENT_SECRET="<your-client-secret>"
GENERIC_AUTHORIZATION_ENDPOINT="https://<your-okta-domain>/oauth2/default/v1/authorize"
GENERIC_TOKEN_ENDPOINT="https://<your-okta-domain>/oauth2/default/v1/token"
GENERIC_USERINFO_ENDPOINT="https://<your-okta-domain>/oauth2/default/v1/userinfo"
PROXY_BASE_URL="https://<your-proxy-base-url>"
```

:::tip
You can find all OAuth endpoints at `https://<your-okta-domain>/.well-known/openid-configuration`
:::

#### Step 3a: Configure Access Policy (Custom Authorization Server only)

If you are using the Custom Authorization Server, you must configure an Access Policy. Without it, users will get a `no_matching_policy` error. Skip this step if you are using the Org Authorization Server.

1. Go to **Security** → **API**

<Image img={require('../../img/okta_security_api.png')} />

2. Select the **default** authorization server (or your custom one)

<Image img={require('../../img/okta_authorization_server.png')} />

3. Click on **Access Policies** tab, create a new policy assigned to your LiteLLM app
4. Add a rule that allows the **Authorization Code** grant type

<Image img={require('../../img/okta_access_policies.png')} />

See [Okta's Access Policy documentation](https://help.okta.com/en-us/content/topics/security/api-access-management/access-policies.htm) for more details.

For state and PKCE settings, see [Okta security settings](#step-4-configure-okta-security-settings).

</TabItem>
<TabItem value="google" label="Google SSO">

- Create a new Oauth 2.0 Client on [Google Cloud Console](https://console.cloud.google.com/)

**Required .env variables on your Proxy**
```shell
# for Google SSO Login
GOOGLE_CLIENT_ID="<client-id>"
GOOGLE_CLIENT_SECRET="<client-secret>"
```

- Set Redirect URL on your Oauth 2.0 Client on [Google Cloud Console](https://console.cloud.google.com/)
    - Set a redirect url = `<your proxy base url>/sso/callback`
    ```shell
    https://litellm-production-7002.up.railway.app/sso/callback
    ```

</TabItem>

<TabItem value="msft" label="Microsoft SSO">

- Create a new App Registration on [Azure portal](https://portal.azure.com/)
- Create a client Secret for your App Registration

**Required .env variables on your Proxy**
```shell
MICROSOFT_CLIENT_ID="<client-id>"
MICROSOFT_CLIENT_SECRET="<client-secret>"
MICROSOFT_TENANT="<tenant-id>"
```

<SinceVersion v="1.112.7" />

`MICROSOFT_CLIENT_SECRET` can also live in your [secret manager](../secret_managers/overview.md) instead of the environment. With a readable `key_management_system` configured, LiteLLM reads the secret from the manager first, for sign-in, the callback, setup checks, and MCP token refresh, and falls back to the environment variable when the manager does not return it. If you set `hosted_keys`, include `MICROSOFT_CLIENT_SECRET` in it. Google and generic OIDC client secrets are still read from the environment only.

```yaml
general_settings:
  key_management_system: aws_secret_manager
  key_management_settings:
    hosted_keys: ["MICROSOFT_CLIENT_SECRET"]
```

For custom endpoints, see [Microsoft endpoint overrides](#microsoft-endpoint-overrides).

- Set Redirect URI on your App Registration on [Azure portal](https://portal.azure.com/)
    - Set a redirect url = `<your proxy base url>/sso/callback`
    ```shell
    http://localhost:4000/sso/callback
    ```

To assign LiteLLM roles from Entra ID, follow [Assign roles through Microsoft Entra ID](./access_management/sso_permissions.md#manage-user-roles-via-azure-app-roles).

For non-standard user fields, see [Microsoft identity attributes](#microsoft-identity-attributes).

</TabItem>

<TabItem value="Generic" label="Generic SSO Provider">

Configure an OIDC provider with its authorization, token, and UserInfo endpoints.

**Required .env variables on your Proxy**
```shell

GENERIC_CLIENT_ID="<client-id>"
GENERIC_CLIENT_SECRET="<client-secret>"
GENERIC_AUTHORIZATION_ENDPOINT="http://localhost:9090/auth"
GENERIC_TOKEN_ENDPOINT="http://localhost:9090/token"
GENERIC_USERINFO_ENDPOINT="http://localhost:9090/me"
```

Set a stable user identifier and any additional response fields using [generic provider options](#generic-provider-options).

- Set Redirect URI, if your provider requires it
    - Set a redirect url = `<your proxy base url>/sso/callback`
    ```shell
    http://localhost:4000/sso/callback
    ```

</TabItem>

</Tabs>

## Test sign-in

<a id="step-5-test-the-sso-flow"></a>
<a id="step-4-test-flow"></a>

1. Start or restart the proxy with your existing configuration:

   ```bash
   litellm --config /path/to/config.yaml
   ```

2. Open `https://<your-proxy-base-url>/ui` and click **SSO**.
3. Sign in with a user assigned to the identity-provider application. Confirm that you return to the Admin UI.

<Image img={require('../../img/litellm_ui_3.gif')} />

## Configuration reference

### Default Login, Logout URLs

| Endpoint | URL |
| --- | --- |
| Start sign-in | `<PROXY_BASE_URL>/sso/key/generate` |
| Sign-in callback | `<PROXY_BASE_URL>/sso/callback` |
| Default logout destination | `<PROXY_BASE_URL>` |

Override the logout destination when your provider requires another URL:

```bash
PROXY_LOGOUT_URL="https://www.google.com"
```

### Okta security settings {#step-4-configure-okta-security-settings}

Leave `GENERIC_CLIENT_STATE` unset. LiteLLM generates a random state for each UI login. With `GENERIC_CLIENT_USE_PKCE=true`, a fixed state makes logins that happen at the same time overwrite each other's PKCE verifier and fail.

**PKCE (Proof Key for Code Exchange).** If your Okta application is configured to require PKCE, enable it by setting:

```bash
GENERIC_CLIENT_USE_PKCE="true"
```

LiteLLM will automatically handle PKCE parameter generation and verification during the OAuth flow.

### Microsoft endpoint overrides

If you need to use custom Microsoft SSO endpoints (e.g., for a custom identity provider, sovereign cloud, or proxy), you can override the default endpoints:

```shell
MICROSOFT_AUTHORIZATION_ENDPOINT="https://your-custom-url.com/oauth2/v2.0/authorize"
MICROSOFT_TOKEN_ENDPOINT="https://your-custom-url.com/oauth2/v2.0/token"
MICROSOFT_USERINFO_ENDPOINT="https://your-custom-graph-api.com/v1.0/me"
```

If these are not set, the default Microsoft endpoints are used based on your tenant.

### Microsoft federated credentials

LiteLLM can sign employees in to the Admin UI without a client secret. Keep the app registration's redirect URI, `MICROSOFT_TENANT` and `MICROSOFT_CLIENT_ID`, add a [federated credential](https://learn.microsoft.com/en-us/entra/workload-id/workload-identity-federation) to the app registration, then pick the source of the client assertion with `MICROSOFT_CLIENT_AUTH_METHOD`. The default is `client_secret`, so existing deployments keep working unchanged, and you can remove `MICROSOFT_CLIENT_SECRET` once a federated method is selected.

| Where the proxy runs | `MICROSOFT_CLIENT_AUTH_METHOD` | Proxy setting | Federated credential on the app registration |
| --- | --- | --- | --- |
| Kubernetes pod | `projected_token` | `AZURE_FEDERATED_TOKEN_FILE` is the path of the projected service account token | Issuer is the cluster's OIDC issuer URL, subject is `system:serviceaccount:<namespace>:<service-account>` and audience matches the projected token, normally `api://AzureADTokenExchange` |
| Azure host with a user-assigned managed identity, public cloud | `managed_identity` | `MICROSOFT_MANAGED_IDENTITY_CLIENT_ID` is the client ID of the identity attached to the host | Issuer is `https://login.microsoftonline.com/<tenant-id>/v2.0`, subject is the identity's object (principal) ID and audience is `api://AzureADTokenExchange` |

```shell
MICROSOFT_CLIENT_ID="<client-id>"
MICROSOFT_TENANT="<tenant-id>"
MICROSOFT_CLIENT_AUTH_METHOD="managed_identity"
MICROSOFT_MANAGED_IDENTITY_CLIENT_ID="<managed-identity-client-id>"
```

The proxy reads the projected token file again on every sign-in, so Kubernetes token rotation needs no restart. On AKS clusters that use identity bindings, the default file carries a different audience, so project a second token with the `api://AzureADTokenExchange` audience and point `AZURE_FEDERATED_TOKEN_FILE` at it. A managed identity must be user-assigned and in the same tenant as the app registration, and sovereign clouds are not supported for this method yet. Both methods send the assertion only to an HTTPS token endpoint.

Issuer, subject and audience are matched exactly and case-sensitively, and Entra accepts a wrong value when the credential is created, so a mismatch only shows up at sign-in. The browser then gets a generic error and the proxy log has the HTTP status and the AADSTS error codes. Employee roles and teams still come from the employee's own sign-in. Background refresh of delegated MCP tokens still needs secret-based Microsoft SSO.

### Microsoft identity attributes

Inspect your provider response with the [SSO debug flow](#debugging-sso-jwt-fields), then override any non-standard user fields and restart the proxy.

| Environment Variable | Description | Default Value |
|---------------------|-------------|---------------|
| `MICROSOFT_USER_EMAIL_ATTRIBUTE` | Field name for user email | `userPrincipalName` |
| `MICROSOFT_USER_DISPLAY_NAME_ATTRIBUTE` | Field name for display name | `displayName` |
| `MICROSOFT_USER_ID_ATTRIBUTE` | Field name for user ID | `id` |
| `MICROSOFT_USER_FIRST_NAME_ATTRIBUTE` | Field name for first name | `givenName` |
| `MICROSOFT_USER_LAST_NAME_ATTRIBUTE` | Field name for last name | `surname` |
| `MICROSOFT_USER_ALIAS_ATTRIBUTE` | Field name for unique login alias (sanitized to `[A-Za-z0-9.]`; falls back to display name or first/last name) | `None` |

### Generic provider options

Customize the user attributes and protocol settings read from your provider:

```shell
GENERIC_USER_ID_ATTRIBUTE="sub"
GENERIC_USER_EMAIL_ATTRIBUTE="email"
GENERIC_USER_DISPLAY_NAME_ATTRIBUTE="display_name"
GENERIC_USER_FIRST_NAME_ATTRIBUTE="first_name"
GENERIC_USER_LAST_NAME_ATTRIBUTE="last_name"
GENERIC_USER_ALIAS_ATTRIBUTE="sAMAccountName" # optional claim for unique login alias (sanitized to [A-Za-z0-9.]; falls back to display name or first/last name)
GENERIC_USER_PROVIDER_ATTRIBUTE="provider"
GENERIC_USER_EXTRA_ATTRIBUTES="department,employee_id,manager" # comma-separated list of additional fields to extract from SSO response
GENERIC_INCLUDE_CLIENT_ID="false" # some providers enforce that the client_id is not in the body
GENERIC_SCOPE="openid profile email" # default scope openid is sometimes not enough to retrieve basic user info like first_name and last_name located in profile scope
```

Set `GENERIC_INCLUDE_TOKEN_CLAIMS="true"` to also read user claims from the ID token and access token when the UserInfo response is incomplete. UserInfo claims take precedence

**Choosing `GENERIC_USER_ID_ATTRIBUTE`**

LiteLLM stores this attribute's value as the user's identity and looks the user up by it on every subsequent login, so point it at a claim your provider guarantees is unique and never changes for the lifetime of the account. `sub` is the standard OIDC claim for this. Claims that a user can edit in their own profile, such as `preferred_username`, `email`, or `name`, will change out from under LiteLLM, and the next login is then treated as a different person with a separate set of keys, teams, and spend. When `GENERIC_USER_ID_ATTRIBUTE` is unset, LiteLLM reads `preferred_username`, so set it explicitly if your provider lets users change that value.

For role assignment, see [generic OIDC role mapping](./access_management/sso_permissions.md#assign-roles-through-a-generic-oidc-provider).

**Capturing Additional SSO Fields**

Use `GENERIC_USER_EXTRA_ATTRIBUTES` to extract additional fields from the SSO provider response beyond the standard user attributes (id, email, name, etc.). This is useful when you need to access custom organization-specific data (e.g., department, employee ID, groups) in your [custom SSO handler](./custom_sso.md).

```shell
# Comma-separated list of field names to extract
GENERIC_USER_EXTRA_ATTRIBUTES="department,employee_id,manager,groups"
```

Read these values through `userIDPInfo.extra_fields` in your [custom SSO callback](./custom_sso.md#read-additional-provider-fields).

**Nested Field Paths:**

Dot notation is supported for nested fields:

```shell
GENERIC_USER_EXTRA_ATTRIBUTES="org_info.department,org_info.cost_center,metadata.employee_type"
```

## Troubleshooting

### Redirect URI errors

<a id="the-redirect_uri-parameter-must-be-a-login-redirect-uri-in-the-client-app-settings-error"></a>
<a id="common-configuration-issues"></a>
<a id="missing-protocol-in-base-url"></a>
<a id="issue"></a>
<a id="solution"></a>

If the provider reports that `redirect_uri` is not a registered login URI, confirm both settings match:

- `PROXY_BASE_URL` includes the protocol, for example `https://litellm.yourcompany.com`.
- The provider's registered redirect URI is exactly `<PROXY_BASE_URL>/sso/callback`.

### Okta errors

| Error | Cause | Solution |
|-------|-------|----------|
| `redirect_uri` error | Redirect URI not configured | Add `<proxy_base_url>/sso/callback` to Sign-in redirect URIs in Okta |
| `access_denied` | User not assigned to app | Assign the user in the Assignments tab |
| `no_matching_policy` | Missing Access Policy (Custom Authorization Server only) | Create an Access Policy in the Authorization Server (see Step 3a) |


### Fallback Login

<a id="use-username-password-when-sso-is-on"></a>

Open `/fallback/login` to sign in with a username and password while SSO is enabled. This works for a database user with a password even when `disable_env_credential_login` is on. See [Keep a break-glass admin account for SSO outages](./ui.md#keep-a-break-glass-admin-account-for-sso-outages).

<Image img={require('../../img/fallback_login.png')} />

### Debugging SSO JWT fields

1. Set `ENABLE_SSO_DEBUG="true"` and restart the proxy. Debug routes return 404 while this is disabled.
2. Register `<PROXY_BASE_URL>/sso/debug/callback` as an additional redirect URI at your provider.
3. Open `<PROXY_BASE_URL>/sso/debug/login` and complete sign-in.
4. Inspect the returned fields on the **SSO Debug Information** page, then unset `ENABLE_SSO_DEBUG` when finished.

<Image img={require('../../img/debug_sso.png')} style={{ width: '500px', height: 'auto' }} />

## Related guides

<a id="manage-sso-permissions"></a>
<a id="custom-branding-admin-ui"></a>
<a id="set-custom-logo"></a>
<a id="or-set-your-logo-directly-from-admin-ui"></a>
<a id="set-custom-color-theme"></a>

- [SSO permissions](./access_management/sso_permissions.md): sign-in restrictions, roles, team membership, and key creation.
- [CLI sign-in](./cli_sso.md): sign in from a command-line client.
- [Custom SSO](./custom_sso.md): customize the sign-in integration.
- [Customize UI branding](./ui/ui_edit_logo.md): logos and favicon.
