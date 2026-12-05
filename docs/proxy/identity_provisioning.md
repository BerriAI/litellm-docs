# Provisioning identities and issuing keys

A question that comes up with SSO deployments is whether a user provisioned through your identity provider (via SCIM) automatically ends up with a virtual key and a credential on their laptop, ready to call the gateway. LiteLLM has all the pieces for this, but they are separate features you compose rather than one turnkey flow. This page is the step-by-step guide that takes you from nothing to a working setup where a SCIM-provisioned user authenticates from their device and gets their own virtual key, with a checkpoint after each step so you can see where you are.

If you only need the reference for one feature, its dedicated page goes deeper: [SCIM provisioning](../tutorials/scim_litellm.md), [OIDC JWT auth](./token_auth.md), [JWT to virtual key mapping](./jwt_key_mapping.md), and [CLI authentication](./cli_sso.md).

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

You need a LiteLLM proxy backed by a database (both SCIM and `auto_register` write to it), an enterprise license (SCIM and JWT auth are both enterprise features), your proxy `master_key`, and an identity provider that supports OIDC for the JWTs and SCIM 2.0 for provisioning (Okta, Entra ID, OneLogin, Keycloak, Auth0, Google Workspace). If your identity provider cannot reach the proxy to push SCIM, skip Step 2 and see [Private network or no SCIM](#no-scim).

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

Create the SCIM token the IdP will use, then connect provisioning. In the Admin UI, go to Settings > Admin Settings > SCIM and create a SCIM token; this is an ordinary virtual key whose routes are locked to `/scim/*`. Copy the tenant URL (`https://<your-proxy>/scim/v2`) and the token. In your IdP's provisioning configuration for the LiteLLM app, paste that URL and token, then assign the users and groups you want synced. Full walkthrough with screenshots on the [SCIM page](../tutorials/scim_litellm.md).

**Checkpoint.** After assignment, confirm the users and teams landed:

```bash
curl 'https://<your-proxy>/scim/v2/Users' \
  -H 'Authorization: Bearer <SCIM_TOKEN>'
```

You should see the provisioned users, and the assigned groups should appear as teams in the UI. Note that these users have no virtual key yet; SCIM creates the identity with `auto_create_key=False` and never mints a key. That is what Step 3 handles.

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

A developer's tool needs the proxy as its base URL and a credential as its bearer token. Rather than have each developer export those by hand, the `lite` CLI wires them for you. Pick the model that fits.

**Recommended: launch the agent with the `lite` CLI.** The CLI ships wrapper commands, `lite claude`, `lite codex`, and `lite opencode`, that log the developer in over SSO if they have no credential yet, verify the key against the proxy, set the environment variables the agent reads, then hand off. The developer exports nothing.

```bash
export LITELLM_PROXY_URL=https://your-litellm-proxy:4000
lite claude          # or: lite codex / lite opencode
```

On first run this triggers `lite login` (browser sign-in), stores a short-lived session token in the developer's OS keychain, then starts the agent. The wrapper sets the right variables per agent: Claude Code gets `ANTHROPIC_BASE_URL` (the proxy root) and `ANTHROPIC_AUTH_TOKEN`, and it clears any stray `ANTHROPIC_API_KEY` so the proxy token wins; Codex and OpenCode get `OPENAI_BASE_URL` (proxy plus `/v1`) and `OPENAI_API_KEY`, with Codex additionally pointed at a custom provider since it ignores `OPENAI_BASE_URL`. Forward the agent's own flags through the wrapper, for example `lite claude --model my-proxy-model`, and whatever model it requests must exist on the proxy. This path uses the session token from `lite login`, tied to the SSO'd (and SCIM-provisioned) user, so it does not go through the Step 3 `auto_register` path; the login flow issues the credential and spend still tracks against that user. To use a long-lived virtual key instead of the SSO session token, pass `--api-key` or set `LITELLM_PROXY_API_KEY`. See [CLI authentication](./cli_sso.md) for deployment prerequisites.

**Clients that already carry an IdP JWT.** Services, or agents already wired to your IdP, send the IdP-minted JWT straight to the proxy as the bearer token; LiteLLM never stores it. This is the path that triggers Step 3's `auto_register`, minting a per-user virtual key on the first request. For an Anthropic-style client, point it at the proxy root and pass the JWT as the auth token:

```bash
export ANTHROPIC_BASE_URL="https://your-litellm-proxy:4000"
export ANTHROPIC_AUTH_TOKEN="<user-sso-jwt-token>"
```

Two clarifications that trip people up. The credential from `lite login` lives in the OS keychain (macOS Keychain, Windows Credential Manager, or Linux Secret Service) under the service `litellm-cli`, and `~/.litellm/token.json` keeps only non-secret metadata: the gateway URL, the user's id, email, and role, the auth header name, and the sign-in timestamp. Reaching the keychain needs the `keyring` package, which comes with the `cli` extra, so install the CLI as `litellm[cli]`. Where no keychain is available, on a headless Linux box for instance, or where you set `LITELLM_CLI_DISABLE_KEYRING` to turn keychain storage off, the credential falls back into that same `0600` file and `lite login` says which of the two it used. There is still no git-style credential-helper integration. And the session token the CLI stores is a LiteLLM-issued token scoped to the gateway, not the raw IdP JWT and not a persisted virtual key that appears in the Keys UI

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

To associate an auto-registered key with the correct SCIM-provisioned user, configure a consistent identity value across SCIM and JWT claims. LiteLLM stores SCIM `userName` as `user_id` and `emails[0].value` as `user_email`. The `externalId` attribute is stored as `sso_user_id` for `PUT` and `PATCH` requests, but not during the initial `POST`; therefore, `sso_user_id` may remain empty until the user is updated. See the [attribute mapping table](../tutorials/scim_litellm.md#user-attribute-mapping).

Configure `user_id_jwt_field` to reference the JWT claim that contains the same value provided as the SCIM `userName`. LiteLLM can also match an existing user by email when `emails[0].value` matches the JWT claim configured by `user_email_jwt_field`. Set `virtual_key_claim_field` to a globally unique value, such as an email address or stable subject identifier, to prevent multiple users from sharing the same key mapping.

---

## Private network or no SCIM {#no-scim}

<EnterpriseFeature feature="JWT auth" />

SCIM needs your identity provider to reach the proxy's `/scim/v2` endpoint. When the proxy sits on a private network the identity provider cannot reach, or the identity provider has no SCIM connector, provision from the token instead. LiteLLM creates the user and their team membership on the user's first request, from the claims in that request's JWT.

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  enable_jwt_auth: True
  litellm_jwtauth:
    user_id_jwt_field: "sub"
    user_email_jwt_field: "email"
    team_ids_jwt_field: "groups"
    user_id_upsert: true
```

`user_id_upsert: true` creates the LiteLLM user the first time a token carries a user id the proxy has not stored. The new user takes its starting values, including `max_budget`, `budget_duration` and `user_role`, from `litellm_settings.default_internal_user_params`. Without `user_id_upsert` and without SCIM, a request whose token carries a user id the proxy has not stored fails with `User doesn't exist in db`.

`team_ids_jwt_field` names the claim that lists the user's teams, as an array or a single string. LiteLLM matches each value against a team's `team_id` and skips values with no matching team, so a `groups` claim can also carry groups that have nothing to do with LiteLLM. If no value matches any team, a model request is rejected unless `team_claim_fallback` is on in `litellm_jwtauth`, which falls back to the user's only team. When more than one value matches, the request acts for the first matching team, in team ID order, that can call the requested model. A client can pick one of the token's teams with the `x-litellm-team-id` header. Microsoft Entra ID sends group object IDs in its `groups` claim once group claims are turned on for the app registration, so create each LiteLLM team with its `team_id` set to the group's object ID. That is also the ID the [Entra group sync](../tutorials/msft_sso.md#2-sync-entra-id-team-memberships) gives the teams it creates.

When the user from the token resolves to a team they are not yet a member of, LiteLLM adds them to it as a `user` member once the token passes JWT authorization, before budget checks run. The add works like `/team/member_add` and links the member to the team's default member budget. It needs a stored user, so it relies on `user_id_upsert` or on a user created some other way.

Per-client virtual keys are optional on this path. The budgets below attach to the user and to their team membership, so they work with the JWT alone. To also give each client its own key, add `virtual_key_claim_field` and `unregistered_jwt_client_behavior: "auto_register"` as in [Step 3](#step-3-turn-on-virtual-key-auto-registration). `auto_register` is one of the values of `unregistered_jwt_client_behavior`, so it goes under that key.

### Tiered SSO budgets {#tiered-sso-budgets}

Say most people get $120 a month and heavier users get $240 or $1,000. There are two ways to set this up, and the right one depends on whether requests carry a team. How users, teams and team members relate is covered in [Identities](./multi_tenant_architecture.md#identities). Every applicable cap still has to pass, so raising someone's allowance never lets them past an exhausted team cap; see [budget precedence](./access_management/inheritance.md#budgets).

**Map identity provider groups to tier teams.** Use this pattern when requests carry a team, from `team_ids_jwt_field` or from the team a user picks at sign-in. Create one team per tier and give it a default member budget:

```bash
curl -X POST 'https://your-litellm-proxy:4000/team/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "team_id": "<entra-group-object-id>",
    "team_alias": "llm-tier-120",
    "team_member_budget": 120,
    "team_member_budget_duration": "1mo"
  }'
```

Repeat it for the $240 and $1,000 groups. Members join through the JWT team claim on their first request, or through the [Entra group sync](../tutorials/msft_sso.md#2-sync-entra-id-team-memberships) when they sign in to the Admin UI, and both paths link them to the team's default member budget. Because members share that default, changing `team_member_budget` with `/team/update` reaches every member who has no budget of their own. For a one-off exception inside a tier, set `max_budget_in_team` with `/team/member_update`, which gives that member their own budget; see [team member budgets](./team_member_budgets.md). Set a team `max_budget` only if the tier also needs an aggregate cap. Put each user in one tier group, because a token that matches several tier teams acts for the first one in team ID order. Team-scoped requests skip the user's personal `max_budget` unless `general_settings.apply_user_budget_to_team_keys` is `true`.

**Set a per-user budget.** Use this pattern when the OIDC client does not pass a team scope, so requests run as the user with no team and the user's personal `max_budget` is the cap that applies. Set the default once for new users:

```yaml title="config.yaml"
litellm_settings:
  default_internal_user_params:
    user_role: internal_user
    max_budget: 120
    budget_duration: "1mo"
```

`default_internal_user_params` seeds new users on the paths that create them, including `/user/new` for non-admin roles, SSO sign-in, SCIM, adding a new user to a team, and JWT `user_id_upsert`. `max_internal_user_budget` and `internal_user_budget_duration` in `litellm_settings` also set a starting budget for internal users that `/user/new` or an Admin UI or `lite login` sign-in creates, but users that JWT auth creates with `user_id_upsert` read only `default_internal_user_params`. When both are set, the value in `default_internal_user_params` wins. Keep `user_role: internal_user` if your identity provider does not send a role, since SSO sign-in otherwise creates the account as `internal_user_viewer`. These defaults apply only when LiteLLM creates an account, so update existing users yourself.

Set exceptions with `/user/update` or `/user/bulk_update`, or on the Internal Users page of the Admin UI:

```bash
curl -X POST 'https://your-litellm-proxy:4000/user/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"user_id": "<user-id>", "max_budget": 240, "budget_duration": "1mo"}'
```

A personal budget takes a dollar amount, because a user has no `budget_id` that could point at a shared budget row. A request without a team claim still becomes team-scoped when the user belongs to exactly one LiteLLM team, or to any team when `fallback_to_db_teams` is on, and then the team and member caps apply in place of the personal one.

[Native Claude Code SSO](../tutorials/claude_code_gateway.md#gateway-setup) signs the user in with a session token and creates no virtual key. The session has no team when the user has none and uses their only team when they have one. Members of several teams pick one at sign-in <SinceVersion v="1.109.0" />, first in `v1.109.0-rc.1`; older releases use the first team the proxy finds. Check which team a session carries before you choose between a personal allowance and a team member allowance.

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
