import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# MCP OAuth Passthrough

Some MCP servers run their own OAuth issuer and expect the client (Claude Code, Cursor, ChatGPT, etc.) to authenticate directly against it. For those servers LiteLLM can let the client's own upstream token flow through instead of minting, storing, or refreshing anything itself.

Two `auth_type` values cover this. They differ in one thing: whether LiteLLM still authenticates the caller at its own edge.

| Mode | LiteLLM admission | Credential forwarded upstream | Spend / rate limits / audit | Use when |
|------|-------------------|-------------------------------|-----------------------------|----------|
| `true_passthrough` | None; anonymous at the LiteLLM layer | The client's `Authorization`, verbatim | Not recorded | LiteLLM should add zero auth and the upstream is the sole gate |
| `oauth_delegate` | Required (LiteLLM key / SSO / JWT) | A distinct upstream bearer the caller sends alongside admission | Recorded, keyed on the admission identity | You want LiteLLM to keep gating and observing the route while the upstream owns tool authorization |

By default, both modes return the upstream's protected resource metadata unchanged. With `oauth_delegate`, you can [serve client-specific metadata](#client-specific-metadata) and use the public LiteLLM URL as the resource.

By default, both modes forward the token as the caller sent it without decoding or exchanging it, leaving validation to the upstream MCP server. To enforce JWT signature, issuer, expiry, audience, and scope checks at the gateway before forwarding, configure optional [per-server token claim checks](#validating-forwarded-token-audiences-and-scopes). If the caller's token was minted for a different resource, neither mode can make it work, and you want [`oauth2_token_exchange`](#audience-locked-tokens-passthrough-or-token-exchange) instead.

If the client cannot register with the upstream identity provider or send two separate credentials, use [Gateway-hosted sign-in (DCR bridge)](#gateway-hosted-sign-in-dcr-bridge).

## Audience-locked tokens: passthrough or token exchange {#audience-locked-tokens-passthrough-or-token-exchange}

An OAuth access token carries an audience (`aud`, or the resource it was requested for). A well-behaved upstream MCP server rejects any token whose audience names something else, for example a token an agent obtained for a SaaS API and then presented to the MCP server. Because `true_passthrough` and `oauth_delegate` forward the token verbatim, that rejection shows up as the upstream's own `401` relayed back to the client. This is the correct confused-deputy-safe outcome: the gateway did not launder a token minted for one resource into access to another, and it is not a LiteLLM bug to file.

Pick the mode from the token you actually hold:

| The caller's token was minted for | Use | What LiteLLM does with it |
|-----------------------------------|-----|---------------------------|
| The upstream MCP server itself (the client ran OAuth against that server's issuer) | `true_passthrough` or `oauth_delegate` | Forwards it verbatim; the upstream validates audience and scopes |
| A different resource (your IdP, an internal API, a SaaS API), and your IdP supports RFC 8693 or Entra On-Behalf-Of | `oauth2_token_exchange` | Sends it to the IdP as the `subject_token`, receives a token whose audience is the MCP server (`audience: ...` in the server config), caches it, and forwards only the exchanged token. See [MCP OBO Auth](./mcp_obo_auth.md) |
| A LiteLLM virtual key, SSO session, or IdP JWT that only proves identity to the gateway | Neither passthrough mode | Admission credentials are never forwarded upstream. Configure a server-side credential (`oauth2` client credentials, a static `authentication_token`, or token exchange) instead |

The practical test: if you would have to ask your IdP to widen a token's audience so the upstream accepts it, stop and use token exchange. Widening audiences turns one bearer into a key for several resources, and the passthrough modes exist precisely so that the gateway never does that on the caller's behalf.

## true_passthrough

LiteLLM acts as a transparent proxy: no admission check, nothing minted or stored, and the client's `Authorization` forwarded unchanged. Reach for it when the upstream is the source of truth for access and you do not want LiteLLM gating the route twice.

### Setup

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  notion_passthrough:
    url: "https://mcp.notion.com/mcp"
    auth_type: true_passthrough
```

That is the entire configuration. No client credentials or token endpoints, because LiteLLM never participates in the token exchange.

### How It Works

- The client sends its MCP request with no LiteLLM API key.
- With no upstream token yet, LiteLLM relays the upstream's own `401` and `WWW-Authenticate`.
- The client runs OAuth directly against the upstream issuer.
- The client retries with `Authorization: Bearer <upstream-token>`, and LiteLLM forwards it untouched.

```mermaid
sequenceDiagram
    participant Client
    participant LiteLLM as LiteLLM Proxy
    participant MCP as Upstream MCP Server
    participant Auth as Upstream OAuth Server

    Client->>LiteLLM: MCP request (no LiteLLM key)
    LiteLLM-->>Client: 401 + WWW-Authenticate (upstream challenge, relayed)

    Note over Client,Auth: Client runs OAuth directly with upstream
    Client->>Auth: Authorize + token exchange
    Auth-->>Client: access_token

    Client->>LiteLLM: MCP request + Bearer access_token
    LiteLLM->>MCP: Forward request + Bearer access_token (verbatim)
    MCP-->>LiteLLM: MCP response
    LiteLLM-->>Client: MCP response
```

### Fail-Closed Behavior

The transparent path fires only when every target resolves to `true_passthrough`. It falls back to normal LiteLLM admission when:

- The server's `auth_type` is anything else.
- The request targets multiple servers (`x-mcp-servers: a,b`) and any one is not `true_passthrough`.
- The target server cannot be resolved from the URL path or the `x-mcp-servers` header.
- The server uses the `stdio` transport, unless `general_settings.mcp_stdio_true_passthrough_key_sign_in` is set to `false` <SinceVersion v="1.114.0" />. Local stdio processes have no upstream HTTP auth boundary, so they stay on normal LiteLLM key sign-in by default.

### Security Trade-offs

- The MCP route becomes an unauthenticated ingress at the LiteLLM layer.
- Spend tracking, per-key rate limits, and any guardrail depending on `user_api_key_auth.user_id` do not run.
- LiteLLM cannot tell who the caller is, so per-user auditing must come from the upstream server's logs.
- `available_on_public_internet: false` adds no authentication here; it mainly controls IP-based discovery ([see guide](./mcp_public_internet.md)).
- Only enable it on servers whose upstream OAuth issuer you trust to enforce access control.

### Config Reference

| Field | Required | Description |
|-------|----------|-------------|
| `auth_type` | Yes | Must be `true_passthrough`. |
| `url` | Yes | The upstream MCP server URL. |
| `allowed_tools` | No | Server-level tool allowlist. With no caller identity there are no per-key or per-team tool permissions, so this list is the only tool restriction and it applies to every caller identically. |

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  notion_passthrough:
    url: "https://mcp.notion.com/mcp"
    auth_type: true_passthrough
    allowed_tools:
      - search
      - fetch
```

## oauth_delegate

LiteLLM still admits the caller (LiteLLM API key, SSO, or JWT), then forwards a separate upstream bearer the caller supplies. LiteLLM mints nothing and never forwards the admission credential upstream. Use it when the upstream owns tool-level authorization but you still want LiteLLM gating the route and keeping spend, rate-limit, and audit attribution.

### Setup

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  notion_delegate:
    url: "https://mcp.notion.com/mcp"
    auth_type: oauth_delegate
```

For this setup, the caller sends two credentials. You can leave the upstream OAuth client credentials out of the LiteLLM configuration.

### How It Works

- The caller admits with a LiteLLM credential in `x-litellm-api-key`.
- The upstream token rides in `Authorization` (or `x-mcp-<alias>-authorization` for aggregate requests).
- LiteLLM validates admission, then forwards only the upstream bearer, never the admission credential.
- If the caller has no upstream token yet, LiteLLM returns a `401`. The `WWW-Authenticate` header tells the client where to fetch the protected resource metadata.

```mermaid
sequenceDiagram
    participant Client
    participant LiteLLM as LiteLLM Proxy
    participant MCP as Upstream MCP Server
    participant Auth as Upstream OAuth Server

    Client->>LiteLLM: MCP request + x-litellm-api-key (no upstream token)
    Note over LiteLLM: Admit caller (key / SSO / JWT)
    LiteLLM-->>Client: 401 + WWW-Authenticate (gateway, proxies upstream metadata)

    Note over Client,Auth: Client runs OAuth directly with upstream
    Client->>Auth: Authorize + token exchange
    Auth-->>Client: access_token

    Client->>LiteLLM: MCP request + x-litellm-api-key + Authorization: Bearer access_token
    Note over LiteLLM: Admit caller, strip admission credential, record spend / rate limit / audit
    LiteLLM->>MCP: Forward request + Bearer access_token (upstream token only)
    MCP-->>LiteLLM: MCP response
    LiteLLM-->>Client: MCP response
```

:::warning[Keep the two credentials in separate headers]

If a caller sends a single credential in `Authorization` with no `x-litellm-api-key`, LiteLLM treats it as the admission credential (virtual key, IdP JWT, or SSO session token) and never forwards it upstream. That is the leak defense keeping a LiteLLM or IdP token from reaching a third-party MCP server.

:::

### Serve client-specific metadata {#client-specific-metadata}

<SinceVersion v="1.116.0" />

Some upstream MCP servers serve a different protected resource metadata (PRM) document for each client ID. If a client connects to `/mcp/docs` but receives the server's default resource URL, it can reject the document before sign-in.

Use one `oauth_delegate` entry per client ID and leave `dcr_bridge` off. Set `upstream_resource_metadata_url` to the public JSON document for that client. The URL must use the same scheme, host, and port as the upstream MCP server. Omit credentials and URL fragments. Serve the document directly, without redirects or compression, and keep it within 1 MiB.

If the client expects the public LiteLLM URL, register that URL with your identity provider and verify that the upstream MCP server accepts tokens issued for it. Then enable `use_litellm_resource_url`. Leave it off if the provider requires the upstream resource URL.

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  docs:
    transport: http
    auth_type: oauth_delegate
    url: https://tools.example.com/mcp?client_id=docs
    upstream_resource_metadata_url: https://tools.example.com/.well-known/oauth-protected-resource/tools?client_id=docs
    use_litellm_resource_url: true
    resource_metadata_cache_ttl_seconds: 300
```

Replace `tools.example.com` with your upstream host and `docs` in both query strings with your upstream client ID. Keep the public MCP route free of query parameters.

#### Verify the public document

Replace `gateway.example.com` with your LiteLLM host. Fetch the URL from the `401` response for `/mcp/docs`.

```bash
curl -fsS https://gateway.example.com/.well-known/oauth-protected-resource/mcp/docs
```

Expect HTTP `200` and a JSON document with `"resource": "https://gateway.example.com/mcp/docs"`. For `/docs/mcp`, fetch `/.well-known/oauth-protected-resource/docs/mcp` instead. LiteLLM changes only `resource` to match the requested route. The upstream `authorization_servers`, scopes, and extension fields remain public.

If the document is invalid or unavailable, LiteLLM returns `502`. Check the configured URL and the upstream response. Each worker caches failures for up to 30 seconds and fetches a fresh document on the first request after expiry.

#### Choose the dashboard issuer

The MCP client follows the document's `authorization_servers` list. For dashboard sign-in, LiteLLM tries each issuer's discovery URLs in order until it finds usable authorization and token endpoints. With multiple issuers, LiteLLM divides the remaining time among issuers and their URLs, so a slow request can time out before the overall deadline.

On a shared host, a response that omits `issuer` can point to the default tenant. Set `issuer` to the intended tenant's URL to require a match across workers. If your provider omits `issuer`, leave it unset and configure `authorization_url` and `token_url` directly. A configured issuer takes precedence over manual endpoints.

If that issuer lacks a registration endpoint, set `client_id` to an existing client registered with it. For dynamic registration, select an issuer that supports it or configure `registration_url` alongside the manual endpoints.

Use HTTPS for endpoints on another origin. LiteLLM checks these URLs against its outbound URL policy and requires validation to return each URL unchanged.

Reload the server configuration to refresh resolved dashboard endpoints. The metadata cache TTL applies to the public document. After a failed discovery, the dashboard retries after 30 seconds and increases the delay up to 15 minutes after repeated failures.

### Security Trade-offs

- Admission always runs, so there is no anonymous ingress.
- Spend, rate limits, and audit resolve against the admission identity.
- LiteLLM forwards the upstream token without inspecting it, so the upstream still owns tool-level authorization and token validation.

### Config Reference

| Field | Required | Description |
|-------|----------|-------------|
| `auth_type` | Yes | Must be `oauth_delegate`. |
| `url` | Yes | The upstream MCP server URL. |
| `upstream_resource_metadata_url` | No | <SinceVersion v="1.116.0" /> Fetch the client-specific public JSON document from this URL. |
| `use_litellm_resource_url` | No | <SinceVersion v="1.116.0" /> Set to `true` to return the public LiteLLM route as `resource`. Defaults to `false`. |
| `resource_metadata_cache_ttl_seconds` | No | <SinceVersion v="1.116.0" /> Cache the document per worker for 1 to 86,400 seconds. Defaults to 300 seconds. |

At request time: admission in `x-litellm-api-key`, upstream token in `Authorization: Bearer <upstream-token>` (or `x-mcp-<alias>-authorization` for a specific server in an aggregate request).

Because admission runs, the full LiteLLM permission model applies on top of whatever the upstream enforces: [per-key and per-team tool permissions](./mcp_control.md#per-entity-tool-level-permissions), the server-level `allowed_tools` list, per-key rate limits, and spend logging of every tool call under the admitted identity.

## Validating forwarded token audiences and scopes {#validating-forwarded-token-audiences-and-scopes}

By default, `true_passthrough` and `oauth_delegate` forward opaque and JWT bearer tokens without inspecting them. To verify forwarded JWTs at the LiteLLM proxy before calling an upstream MCP server, set `accepted_audiences` (and optionally scope checks) on the server. You can set these fields in `config.yaml`, or through `POST` and `PUT /v1/mcp/server` <SinceVersion v="1.118.0" />.

LiteLLM checks each token against the issuers it trusts for the whole proxy: `JWT_ISSUER` and `JWT_PUBLIC_KEY_URL` in the proxy environment, or `litellm_jwtauth.issuers`. To trust different issuers on one server, [set `accepted_issuers`](#accepted-issuers).

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  billing:
    url: "https://mcp.example.com/billing"
    auth_type: true_passthrough
    accepted_audiences:
      - "api://billing-mcp"
    accepted_scopes:
      - "Billing.Read"
      - "Billing.Write"
    required_scopes:
      - "Billing.Read"
    # Optional: override the default scope/scp claim lookup (for example, Entra app roles)
    scopes_jwt_field: "roles"
```

| Field | Required | Description |
|-------|----------|-------------|
| `accepted_audiences` | Required to enable checks | List of allowed `aud` values. LiteLLM verifies the JWT signature, `iss`, `exp`, and `aud`. |
| `accepted_issuers` | No | <SinceVersion v="1.118.0" /> The only issuers this server accepts tokens from. Requires `accepted_audiences`. See [Choose the issuers for one server](#accepted-issuers). |
| `accepted_scopes` | No | Any-of scope check; the token must carry at least one listed scope. Requires `accepted_audiences`. |
| `required_scopes` | No | All-of scope check; the token must carry every listed scope. Requires `accepted_audiences`. |
| `scopes_jwt_field` | No | Custom claim name or dotted path for scope lookup (for example `roles` or `https://example.com/roles`). Defaults to `scope` and `scp`. |

When checks are configured on a server, LiteLLM rejects missing, malformed, expired, or wrong-audience tokens with HTTP `401` and rejects tokens missing required or accepted scopes with HTTP `403` (including `WWW-Authenticate: Bearer error="insufficient_scope"`) without calling the upstream server. Servers that omit `accepted_audiences` keep existing opaque-token passthrough behavior.

### Choose the issuers for one server {#accepted-issuers}

<SinceVersion v="1.118.0" />

Use `accepted_issuers` when an MCP server takes tokens from an identity provider that the rest of your proxy doesn't use, such as a partner's. LiteLLM then forwards only tokens from the issuers you list. It refuses every other token with HTTP `401`, including tokens from your proxy-wide issuers.

#### Before you begin

* Set `auth_type` to `true_passthrough` or `oauth_delegate`.
* Set at least one `accepted_audiences` value.
* Use a proxy admin key for the API. Other users can't set or see the token check fields.
* If you run more than one proxy instance, upgrade all of them first. An older version ignores these fields on a server saved through the API, and forwards every token.

#### Set the issuers

<Tabs>
<TabItem value="config" label="config.yaml">

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  billing:
    url: "https://mcp.example.com/billing"
    auth_type: oauth_delegate
    accepted_audiences:
      - "api://billing-mcp"
    accepted_issuers:
      - issuer: "https://partner-idp.example.com"
        jwks_url: "https://partner-idp.example.com/keys"
```

</TabItem>
<TabItem value="api" label="API">

```bash
curl -X POST "$LITELLM_PROXY_URL/v1/mcp/server" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "server_name": "billing",
    "url": "https://mcp.example.com/billing",
    "transport": "http",
    "auth_type": "oauth_delegate",
    "accepted_audiences": ["api://billing-mcp"],
    "accepted_issuers": [
      {
        "issuer": "https://partner-idp.example.com",
        "jwks_url": "https://partner-idp.example.com/keys"
      }
    ]
  }'
```

To change the list later, send the full new list to `PUT /v1/mcp/server` with the `server_id`.

</TabItem>
</Tabs>

| Field | Required | Description |
|-------|----------|-------------|
| `issuer` | Yes | The exact `iss` value in the token, including any trailing slash. |
| `jwks_url` | No | Where LiteLLM reads the issuer's public keys. If you leave it out, LiteLLM uses the `jwks_url` of the same issuer in `litellm_jwtauth.issuers`, then the issuer's OpenID Connect discovery document. It doesn't use `JWT_PUBLIC_KEY_URL`, because that can hold keys from several issuers. An issuer that isn't an HTTP or HTTPS URL needs a `jwks_url`. |

For a server built from an OpenAPI spec (`spec_path`), send the token in `x-mcp-<server>-authorization`. LiteLLM refuses it in `Authorization`.

On `/v1/responses`, also send the token in `x-mcp-<server>-authorization`. If it's in `Authorization`, the server's tools are missing from the response and there's no error.

Listing an issuer here doesn't let its users sign in to LiteLLM. If you set `litellm_jwtauth.custom_validate`, it also runs on these tokens.

:::warning[Removing the last issuer]

If you clear `accepted_issuers`, the server goes back to your proxy-wide issuers. It doesn't refuse every token.

:::

#### If the issuer is down

LiteLLM keeps using the keys it already read from the issuer, by default for up to 70 minutes. That is `public_key_ttl` plus `public_key_stale_ttl` in `litellm_jwtauth`.

If LiteLLM has no usable keys, it can't check the token, so it doesn't forward it. What the caller sees depends on the request:

| Request | Response |
|---------|----------|
| `GET /mcp-rest/tools/list` | HTTP `503` |
| `POST /mcp-rest/tools/call` | HTTP `500` |
| Tool list on `/mcp` for this server only | An error, `Every MCP server in scope failed` |
| Tool list on `/mcp` for several servers | The tools of the other servers |
| Tool call on `/mcp` | An error, `could not check the token against this server's accepted issuers` or `Tool <name> not found` |

The proxy log gives the server ID and the cause. After the issuer is back, calls can fail for up to 30 more seconds.

## Team attribution on passthrough servers {#team-attribution-on-passthrough-servers}

<SinceVersion v="1.115.0" />

Set `general_settings.mcp_passthrough_trust_team_header: true` to record a caller-supplied `x-litellm-team-id` header in spend logs for `true_passthrough` and `oauth_delegate` MCP requests.

```yaml title="config.yaml" showLineNumbers
general_settings:
  mcp_passthrough_trust_team_header: true
```

When enabled, LiteLLM accepts `x-litellm-team-id` values matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,254}$` (1 to 255 ASCII characters; values outside that format are ignored) and writes the value to spend attribution metadata (`user_api_key_team_id`). It does not override an authenticated LiteLLM `team_id`, does not run a database team membership check or grant team permissions, and forwards the caller's upstream bearer token unchanged. Only enable this flag in environments where callers or an upstream gateway are trusted to assert their own team ID.

## Multi-server aggregate requests {#multi-server-aggregate-requests}

A request to the aggregate `/mcp` endpoint (or one carrying `x-mcp-servers: a,b`) fans out to several upstreams, but the request can only carry one `Authorization` header. If two of those upstreams both forward the caller's token, sending that one header to both would replay a single bearer across unrelated resources (the cross-resource replay RFC 9700 warns about). LiteLLM therefore applies two rules to `true_passthrough` and `oauth_delegate` servers inside an aggregate scope.

Bind one upstream token to one server with `x-mcp-{alias}-authorization`. The alias is lowercased and any character outside `a-z0-9_` becomes `_`, so a server aliased `Jira Cloud` is addressed as `x-mcp-jira_cloud-authorization`. The value is forwarded verbatim, so include the scheme (`Bearer <token>`). Per-server headers are never withheld, on any operation, because each one names exactly one recipient.

The request-wide `Authorization` is withheld from a client-forwarded server during a listing fan-out (`tools/list`, and the prompt and resource listings) whenever another server in the same scope would also consume it. That server is then listed with no upstream credential, so a server that requires one returns its `401` and the aggregate absorbs it (see below). Explicitly addressed operations such as `tools/call` on a named tool, a single-server route like `/{server_name}/mcp`, or an aggregate scope where only one server forwards the caller's token are unaffected: the client named the one recipient, so the request-wide header is forwarded to it.

In practice this is why a single bearer that is valid for several upstreams can execute tools through the aggregate endpoint yet not appear in the aggregate `tools/list`: the tool call names one server, the listing does not. The fix is to send the token per server rather than request-wide.

```bash title="Aggregate tools/list with per-server tokens" showLineNumbers
curl -X POST "https://litellm.example.com/mcp" \
  -H "Content-Type: application/json" \
  -H "x-litellm-api-key: Bearer $LITELLM_API_KEY" \
  -H "x-mcp-servers: jira,confluence" \
  -H "x-mcp-jira-authorization: Bearer <token-for-jira>" \
  -H "x-mcp-confluence-authorization: Bearer <token-for-confluence>" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Sending the same token value on two per-server headers is your decision, made explicitly per server, and LiteLLM honors it. What it refuses to do is make that decision for you by fanning out an unaddressed `Authorization`.

For `true_passthrough` there is an additional constraint: the transparent admission path fires only when every server in the scope is `true_passthrough`. Mixing a `true_passthrough` server into an aggregate with any other mode falls back to normal LiteLLM admission, so the caller needs a LiteLLM credential for that request.

## Previewing tools in the Admin UI {#previewing-tools-in-the-admin-ui}

LiteLLM holds no upstream token for these servers, so the create and edit forms cannot list tools on their own. Both forms show an "Authorize & Fetch Tools (browser-only)" button for `true_passthrough` and `oauth_delegate`. It runs the upstream OAuth flow in the admin's browser and keeps the resulting token in that browser session only, forwarding it per server for the tool preview and for configuring `allowed_tools`. The token is not written to the server row, to the per-user credential store, or to any cache; closing the tab discards it.

The optional OAuth Client ID and Client Secret next to that button are different: they are saved with the server as declared configuration. Set them when the upstream issuer does not support dynamic client registration and every admin should authorize through one pre-registered app.

## Intentional limits {#intentional-limits}

The following are consequences of forwarding a token verbatim without inspecting it, and they are by design rather than defects.

On the multi-server aggregate there is no per-server "needs re-authentication" signal. A single-server route relays the upstream's `401` and `WWW-Authenticate` truthfully, but the aggregate absorbs one server's auth failure into an empty listing for that server so the remaining servers still list. Use the single-server route, or the per-server header, when you need to see which upstream rejected the token.

Sender-constrained tokens (DPoP, RFC 9449, or mTLS-bound tokens, RFC 8705) cannot be relayed. The binding proves the request came from the TLS client or the key holder that obtained the token, and a layer-7 proxy is neither. The upstream will reject them; obtain a plain bearer for the MCP server or use token exchange.

Revoked tokens are not detected at connect time. LiteLLM keeps no state about a forwarded token and does not introspect it, so a token revoked at the issuer is forwarded and rejected by the upstream on the request that uses it. The client sees the upstream's `401` at that point, exactly as it would talking to the upstream directly.

## Gateway-hosted sign-in (DCR bridge) {#gateway-hosted-sign-in-dcr-bridge}

Some MCP clients support only a single Dynamic Client Registration (RFC 7591) plus PKCE flow against the authorization server in the discovery metadata. These clients:

- Hold no client credential pre-provisioned with the upstream IdP.
- Cannot send a separate LiteLLM credential alongside an upstream token.

So neither the plain `true_passthrough` request nor the two-header `oauth_delegate` request fits them. The `dcr_bridge` flag closes that gap:

- **On:** LiteLLM advertises itself as the authorization server during discovery and hosts `/{server_name}/register`, `/{server_name}/authorize`, and `/{server_name}/token`. The client registers and signs in through the gateway while LiteLLM runs the upstream OAuth behind those endpoints.
- **Off:** Clients authorize with the upstream provider. They can use an existing registration or register directly with that provider. For `oauth_delegate`, you can [configure client-specific metadata](#client-specific-metadata).

Where to set it:

- Valid only on `true_passthrough` and `oauth_delegate`; rejected on any other `auth_type` at create, update, and config load.
- In the Admin UI it is the "Gateway-hosted sign-in (DCR bridge)" switch on the MCP server form, defaulted on for those two modes.
- In config it is a boolean field.

### true_passthrough with the bridge

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  miro:
    url: "https://mcp.miro.com/"
    transport: http
    auth_type: true_passthrough
    dcr_bridge: true
```

The transparent option for OAuth-only clients:

- The client discovers the gateway as its authorization server and registers through `POST /{server_name}/register`.
- It runs PKCE against `GET /{server_name}/authorize` and `POST /{server_name}/token`.
- Where the upstream supports DCR, LiteLLM relays the client's registration to it.
- Where the server has no stored `client_id`, LiteLLM mints an ephemeral client for the flow and persists nothing.
- No LiteLLM sign-in is involved, and no caller identity or spend is recorded.

### oauth_delegate with the bridge

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  miro:
    url: "https://mcp.miro.com/"
    transport: http
    auth_type: oauth_delegate
    dcr_bridge: true
```

This combination keeps LiteLLM in the observability path for OAuth-only clients, so spend, rate limits, audit, and per-tool-call attribution all resolve. Reach for it when you want to see in LiteLLM which server a caller used and which tools it invoked.

An OAuth-only client cannot present a LiteLLM key inline, so identity comes from a LiteLLM browser session instead:

- At the authorize step LiteLLM looks for a LiteLLM UI session cookie.
- With no cookie, it redirects to LiteLLM login (`/sso/key/generate`) first.
- After sign-in the user re-initiates the connection.
- LiteLLM seals that identity plus the upstream token into a gateway-bound credential.
- The client stores that credential and replays it on every later request; admission, spend, and audit resolve against it.

:::warning[Two prerequisites]

- **The gateway needs a working browser sign-in** (SSO or username/password). Without one there is no identity to bind and the authorize step cannot proceed. A missing gateway sign-in is the usual reason an `oauth_delegate` bridge connection stalls at the login page.
- **The client's OAuth flow must run in an interactive browser session.** OpenCode, Claude Code, Cursor, and Claude Desktop all do.

For fully scripted, non-interactive delegation, leave `dcr_bridge` off and use the two-header `oauth_delegate` request instead.

:::

```mermaid
sequenceDiagram
    participant Client as OAuth-only client
    participant Browser
    participant LiteLLM as LiteLLM Proxy
    participant MCP as Upstream MCP Server
    participant Auth as Upstream OAuth Server

    Client->>LiteLLM: MCP request (no credential)
    LiteLLM-->>Client: 401 + WWW-Authenticate (gateway is the authorization server)
    Client->>LiteLLM: POST /{server}/register (DCR)
    Client->>Browser: open /{server}/authorize
    Browser->>LiteLLM: GET /{server}/authorize
    Note over LiteLLM: no LiteLLM session cookie
    LiteLLM-->>Browser: redirect to LiteLLM login
    Browser->>LiteLLM: sign in (SSO / username-password)
    Browser->>LiteLLM: GET /{server}/authorize (with session)
    LiteLLM->>Auth: authorize upstream, capture code at /callback
    Auth-->>LiteLLM: upstream authorization code
    LiteLLM-->>Browser: gateway code, redirect back to client
    Client->>LiteLLM: POST /{server}/token
    Note over LiteLLM: seal LiteLLM identity + upstream token into one gateway-bound credential
    LiteLLM-->>Client: gateway-bound credential
    Client->>LiteLLM: MCP request + gateway-bound credential
    Note over LiteLLM: admit, record spend / rate limit / audit / tool calls
    LiteLLM->>MCP: forward request + upstream token (identity credential stripped)
    MCP-->>LiteLLM: MCP response
    LiteLLM-->>Client: MCP response
```

### Choosing the flag

| Situation | `dcr_bridge` |
|-----------|--------------|
| An OAuth-only client (OpenCode, Claude Code, Cursor, Claude Desktop, ChatGPT) that holds no upstream `client_id` and cannot send two credentials | `true` |
| A client already registered with the upstream IdP, or one that runs DCR directly against the upstream | `false` |
| A scripted, non-interactive caller that can send `x-litellm-api-key` plus an upstream `Authorization` bearer | `false`, with `auth_type: oauth_delegate` (two-header form) |

### Connecting a client

- Point the client at `https://<gateway-host>/<server_name>/mcp` and let it discover OAuth from there.
- Do not configure a `client_id` or secret on the client; the gateway handles registration and the token exchange.
- On a `true_passthrough` bridge server the browser flow authorizes only with the upstream.
- On an `oauth_delegate` bridge server it signs in to LiteLLM first, then authorizes with the upstream.

Follow each client's own MCP documentation for exact field names, which change over time.

Claude Code registers and runs the browser flow on first use:

```bash
claude mcp add --transport http miro https://<gateway-host>/miro/mcp
```

Cursor reads remote MCP servers from `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "miro": {
      "url": "https://<gateway-host>/miro/mcp"
    }
  }
}
```

OpenCode reads them from `opencode.json`:

```json
{
  "mcp": {
    "miro": {
      "type": "remote",
      "url": "https://<gateway-host>/miro/mcp",
      "enabled": true
    }
  }
}
```

### Config Reference

| Field | Required | Description |
|-------|----------|-------------|
| `auth_type` | Yes | Must be `true_passthrough` or `oauth_delegate`; `dcr_bridge` is rejected on any other value. |
| `url` | Yes | The upstream MCP server URL. |
| `dcr_bridge` | Yes | `true` so the gateway hosts sign-in for OAuth-only clients. Off relays the upstream's own OAuth metadata instead. |

## Delegate Auth to Upstream (PKCE Passthrough) {#delegate-auth-to-upstream-pkce-passthrough}

:::warning[Deprecated]

`delegate_auth_to_upstream` is the original flag-based form of client-forwarded OAuth and is deprecated. It no longer bypasses LiteLLM admission: on current versions LiteLLM still requires its own API key, SSO, or JWT on every request that carries a bearer, and the proxy logs a deprecation warning when a server is loaded with `auth_type: oauth2` and `delegate_auth_to_upstream: true`. New servers should use `auth_type: oauth_delegate` (admission required, upstream token forwarded) or `auth_type: true_passthrough` (no admission). Existing configs should migrate to one of those two. The section below describes what the legacy flag still does.

:::

For OAuth2 MCP servers where the client authenticates directly against the upstream server's own OAuth issuer, the legacy flag lets a credential-free client reach the upstream's OAuth challenge through LiteLLM so it can start PKCE. Once the client holds an upstream token it must also present a LiteLLM credential, exactly as with `oauth_delegate`.

### Setup

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  notion_mcp:
    url: "https://mcp.notion.com/mcp"
    auth_type: oauth2
    oauth2_flow: authorization_code
    delegate_auth_to_upstream: true
```

Delegated servers are interactive, so they take `oauth2_flow: authorization_code`. The flag is honored **only** when `auth_type: oauth2`; setting it on any other auth type is silently ignored.

:::warning[Internal-only (`available_on_public_internet: false`) and the anonymous discovery step]

`available_on_public_internet: false` does not make the credential-free cold start authenticated. An anonymous caller with no `Authorization` header can still reach the upstream OAuth2 `/authorize` challenge for a matching `auth_type: oauth2` server with `delegate_auth_to_upstream: true` (not `oauth2_flow: client_credentials`). The internal-only flag mainly controls IP-based discovery and related behavior ([see guide](./mcp_public_internet.md)). Tool calls are not affected: any request carrying a bearer goes through LiteLLM admission.

:::

### How It Works

1. The client sends an MCP request to LiteLLM with no `Authorization` header and no `x-litellm-api-key`.
2. Because every target server is `auth_type: oauth2` with `delegate_auth_to_upstream: true`, LiteLLM admits this credential-free request anonymously so the upstream's own `401` + `WWW-Authenticate` flows back to the client.
3. The client completes PKCE directly with the upstream OAuth issuer.
4. The client retries with `Authorization: Bearer <upstream-token>`. LiteLLM runs its own admission on this request. With no LiteLLM credential the request fails with `401`; the client has to send a LiteLLM key in `x-litellm-api-key` alongside the upstream bearer, which is the `oauth_delegate` request shape.
5. Once admitted, LiteLLM forwards the upstream bearer untouched and never forwards the LiteLLM credential.

```mermaid
sequenceDiagram
    participant Client
    participant LiteLLM as LiteLLM Proxy
    participant MCP as Upstream MCP Server
    participant Auth as Upstream OAuth Server

    Client->>LiteLLM: MCP request (no credentials at all)
    LiteLLM->>MCP: Forward request (no Authorization)
    MCP-->>LiteLLM: 401 + WWW-Authenticate
    LiteLLM-->>Client: 401 + WWW-Authenticate (passthrough)

    Note over Client,Auth: Client runs PKCE directly with upstream
    Client->>Auth: Authorize + token exchange (PKCE)
    Auth-->>Client: access_token

    Client->>LiteLLM: MCP request + Bearer access_token (no LiteLLM key)
    LiteLLM-->>Client: 401 (LiteLLM admission required)

    Client->>LiteLLM: MCP request + x-litellm-api-key + Bearer access_token
    Note over LiteLLM: Admit caller, strip admission credential
    LiteLLM->>MCP: Forward request + Bearer access_token
    MCP-->>LiteLLM: MCP response
    LiteLLM-->>Client: MCP response
```

### Fail-Closed Behavior

The anonymous cold start fires only when the request carries no bearer and **every** target opts in. It runs normal LiteLLM auth when:

- The request carries an `Authorization` header (any bearer, including an upstream token).
- The server's `auth_type` is anything other than `oauth2`.
- `delegate_auth_to_upstream` is not explicitly `true`.
- The server's effective `oauth2_flow` is `client_credentials`.
- The request targets multiple servers (`x-mcp-servers: a,b`) and any one is not delegated.
- The target server cannot be resolved from the URL path or `x-mcp-servers` header.

### Security Trade-offs

- Only the credential-free discovery step is anonymous. Tool calls run under a LiteLLM identity, so spend tracking, per-key rate limits, and guardrails apply as they do for `oauth_delegate`.
- LiteLLM forwards the upstream token without inspecting it, so the upstream still owns tool-level authorization and token validation.
- Because the flag is deprecated and behaves like `oauth_delegate` once a bearer is present, migrate to `auth_type: oauth_delegate` rather than relying on it.

### Config Reference

| Field | Required | Description |
|-------|----------|-------------|
| `auth_type` | Yes | Must be `oauth2`. The flag is ignored otherwise. |
| `oauth2_flow` | Yes | Set to `authorization_code`; delegation lets the client's interactive PKCE flow start against the upstream server. |
| `delegate_auth_to_upstream` | Yes | Set to `true` to opt this server into the legacy delegate behavior. Deprecated in favor of `auth_type: oauth_delegate`. |
