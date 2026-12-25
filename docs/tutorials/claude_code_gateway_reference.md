---
title: Claude Code Gateway reference
sidebar_label: Gateway reference
displayed_sidebar: tutorialSidebar
---

import Image from '@theme/IdealImage';

# Claude Code Gateway reference

Start with [Claude Code SSO setup](./claude_code_gateway.md) to select and configure a sign-in flow.

Have developers sign in to Claude Code via your SSO provider (or their LiteLLM login <SinceVersion v="1.114.0" />) rather than via an API key. LiteLLM serves the same gateway protocol as Anthropic's self-hosted [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway). Claude Code's `/login` opens up on a **Cloud gateway** screen. The developer logs in via your identity provider (or the Admin UI login form <SinceVersion v="1.114.0" />) in the browser and from that point on every request will be made with a LiteLLM token which is bound to that developer's user and team. Spend, budgets and logs will all be attributed to the individual developer with nothing to issue or rotate.

<EnterpriseFeature feature="SSO">From v1.76.0, SSO is free for up to 5 users. Beyond that, an enterprise license is required.</EnterpriseFeature>

The flow will work with any SSO provider that LiteLLM supports (Google, Microsoft Entra ID, Okta, any OIDC provider via the generic client, or a [SAML 2.0](../proxy/saml_sso) identity provider <SinceVersion v="1.113.0" />, first in `v1.113.0-rc.1`). It's different to [Claude Code with Okta SSO (JWT Auth)](./claude_code_okta_sso) where there is a helper script which fetches an IdP token and then Claude Code sends that token as its API key. In this case there is no helper script to distribute at all, the sign in is all handled by Claude Code and the proxy can just push [managed settings](#4-push-managed-settings-from-the-proxy) to every signed in client. Claude Code v2.1.195 or later is required on the developer machines.

## How it works

