# Provisioning identities and issuing keys

A common question that arises in the context of SSO is whether a user that's provisioned through your IdP (via SCIM) automatically ends up with a virtual key and a credential on their laptop, ready to go and call the gateway. LiteLLM has all the pieces to do this, it's just that it's not a single integrated flow. This page is the step by step guide that takes you from nothing to a working setup where a SCIM provisioned user can log in from their device and get their own virtual key. There's a checkpoint after each step so you can see where you are.

If you only need the reference for one feature then that individual feature's page goes into much more detail: [SCIM provisioning](../tutorials/scim_litellm.md), [OIDC JWT auth](./token_auth.md), [JWT to virtual key mapping](./jwt_key_mapping.md) and [CLI authentication](./cli_sso.md).

---

## What you are building

Four layers combine into the end-to-end flow, and each is a distinct feature that does one job:

| Layer | Feature | What it produces | Enterprise? |
|---|---|---|---|
| Identity provisioning | SCIM | `LiteLLM_UserTable` rows and teams, synced from your IdP | Yes |
| Request authentication | JWT auth | A verified caller identity per request, from an IdP token | Yes |
| Authorization + spend | Virtual keys | Model access, budgets, rate limits, spend tracking | No |
| On-device credential + agent launch | CLI login and wrappers (`lite login`, `lite claude` / `lite codex`) | A stored session token, and coding agents launched with the proxy env vars set for you | No |

These do not hand off to each other automatically. SCIM creating a user does not mint a key; JWT auth verifying a token does not by itself create a key; and neither puts anything on the user's device. You get the end-to-end behavior by turning on the right combination and aligning them on a shared identity claim, which is what the steps below do.

The target flow, once configured:

```mermaid
sequenceDiagram
    participant IdP as Identity Provider
    participant SCIM as LiteLLM SCIM
    participant Device as User's Device
    participant Proxy as LiteLLM Gateway
    participant DB as DB

    IdP->>SCIM: Provision Alice (POST /scim/v2/Users)
    SCIM->>DB: Create user row (no key)
    Note over Device: Later, Alice authenticates with the IdP
    Device->>Proxy: POST /v1/chat/completions<br/>Authorization: Bearer <IdP JWT>
    Proxy->>Proxy: Verify JWT, extract identity claim
    Proxy->>DB: No key mapping for this claim yet
    Proxy->>DB: auto_register -> mint virtual key + mapping<br/>bind to the SCIM-provisioned user
    Proxy-->>Device: 200 OK, spend tracked against Alice's key
```

---

## Prerequisites

You need a LiteLLM proxy that's backed by a database (both SCIM and `auto_register` write to it), an enterprise license (both SCIM and JWT auth are enterprise features), your proxy `master_key` and an identity provider that supports OIDC for the JWTs and SCIM 2.0 for provisioning (Okta, Entra ID, OneLogin, Keycloak, Auth0, Google Workspace).

---

## Step 1. Turn on JWT auth

Point the gateway at your IdP's signing keys and tell it which claims carry the user, email, and team. Set `JWT_PUBLIC_KEY_URL` to your IdP's JWKS or OIDC discovery URL, and optionally `JWT_AUDIENCE` and `JWT_ISSUER` to restrict which tokens are accepted:

```bash
export JWT_PUBLIC_KEY_URL="https://your-idp.example.com/.well-known/openid-configuration"
export JWT_AUDIENCE="litellm-proxy"     # optional but recommended
export JWT_ISSUER="https://your-idp.example.com"  # optional but recommended
```

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  enable_jwt_auth: True
  litellm_jwtauth:
    user_id_jwt_field: "sub"        # stable per-user id from your IdP
    user_email_jwt_field: "email"
    team_ids_jwt_field: "groups"    # claim carrying the user's group/team ids
