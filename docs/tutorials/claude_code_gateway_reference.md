---
title: Claude Code Gateway reference
sidebar_label: Gateway reference
displayed_sidebar: tutorialSidebar
---

import Image from '@theme/IdealImage';

# Claude Code Gateway reference

Start with [Claude Code SSO setup](./claude_code_gateway.md) to select and configure a sign-in flow.

Let developers sign in to Claude Code via your SSO provider (or their LiteLLM login <SinceVersion v="1.114.0" />) rather than via an API key. LiteLLM serves the same gateway protocol as Anthropic's self-hosted [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway). Claude Code's `/login` opens up on a **Cloud gateway** screen. The developer signs in via your identity provider (or the Admin UI login form <SinceVersion v="1.114.0" />) in the browser and from that point on every request will carry a LiteLLM token which is bound to that developer's user and team. Spend, budgets and logs will all be attributed to the individual developer with nothing to issue or rotate.

<EnterpriseFeature feature="SSO">From v1.76.0, SSO is free for up to 5 users. Beyond that, an enterprise license is required.</EnterpriseFeature>

The flow will work with any SSO provider that LiteLLM supports (Google, Microsoft Entra ID, Okta or any OIDC provider via the generic client). It's different to [Claude Code with Okta SSO (JWT Auth)](./claude_code_okta_sso) where there's a helper script which fetches an IdP token and then Claude Code sends that token as its API key. In this case there's no helper script to distribute, the sign in is entirely handled by Claude Code and the proxy can just push [managed settings](#4-push-managed-settings-from-the-proxy) to every signed in client. Claude Code v2.1.195 or later is required on the developer machines.

## How it works

