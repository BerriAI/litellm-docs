# CLI sign-in

Sign in from the `lite` CLI to get a credential for the LiteLLM Gateway. The CLI will open a browser and go through the gateway's configured sign in flow (which can be your identity provider or a username and password).


## Demo

<iframe width="840" height="500" src="https://www.loom.com/embed/87c5d243cde642ff942783024ff037e3" frameBorder="0" allowFullScreen></iframe>

## Usage 

### Configuration

#### Token expiration {#jwt-token-expiration}

By default CLI auth tokens expire after **24 hours**. You can customize this expiry time by setting the `LITELLM_CLI_JWT_EXPIRATION_HOURS` env var when you start your LiteLLM Proxy:

```bash
# Set CLI tokens to expire after 48 hours
export LITELLM_CLI_JWT_EXPIRATION_HOURS=48
litellm --config config.yaml
```

Or in a single command:

```bash
LITELLM_CLI_JWT_EXPIRATION_HOURS=48 litellm --config config.yaml
```

**Examples:**
- `LITELLM_CLI_JWT_EXPIRATION_HOURS=12` - Tokens expire after 12 hours
- `LITELLM_CLI_JWT_EXPIRATION_HOURS=168` - Tokens expire after 7 days (168 hours)
- `LITELLM_CLI_JWT_EXPIRATION_HOURS=720` - Tokens expire after 30 days (720 hours)

:::note[Experimental UI Session]
When `EXPERIMENTAL_UI_LOGIN` is enabled the **browser UI login** session uses a fixed 10 minute expiry (not configurable). `LITELLM_UI_SESSION_DURATION` is only applicable to non-experimental flows.
:::

:::tip
You can check your current token's age and expiration status using:
```bash
lite whoami
```
:::

#### Pre-fill the verification code

By default the browser page that comes up at the end of `lite login` will prompt you to type in the verification code that was printed on the terminal. To have `lite login` open that page with the code already in (so you just confirm it and click Continue) set on the proxy:

```yaml
general_settings:
  allow_cli_sso_verification_uri_complete: true
```

The flag is off by default as typing the code in by hand is what links the browser page to the terminal that launched the login. With the flag on, as ever you still need to check that the pre-filled code matches the code that was output by the terminal prior to you confirming it. The older `lite` versions will open the page without the code either way so do upgrade the CLI as well.

If that browser is already signed in to your SSO provider and you'd rather just skip the code entirely, run `lite login --pkce` instead (one Approve and the terminal prints `Login successful!`). See [Browser sign-in with PKCE](#browser-sign-in-with-pkce)

#### Attribution metadata (OIDC claims)

Map the allowlisted OIDC claims into the LiteLLM user's `metadata` and return them to the CLI as `attribution_metadata` in `/sso/cli/poll`. This is the way to get stable attribution fields (e.g. employment type, cost center) without having to parse the large group lists in the client.

Set on the **proxy** before startup:

```bash
export CLI_SSO_CLAIM_MAP="employment_type->acme_employment_type,org_info.department->department"
export GENERIC_USER_EXTRA_ATTRIBUTES="employment_type,org_info.department"
```

`CLI_SSO_CLAIM_MAP` and `LITELLM_CLI_SSO_CLAIM_MAP` are equivalent. Format: comma separated `source_claim->metadata_key` pairs. The optional `metadata.` prefix on the destination is removed; the values are stored in the user's `metadata` JSON column.

| Part | Meaning |
|------|---------|
| `source_claim` | OIDC claim path (dot notation), including fields from `GENERIC_USER_EXTRA_ATTRIBUTES` |
| `metadata_key` | Key under LiteLLM user `metadata` (supports nested keys via dots) |

Only non-secret scalar values (`string`, `int`, `float`, `bool`) are persisted and returned. Lists, objects and destination keys with fragments such as `token` or `secret` are dropped.

Example poll response (after SSO completes):