Claude Code reads the gateway URL from the managed settings file, pulls the gateway's OAuth discovery document and then asks the developer once to trust the gateway. It then kicks off an [OAuth device authorization](https://www.rfc-editor.org/rfc/rfc8628) flow: the terminal displays a short code and opens the browser to LiteLLM's sign in. The developer signs in via their identity provider or the Admin UI login form <SinceVersion v="1.114.0" />, selects a team if they are on more than one <SinceVersion v="1.109.0" /> and there is no [default team](#set-a-default-team-for-gateway-sign-in) configured, and confirms the code. At this point Claude Code (which has been polling the token endpoint) has received a LiteLLM CLI token and a refresh token. The CLI token is a LiteLLM credential that the proxy encrypts, scoped to the developer's user and team and valid for 24 hours by default. It has no identity provider claims, and [a custom callback reads the developer](#identify-the-developer-in-a-custom-callback) from the fields that the proxy populates instead. Claude Code will then use the refresh token to renew the CLI token prior to it expiring so a developer who continues to use Claude Code won't be sent back to the browser (see [Session lifetime and sign-out](#session-lifetime-and-sign-out)). Both tokens are stored, the managed settings are fetched using the CLI token and every inference request is then sent to `/claude_code_gateway/v1/messages` with the CLI token as the bearer token. Under the hood the gateway is reusing the proxy's existing [CLI SSO device flow](../proxy/cli_sso) so anything that works for `lite login` (SSO providers, team membership, model access, budgets) will work here.

## 1. Turn the gateway on

Enable the gateway in `general_settings`. The `anthropic/*` wildcard is important here: Claude Code will pick the model names it asks for by itself, so the proxy has to resolve whatever it sends. Having a named alias in proximity to it gives you a stable name to grant on teams. [Set the default model](#set-the-default-model) is about changing the model that Claude Code uses by default.

```yaml
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_claude_code_gateway: true
```

The browser leg is the proxy's Admin UI sign in. To use your SSO provider you configure it as [SSO for Admin UI](../proxy/admin_ui_sso) describes and register `<proxy base url>/sso/callback` as the redirect URI. For Google that's two variables, Microsoft, Okta and the generic OIDC each have their own set on that page.

```bash
export GOOGLE_CLIENT_ID="<client id>"
export GOOGLE_CLIENT_SECRET="<client secret>"
export PROXY_BASE_URL="https://litellm.internal.example.com"
litellm --config config.yaml
```

For a SAML 2.0 identity provider <SinceVersion v="1.113.0" /> (first in `v1.113.0-rc.1`) you configure it as [SAML SSO](../proxy/saml_sso) describes and register `<proxy base url>/sso/saml/callback` as the ACS URL (Assertion Consumer Service) rather than `/sso/callback`. Gateway sign-in only uses SAML when no Google, Microsoft, or generic OIDC client ID is set. A developer's SAML sign-in has to start from Claude Code's `/login` or `lite login`, as the proxy matches the IdP's response to the sign-in request it sent. An IdP-initiated sign-in (the developer opening the app from the IdP's dashboard) never completes a CLI login, and a response for a CLI login that answers no request from the proxy is refused with `400` and "CLI/Claude Code sign-in must start from the CLI." even when `SAML_ALLOW_UNSOLICITED` is on. With a hosted IdP such as Okta or Entra ID, serve the proxy over TLS and set `PROXY_BASE_URL` to its `https://` address, local testing included, since over plain `http://` the browser leaves the proxy's sign-in cookie off the IdP's post back and the sign-in fails with `401` (see [SAML troubleshooting](../proxy/saml_sso#troubleshooting)).

A proxy with no SSO provider will also work <SinceVersion v="1.114.0" />. The browser will go through the Admin UI username/password login form and then back to the code page. Each developer will need a LiteLLM user with a password (e.g. from an [Admin UI invite link](../proxy/ui#invite-other-users)). A user who still needs to change their admin-set password will do so first and then come back to the same sign in. A user created with no role will also sign in, with that role being the one the proxy will assign to that user everywhere else (`internal_user` or `internal_user_viewer` if `default_internal_user_params` has set it). A proxy with a [custom UI SSO handler](../proxy/custom_sso) will sign the browser in via that handler even if it also has an SSO provider <SinceVersion v="1.114.0" />. The login form requires the Admin UI so a proxy with `DISABLE_ADMIN_UI` set, no SSO provider and no custom UI SSO handler will simply show an "Admin UI is Disabled" page.

The code page names the account the browser is signed in as <SinceVersion v="1.114.0" />, the master key's admin is `default_user_id`. On a proxy without SSO a dev whose browser is already signed in to the dashboard as someone else will sign out of that dashboard first and then run `/login` again.

`PROXY_BASE_URL` is the origin that the developers reach. The gateway generates the discovery document, token endpoint and browser verification URL from that so behind a load balancer or TLS terminator it will need to name the public facing origin rather than the pod. Claude Code only logs into a gateway whose hostname resolves to private addresses (RFC 1918, link local, CGNAT `100.64.0.0/10`, IPv6 ULA `fc00::/7` or loopback) as a trusted gateway can push settings that will then run commands on the developer's machine. You put the proxy on an internal hostname behind TLS and the CLI pins the TLS certificate per hostname on first connect. Plain `http://` on loopback as in the screenshots below is accepted for local testing.

Two optional settings control the flow. `LITELLM_CLI_JWT_EXPIRATION_HOURS` is the setting for the lifetime of the session token between renewals (default `24`). Claude Code will use the refresh token to renew the session token prior to expiry so the developer will remain signed in beyond that lifetime. A session will terminate either after 14 days have elapsed without a renewal, if the renewal is refused or if the developer runs `/logout` (see [Session lifetime and sign-out](#session-lifetime-and-sign-out)). Keep it at or below `336` as a session token that lives longer than the 14 day refresh token will outlive the token that would be used to renew it and the developer will be back at `/login` when it expires. `allow_cli_sso_verification_uri_complete: true` under `general_settings` will add `verification_uri_complete` to the device authorization response which will cause the code to be present in the URL so a client that supports it will have the code already in the browser page when it opens. It's off by default as typing the code is what links the browser page to the terminal that initiated the login (see [Pre-fill the verification code](../proxy/cli_sso#pre-fill-the-verification-code)).

If you have more than one worker or replica then the browser leg and the terminal polling can end up on different processes and the sign in state will be stored in the proxy's CLI SSO cache. The record of which refresh tokens have been used and which have been revoked is also stored in the proxy cache and a process that has never seen that record will accept a refresh token that has already been rotated or revoked by another process. Configure Redis (`REDIS_HOST`, `REDIS_PORT` and `REDIS_PASSWORD` in the environment or `general_settings.coordination_redis`) so that the cache is shared, or run a single worker. When Redis is unreachable a renewal or sign out will return `503 temporarily_unavailable` rather than guess and Claude Code will simply keep using the session token it has and will renew again later.

### Set a default team for gateway sign-in

<SinceVersion v="1.115.0" />

Set `general_settings.claude_code_gateway.default_team_id` to the ID of an existing LiteLLM team. On the next gateway device code sign in the browser will show the team name rather than the team dropdown. The user will still go through with the verification code. LiteLLM will then bind the session to that team and attribute spend to it. Omit `default_team_id` to maintain the existing team selection behavior.

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway:
    default_team_id: "claude-desktop-dev"
    auto_enroll: false
```

With `auto_enroll: false` (the default) existing members can sign in without having to pick a team. Non-members get an HTTP 403 with no database writes at all. If the configured team doesn't exist then sign in will fail.

Set `auto_enroll: true` to add users who successfully authenticate via your organization's SSO to the default team (including those with no teams). This will preserve all existing team memberships and requires `default_team_id`. To stop a user from rejoining, you must revoke their access to the SSO application at your identity provider. Simply removing them from the LiteLLM team will allow them to rejoin on their next successful gateway sign-in.

Configure this block in the proxy YAML. `/config/update` will reject it. The block only applies to the Claude gateway device code flow. It has no effect on the sign in flow for the LiteLLM UI, `lite login`, [direct OIDC bearer token setups](./claude_code_okta_sso) or indeed any of the other LiteLLM clients. Auto-enrolment will change the user's LiteLLM team membership so that other LiteLLM clients will be able to see that membership.

## 2. Verify from the command line

The discovery document is served unauth'd. `issuer` is the URL to put in every dev's managed settings file in the next step.

```bash
curl http://localhost:4000/claude_code_gateway/.well-known/oauth-authorization-server
```

```json
{
  "issuer": "http://localhost:4000/claude_code_gateway",
  "device_authorization_endpoint": "http://localhost:4000/claude_code_gateway/oauth/device_authorization",
  "token_endpoint": "http://localhost:4000/claude_code_gateway/oauth/token",
  "revocation_endpoint": "http://localhost:4000/claude_code_gateway/oauth/revoke",
  "grant_types_supported": ["urn:ietf:params:oauth:grant-type:device_code", "refresh_token"]
}
```

Start a device authorisation by hand and that's exactly what Claude Code sees at `/login`: the dev code, the browser URL, a 10 minute window and a 5 second polling interval.

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/device_authorization
```

```json
{
  "device_code": "cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm.mAVkxaITywoFfMB-_x87HqgyZ886Hz6luXiZw2qssVo",
  "user_code": "XPCA-X2K2",
  "verification_uri": "http://localhost:4000/sso/key/generate?source=litellm-cli&key=cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm",
  "expires_in": 600,
  "interval": 5
}
```

Polling the token endpoint before the browser sign-in has finished answers `authorization_pending`, which is what Claude Code waits on

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/token \
  -d grant_type=urn:ietf:params:oauth:grant-type:device_code \
  -d device_code="cli-tyQu2vOB-r2ynASXPqyOKDd0g_cr6NOm.mAVkxaITywoFfMB-_x87HqgyZ886Hz6luXiZw2qssVo"
```

```json
{"error": "authorization_pending"}
```

Once the developer has approved the code in the browser (that's the section that follows), the same poll will then return the session token along with a refresh token (again served with `cache-control: no-store`). `expires_in` is `LITELLM_CLI_JWT_EXPIRATION_HOURS` in seconds and `user_id` and `team_id` name the user and team that the session is scoped to.

```json
{
  "access_token": "litellm_login_<redacted>",
  "token_type": "Bearer",
  "expires_in": 86400,
  "refresh_token": "llm_srefresh_e<redacted>",
  "user_id": "<the signed-in user id>",
  "team_id": "<the team the session is issued for, or null when the user has none>"
}
```

Renewal is the `refresh_token` grant on the same endpoint with no `client_id` which is exactly what Claude Code sends. The response is the same shape, new session token and new refresh token and the refresh token that's just presented is the one that's been consumed.

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/token \
  -d grant_type=refresh_token \
  -d refresh_token="$REFRESH_TOKEN"
```

A refresh token which had in fact been presented a second time, a token which had been revoked, or a value which was never in fact a refresh token answers `400 invalid_grant`.

```json
{
  "error": "invalid_grant",
  "error_description": "the refresh token was already used"
}
```

Sign out is an [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009) revocation on the `revocation_endpoint`. `/logout` posts the session token and the refresh token (one request each). Revoking the refresh token is what actually terminates the sign in. The session token is stateless and will expire on its own so the request for it makes no difference. The endpoint responds with `200` and `{}` regardless of whether it recognizes the token so calling it twice is completely safe.

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/revoke \
  -d token="$REFRESH_TOKEN" \
  -d token_type_hint=refresh_token
```

## 3. Point Claude Code at the proxy

Claude Code only enables `/login` on the gateway screen if the gateway URL is coming from a managed settings file. The keys are completely ignored in a developer's own `~/.claude/settings.json` so you have to deploy that file via your device management tooling or write it directly: `/Library/Application Support/ClaudeCode/managed-settings.json` on macOS, `/etc/claude-code/managed-settings.json` on Linux and WSL, `C:\Program Files\ClaudeCode\managed-settings.json` on Windows.

```json
{
  "forceLoginMethod": "gateway",
  "forceLoginGatewayUrl": "https://litellm.internal.example.com/claude_code_gateway"
}
```

The URL is the `issuer` from the discovery doc with the `/claude_code_gateway` path. If your developer machines route HTTPS through a corporate proxy then you'll need to add the LiteLLM host to `NO_PROXY` so the CLI can hit it directly. If your internal network is made up of public IPv4 space that you own then you'll want to add those blocks to the `gatewayInternalNetworks` managed setting (Claude Code v2.1.268 and later). Both of those are in Anthropic's [gateway prerequisites](https://code.claude.com/docs/en/claude-apps-gateway#prerequisites).

With the file in place, run `claude` (or `/login` if you're in a running session). The gateway screen will then display the URL from the managed settings.

<Image img={require('../../img/claude_code_gateway/gateway_detected.png')} style={{ width: '800px', height: 'auto' }} />

On the first connection Claude Code asks you to trust the gateway (a trusted gateway can then push settings to the machine). That's only requested once per gateway host.

<Image img={require('../../img/claude_code_gateway/trust_gateway.png')} style={{ width: '800px', height: 'auto' }} />

Claude Code then shows the verification code and opens the browser on the proxy's sign in. If the browser doesn't open then the dev just visits the URL that's displayed.

<Image img={require('../../img/claude_code_gateway/device_code.png')} style={{ width: '800px', height: 'auto' }} />

The browser goes through your identity provider (or the Admin UI login form on a proxy where you don't have one <SinceVersion v="1.114.0" /> (a browser that's already signed in just proceeds to the next page without any prompt)), and then it prompts for the code from the terminal.

<Image img={require('../../img/claude_code_gateway/browser_verification_code.png')} style={{ width: '800px', height: 'auto' }} />

On the same page a dev on more than one team will select the team for session <SinceVersion v="1.109.0" />. The **Attribute requests to team** dropdown starts on **Choose a team** and the page won't submit until a selection has been made. Each option will show the team alias (or the team id if there is no alias) and will also show the team id in brackets if two of the dev's teams have the same name. The session token is issued for the team that is selected so the session will have that team's models and budget, spend will go to that team and all renewals will continue to go to that team. A dev on one team will see "Requests are attributed to team" with that team's name rather than the dropdown and a dev on no team will see neither and will get a session with no team.

<Image img={require('../../img/claude_code_gateway/browser_team_choice.png')} style={{ width: '800px', height: 'auto' }} />

The proxy checks the pick against the teams that it has for the developer at sign in (once on page submission and once when Claude Code picks up the token). A pick of a team that isn't one of them (i.e. one that isn't in the dropdown) results in `400 {"detail":"Choose one of the teams you belong to"}`. A pick of a team that is no longer one of them as a result of the developer having been removed from that team and then signing in again on the same link results in `400 invalid_grant` with "The team picked at sign-in is no longer one of your teams; sign in again" from the token endpoint and the developer then runs `/login`.

The earlier versions just have no dropdown and hand the session over to whichever of the dev's teams the proxy reads first (that may not necessarily be the first one on their user record). In the case of a rolling upgrade, if a replica which is still on an earlier version either kicks off the sign in or serves its page or **Continue** then that same team will be the one that gets assigned, whatever the developer picked. An earlier version replica which only responds to Claude Code's token poll will keep the team that was picked. The session will keep the team when it renews so a session which initially signed in on an earlier version will stay on that team after the upgrade. Claude Code doesn't tell you which team a session is on so a dev with multiple teams who have signed in prior to or during the upgrade will need to run `/login` again once every replica is on 1.109.0 or later.

After Continue, the browser confirms the login and the terminal picks it up on its next poll

<Image img={require('../../img/claude_code_gateway/browser_login_complete.png')} style={{ width: '800px', height: 'auto' }} />

<Image img={require('../../img/claude_code_gateway/connected.png')} style={{ width: '800px', height: 'auto' }} />

From there Claude Code just carries on with its normal first run prompts (the security notes and workspace trust) and then it fires up the prompt with **Cloud gateway** next to the model. The requests go to `POST /claude_code_gateway/v1/messages` on the proxy via the developer's token and each one is logged on the proxy, with its spend, under that developer's user and team.

<Image img={require('../../img/claude_code_gateway/signed_in_session.png')} style={{ width: '800px', height: 'auto' }} />

### Session lifetime and sign-out

Claude Code stores the session token in conjunction with the refresh token. 5 minutes prior to the session token expiring (the default is 24 hours) it will post the refresh token to the token endpoint and store the new session token and refresh token it receives in return. This means that a developer who is using Claude Code continuously won't get sent back to the browser. Each refresh token is single use and is valid for 14 days. Each renewal results in a new refresh token being issued so a session will ultimately expire after 14 days if no renewal occurs and Claude Code will then be asking for `/login` when the session token it holds expires. Two Claude Code terminals on the same machine will share the stored credentials but will each renew independently. The second terminal to renew will present the refresh token that the first one has already rotated (one or more `400`s on `/claude_code_gateway/oauth/token` in the proxy's access log) and will be rejected, it will then go on to use the credential that the first terminal saved.

Every request and every renewal re-reads the developer's user record and team membership in LiteLLM. If you remove them from the team that the session was issued for then their next request to `/claude_code_gateway/v1/messages` is answered with `403`. If you delete the user or deactivate an internal user via SCIM then it's answered with `401`. If you deactivate or delete the user in LiteLLM or remove them from the team then the next renewal is refused with `400 invalid_grant` and Claude Code then asks for `/login` once the current session token has expired (within `LITELLM_CLI_JWT_EXPIRATION_HOURS`). See [End a user's session as an admin](../proxy/cli_sso#end-a-users-session-as-an-admin) for the cache delay on a proxy without Redis for coordination and what brings a session back. De-provisioning a developer at the identity provider alone will not end a session in progress as the renewal checks the user and team state in LiteLLM rather than in the identity provider. The session will therefore continue to renew until 14 days have passed without a renewal. You must also deactivate the user in LiteLLM to end the session sooner.

`/logout` sends the session token and the refresh token to `POST /claude_code_gateway/oauth/revoke`, the `revocation_endpoint` from the discovery document and then removes the stored credential. Revoking the refresh token effectively terminates that sign-in as all the refresh tokens that have been rotated from it (whichever party currently has it) will be rejected from that point onwards. The session token itself is self-contained and is not revoked at all, it just continues to be valid until it expires.

Renewal and revocation work <SinceVersion v="1.106.0" /> (first in `v1.106.0-rc.1`). Previous releases issue no refresh token and simply respond to every refresh with `401` so in that scenario Claude Code is going to be asking for `/login` again at every expiry. During a rolling upgrade a renewal served by a replica which is still on the old release will do the same for that developer once.

## 4. Push managed settings from the proxy

Use `general_settings.claude_code_gateway_managed_settings` to serve up a single organization wide [Claude Code managed settings](https://code.claude.com/docs/en/managed-settings) document. The document can contain permissions, hooks, environment variables and other Claude Code settings. Claude Code will fetch the document at startup and then every hour. Locked settings will take precedence over any local overrides. This example sets the default permission mode and the telemetry destination in YAML.

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway_managed_settings:
    permissions:
      defaultMode: acceptEdits
    env:
      CLAUDE_CODE_ENABLE_TELEMETRY: "1"
      OTEL_METRICS_EXPORTER: otlp
      OTEL_LOGS_EXPORTER: otlp
      OTEL_EXPORTER_OTLP_PROTOCOL: http/protobuf
      OTEL_EXPORTER_OTLP_ENDPOINT: https://litellm.internal.example.com/claude_code_gateway
```

The endpoint is `GET /claude_code_gateway/managed/settings`, authenticated with the CLI token (any LiteLLM key will work to test it). The response wraps your block in the `{uuid, checksum, settings}` envelope that Claude Code expects. Both ids are the SHA-256 of the canonical JSON and the same value is returned as `ETag`. Claude Code sends it back as `If-None-Match` on the hourly refresh and receives `304 Not Modified` until the block changes. When `claude_code_gateway_managed_settings` is unset the endpoint responds with `404` which the CLI interprets as "no managed policy".

```bash
curl -s http://localhost:4000/claude_code_gateway/managed/settings \
  -H "Authorization: Bearer $LITELLM_KEY"
```

```json
{
  "uuid": "sha256:c74c6a3f7f6bfda0c71ded0a60e3f1669b61f86f5ef603291fd39be2fea600a5",
  "checksum": "sha256:c74c6a3f7f6bfda0c71ded0a60e3f1669b61f86f5ef603291fd39be2fea600a5",
  "settings": {
    "permissions": {"defaultMode": "acceptEdits"},
    "env": {
      "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
      "OTEL_METRICS_EXPORTER": "otlp",
      "OTEL_LOGS_EXPORTER": "otlp",
      "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
      "OTEL_EXPORTER_OTLP_ENDPOINT": "https://litellm.internal.example.com/claude_code_gateway"
    }
  }
}
```

Some settings will require developer approval on first application. A telemetry destination is one of those settings. Claude Code will show you where the telemetry is going and will only apply the block once the developer has approved it. Just let your developers know that they can expect to see that screen.

<Image img={require('../../img/claude_code_gateway/managed_settings_approval.png')} style={{ width: '800px', height: 'auto' }} />

### Store the organization-wide document in PostgreSQL

On a proxy connected to PostgreSQL, enable `general_settings.store_model_in_db` and omit `claude_code_gateway_managed_settings` from YAML so the database owns that field. Without `store_model_in_db` the proxy will simply ignore the stored document at startup and only the worker which processed the write will see it. A proxy admin can then replace the entire document via the config API. Swagger does not list this endpoint in v1.113.5 and earlier. This example uses `$PROXY_BASE_URL` as the origin of the proxy and `$LITELLM_MASTER_KEY` as the admin credential. See [file and database ownership](../proxy/configs.md#configyaml-vs-database-settings).

```bash
curl --fail-with-body -X POST "$PROXY_BASE_URL/config/field/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "config_type": "general_settings",
    "field_name": "claude_code_gateway_managed_settings",
    "field_value": {"permissions": {"defaultMode": "plan"}}
  }'
```

Read `GET /claude_code_gateway/managed/settings` with a gateway session token to confirm that `settings.permissions.defaultMode` is `plan`. All teams get this document. Other workers and pods will load it on their next config reload (which by default is every 30 seconds, `general_settings.proxy_config_reload_interval_seconds`).

### Set the default model

On gateway sessions Claude Code will pick the model behind **Default** and `opus` (the alias) on its own and that can be an older Opus than the one that Claude Code is using via the Anthropic API. For instance Claude Code 2.1.341 will send `claude-opus-4-7` on gateway sessions. If you want to pick the model yourself then you set `ANTHROPIC_DEFAULT_OPUS_MODEL` in the managed `env` block to a model name that the proxy will resolve.

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway_managed_settings:
    env:
      ANTHROPIC_DEFAULT_OPUS_MODEL: {{anthropic_large}}
```

Claude Code applies it the next time a dev signs in or starts a session and `/model` then shows Default and Opus as that model. The Claude Code [model configuration](https://code.claude.com/docs/en/model-config) page will list the matching variables for the other aliases.

## 5. Telemetry

In sessions signed in via `/login`, Claude Code sends its OpenTelemetry exports (OTLP over HTTP - gRPC is not supported on gateway sessions) to the gateway rather than to a locally configured `OTEL_EXPORTER_OTLP_ENDPOINT` (unless a managed setting tells it to point at some other collector). The `env` block above turns the exporters on and points them at the proxy which serves `POST /claude_code_gateway/v1/metrics`, `/v1/logs` and `/v1/traces` (all of which are authenticated with the same token) and which responds with `200`. The proxy currently receives these exports and just drops them. All per-request usage, spend and logs are coming from the proxy's own logging on `/claude_code_gateway/v1/messages` rather than from the OTLP stream. If you're already collecting Claude Code telemetry then set `OTEL_EXPORTER_OTLP_ENDPOINT` in the managed settings to point at your collector instead.

## Identify the developer in a custom callback

On every gateway request the proxy takes the session token and turns it into the same `UserAPIKeyAuth` object that a virtual key would get. That `UserAPIKeyAuth` is then populated for the developer who signed in. A [custom callback](../observability/custom_callback.md) will read the developer out of that object, which proxy hooks such as `async_pre_call_hook` will receive as `user_api_key_dict`.

| Field | Value on a gateway session |
|---|---|
| `user_id` | The developer's LiteLLM user ID |
| `user_email` | The email on that user, or `None` |
| `user_role` | That user's current role |
| `team_id` | The team the session was issued for, or `None` |
| `team_alias` | That team's alias, or `None` |
| `is_session_token` | `True` |
| `key_alias` | `cli-session-<user_id>` |
| `request_route` | `/claude_code_gateway/v1/messages` |
| `jwt_claims` | `None` |

`user_email` and `user_role` are taken from the developer's user record on every request, so a change to email or role will be reflected without a new `/login`. A proxy with a single worker will see the change on the next request. With multiple workers or pods, each one will read the user from its own cached copy, which will reload from the database within 60 seconds by default (`general_settings.user_api_key_cache_ttl`). If the proxy has a coordination Redis (whether that's set in `general_settings.coordination_redis`, pulled from a Redis response cache or built from the `REDIS_*` env vars) then a change via `/user/update` will be seen by all workers on their next request <SinceVersion v="1.108.0" />. `team_id` and `team_alias` remain on the team that was selected at sign-in for as long as the session renews and are `None` for a developer who is on no team.

`user_email` is `None` in the case where the user has no email, for a proxy admin on releases prior to 1.112.0, and when the proxy can't read the user from the database (in which case `user_role` will also remain at its sign-in value). `user_id` is always set, so fall back to that. `end_user_id` is not the developer, as on a Claude Code request it will be the `metadata.user_id` that Claude Code sends.

`is_session_token` is how a callback tells a session token (e.g. a Claude Code session's) apart from an API key. `False` is for a virtual key, for the master key, and for a request from the Admin UI playground. A `lite login` session is the same kind of credential and also reads `True`, as can other credentials the proxy will mint for a signed-in user. So `is_session_token` on its own doesn't tell you whether the request came via the gateway. Check `request_route` for that. The session doesn't record how the developer signed in (e.g. via an identity provider or the Admin UI login form).

If `general_settings.user_header_mappings` maps a header to `internal_user`, a request that carries that header will have that header's user in `user_id` and in the logged `user_api_key_user_id`. `user_email`, `user_role`, `key_alias` and the team fields will remain those of the developer who signed in. A callback which needs that developer regardless of what the header says will read `authenticated_user_id` <SinceVersion v="1.116.0" /> (which will be that developer's user ID). Read it as an attribute, as `model_dump()` omits it. Prior to 1.116.0, on a request where `is_session_token` is `True` and `key_alias` reads `cli-session-<user_id>`, that user ID will be the developer who signed in.

This callback prints who sent each request on a signed-in session.

```python title="gateway_identity.py"
from litellm.integrations.custom_logger import CustomLogger


class GatewayIdentity(CustomLogger):
    async def async_pre_call_hook(self, user_api_key_dict, cache, data, call_type):
        if user_api_key_dict.is_session_token:
            print(
                f"{user_api_key_dict.user_email} ({user_api_key_dict.user_id}) "
                f"on team {user_api_key_dict.team_alias} via {user_api_key_dict.request_route}"
            )
        return data


proxy_handler_instance = GatewayIdentity()
```

```yaml title="config.yaml"
litellm_settings:
  callbacks: gateway_identity.proxy_handler_instance
```

Each request from a developer logged into Claude Code as `ana@example.com` on team `platform-dev` will print this line. A single prompt can in fact generate multiple requests. With a header mapping the ID in parentheses is the header's user.

```text
ana@example.com (dev-ana) on team platform-dev via /claude_code_gateway/v1/messages
```

A logging callback such as `async_log_success_event` gets the same developer in `kwargs["standard_logging_object"]["metadata"]` as `user_api_key_user_id`, `user_api_key_user_email`, `user_api_key_team_id`, `user_api_key_team_alias` and `user_api_key_request_route`. That metadata has no `is_session_token` field. `user_api_key_alias` reads `cli-session-<user_id>` on a session, but a virtual key can be given the same alias, so a callback which has to distinguish between a session and a key will read `is_session_token` in a proxy hook such as `async_pre_call_hook`.

## Deployment topologies

**Claude Code to LiteLLM.** The setup here is: the developer logs in via LiteLLM, LiteLLM has the provider credentials and the [model access](../proxy/virtual_keys), [budgets](../proxy/budgets), [rate limits](../proxy/rate_limits) and [logging](../proxy/logging) proxy settings are per user and per team. That's the setup you'd have if LiteLLM is already your gateway for other clients.

**Claude Code to LiteLLM behind a load balancer.** Again the same with a number of replicas. `PROXY_BASE_URL` names the balancer so that both the discovery document and the browser URL take the developer to an address they can actually reach. TLS terminates at the balancer on a private hostname and Redis is set up such that the device flow can complete on any replica. Sticky sessions are not required.

**Claude Code to the Claude apps gateway to LiteLLM.** Anthropic provide no hosted gateway. The [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway) is software that you run yourself. If you're already running it (either for your IdP group policies or because Claude Desktop is connecting via it) then you can have it in front of LiteLLM as an `anthropic` upstream with the `base_url` as the proxy and the `api_key` as a LiteLLM virtual key. Set `forward_user_identity: true` on that upstream and the Claude apps gateway will add `x-litellm-end-user-id` (the developer's email) to every request it forwards. LiteLLM will see that header as [legacy end-user ID](../proxy/legacy_end_users.md) with no further configuration required, so spend is tracked per developer even though the proxy sees a single key. A `429` from LiteLLM on such a request will be returned to the developer as-is rather than failing over to another upstream (Claude apps gateway v2.1.267 or later), so per customer budgets and rate limits will be respected. In this topology the sign in and managed settings are the Claude apps gateway's and `enable_claude_code_gateway` is off on LiteLLM.

```yaml
upstreams:
  - provider: anthropic
    base_url: https://litellm.internal.example.com
    auth:
      api_key: ${LITELLM_VIRTUAL_KEY}
    forward_user_identity: true
```

## Known limits

Revocation only applies to the refresh token. The session token is self-contained so the session token you had at `/logout` will still work until it expires within `LITELLM_CLI_JWT_EXPIRATION_HOURS`.

A replayed refresh token is refused on its own and ends nothing else. A copy of a refresh token which renews prior to the real one will keep its chain alive. The real Claude Code will drop its refresh token on that refusal and that leaves `/logout` with nothing to revoke. It's the deactivation/deletion of the user in LiteLLM or removal from the team that kills that chain.

The refresh token is signed with the MCP gateway's session signing keys (derived from `master_key` unless `general_settings.mcp_session_token_signing` is set). On a proxy where that block can't be loaded sign-in will still work but will return no refresh token and the proxy will log the fault - the dev is then back to signing in at every expiry until that's sorted.

A session stays with the team it was issued to and each renewal continues with that same team. If a dev wants to use models from a different team they simply run `/login` again and select the required team on the sign in page <SinceVersion v="1.109.0" />. Previous versions of the product had no way of selecting a different team in Claude Code and `lite login` does provide a team picker if you need a token for a different team.

`HEAD /claude_code_gateway/api/hello` is not served and answers `404`, sign-in, managed settings and inference are all independent of it. `GET /claude_code_gateway/v1/models` is served <SinceVersion v="1.109.0" /> and earlier versions answer `404` there. Model discovery via `/v1/models` is off for Claude Code unless `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1` is set and without it the `/model` picker will show Claude Code's built-in list which is why the proxy config has the `anthropic/*` wildcard. The team's model list still determines which of those models a developer can use.

Claude Code disables server side WebSearch on gateway sessions and just uses the 5 minute prompt cache TTL rather than the 1 hour one as it can't see which upstream the gateway is routing to. That's a Claude Code thing for any gateway (applies to LiteLLM too).

## Related docs

- [CLI SSO Authentication](../proxy/cli_sso): the device flow that the gateway reuses, token lifetime, the PKCE sign-in whose refresh token family and revocation this gateway reuses, and the native client contract
- [SSO for Admin UI](../proxy/admin_ui_sso): configuring Google, Microsoft, Okta, or generic OIDC on the proxy
- [SAML SSO](../proxy/saml_sso): configuring a SAML 2.0 identity provider on the proxy
- [Claude Code with Okta SSO (JWT Auth)](./claude_code_okta_sso): the `apiKeyHelper` alternative, where Claude Code sends the IdP token itself
- [Claude Code Quickstart](./claude_responses_api): basic Claude Code with LiteLLM setup using an API key