Claude Code reads the gateway URL from the managed settings file, pulls the gateway's OAuth discovery document and then asks the developer once to trust the gateway. It then kicks off an [OAuth device authorization](https://www.rfc-editor.org/rfc/rfc8628) flow: the terminal displays a short code and opens the browser to LiteLLM's sign in. The developer signs in via their identity provider or the Admin UI login form <SinceVersion v="1.114.0" />, selects a team if they are on more than one <SinceVersion v="1.109.0" /> and no [default team](#set-a-default-team-for-gateway-sign-in) is configured, and confirms the code. At this point Claude Code (which has been polling the token endpoint) has received a LiteLLM CLI token and a refresh token. The CLI token is a JWT scoped to the developer's user and team, valid for 24 hours by default. Claude Code will then use the refresh token to renew the CLI token prior to it expiring so a developer who continues to use Claude Code will not be sent back to the browser (see [Session lifetime and sign-out](#session-lifetime-and-sign-out)). Both tokens are stored, the managed settings are fetched using the CLI token and every inference request is then sent to `/claude_code_gateway/v1/messages` with the CLI token as the bearer token. Under the hood the gateway is reusing the proxy's existing [CLI SSO device flow](../proxy/cli_sso) so anything that works for `lite login` (SSO providers, team membership, model access, budgets) will work here.

## 1. Turn the gateway on

Enable the gateway in `general_settings`. The `anthropic/*` wildcard matters: Claude Code picks the model names it asks for by itself, so the proxy needs to resolve whatever it sends, and a named alias next to it gives you a stable name to grant on teams. [Set the default model](#set-the-default-model) covers changing the model Claude Code uses by default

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

A proxy with no SSO provider will also work <SinceVersion v="1.114.0" />. The browser will go through the Admin UI username/password login form and then back to the code page. Each developer will need a LiteLLM user with a password (e.g. from an [Admin UI invite link](../proxy/ui#invite-other-users)). A user who still needs to change their admin-set password will do so first and then come back to the same sign in. A user created with no role will also sign in, with that role being the one the proxy will assign to that user everywhere else (`internal_user` or `internal_user_viewer` if `default_internal_user_params` has set it). A proxy with a [custom UI SSO handler](../proxy/custom_sso) will sign the browser in via that handler even if it also has an SSO provider <SinceVersion v="1.114.0" />. The login form requires the Admin UI so a proxy with `DISABLE_ADMIN_UI` set, no SSO provider and no custom UI SSO handler will simply show an "Admin UI is Disabled" page.

The code page names the account the browser is signed in as <SinceVersion v="1.114.0" />, the master key's admin is `default_user_id`. On a proxy without SSO a dev whose browser is already signed in to the dashboard as someone else will sign out of that dashboard first and then run `/login` again.

`PROXY_BASE_URL` is the origin the developers reach. The gateway creates the discovery document, the token endpoint and the browser verification URL from it so behind a load balancer or TLS terminator it has to name the public facing origin rather than the pod. Claude Code only logs in to a gateway whose hostname resolves to private addresses (RFC 1918, link local, CGNAT `100.64.0.0/10`, IPv6 ULA `fc00::/7` or loopback) as a trusted gateway can push settings that will run commands on the developer's machine. You put the proxy on an internal hostname behind TLS and the CLI pins the TLS certificate per hostname on first connect. Plain `http://` on loopback as in the screenshots below is accepted for local testing.

Two optional settings govern the flow. `LITELLM_CLI_JWT_EXPIRATION_HOURS` sets the lifetime of the session token between renewals (default `24`). Claude Code will renew the session token with the refresh token prior to expiry so the developer remains signed in past that lifetime. A session terminates either when 14 days have passed without a renewal, when a renewal is refused or when the developer runs `/logout` (see [Session lifetime and sign-out](#session-lifetime-and-sign-out)). Keep it at or below `336` as a session token that lives longer than the 14 day refresh token will outlive the token that would be used to renew it and the developer will be back at `/login` when it expires. `allow_cli_sso_verification_uri_complete: true` under `general_settings` will add `verification_uri_complete` to the device authorization response which will cause the code to be present in the URL so a client that supports it will have the code already in the browser page when it opens. It is off by default as typing the code is what links the browser page to the terminal that initiated the login (see [Pre-fill the verification code](../proxy/cli_sso#pre-fill-the-verification-code)).

With more than one worker or replica the browser leg and the terminal polling can end up on different processes and the sign in state is stored in the proxy's CLI SSO cache. The record of which refresh tokens have been used or revoked is also stored in the proxy's cache and a process that has never seen that record will accept a refresh token that another process has already rotated or revoked. Configure Redis (`REDIS_HOST`, `REDIS_PORT` and `REDIS_PASSWORD` in the environment or `general_settings.coordination_redis`) so that the cache is shared, or run a single worker. When Redis is unreachable a renewal or sign out will answer `503 temporarily_unavailable` rather than guess at it and Claude Code will just keep using the session token it has and renew again later.

### Set a default team for gateway sign-in

Set `general_settings.claude_code_gateway.default_team_id` to the ID of an existing LiteLLM team. On the next gateway device-code sign-in, the browser shows the team name instead of a team dropdown. The user still confirms the verification code. LiteLLM binds the session to that team and attributes spend to it. Omit `default_team_id` to keep the existing team selection behavior.

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway:
    default_team_id: "claude-desktop-dev"
    auto_enroll: false
```

With `auto_enroll: false` (the default), existing members can sign in without choosing a team. Nonmembers receive HTTP 403 without any database writes. If the configured team does not exist, sign-in fails.

Set `auto_enroll: true` to add users who successfully authenticate through your organization's SSO to the default team, including users with no teams. This preserves all existing team memberships and requires `default_team_id`. To prevent a user from rejoining, revoke their access to the SSO application at your identity provider. Removing them from the LiteLLM team alone lets them rejoin on their next successful gateway sign-in.

Configure this block in the proxy YAML file. `/config/update` rejects it. The block applies only to the Claude gateway device-code flow. It does not change the sign-in flow for the LiteLLM UI, `lite login`, or [direct OIDC bearer token setups](./claude_code_okta_sso). Auto-enrollment changes the user's LiteLLM team membership, so other LiteLLM clients can see that membership.

## 2. Verify from the command line

The discovery document is served unauthenticated. `issuer` is the URL to put in every developer's managed settings file in the next step.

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

Starting a device authorisation by hand shows precisely what Claude Code sees at `/login`: the dev code, the browser URL, a 10 minute window and a 5 second polling interval.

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

Once the developer has approved the code in the browser (that's the next section), the same poll will then return the session token with a refresh token alongside it (again served with `cache-control: no-store`). `expires_in` is `LITELLM_CLI_JWT_EXPIRATION_HOURS` in seconds and `user_id` and `team_id` name the user and team that the session is scoped to.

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

Renewal is the `refresh_token` grant on the same endpoint with no `client_id` which is precisely what Claude Code sends. The response has the same shape, with a new session token and a new refresh token and the refresh token just presented is the one that's spent.

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/token \
  -d grant_type=refresh_token \
  -d refresh_token="$REFRESH_TOKEN"
```

A refresh token which was presented a second time, a token which had been revoked, or a value which was never in fact a refresh token answers `400 invalid_grant`.

```json
{
  "error": "invalid_grant",
  "error_description": "the refresh token was already used"
}
```

Sign out is [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009) revocation on the `revocation_endpoint`. `/logout` posts the session token and the refresh token (one request each). Revoking the refresh token is what terminates the sign in. The session token is stateless and will expire on its own so the request for it makes no difference. The endpoint responds with `200` and `{}` whether or not it recognizes the token so calling it twice is perfectly safe.

```bash
curl -X POST http://localhost:4000/claude_code_gateway/oauth/revoke \
  -d token="$REFRESH_TOKEN" \
  -d token_type_hint=refresh_token
```

## 3. Point Claude Code at the proxy

Claude Code only opens `/login` on the gateway screen if the gateway URL is coming from a managed settings file. The keys are completely ignored in a developer's own `~/.claude/settings.json` so you need to deploy this file via your device management tooling or write it directly: `/Library/Application Support/ClaudeCode/managed-settings.json` on macOS, `/etc/claude-code/managed-settings.json` on Linux and WSL, `C:\Program Files\ClaudeCode\managed-settings.json` on Windows.

```json
{
  "forceLoginMethod": "gateway",
  "forceLoginGatewayUrl": "https://litellm.internal.example.com/claude_code_gateway"
}
```

The URL is the `issuer` from the discovery doc with the `/claude_code_gateway` path. If your developer machines route HTTPS through a corporate proxy then you'll need to add the LiteLLM host to `NO_PROXY` so the CLI can hit it directly. If your internal network is comprised of public IPv4 space that you own then you'll want to list those blocks in the `gatewayInternalNetworks` managed setting (Claude Code v2.1.268 and later). Both of those are in Anthropic's [gateway prerequisites](https://code.claude.com/docs/en/claude-apps-gateway#prerequisites)

With the file in place, run `claude` (or `/login` if you're in a running session). The gateway screen will then show the URL from the managed settings.

<Image img={require('../../img/claude_code_gateway/gateway_detected.png')} style={{ width: '800px', height: 'auto' }} />

On the first connection Claude Code asks the developer to trust the gateway (as a trusted gateway can then push settings to the machine). This is requested once per gateway host.

<Image img={require('../../img/claude_code_gateway/trust_gateway.png')} style={{ width: '800px', height: 'auto' }} />

Claude Code then shows the verification code and opens the browser on the proxy's sign in. If the browser doesn't open then the dev just visits the URL that's shown.

<Image img={require('../../img/claude_code_gateway/device_code.png')} style={{ width: '800px', height: 'auto' }} />

The browser goes via your identity provider (or the Admin UI login form on a proxy where you don't have one <SinceVersion v="1.114.0" /> (a browser that's already signed in just proceeds to the next page without any prompt)), and then it asks for the code from the terminal.

<Image img={require('../../img/claude_code_gateway/browser_verification_code.png')} style={{ width: '800px', height: 'auto' }} />

On the same page a developer on more than one team will pick the team for the session <SinceVersion v="1.109.0" />. The **Attribute requests to team** dropdown starts on **Choose a team** and the page won't submit until the developer has picked one. Each option will show the team alias (or the team id if there is no alias) and will also show the team id in brackets if two of the developer's teams have the same name. The session token is issued for the team that is picked so the session will get that team's models and budget, spend will go to that team and every renewal will keep it. A developer on one team will see "Requests are attributed to team" with that team's name rather than the dropdown and a developer on no team will see neither and will get a session with no team.

<Image img={require('../../img/claude_code_gateway/browser_team_choice.png')} style={{ width: '800px', height: 'auto' }} />

The proxy checks the pick against the teams that it read for the developer at sign in (once on page submission and once when Claude Code picks up the token). A pick of a team that isn't one of them (i.e. one that's not in the dropdown) results in `400 {"detail":"Choose one of the teams you belong to"}`. A pick of a team that is no longer one of them as a result of the developer having been removed from that team and then signing in again on the same link results in `400 invalid_grant` with "The team picked at sign-in is no longer one of your teams; sign in again" from the token endpoint and the developer then runs `/login`.

Earlier versions show no dropdown and just issue the session to whichever of the developer's teams the proxy reads first (which may not necessarily be the first one on their user record). During a rolling upgrade, if a replica which is still on an earlier release either starts the sign in or serves its page or **Continue**, then that same team will be assigned whatever the developer picked. An earlier release replica which only responds to Claude Code's token poll will retain the team that was picked. A session will retain its team when it renews so a session which initially signed in on an earlier release will stay on that team after the upgrade. Claude Code doesn't indicate which team a session has so a developer with multiple teams who have signed in prior to or during the upgrade will need to run `/login` again once every replica is on 1.109.0 or later.

After Continue, the browser confirms the login and the terminal picks it up on its next poll

<Image img={require('../../img/claude_code_gateway/browser_login_complete.png')} style={{ width: '800px', height: 'auto' }} />

<Image img={require('../../img/claude_code_gateway/connected.png')} style={{ width: '800px', height: 'auto' }} />

From here Claude Code just carries on with its normal first run prompts (the security notes and workspace trust) and then hits the prompt with **Cloud gateway** next to the model. The requests go to `POST /claude_code_gateway/v1/messages` on the proxy via the developer's token and each one is logged on the proxy, with its spend, under that developer's user and team.

<Image img={require('../../img/claude_code_gateway/signed_in_session.png')} style={{ width: '800px', height: 'auto' }} />

### Session lifetime and sign-out

Claude Code stores the session token alongside the refresh token. 5 minutes before the session token expires (the default is 24 hours) it posts the refresh token to the token endpoint and stores the new session token and refresh token it receives back. This way a developer who is using Claude Code continuously is not sent back to the browser. Each refresh token is single use and lasts for 14 days. Each renewal results in a new refresh token being issued so a session will end after 14 days without a renewal and Claude Code will ask for `/login` when the session token it holds expires. Two Claude Code terminals on the same machine will share the stored credentials but will each renew independently. The second terminal to renew will present the refresh token that the first one has already rotated (one or more `400`s on `/claude_code_gateway/oauth/token` in the proxy's access log) and will be refused, it will then continue on with the credential that the first terminal saved.

Every renewal re-reads the developer's user record and team membership in LiteLLM. If you deactivate or delete the user in LiteLLM, or remove them from the team that the session was issued for, then the next renewal will be refused with `400 invalid_grant`. Claude Code will then ask for `/login` once the current session token has expired (within `LITELLM_CLI_JWT_EXPIRATION_HOURS`). A deleted user's requests to `/claude_code_gateway/v1/messages` will be answered with `401` immediately, before that session token expires. De-provisioning a developer at the identity provider alone will not end a session in progress as the renewal checks the user and team state in LiteLLM rather than in the identity provider. The session will therefore continue to renew until 14 days have passed without a renewal. You must also deactivate the user in LiteLLM to end the session sooner.

`/logout` posts the session token and the refresh token to `POST /claude_code_gateway/oauth/revoke`, the `revocation_endpoint` from the discovery document and then removes the stored credential. Revoking the refresh token terminates that sign-in as all refresh tokens that have been rotated from it (whichever party currently holds one) will be refused from that point onwards. The session token itself is self-contained and is not revoked, it simply remains valid until it expires.

Renewal and revocation work <SinceVersion v="1.106.0" /> (first in `v1.106.0-rc.1`). Earlier releases issue no refresh token and respond to every refresh with `401` so in those cases Claude Code is asking for `/login` again at every expiry. During a rolling upgrade a renewal served by a replica which is still on the previous release will do the same for that developer once.

## 4. Push managed settings from the proxy

Use `general_settings.claude_code_gateway_managed_settings` to serve one organization-wide [Claude Code managed settings](https://code.claude.com/docs/en/managed-settings) document. It can contain permissions, hooks, environment variables and other Claude Code settings. Claude Code fetches the document at startup and every hour. Locked settings take precedence over local overrides. This example sets the default permission mode and the telemetry destination in YAML.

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

Some settings will require developer approval the first time they're applied. A telemetry destination is one of those settings. Claude Code will show you where the telemetry is going and will only apply the block once the developer has approved it. Just let your developers know they can expect to see that screen.

<Image img={require('../../img/claude_code_gateway/managed_settings_approval.png')} style={{ width: '800px', height: 'auto' }} />

### Store the organization-wide document in PostgreSQL

On a proxy connected to PostgreSQL, enable `general_settings.store_model_in_db` and leave `claude_code_gateway_managed_settings` out of YAML so the database owns that field. Without `store_model_in_db`, the proxy ignores the stored document at startup and only the worker that served the write sees it. A proxy admin can then replace the whole document through the config API. Swagger does not list this endpoint in v1.113.5 and earlier. This example uses `$PROXY_BASE_URL` for the origin of the proxy and `$LITELLM_MASTER_KEY` for the admin credential. See [file and database ownership](../proxy/configs.md#configyaml-vs-database-settings).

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

Read `GET /claude_code_gateway/managed/settings` with a gateway session token to verify that `settings.permissions.defaultMode` is `plan`. All teams receive this document. Other workers and pods load it on their next config reload, which runs every 30 seconds by default (`general_settings.proxy_config_reload_interval_seconds`).

### Set the default model

On gateway sessions Claude Code chooses the model behind **Default** and the `opus` alias by itself, and it can be an older Opus than the one Claude Code uses with the Anthropic API. Claude Code 2.1.341, for example, sends `claude-opus-4-7` on gateway sessions. To choose the model yourself, set `ANTHROPIC_DEFAULT_OPUS_MODEL` in the managed `env` block to a model name the proxy resolves

```yaml
general_settings:
  enable_claude_code_gateway: true
  claude_code_gateway_managed_settings:
    env:
      ANTHROPIC_DEFAULT_OPUS_MODEL: {{anthropic_large}}
```

Claude Code applies it the next time a developer signs in or starts a session, and `/model` then shows Default and Opus as that model. Claude Code's [model configuration](https://code.claude.com/docs/en/model-config) page lists the matching variables for the other aliases

## 5. Telemetry

In sessions signed in via `/login`, Claude Code sends its OpenTelemetry exports (OTLP over HTTP; gRPC is not supported on gateway sessions) to the gateway rather than to a locally configured `OTEL_EXPORTER_OTLP_ENDPOINT`, unless a managed setting specifies another collector. The `env` block above turns the exporters on and points them at the proxy which serves `POST /claude_code_gateway/v1/metrics`, `/v1/logs` and `/v1/traces`, all authenticated with the same token and which responds with `200`. Currently the proxy receives these exports and just drops them. Per-request usage, spend and logs are all coming from the proxy's own logging on `/claude_code_gateway/v1/messages` rather than from the OTLP stream. If you're already collecting Claude Code telemetry then set `OTEL_EXPORTER_OTLP_ENDPOINT` in the managed settings to point at your collector instead.

## Deployment topologies

**Claude Code to LiteLLM.** The setup on this page is: the developer signs in via LiteLLM, LiteLLM holds the provider credentials and the [model access](../proxy/virtual_keys), [budgets](../proxy/budgets), [rate limits](../proxy/rate_limits) and [logging](../proxy/logging) proxy settings apply per user and per team. This is the setup to select if LiteLLM is already your gateway for other clients.

**Claude Code to LiteLLM behind a load balancer.** Again the same with a number of replicas: `PROXY_BASE_URL` names the balancer so the discovery document and the browser URL both point the developer at an address they can reach. TLS terminates at the balancer on a private hostname and Redis is configured such that the device flow can complete on any replica. Sticky sessions are not required.

**Claude Code to the Claude apps gateway to LiteLLM.** Anthropic provide no hosted gateway. The [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway) is software that you run yourself. If you're already running it (either for your IdP group policies or because Claude Desktop connects via it) then you can have it front LiteLLM as an `anthropic` upstream with the `base_url` being the proxy and the `api_key` being a LiteLLM virtual key. Set `forward_user_identity: true` on that upstream and the Claude apps gateway will add `x-litellm-end-user-id` (the developer's email) to every request it forwards. LiteLLM will read that header as [legacy end-user ID](../proxy/legacy_end_users.md) with no further configuration required, so spend is tracked per developer even though the proxy sees a single key. A `429` from LiteLLM on such a request will be returned to the developer as-is rather than failing over to another upstream (Claude apps gateway v2.1.267 or later), so per customer budgets and rate limits will be honoured. In this topology the sign in and managed settings are the Claude apps gateway's and `enable_claude_code_gateway` is off on LiteLLM.

```yaml
upstreams:
  - provider: anthropic
    base_url: https://litellm.internal.example.com
    auth:
      api_key: ${LITELLM_VIRTUAL_KEY}
    forward_user_identity: true
```

## Known limits

Revocation only covers the refresh token. The session token is self-contained so the session token that a developer had at `/logout` will continue to work until it expires within `LITELLM_CLI_JWT_EXPIRATION_HOURS`.

A replayed refresh token is refused on its own and ends nothing else. A copy of a refresh token that renews prior to the real one will keep its chain alive. The real Claude Code will drop its refresh token on that refusal and that leaves `/logout` with nothing to revoke. Deactivating or deleting the user in LiteLLM or removing them from the team is what kills that chain.

The refresh token is signed with the MCP gateway's session signing keys (derived from `master_key` unless `general_settings.mcp_session_token_signing` is set). On a proxy where that block can't be loaded sign-in will still work but will return no refresh token and the proxy will log the fault - the dev is then back to signing in at every expiry until that's sorted.

A session remains with the team it was issued to and each renewal continues with that same team. If a developer wants to use models from another team they simply run `/login` again and select the required team on the sign in page <SinceVersion v="1.109.0" />. Earlier versions of the product have no mechanism to select a different team in Claude Code and `lite login` provides a team picker if you need a token for a different team.

`HEAD /claude_code_gateway/api/hello` is not served and answers `404`, and sign-in, managed settings, and inference do not depend on it. `GET /claude_code_gateway/v1/models` is served <SinceVersion v="1.109.0" />, and earlier releases answer `404` there. Model discovery through `/v1/models` is off in Claude Code unless `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1` is set, and without it the `/model` picker shows Claude Code's built-in list, which is why the proxy config keeps the `anthropic/*` wildcard. The team's model list still decides which of those models a developer may use

Claude Code disables server side WebSearch on gateway sessions and uses the 5 minute prompt cache TTL rather than the 1 hour one as it can't see which upstream the gateway is routing to. That's a Claude Code thing for any gateway (LiteLLM included).

## Related docs

- [CLI SSO Authentication](../proxy/cli_sso): the device flow the gateway reuses, token lifetime, the PKCE sign-in whose refresh token family and revocation this gateway reuses, and the native client contract
- [SSO for Admin UI](../proxy/admin_ui_sso): configuring Google, Microsoft, Okta, or generic OIDC on the proxy
- [Claude Code with Okta SSO (JWT Auth)](./claude_code_okta_sso): the `apiKeyHelper` alternative, where Claude Code sends the IdP token itself
- [Claude Code Quickstart](./claude_responses_api): basic Claude Code with LiteLLM setup using an API key
