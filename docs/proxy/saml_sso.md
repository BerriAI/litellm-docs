import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# SAML 2.0 SSO

Sign in to the Admin UI with your SAML 2.0 identity provider. Configure SAML through the Admin UI or environment variables; no changes to `config.yaml` are needed.

<EnterpriseFeature feature="SSO">SSO is free for up to 5 users. Beyond that, an enterprise license is required.</EnterpriseFeature>

## How it works

```mermaid
sequenceDiagram
    participant B as User Browser
    participant P as LiteLLM Proxy<br/>(Service Provider)
    participant I as Identity Provider<br/>(Okta / Entra ID / etc.)

    B->>P: 1. GET /sso/saml/login
    P-->>B: 2. 303 Redirect + state cookie
    B->>I: 3. SAMLRequest (AuthnRequest)
    I-->>B: 4. User authenticates
    B->>P: 5. POST /sso/saml/callback (SAMLResponse)
    P-->>B: 6. Redirect to /ui/ with session JWT
```

The proxy acts as a SAML Service Provider (SP). A user clicking the login button is redirected to the Identity Provider (IdP) with an AuthnRequest. After the user authenticates at the IdP, the browser POSTs the signed SAML assertion back to the proxy's Assertion Consumer Service (ACS) endpoint. The proxy validates the assertion's signature, audience, and timestamps, provisions the user in the database if needed, and issues a session JWT that logs them into the admin UI.

## Prerequisites