```json
{
  "status": "ready",
  "key": "eyJ...",
  "user_id": "user@company.com",
  "attribution_metadata": {
    "acme_employment_type": "full_time",
    "department": "Engineering"
  }
}
```

**Local testing without a real IdP:** run `python scripts/mock_oidc_server_for_cli_sso.py` from the LiteLLM repo, point the Generic SSO env vars at `http://127.0.0.1:8765` and then run `python scripts/test_cli_sso_claims_e2e.py`.

### Steps

1. **Install the CLI**

   The `lite` client is a thin laptop install - it just points at a LiteLLM proxy and runs your coding agents through it with none of the proxy server runtime included. The one line installer just requires `curl` - it will bootstrap [uv](https://github.com/astral-sh/uv) if it's not present and let uv provision you a compatible Python.

   ```shell
   curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/install-cli.sh | sh
   ```

   Already have uv and prefer to drive it yourself? Install the package directly:

   ```shell
   uv tool install 'litellm[cli]'
   ```

   Any of these gives you the `lite` command. A proxy server installed from `litellm[proxy]` will also have it, though that extra bit (the proxy) omits `keyring` so its credential ends up in a file rather than your OS keychain. Start off by just typing it into your terminal:

   ```shell
   lite
   ```

2. **Set up environment variables**

   On your local machine, set the proxy URL:

   ```bash
   export LITELLM_PROXY_URL=http://localhost:4000
   ```

   *(Replace with your actual proxy URL)*

3. **Login**

   ```shell
   lite login
   ```

   This will open a browser window to authenticate. If you've connected your LiteLLM Proxy to your SSO provider you should be able to log in using your SSO credentials. A proxy with a custom UI SSO handler will sign you in via that handler, and on a proxy with neither you sign in with your username and password on the Admin UI login form. Either way the browser will redirect back to the code page <SinceVersion v="1.114.0" />. You can then use the CLI to make requests to the LiteLLM Gateway.

   The browser page is going to ask for the verification code that the terminal printed. To skip entering it you can either have the proxy [pre-fill the verification code](#pre-fill-the-verification-code) or (if the browser already has your SSO session) use [`lite login --pkce`](#browser-sign-in-with-pkce) which requires no code at all.

   The credential gets stored in your OS keychain and `lite login` will tell you where it's stored. On a machine with no keychain it defaults to `~/.litellm/token.json` with owner only permissions. See [the `lite login` credential](./management_cli.md#the-lite-login-credential) for the details and for how to turn keychain storage off.

4. **Make a test request to view models**

   ```shell
   lite models list
   ```

   This will list all the models you have access to.

## Browser sign-in with PKCE

`lite login --pkce` signs you in via your system browser using OAuth 2.0 authorization code and PKCE (S256). The CLI is a public client: it registers with the proxy, listens on a loopback port (assigned by the OS), and never has a client secret. The proxy sign-in page and your SSO provider do the authentication and the CLI only ever sees the resulting credential.

```shell
export LITELLM_PROXY_URL=https://litellm.example.com
lite login --pkce
```

```text
Opening browser to: https://litellm.example.com/authorize?response_type=code&client_id=llm_dcrc_...&redirect_uri=http%3A%2F%2F127.0.0.1%3A57485%2Fcallback&state=...&code_challenge=...&code_challenge_method=S256&resource=https%3A%2F%2Flitellm.example.com
Approve the sign-in in your browser. Waiting...

Login successful!
JWT Token: R46gzIdke6PgQZUiGctb...
Credential stored in your OS keychain.
You can now use the CLI without specifying --api-key
```

In the browser you'll first see the proxy sign in page (if you have no session, i.e. SSO if the proxy is connected to your identity provider, otherwise username and password). After you've signed in the browser comes back to a consent page. That page will name the CLI's loopback address (e.g. `http://127.0.0.1:57485`), will show you who you're signed in as and will let you pick the team that the requests are attributed to. If you're a member of a team you'll have to pick one (same as with `lite login`). Click Approve. The browser will then display "Signed in to LiteLLM. You can close this window and return to the terminal." and the terminal will print `Login successful!`.

The classic `lite login` flow and virtual API keys continue to work exactly as they did. `--pkce` requires a proxy to serve `/.well-known/litellm-cli-auth`. On an older proxy the command will just stop with a message to that effect.

### Choose the team up front

If you belong to more than one team, name the team when you sign in so you don't pick it every time. `--team` takes a team id or a team alias, and the `LITELLM_PROXY_TEAM` environment variable sets the same value from your shell profile. `LITELLM_PROXY_LOGIN_PKCE=true` makes a plain `lite login` use the browser PKCE flow

```shell
export LITELLM_PROXY_TEAM=my-team-alias
export LITELLM_PROXY_LOGIN_PKCE=true
lite login
```

With `--pkce`, the consent page opens with that team already selected, and you still click Approve. In the classic flow, the terminal skips the team prompt and prints the team the key was issued for. An exact team id wins, and an alias counts only when exactly one of your teams has it. When the value names none of your teams, you pick the team the usual way. The proxy still checks that you belong to the team you approve

`--team` beats `LITELLM_PROXY_TEAM`, and `--pkce` or `--no-pkce` beats `LITELLM_PROXY_LOGIN_PKCE`, which beats `lite config set pkce`. `lite up` and `lite claude` read both variables too when they have to sign you in, and there a set `LITELLM_PROXY_LOGIN_PKCE` also beats the flow your previous login used

### The stored credential

The key and the refresh token both get into your OS keychain (same place that `lite login` puts the key) and the remainder of the record goes to `~/.litellm/token.json` (mode `0600`). Next to the `base_url`, `user_id` and `user_role` fields that `lite login` writes, there's a `--pkce` record which also contains `expires_at`, `client_id`, `token_endpoint`, `revocation_endpoint`, `resource` and `team_id`, none of which in themselves will give you a key. On a machine with no usable keychain the key and the refresh token fall back into that same file and `lite login` will indicate that. Treat `~/.litellm/token.json` as sensitive whenever it does as anyone who can read it can use it to exchange the refresh token for a working key. A `--pkce` login with an earlier `lite` will leave its refresh token in the file until the next `lite` command comes along and reads it and moves it into the keychain.

The key expires at `LITELLM_CLI_JWT_EXPIRATION_HOURS` (24 hours by default, see [Token expiration](#jwt-token-expiration)). You don't need to log in again when it does as the next `lite` command which requires the key will simply renew it using the refresh token and store the new key/refresh token pair. Each renewal will rotate the refresh token and a refresh token that has already been used will be rejected.

### Use the credential from other tools

`lite auth print-token` just prints the current key to stdout (diagnostics go to stderr). It will refresh the key first when it's about to expire so a tool which calls it will always get a key that works.

Claude Code can run it as its [`apiKeyHelper`](https://code.claude.com/docs/en/settings), `lite login --pkce --config-claude` sets up <SinceVersion v="1.111.0" /> in `~/.claude/settings.json` and leaves all your other settings alone. It points `env.ANTHROPIC_BASE_URL` at the proxy, writes an `apiKeyHelper` that runs `lite auth print-token` by its absolute path and sets `env.ANTHROPIC_AUTH_TOKEN` to an empty string (which Claude Code interprets as unset) so a token exported in your shell doesn't get to take the helper's place:

```json title="~/.claude/settings.json"
{
  "env": {
    "ANTHROPIC_BASE_URL": "https://litellm.example.com",
    "ANTHROPIC_AUTH_TOKEN": ""
  },
  "apiKeyHelper": "/absolute/path/to/lite --base-url https://litellm.example.com auth print-token"
}
```

Claude Code runs the helper when it starts and again every 5 minutes so its key gets renewed with the login and you only re-authenticate after the refresh token has been sitting idle for 14 days. Each run is a full `lite` start (takes a few seconds) which reads the login from your OS keychain. So whilst your keychain is locked the helper will fail and Claude Code will just keep saying that until you unlock the keychain. The status line can't run the helper so in this mode it will just show the model and not the session cost bars. The token store holds one login at a time so if you do an `lite login` to another proxy the helper will fail until you do an `lite --base-url https://litellm.example.com login --pkce` again. If `lite` can't be found or the login can't be saved the command will write the key itself as `env.ANTHROPIC_AUTH_TOKEN` and tell you why and you then re-run it once the key has expired. All the earlier `lite` releases always wrote the key that way.

For OpenCode or any other OpenAI compatible client, point the client at `<proxy>/v1` and pass the key through an environment variable:

```shell
LITELLM_PROXY_KEY=$(lite auth print-token) opencode
```

```json title="opencode.json"
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "litellm": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "LiteLLM proxy",
      "options": {
        "baseURL": "https://litellm.example.com/v1",
        "apiKey": "{env:LITELLM_PROXY_KEY}"
      },
      "models": {
        "{{openai_small}}": { "name": "{{openai_small}}" }
      }
    }
  },
  "model": "litellm/{{openai_small}}"
}
```

Requests made with the key are attributed to your user and the team you selected so they appear under your name in the logs and will draw down your user and team budgets.

### Log out

```shell
lite logout
```

`lite logout` sends the refresh token to the proxy's `POST /revoke` endpoint and then clears both stores (the keychain entry and `~/.litellm/token.json`). The refresh token is then dead. The key itself is not revocable, it just expires on its own within `LITELLM_CLI_JWT_EXPIRATION_HOURS`.

Signing in again (with `lite login --pkce` or the old `lite login`) has the same effect on the record it replaces. The new credential is saved first, the previous login's refresh token is then revoked so an older `token.json` can't be renewed once you've signed in again. If the proxy can't be reached to carry out that revocation the login still succeeds and will say so.

### End a user's session as an admin

A `lite login` key has no row in the virtual keys table so blocking or deleting the user's virtual keys will leave it working. Its spend will show under the key alias `cli-session-<user_id>` (which is a label rather than a key you can block). Every request made using the key will re-read the user and their team membership on the proxy <SinceVersion v="1.103.0" /> instead. If the user is removed from the team that the key is attributed to (`POST /team/member_delete`, which also deletes the virtual keys they own on that team) then their next request will be refused with a `403`. If the user is deleted (`POST /user/delete`, which also deletes their virtual keys and team memberships) or an internal user is deactivated via [SCIM](../tutorials/scim_litellm) (`active: false`) then their next request will be refused with a `401`. The Admin UI's team member removal and user deletion call these same routes. Renewing with the refresh token will also fail with a `400 invalid_grant`. In earlier versions only the renewal would be refused after a team removal or user deletion so the key would continue to work until `LITELLM_CLI_JWT_EXPIRATION_HOURS` expired.

The worker that is actually handling your change applies it immediately. The other workers and replicas will only drop their cached copy of the user when the proxy has Redis for coordination (`general_settings.coordination_redis`, a Redis `litellm_settings.cache` or the `REDIS_*` environment variables as per [Several workers or replicas](#several-workers-or-replicas)). Redis in `router_settings` alone won't do it and without that they will continue to accept the key for up to `general_settings.user_api_key_cache_ttl` (60 seconds by default).

Removing the user from the team just ends that key and that user's association with the team, but they still have access. They can sign in again and get a key with no team which will just use the models on their own user record. On a Claude Code gateway with `auto_enroll: true` their next gateway sign-in will add them back to the team. To cut a dev off you need to delete the user or (for an internal user) deactivate them. Just deactivating the user in your IdP won't end the session as the proxy will check its own user row. That only works if you're using SCIM or [LDAP sync](./ldap_sync) to deactivate them in LiteLLM.

None of those actions actually revoke the login. If you simply undo the change whilst the key is still valid (or indeed within the 14 day window from when the refresh token was issued at sign in or the last renewal) then the key will work again and keep renewing, though virtual keys a team removal deleted stay deleted. The same applies if a scheduled group sync or a gateway auto-enrolment brings the user back into the team. To permanently end a login you have to keep the user removed, deleted or deactivated until then. Only the holder can revoke the refresh token (via `lite logout` or by logging in again).

When a renewal is refused `lite auth print-token` and all the other `lite` commands will simply output the reason the proxy gave on stderr and once the key has run out they'll tell you to run `lite login --pkce` again.

### Several workers or replicas

Refresh token single use, replay detection and `POST /revoke` are all enforced via the proxy's Redis cache (if one is in place) either via `litellm_settings.cache` with Redis `cache_params` or `general_settings.coordination_redis` and they fail closed if Redis is unreachable. A refresh or `POST /revoke` that arrives at that point will answer `503 temporarily_unavailable`, the CLI will just keep the key it already has and try again on its next command. `lite logout` will keep your login record, exit 1 and ask you to run it again shortly so the refresh token is still revoked. Without Redis each worker maintains its own record so on a proxy with more than one worker or replica a revoked or already used refresh token can still be accepted by a worker that never saw it. Run a single worker or configure Redis.

## Native client contract

A CLI written in any language can run the same sign-in from one discovery document (no need to read the LiteLLM source). The most common example is a Go launcher which signs the user in and then launches OpenCode with the key. The contract is versioned (check `contract_version` before you trust anything else in the document). Adding fields doesn't bump the version; only a field that changes in meaning or is removed will do that.

### Discovery document

```shell
curl https://litellm.example.com/.well-known/litellm-cli-auth
```

```json
{
  "contract_version": 1,
  "issuer": "https://litellm.example.com",
  "authorization_endpoint": "https://litellm.example.com/authorize",
  "token_endpoint": "https://litellm.example.com/token",
  "registration_endpoint": "https://litellm.example.com/register",
  "revocation_endpoint": "https://litellm.example.com/revoke",
  "resource": "https://litellm.example.com",
  "response_types_supported": ["code"],
  "grant_types_supported": ["authorization_code", "refresh_token"],
  "code_challenge_methods_supported": ["S256"],
  "token_endpoint_auth_methods_supported": ["none"],
  "revocation_endpoint_auth_methods_supported": ["none"]
}
```

`resource` is the proxy origin. Send that as the RFC 8707 `resource` parameter on your authorise and token requests. That's the parameter that tells the system to give you a proxy API credential rather than an MCP session. If you don't include it then the same authorize request will take the MCP connect path and the token that's minted will be rejected on `/v1/*`.

The URLs are constructed from the base URL of the request. In the case of a request going through a load balancer or reverse proxy, you set `PROXY_BASE_URL` on the proxy to be the public origin so that `issuer`, the endpoints and `resource` all refer to the address that your user actually ends up at. `lite login --pkce` will check this in the same way that [RFC 8414 section 3.3](https://www.rfc-editor.org/rfc/rfc8414#section-3.3) does: it will stop with a message indicating which issuer to pass as `--base-url` if `issuer` differs from the `--base-url` that the user typed. So `issuer` and `--base-url` must be the same.

### Steps

1. Get the discovery document above and verify that `contract_version` is `1` and that `code_challenge_methods_supported` contains `S256`. Prior to posting to any of the endpoints, also verify that `issuer` matches the address you retrieved the document from (same scheme, host, port and path, case insensitive and ignoring a trailing slash) and that all of the endpoints and `resource` are on that same origin. Post to the registration, token and revocation endpoints without following redirects (otherwise a `307` or `308` would replay the code and verifier or the refresh token to wherever `Location` points).

2. Register a public client. Start a listener on `127.0.0.1` on a port that the OS assigns and register that address as the redirect URI. Keep the returned `client_id`; there is no secret.

   ```shell
   curl -X POST https://litellm.example.com/register \
     -H 'content-type: application/json' \
     -d '{
       "client_name": "my-cli",
       "redirect_uris": ["http://127.0.0.1:53187/callback"],
       "token_endpoint_auth_method": "none",
       "grant_types": ["authorization_code", "refresh_token"],
       "response_types": ["code"]
     }'
   ```

   ```json
   {
     "client_id": "llm_dcrc_lq411b6QkPmfxjW...",
     "token_endpoint_auth_method": "none",
     "redirect_uris": ["http://127.0.0.1:53187/callback"]
   }
   ```

3. Generate a PKCE code verifier (43 to 128 characters), its S256 code challenge and a random `state`. Open the system browser on the authorisation endpoint.

   ```text
   https://litellm.example.com/authorize
     ?response_type=code
     &client_id=llm_dcrc_lq411b6QkPmfxjW...
     &redirect_uri=http://127.0.0.1:53187/callback
     &state=<random>
     &code_challenge=<S256 challenge>
     &code_challenge_method=S256
     &resource=https://litellm.example.com
   ```

   No proxy session: browser is taken to the sign in page and then returned to this URL. With a session the consent page comes up straight away. User selects a team and clicks Approve.

4. Get the code on the loopback listener. The browser ends up on `http://127.0.0.1:53187/callback?code=<code>&state=<state>`. Make sure that `state` matches the one you sent prior to using the code. If the user had clicked Deny then the callback will contain `error` and `error_description` rather than `code`.

5. Exchange the code for the credential. The request is form encoded and there is no client secret. `code_verifier` proves that the client is the one that initiated the flow.

   ```shell
   curl -X POST https://litellm.example.com/token \
     -d grant_type=authorization_code \
     -d code=<code> \
     -d redirect_uri=http://127.0.0.1:53187/callback \
     -d client_id=llm_dcrc_lq411b6QkPmfxjW... \
     -d code_verifier=<verifier> \
     -d resource=https://litellm.example.com
   ```

   ```json
   {
     "access_token": "LneZuxEFqvemEwK6lRzgg6BN...",
     "token_type": "Bearer",
     "expires_in": 86400,
     "refresh_token": "llm_srefresh_eyJhbGciOiJ...",
     "user_id": "user@example.com",
     "team_id": "a0a759e9-6234-4c75-bbad-b535f6c9e80e"
   }
   ```

   The authorization code is single-use. Sending it again returns `400` with `{"error": "invalid_grant", "error_description": "the authorization code was already used"}`

6. Use `access_token` as the Bearer token on the proxy's LLM routes (`/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/v1/models` and all the rest). Spend is attributed to the user and the team as per the token response.

   ```shell
   curl https://litellm.example.com/v1/chat/completions \
     -H "Authorization: Bearer LneZuxEFqvemEwK6lRzgg6BN..." \
     -H 'content-type: application/json' \
     -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "Say hi in three words."}]}'
   ```

7. Renew the credential before `expires_in` expires. The response is of the same form as in step 5 and contains a new refresh token. The old refresh token will be rejected with `400 invalid_grant` if it is used again, so store the new pair before you go and use the new access token.

   ```shell
   curl -X POST https://litellm.example.com/token \
     -d grant_type=refresh_token \
     -d refresh_token=llm_srefresh_eyJhbGciOiJ... \
     -d client_id=llm_dcrc_lq411b6QkPmfxjW... \
     -d resource=https://litellm.example.com
   ```

8. Revoke the refresh token on logout ([RFC 7009](https://www.rfc-editor.org/rfc/rfc7009)) and revoke the refresh token of any credential you replace when the user signs in again. Only refresh tokens can be revoked (access tokens expire on their own). The endpoint will return `200` with `{}` even for a token it no longer recognises so it's safe to call it more than once.

   ```shell
   curl -X POST https://litellm.example.com/revoke \
     -d token=llm_srefresh_eyJhbGciOiJ... \
     -d client_id=llm_dcrc_lq411b6QkPmfxjW...
   ```

### Redeem an identity assertion (RFC 7523)

An agent that already has an ID-JAG (Identity Assertion Authorization Grant, the cross app access profile) from your IdP can trade that for the same proxy credential without a browser by simply posting it to `PROXY_BASE_URL/token` with the `jwt-bearer` grant. Setup at the IdP, the LiteLLM config, the request and response and troubleshooting are all on [LiteLLM as resource app](./id_jag/resource_app.md). The rules below are what the gateway enforces on top of that.

**Metadata.** The gateway's own document at `PROXY_BASE_URL/.well-known/oauth-authorization-server` (issuer being the bare origin, token endpoint `PROXY_BASE_URL/token`) will only list the grant at `grant_types_supported` if the prerequisites on that page are satisfied; the aggregate document at `PROXY_BASE_URL/.well-known/oauth-authorization-server/mcp` will also list it. If exactly one OAuth2 MCP server is configured then the root document is that of the upstream and will not list the grant, in which case you use `/.well-known/oauth-authorization-server/mcp`.

**Audience.** The documented `aud` is the bare origin `PROXY_BASE_URL` (e.g. `https://litellm.example.com`); the gateway will never take that from the request's `Host`. `https://litellm.example.com/mcp` (the MCP resource identifier) is also accepted and as it names the MCP resource the credential it mints is ceilinged to the MCP routes. Either no `scope` or `litellm:mcp` will mint an MCP only credential with `scope` `litellm:mcp` in the response and `litellm:llm` under that audience will be refused with `400 invalid_scope`. Use the bare origin as the audience for LLM routes.

**Scope.** The assertion's `scope` claim is what narrows the credential and the response's `scope` is precisely what is enforced. `litellm:mcp` opens the MCP gateway routes (`/mcp`, its tools and SSE paths, `/token`, `/introspect`) and nothing else. `litellm:llm` opens the LLM API routes (`/chat/completions`, `/v1/messages`, `/responses`, embeddings, the provider pass-through routes, the endpoints added under `pass_through_endpoints` and `GET /auto_router/session`, but not `GET /v1/mcp/server`) and nothing else. Both together open both groups. The restriction is the credential's `allowed_routes` which is enforced in the proxy auth on every route in the same way as a virtual key's is. So a `litellm:mcp` credential gets `403` on `/chat/completions` and a `litellm:llm` one gets `403` on `/mcp`. An assertion with no `scope` claim will mint the full credential exactly as `lite login` does. Any other scope value is refused with `400 invalid_scope` and a description stating the two supported values.

**Client authentication.** HTTP Basic credentials are form encoded prior to base64 as required by RFC 6749 section 2.3.1 so a space in a `client_id` or a secret becomes a `+` or a `%20`.

**Refusals.** Each assertion is redeemed once. Presenting the same `jti` again will return `400 invalid_grant` with the description `the assertion has already been redeemed`. A `client_id` that is not allowlisted or has the wrong secret will return `401 invalid_client`. If there's anything wrong with the assertion itself (signature, `typ`, `iss`, `aud`, `exp`, a `client_id` claim that doesn't match the presenting app, a `cnf` claim as the gateway won't check for proof of possession, or a `sub` the gateway doesn't know) will return `400 invalid_grant` with the generic description `assertion was rejected`; the reason is in the proxy log. There is no refresh token. You redeem a fresh ID-JAG when the credential expires. An ID-JAG is never accepted as a bearer token on `/mcp`.

### Security rules

Native proxy API grants redirect to a loopback address (`127.0.0.1`, `::1` or `localhost`). Hosted HTTPS callbacks require a separate [hosted app grant](#hosted-app-sign-in) and exact operator allowlisting (client registration alone is not sufficient). The authorization code is single use and is bound to the client and the PKCE verifier. `lite` will never follow a redirect from the registration, token or revocation endpoint. A `3xx` will simply terminate the command with a message stating where it was redirected to. So the code and verifier (or refresh token) will only ever reach the origin that the discovery document was checked against. The consent page is served with `Cache-Control: no-store` and `Content-Security-Policy: frame-ancestors 'none'` so it can't be embedded in another page. The server will never pick a team on the user's behalf. The team comes from the consent page. Membership is checked again at every token exchange and refresh. A grant will be refused with `400 invalid_grant` and the description `this user belongs to a team; sign in again and pick the team for this credential` if it is posted without a team and the user still has a live team to pick from.

The device authorization grant, embedded browsers, and the resource owner password credentials grant are not supported


## Hosted app sign-in

A hosted app can make use of the gateway's configured Google, Okta or other SSO provider via the same auth code and S256 PKCE flow. The app is configured with the gateway URL and its exact HTTPS callback is registered on the gateway. You need to use a gateway release whose `/.well-known/litellm-cli-auth` discovery document advertises the required hosted scope.

| Requested scope | Gateway callback setting | Access |
| --- | --- | --- |
| `proxy:read` | `LITELLM_PROXY_API_OAUTH_REDIRECT_URIS` | Model listings and aggregate usage reports within the user's current permissions |
| `proxy:admin` | `LITELLM_PROXY_API_OAUTH_ADMIN_REDIRECT_URIS` | Existing admin ops and model calls (subject to current `proxy_admin` authority and gateway limits) |

For an administrator app, set on the gateway:

```shell
export LITELLM_PROXY_API_OAUTH_ADMIN_REDIRECT_URIS=https://admin.example.com/oauth/callback
```

Both settings will accept comma separated exact HTTPS URIs. Wildcards, query strings and fragments are all rejected. An admin callback can request either scope; a reporting callback cannot request admin scope. Omitting `scope` will request `proxy:read`. Registering a callback will never promote the user or skip their consent.

The discovery doc still has `contract_version: 1` and has added `hosted_app`. `scopes_supported` contains the list of currently enabled hosted scopes, `access_token_ttl` is 300 seconds and `refresh_token_ttl` is 86400 seconds. The client will check those capabilities, validate `issuer` and `resource` against their configured gateway and then use the discovered registration, authorization, token and revocation endpoints. `resource=<gateway origin>` and the selected `scope` are sent as part of the authorization. The hosted tokens will contain `scope`, `user_id`, `access_token`, `refresh_token`, `expires_in` and `refresh_expires_in`.

Hosted grants require a database and shared Redis. The gateway will check the current user, the selected team, callback trust, the applicable model, the budget and the rate limits on use. Custom auth and the exclusive external-auth modes don't result in a hosted grant being issued. An admin who loses the `proxy_admin` role will lose their hosted admin access.

Access tokens expire in 5 minutes. Refresh tokens rotate and cannot extend the consent period beyond 24 hours. Reusing a spent refresh token will result in the revocation of the grant. A successful refresh will preserve the access tokens which are still valid for work that's already in progress. Revoking an access or refresh token at the revocation endpoint discovered will invalidate the entire grant across all gateway workers.

Clients encrypt the refresh tokens at rest, bind them to the gateway and user, serialise the renewal and persist the renewal attempts prior to sending. An uncertain renewal will require a re-sign in rather than just replaying the refresh or an admin operation. A disconnect immediately removes local access and will retry the gateway revocation if the gateway is temporarily unavailable.

Keep the gateway URL, the callback config, the signing config and the shared Redis state when you're upgrading your standard gateway deployment. The app discovers the protocol capabilities from that URL, it doesn't rely on a separate backend image pin.