```

**Checkpoint.** Restart the proxy and send a request with a valid IdP JWT as the bearer token. It should authenticate and resolve the caller to a team. If you get a 401, the signature, audience, or issuer check is failing; see [JWT troubleshooting](./jwt_auth_reference.md#troubleshooting).

---

## Step 2. Provision users and teams with SCIM

Create the SCIM token that the IdP will use and then connect provisioning. In the Admin UI go to Settings > Admin Settings > SCIM and create a SCIM token (this is a standard virtual key with its routes locked to `/scim/*`). Copy the tenant URL (`https://<your-proxy>/scim/v2`) and the token. In your IdP's provisioning configuration for the LiteLLM app, paste in that URL and token and then assign the users and groups you'd like to sync. Full walkthrough with screenshots on [SCIM page](../tutorials/scim_litellm.md).

**Checkpoint.** After assignment, confirm the users and teams landed:

```bash
curl 'https://<your-proxy>/scim/v2/Users' \
  -H 'Authorization: Bearer <SCIM_TOKEN>'
```

You should see the provisioned users and the assigned groups should show up as teams in the UI. These users have no virtual key at all; SCIM creates the identity with `auto_create_key=False` and never actually creates a key. That's what Step 3 is for.

---

## Step 3. Turn on virtual key auto-registration

Add two settings to `litellm_jwtauth`: the claim that identifies each client, and the behavior when a client has no key yet.

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  enable_jwt_auth: True
  litellm_jwtauth:
    user_id_jwt_field: "sub"
    user_email_jwt_field: "email"
    team_ids_jwt_field: "groups"
    virtual_key_claim_field: "email"                    # per-client key lookup
    unregistered_jwt_client_behavior: "auto_register"   # mint on first request
```

`unregistered_jwt_client_behavior` accepts `fallback_team_mapping` (the default, fall through to team auth), `reject` (403 when there is no mapping), or `auto_register`. With `auto_register`, the first request carrying a new claim value mints a virtual key and a claim-to-key mapping on the fly, with no admin call. The key is created only after the token clears full policy (signature, RBAC and scope, `custom_validate`, and `user_allowed_email_domain`); it inherits the team, user, and org resolved from the JWT; it is skipped for tokens that resolve to a proxy admin; and it requires the database. See [JWT to virtual key mapping](./jwt_key_mapping.md) for per-client budgets and manual mappings.

**Checkpoint.** Restart the proxy. Nothing is created yet, because the trigger is the first request, not this config change. You verify it in Step 5.

---

## Step 4. Connect a coding agent to the gateway

A dev tool requires the proxy as its base URL and a credential as its bearer token. Rather than have each dev manually export those, the `lite` CLI will wire them for you. Pick the model that's right for you.

**Recommended: launch the agent with the `lite` CLI.** The CLI ships wrapper commands `lite claude`, `lite codex` and `lite opencode` which will log the developer in over SSO if they don't have a credential yet, will verify the key against the proxy, set the environment variables that the agent reads and then hand it off. The developer exports nothing.

```bash
export LITELLM_PROXY_URL=https://your-litellm-proxy:4000
lite claude          # or: lite codex / lite opencode
```

On first run this causes `lite login` (browser sign in) to be triggered, a short-lived session token to be stored in the dev's OS keychain and the agent to be launched. The wrapper then sets the appropriate variables for the agent: Claude Code gets `ANTHROPIC_BASE_URL` (the proxy root) and `ANTHROPIC_AUTH_TOKEN` and has `ANTHROPIC_API_KEY` cleared so the proxy token wins; Codex and OpenCode get `OPENAI_BASE_URL` (the proxy and `/v1`) and `OPENAI_API_KEY` with Codex additionally being pointed at a custom provider as it ignores `OPENAI_BASE_URL`. The agent's own flags are forwarded through the wrapper (e.g. `lite claude --model my-proxy-model`) and of course the model that the agent is requesting must exist on the proxy. This path uses the session token from `lite login` which is tied to the SSO'd (and SCIM provisioned) user so it doesn't go down the Step 3 `auto_register` path. The login flow issues the credential and spend still tracks against that user. To use a long-lived virtual key instead of the SSO session token you can pass `--api-key` or set `LITELLM_PROXY_API_KEY`. See [CLI authentication](./cli_sso.md) for deployment prerequisites.

**Clients that already carry an IdP JWT.** services (or agents already wired to your IdP) will pass the IdP minted JWT directly to the proxy as the bearer token. LiteLLM never stores it. That's the path that results in Step 3's `auto_register` being triggered to create the per-user virtual key on the first request. For an Anthropic style client, just point it at the proxy root and pass the JWT as the auth token:

```bash
export ANTHROPIC_BASE_URL="https://your-litellm-proxy:4000"
export ANTHROPIC_AUTH_TOKEN="<user-sso-jwt-token>"
```

Two clarifications that can be confusing. The `lite login` credential is stored in the OS keychain (i.e. macOS Keychain, Windows Credential Manager or Linux Secret Service) under the service `litellm-cli`. `~/.litellm/token.json` only stores the non-secret metadata (the gateway URL, the user's id, email and role, the auth header name and the sign in timestamp). Access to the keychain requires the `keyring` package which comes with the `cli` extra so you'd install the CLI as `litellm[cli]`. Where there is no keychain available (e.g. on a headless Linux box) or where you set `LITELLM_CLI_DISABLE_KEYRING` to disable keychain storage the credential falls back to that `0600` file and `lite login` will tell you which of the two it used. There is still no git style credential helper integration. The session token that the CLI stores is a LiteLLM issued token scoped to the gateway, it is not the raw IdP JWT and it is not a persisted virtual key that you see in the Keys UI.

---

## Step 5. Trigger and verify auto-registration

This verifies the `auto_register` path from Step 4's second option, where the client sends an IdP JWT directly. If your developers onboard through `lite claude` / `lite codex` instead, there is no mapping to inspect; you confirm success when the agent launches and the user's spend shows up in the dashboard. For the IdP-JWT path, send the first real request as the provisioned user, using their JWT:

```bash
JWT_TOKEN="eyJhbG..."   # a valid IdP token for the SCIM-provisioned user

curl -X POST 'https://your-litellm-proxy:4000/v1/chat/completions' \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"model": "{{anthropic}}", "messages": [{"role": "user", "content": "Hello"}]}'
```

That first request mints the user's virtual key and the claim-to-key mapping. Confirm both:

```bash
# The mapping now exists, keyed on the claim value (the user's email here)
curl 'https://your-litellm-proxy:4000/jwt/key/mapping/list?page=1&size=50' \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

In the Admin UI, the auto-registered key appears under the user with `auto_registered: true` in its metadata, and spend, rate limits, and model access now track per user. From here every subsequent request from that user reuses the same key. This is the point where the flow is self-sustaining; you only step back in to adjust a specific user's budget or model set, which you do by updating the underlying key.

---

## Making the key bind to the right user

To link an auto-registered key to the correct SCIM provisioned user you need to ensure that the identity value is the same in both the SCIM and the JWT claims. LiteLLM stores SCIM `userName` as `user_id` and `emails[0].value` as `user_email`. `externalId` is stored as `sso_user_id` for `PUT` and `PATCH` requests (but not for the initial `POST`) so `sso_user_id` may be blank until the user is updated. See [attribute mapping table](../tutorials/scim_litellm.md#user-attribute-mapping).

Configure `user_id_jwt_field` to reference the JWT claim which contains the same value as the one provided in SCIM `userName`. LiteLLM can also match an existing user by email if `emails[0].value` matches the JWT claim that has been configured via `user_email_jwt_field`. Set `virtual_key_claim_field` to a globally unique value (e.g. an email address or a stable subject ID) so that multiple users don't end up with the same key mapping.

---

## What LiteLLM does and does not do

| Behavior | Supported? |
|---|---|
| SCIM provisions users and teams from your IdP | Yes |
| SCIM auto-creates a virtual key for a provisioned user | No (`auto_create_key=False`) |
| SCIM deprovisioning revokes the user's keys | Yes |
| JWT auth authenticates requests with IdP tokens | Yes |
| JWT auth auto-registers a per-client virtual key | Yes, with `virtual_key_claim_field` + `auto_register` |
| SCIM provisioning event directly triggers key creation | No (the first request does, lazily) |
| `lite login` stores a gateway credential on the device | Yes (OS keychain, or `~/.litellm/token.json` at `0600` when there is none) |
| `lite claude` / `lite codex` / `lite opencode` set the agent's env vars for you | Yes (base URL and bearer token wired per agent) |
| Credential stored in an OS keychain | Yes (service `litellm-cli`; no git-style credential-helper integration) |
| Device-stored credential is the raw IdP JWT | No (it is a LiteLLM-issued session token) |

---

## Related

- [SCIM with LiteLLM](../tutorials/scim_litellm.md): provisioning users and teams from your IdP
- [OIDC JWT auth](./token_auth.md): base JWT auth setup
- [JWT to virtual key mapping](./jwt_key_mapping.md): per-client keys, manual mappings, and `auto_register`
- [CLI authentication](./cli_sso.md): the `lite login` device flow
- [Virtual keys](./virtual_keys.md): the unit of access control and spend