- A running LiteLLM proxy with a master key and database connection.
- An identity provider that supplies metadata and signed SAML assertions.
- The public proxy URL, including `https://`. Plain `http://` works for local development only with an IdP on the same site as the proxy, such as both on `localhost`, see [Troubleshooting](#troubleshooting).

### Install the SAML extra {#1-install-the-saml-extra}

The SAML integration depends on the `python3-saml` library, which bundles the native `xmlsec`/`libxml2` libraries. Install it with the `saml` extra:

```bash
pip install 'litellm[saml]'
```

The official Docker images already include this extra. If you are building your own image, add `litellm[saml]` to your install step.

## Setup

Configure SAML through the dashboard or environment variables, then register LiteLLM's service-provider details with your IdP.

### Configure from the admin UI

The quickest way to set up SAML is from the dashboard. Go to **Admin Settings -> SSO Settings**, click **Configure SSO**, and pick **SAML SSO** from the provider dropdown. Paste your IdP's metadata (a URL or the inline XML), set the SP Entity ID and Proxy Base URL, and optionally enable IdP-initiated responses, then save.

<Image img={require('../../img/saml_ui_config_form.png')} style={{ width: '800px', height: 'auto' }} />

The settings are stored (encrypted) in the SSO config table and applied as the `SAML_*` variables the handler reads, so they survive restarts without env vars. Prefer environment variables for headless or GitOps deployments; [environment variable setup](#quick-start) covers that path.

### Configure with environment variables {#quick-start}

#### Set environment variables {#2-set-environment-variables}

At minimum, you need your IdP's metadata (as a URL or inline XML) and optionally an SP entity ID:

```bash
# Point to your IdP's metadata (pick one)
SAML_IDP_METADATA_URL="https://your-idp.example.com/app/abc123/sso/saml/metadata"
# or
SAML_IDP_METADATA_XML="<EntityDescriptor ...>...</EntityDescriptor>"

# Optional: override the SP entity ID (defaults to the metadata endpoint URL)
SAML_SP_ENTITY_ID="https://litellm.yourcompany.com/sso/saml/metadata"

# Required for any SSO
PROXY_BASE_URL="https://litellm.yourcompany.com"
LITELLM_MASTER_KEY="sk-..."
DATABASE_URL="postgresql://..."
```

#### Register the proxy at your IdP {#3-register-the-proxy-at-your-idp}

Your IdP needs two values from the proxy:

| Field | Value |
| --- | --- |
| **ACS URL** (Assertion Consumer Service) | `https://<proxy_base_url>/sso/saml/callback` |
| **SP Entity ID** / Audience | `https://<proxy_base_url>/sso/saml/metadata` (or whatever you set in `SAML_SP_ENTITY_ID`) |

You can download the SP metadata XML directly from `GET /sso/saml/metadata` and import it into your IdP if it supports metadata upload.

After saving, the SSO Settings page shows the configured provider, including the SP Entity ID you register at the IdP:

<Image img={require('../../img/saml_ui_configured.png')} style={{ width: '800px', height: 'auto' }} />

### IdP setup guides

<Tabs>
<TabItem value="okta" label="Okta">

#### Step 1: Create a SAML application in Okta

In your Okta Admin Console, go to **Applications > Create App Integration** and select **SAML 2.0**.

On the **General Settings** page, give the app a name (e.g. "LiteLLM Proxy").

On the **Configure SAML** page, fill in:

| Field | Value |
| --- | --- |
| **Single sign-on URL** | `https://<proxy_base_url>/sso/saml/callback` |
| **Audience URI (SP Entity ID)** | `https://<proxy_base_url>/sso/saml/metadata` |
| **Name ID format** | EmailAddress |

Under **Attribute Statements**, add the attributes your proxy will read. The defaults work out of the box with common claim names, but you can add explicit mappings:

| Name | Value |
| --- | --- |
| `email` | `user.email` |
| `firstName` | `user.firstName` |
| `lastName` | `user.lastName` |

For LiteLLM roles and team membership, see [SAML permissions](./access_management/sso_permissions.md#assign-roles-and-teams-through-saml).

#### Step 2: Copy the IdP metadata URL

After creating the app, go to the **Sign On** tab and copy the **Metadata URL** (it looks like `https://your-org.okta.com/app/abc123/sso/saml/metadata`).

#### Step 3: Set environment variables

```bash
SAML_IDP_METADATA_URL="https://your-org.okta.com/app/abc123/sso/saml/metadata"
PROXY_BASE_URL="https://litellm.yourcompany.com"
```

#### Step 4: Assign users

In the **Assignments** tab of the Okta app, assign the users or groups that should have access to the LiteLLM admin UI.

</TabItem>
<TabItem value="azure" label="Microsoft Entra ID (Azure AD)">

#### Step 1: Create an Enterprise Application

In the Azure portal, go to **Microsoft Entra ID > Enterprise applications > New application > Create your own application**. Name it (e.g. "LiteLLM Proxy") and select "Integrate any other application you don't find in the gallery (Non-gallery)".

#### Step 2: Set up SAML SSO

Go to **Single sign-on > SAML** and configure:

| Field | Value |
| --- | --- |
| **Identifier (Entity ID)** | `https://<proxy_base_url>/sso/saml/metadata` |
| **Reply URL (ACS URL)** | `https://<proxy_base_url>/sso/saml/callback` |

Under **Attributes & Claims**, verify that the default claims include the user's email. The default Entra ID claims (`emailaddress`, `givenname`, `surname`) are auto-detected by LiteLLM.

For LiteLLM role mapping, see [SAML permissions](./access_management/sso_permissions.md#assign-roles-and-teams-through-saml).

#### Step 3: Copy the metadata URL

Under **SAML Certificates**, copy the **App Federation Metadata Url**.

#### Step 4: Set environment variables

```bash
SAML_IDP_METADATA_URL="https://login.microsoftonline.com/<tenant-id>/federationmetadata/2007-06/federationmetadata.xml?appid=<app-id>"
PROXY_BASE_URL="https://litellm.yourcompany.com"
```

#### Step 5: Assign users

In **Users and groups**, assign the users or groups that should have access.

</TabItem>
<TabItem value="generic" label="Other SAML IdPs">

Any SAML 2.0 compliant IdP works. You need:

1. The IdP's metadata XML (as a URL or pasted inline).
2. To register the proxy's ACS URL (`/sso/saml/callback`) and Entity ID (`/sso/saml/metadata`) at the IdP.
3. The IdP must send signed assertions containing at minimum the user's email (as the NameID or an attribute).

```bash
# URL-based metadata
SAML_IDP_METADATA_URL="https://idp.example.com/metadata"

# Or paste the full metadata XML inline
SAML_IDP_METADATA_XML='<EntityDescriptor xmlns="urn:oasis:names:tc:SAML:2.0:metadata" entityID="https://idp.example.com">...</EntityDescriptor>'

PROXY_BASE_URL="https://litellm.yourcompany.com"
```

</TabItem>
</Tabs>


## Test sign-in

<a id="4-start-the-proxy-and-test"></a>

1. Start or restart the proxy with your existing configuration:

   ```bash
   litellm --config /path/to/config.yaml
   ```

2. Open `https://<proxy_base_url>/ui` and click **SSO**. When SAML is the only configured provider, this button redirects to your SAML IdP. If OIDC is also configured, start SAML sign-in at `/sso/saml/login`.
3. Sign in with an assigned user and confirm that you return to the Admin UI.

## Configuration reference

SAML is activated when either `SAML_IDP_METADATA_URL` or `SAML_IDP_METADATA_XML` is set, either directly or through the Admin UI.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SAML_IDP_METADATA_URL` | unset | URL of the IdP metadata to fetch and parse |
| `SAML_IDP_METADATA_XML` | unset | Inline IdP metadata XML (alternative to the URL) |
| `SAML_IDP_METADATA_VALIDATE_CERT` | `true` | Verify the TLS certificate when fetching metadata over HTTPS |
| `SAML_SP_ENTITY_ID` | `<proxy_base_url>/sso/saml/metadata` | Service Provider entity ID |
| `SAML_SP_NAME_ID_FORMAT` | `emailAddress` | Requested NameID format |
| `SAML_STRICT` | `true` | Enforce strict SAML validation (audience, timestamps, destination) |
| `SAML_WANT_ASSERTIONS_SIGNED` | `true` | Reject unsigned assertions |
| `SAML_WANT_MESSAGES_SIGNED` | `false` | Require the SAML response message itself to be signed |
| `SAML_AUTHN_REQUESTS_SIGNED` | `false` | Sign outgoing AuthnRequests |
| `SAML_ALLOW_UNSOLICITED` | `false` | Accept IdP-initiated (unsolicited) responses |
| `SAML_ATTRIBUTE_EMAIL` | auto-detected | Override the assertion attribute name for email |
| `SAML_ATTRIBUTE_USER_ID` | NameID | Override the assertion attribute for user ID |
| `SAML_ATTRIBUTE_FIRST_NAME` | auto-detected | Override the assertion attribute for first name |
| `SAML_ATTRIBUTE_LAST_NAME` | auto-detected | Override the assertion attribute for last name |


### Attribute mapping

LiteLLM auto-detects common SAML attribute names (URN/OID and friendly names) for email, first name, and last name. If your IdP uses non-standard attribute names, override them with environment variables:

| Environment Variable | Default candidates | Description |
| --- | --- | --- |
| `SAML_ATTRIBUTE_EMAIL` | `urn:oid:0.9.2342.19200300.100.1.3`, `emailaddress` claim URI, `email`, `mail` | Attribute containing the user's email |
| `SAML_ATTRIBUTE_USER_ID` | NameID | Attribute for the stable user identifier |
| `SAML_ATTRIBUTE_FIRST_NAME` | `urn:oid:2.5.4.42`, `givenname` claim URI, `givenName` | First name attribute |
| `SAML_ATTRIBUTE_LAST_NAME` | `urn:oid:2.5.4.4`, `surname` claim URI, `sn` | Last name attribute |

Configure role and team attributes in [SSO permissions](./access_management/sso_permissions.md#assign-roles-and-teams-through-saml).


### SP endpoints

The proxy exposes three SAML endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/sso/saml/login` | SP-initiated login; redirects the browser to the IdP |
| `GET` | `/sso/saml/metadata` | SP metadata XML for registering the proxy at the IdP |
| `POST` | `/sso/saml/callback` | Assertion Consumer Service; validates the IdP's signed response |

The existing `GET /sso/key/generate` endpoint (the login button on the admin UI) automatically redirects to the SAML IdP when SAML is the only configured SSO provider.

### Security

SAML responses use the HTTP-POST binding. SP-initiated logins use an HttpOnly state cookie (`litellm_saml_authn`) to bind the SAML response to the browser that started the login. This prevents login CSRF attacks where a signed response is captured and replayed into a different browser session. The cookie is `Secure; SameSite=None` over HTTPS (so it survives the IdP's cross-site POST) and `SameSite=Lax` over plain HTTP, which only works for local development with an IdP on the same site as the proxy.

Assertions are checked for replay via a consumed-assertion guard keyed on the assertion ID. Each assertion can only be used once within its validity window.

IdP-initiated (unsolicited) responses cannot be browser-bound, which is why they are rejected by default. Set `SAML_ALLOW_UNSOLICITED=true` only if your deployment requires IdP-initiated login and you understand the trade-off.

## Troubleshooting

**"SAML SSO requires the optional 'python3-saml' dependency"** (501 error). Install the SAML extra: `pip install 'litellm[saml]'`. The official Docker images include it.

**"Could not parse an IdP entityID/SSO URL/certificate from the SAML metadata"** (502 error). The metadata URL returned something the parser could not extract an IdP descriptor from. Verify the URL is correct and accessible from the proxy. If using `SAML_IDP_METADATA_XML`, make sure the full XML is set (not truncated by shell quoting).

**"SAML response references an unknown or already-used login request"** (401 error). The `InResponseTo` in the assertion does not match any pending login. This can happen if the login state expired (10 minute window), the user bookmarked the IdP redirect, or the assertion was replayed. Have the user start a fresh login from `/sso/saml/login`.

**"Unsolicited (IdP-initiated) SAML responses are disabled"** (401 error). The proxy received a SAML response without an `InResponseTo` attribute, meaning it was an IdP-initiated login. Set `SAML_ALLOW_UNSOLICITED=true` if you want to allow this flow.

**"SAML response is not bound to this browser's login request"** (401 error). The IdP's response did not come back with the `litellm_saml_authn` cookie of the sign-in this browser started. Three things cause it. Over plain `http://` that cookie is `SameSite=Lax`, so the browser leaves it off when an IdP on another site, such as a hosted Okta or Entra ID tenant, posts the response back, so serve the proxy over TLS with an `https://` `PROXY_BASE_URL`, local testing included. The cookie also belongs only to the host name the sign-in started on, so start sign-in on the `PROXY_BASE_URL` host name. And an IdP-initiated sign-in within 10 minutes of a sign-in the proxy started in the same browser gets this error too, so start that sign-in from the proxy instead.

**"Could not process SAML response: Found an Attribute element with duplicated Name"** (401 error). The IdP sent the same attribute name more than once. Keycloak's default `role_list` client scope does this, sending one `Role` attribute per role. In the LiteLLM client, remove `role_list` from its default client scopes, then add a **Role list** mapper to the client's dedicated scope with **Single Role Attribute** on, which sends every role as a value of one `Role` attribute and leaves the realm's other SAML clients alone. LiteLLM reads roles from `role`, `roles`, or `litellm_role` by default, so set `SAML_ATTRIBUTE_ROLE=Role` when [SAML permissions](./access_management/sso_permissions.md#assign-roles-and-teams-through-saml) should map them.

**"SAML authentication failed: The InResponseTo of the Response ... does not match the ID of the AuthNRequest sent by the SP"** (401 error). The browser started a newer sign-in after this one, for example in a second tab or with a second click on the sign-in link, and only the newest sign-in in a browser can finish. Finish the newest one, or start again.

**An app's sign-in ends on the Admin UI and the app keeps waiting.** On a proxy whose only SSO is SAML, a sign-in that should return to a waiting app, such as [`lite login --pkce`](./cli_sso.md#browser-sign-in-with-pkce), a hosted app, or an MCP client connecting to the proxy's `/mcp` endpoint, ends on the Admin UI when the browser has no proxy session yet. Open the app's sign-in link again in that browser, which now has a session. With `control_plane_url` set to another origin, these sign-ins and the Admin UI's own SAML sign-in fail with `400` "return_to does not match the configured control_plane_url" instead, and only Claude Code gateway sign-in and `lite login --no-pkce` finish.

**Assertion validation fails after the IdP's cross-site POST.** Make sure `PROXY_BASE_URL` is set to the public URL of the proxy (including `https://`). The ACS URL and audience in the SP metadata are derived from it, and a mismatch causes validation to fail.

## Related guides

- [SSO permissions](./access_management/sso_permissions.md): sign-in restrictions, role mapping, and team membership.
- [OpenID Connect (OIDC) SSO](./admin_ui_sso.md): connect an OIDC provider.
- [Customize UI branding](./ui/ui_edit_logo.md): logos and favicon.
