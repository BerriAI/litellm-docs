import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# MCP Zero Trust Auth (JWT Signer)

![Zero Trust MCP Gateway](/img/mcp_zero_trust_gateway.png)

MCP servers have no built-in way to verify that a request actually came through LiteLLM. Without this guardrail, any client that can reach your MCP server directly can call tools, bypassing your access controls entirely.

`MCPJWTSigner` fixes this. It signs every outbound tool call with a short-lived JWT, using RS256 with an RSA key or EdDSA with an Ed25519 key. Your MCP server verifies the signature against LiteLLM's public key. Requests that didn't go through LiteLLM have no valid signature and are rejected.

---

## Basic setup

Add the guardrail to your config and point your MCP server at LiteLLM's JWKS endpoint. Every tool call gets a signed JWT automatically, with no changes needed on the client side.

```yaml title="config.yaml"
mcp_servers:
  - server_name: weather
    url: http://localhost:8000/mcp
    transport: http

guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true
      issuer: "https://my-litellm.example.com"  # defaults to request base URL
      audience: "mcp"                            # default: "mcp"
      ttl_seconds: 300                           # default: 300
```

**Bring your own signing key.** This is recommended for production, since auto-generated keys are lost on restart. The key can be an RSA private key, which signs RS256, or an Ed25519 private key, which signs EdDSA (see [Sign with an Ed25519 key](#sign-with-an-ed25519-key)). Auto-generated keys are always RSA.

```bash
export MCP_JWT_SIGNING_KEY="-----BEGIN RSA PRIVATE KEY-----\n..."
# or point to a file
export MCP_JWT_SIGNING_KEY="file:///secrets/mcp-signing-key.pem"
```

**Build a verified MCP server with [FastMCP](https://gofastmcp.com):**

```python title="weather_server.py"
from fastmcp import FastMCP, Context
from fastmcp.server.auth.providers.jwt import JWTVerifier

auth = JWTVerifier(
    jwks_uri="https://my-litellm.example.com/.well-known/jwks.json",
    issuer="https://my-litellm.example.com",
    audience="mcp",
    algorithm="RS256",
)

mcp = FastMCP("weather-server", auth=auth)

@mcp.tool()
async def get_weather(city: str, ctx: Context) -> str:
    caller = ctx.client_id  # JWT `sub` — the verified user identity
    return f"Weather in {city}: sunny, 72°F (requested by {caller})"

if __name__ == "__main__":
    mcp.run(transport="http", host="0.0.0.0", port=8000)
```

FastMCP fetches the JWKS automatically and re-fetches when the signing key changes.

LiteLLM publishes OIDC discovery so MCP servers find the key without any manual configuration:

```
GET /.well-known/openid-configuration  →  { "jwks_uri": "https://<litellm>/.well-known/jwks.json", "id_token_signing_alg_values_supported": ["RS256"], ... }
GET /.well-known/jwks.json             →  { "keys": [{ "kty": "RSA", "alg": "RS256", ... }] }
```

> **Read further only if you need to:** sign with an Ed25519 key, run more than one signer, check how option values are validated, thread a corporate IdP identity into the JWT, enforce specific claims on callers, add custom metadata, use AWS Bedrock AgentCore Gateway, or debug JWT rejections.

---

## Sign with an Ed25519 key

<SinceVersion v="1.117.0" />

Set `MCP_JWT_SIGNING_KEY` to an Ed25519 private key and the signer signs with EdDSA instead of RS256. The guardrail config stays the same. Earlier versions work only with RSA keys.

```bash
openssl genpkey -algorithm ed25519 -out /secrets/mcp-signing-key.pem
export MCP_JWT_SIGNING_KEY="file:///secrets/mcp-signing-key.pem"
```

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true
      issuer: "https://my-litellm.example.com"
```

The JWKS now publishes an `OKP` key, and the OpenID discovery document lists `EdDSA` in `id_token_signing_alg_values_supported`.

```bash
curl -s http://localhost:4000/.well-known/jwks.json
```

```json
{"keys": [{"kty": "OKP", "crv": "Ed25519", "alg": "EdDSA", "use": "sig", "kid": "2a89d3475c75dd53", "x": "..."}]}
```

Tell your MCP server to expect EdDSA. With FastMCP, change only the `algorithm`.

```python title="weather_server.py"
from fastmcp.server.auth.providers.jwt import JWTVerifier

auth = JWTVerifier(
    jwks_uri="https://my-litellm.example.com/.well-known/jwks.json",
    issuer="https://my-litellm.example.com",
    audience="mcp",
    algorithm="EdDSA",
)
```

---

## Run more than one signer

<SinceVersion v="1.117.0" />

You can configure several `mcp_jwt_signer` guardrails, for example to give the JWTs for one MCP server a different audience and a shorter TTL. Each signer signs only the calls its guardrail applies to, so turn on each one for the keys or teams that need it the same way you turn on any other [guardrail](./proxy/guardrails/quick_start).

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      audience: "mcp"
  - guardrail_name: mcp-jwt-signer-payments
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      audience: "mcp-payments"
      ttl_seconds: 60
```

`/.well-known/jwks.json` publishes the key of every active signer, and `/.well-known/openid-configuration` lists the signing algorithm of every active signer in `id_token_signing_alg_values_supported`. Without `MCP_JWT_SIGNING_KEY`, each signer generates its own key, so the JWKS lists two keys.

```bash
curl -s http://localhost:4000/.well-known/jwks.json
```

```json
{"keys": [{"kty": "RSA", "alg": "RS256", "use": "sig", "kid": "8e1b8d0844a324a7", "n": "...", "e": "AQAB"}, {"kty": "RSA", "alg": "RS256", "use": "sig", "kid": "c41f09a2b7d3e615", "n": "...", "e": "AQAB"}]}
```

The JWKS `Cache-Control` header uses the shortest cache time among the signers, which is 3600 seconds for a key from `MCP_JWT_SIGNING_KEY` and 300 seconds for a generated key. When `MCP_JWT_SIGNING_KEY` is set, every signer uses that key and the JWKS lists it once. Deleting a signer guardrail, including the last one, stops its signing and removes its key from the JWKS right away.

Generated keys also differ between workers and instances, so a JWT that one worker signs carries a `kid` that another worker's JWKS does not list. Set `MCP_JWT_SIGNING_KEY` whenever you run more than one worker or instance.

---

## Option values and validation

<SinceVersion v="1.117.0" />

The signer checks the type of every option when it loads, and converts a value only when its meaning is clear. `debug_headers` accepts `true`, `false`, or the strings `"true"` and `"false"`. `ttl_seconds` and `channel_token_ttl` accept a number or a numeric string such as `"90"`, and a fraction is cut to whole seconds, so `90.7` becomes 90. A single string in a list option such as `required_claims`, `optional_claims`, `remove_claims`, `allowed_scopes` or `end_user_claim_sources` counts as a one-item list, and an empty string there counts as an empty list. `audience`, `verify_issuer` and `verify_audience` take a non-empty string or a non-empty list of strings, since an empty `verify_audience` or `verify_issuer` would switch that check off, and `add_claims` and `set_claims` take a mapping of claim names to values. `mode` must be `pre_mcp_call`, written as a string or as a one-item list.

Any other value is an error that names the key, and so is a value the signer cannot use, such as `ttl_seconds: 0`. When an admin saves the guardrail, `POST /guardrails` answers `400` and an update answers `422`, so the bad value never goes live.

```bash
curl -X POST http://localhost:4000/guardrails \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "guardrail": {
      "guardrail_name": "mcp-jwt-signer",
      "litellm_params": {
        "guardrail": "mcp_jwt_signer",
        "mode": "pre_mcp_call",
        "default_on": true,
        "ttl_seconds": "5m"
      }
    }
  }'
```

```json
{"detail": "Guardrail configuration error: MCPJWTSigner: 'ttl_seconds' must be a number of seconds"}
```

A guardrail in `config.yaml` gets the same check at startup. With `fail_startup_on_invalid_guardrail: true` under `general_settings`, the proxy [refuses to start](./proxy/guardrails/quick_start#refuse-to-start-when-a-guardrail-fails-to-load) and the error names the key. Without that setting, and for a guardrail stored in the database, the guardrail still loads but refuses to sign and publishes no key in the JWKS. MCP calls through it fail instead of reaching the MCP server unsigned. The client sees a failed tool listing, or a `500` that names only the guardrail, and the proxy log names the key:

```text
MCPJWTSigner guardrail 'mcp-jwt-signer' has an invalid configuration and refuses to sign MCP and A2A requests until it is fixed: MCPJWTSigner: 'ttl_seconds' must be a number of seconds
```

An unsupported `mode` is the exception. Without the setting, the proxy logs the error and starts without that guardrail.

---

## Thread IdP identity into MCP JWTs

By default the outbound JWT `sub` is LiteLLM's internal `user_id`. If your users authenticate with Okta, Azure AD, or another IdP, the MCP server sees a LiteLLM-internal ID rather than the user's email or employee ID.

With verify+re-sign, LiteLLM validates the incoming IdP token first, then builds the outbound JWT using the real identity claims from that token. The MCP server gets the user's actual identity without ever having to trust the original IdP directly.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true
      issuer: "https://my-litellm.example.com"

      # Validate the incoming Bearer token against the IdP
      access_token_discovery_uri: "https://login.microsoftonline.com/{tenant}/v2.0/.well-known/openid-configuration"
      verify_issuer: "https://login.microsoftonline.com/{tenant}/v2.0"
      verify_audience: "api://my-app"

      # Which claim to use for `sub` in the outbound JWT — first non-empty value wins
      end_user_claim_sources:
        - "token:sub"       # from the verified incoming JWT
        - "token:email"     # fallback to email
        - "litellm:user_id" # last resort: LiteLLM's internal user_id
```

If the incoming token is **opaque** rather than a JWT (some IdPs issue these), add an introspection endpoint. LiteLLM will POST the token to it (RFC 7662) and use the returned claims:

```yaml
      token_introspection_endpoint: "https://idp.example.com/oauth2/introspect"
```

**Supported `end_user_claim_sources` values:**

| Source | Resolves to |
|--------|-------------|
| `token:<claim>` | Any claim from the verified incoming JWT (e.g. `token:sub`, `token:email`, `token:oid`) |
| `litellm:user_id` | LiteLLM's internal user ID |
| `litellm:email` | User email from LiteLLM auth context |
| `litellm:end_user_id` | End-user ID if set separately |
| `litellm:team_id` | Team ID from LiteLLM auth context |

---

## Block callers missing required attributes

Some MCP servers expose sensitive operations that should only be reachable by verified employees, not service accounts and not external API keys. You can enforce this at the LiteLLM layer so the MCP server never receives the request at all.

`required_claims` rejects with `403` if the incoming token is missing any listed claim. `optional_claims` forwards claims that are useful but not mandatory.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true

      access_token_discovery_uri: "https://idp.example.com/.well-known/openid-configuration"

      # Service accounts without `employee_id` are blocked before the tool runs
      required_claims:
        - "sub"
        - "employee_id"

      # Forward these into the outbound JWT when present — skipped silently if absent
      optional_claims:
        - "groups"
        - "department"
```

**What the client sees when blocked:**
```text
HTTP 403
{ "error": "MCPJWTSigner: incoming token is missing required claims: ['employee_id']. Configure the IdP to include these claims." }
```

---

## Add custom metadata to every JWT

Your MCP server may need context that LiteLLM doesn't carry natively: which deployment sent the request, a tenant ID, an environment tag. Use claim operations to inject, override, or strip claims from the outbound JWT.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true

      # add: insert only when the key is not already in the JWT
      add_claims:
        deployment_id: "prod-us-east-1"
        tenant_id: "acme-corp"

      # set: always override — even if the claim came from the incoming token
      set_claims:
        env: "production"

      # remove: strip claims the MCP server shouldn't see
      remove_claims:
        - "nbf"   # some validators reject nbf; remove it if yours does
```

Operations run in order: `add_claims` → `set_claims` → `remove_claims`. `set_claims` always wins over `add_claims`; `remove_claims` beats both.

---

## AWS Bedrock AgentCore Gateway

Bedrock AgentCore Gateway uses two separate JWTs: one to authenticate the transport connection and another to authorize tool calls. They need different `aud` values and TTLs, so a single JWT won't work for both.

LiteLLM can issue both in one hook and inject them into separate headers:

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true
      issuer: "https://my-litellm.example.com"
      audience: "mcp-resource"   # for the MCP resource layer
      ttl_seconds: 300

      # Second JWT for the transport channel — same sub/act/scope, different aud + TTL
      channel_token_audience: "bedrock-agentcore-gateway"
      channel_token_ttl: 60      # transport tokens should be short-lived
```

LiteLLM injects two headers on every tool call:
- `Authorization: Bearer <resource-token>` — audience `mcp-resource`, TTL 300s
- `x-mcp-channel-token: Bearer <channel-token>` — audience `bedrock-agentcore-gateway`, TTL 60s

Both tokens are signed with the same LiteLLM key, so your MCP server only needs to trust one JWKS endpoint.

---

## Control which scopes go into the JWT

By default LiteLLM generates least-privilege scopes per request:
- Tool call → `mcp:tools/call mcp:tools/{name}:call`
- List tools → `mcp:tools/call mcp:tools/list`

If your MCP server does its own scope enforcement and needs a specific format, set `allowed_scopes` to replace auto-generation entirely:

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true

      allowed_scopes:
        - "mcp:tools/call"
        - "mcp:tools/list"
        - "mcp:admin"
```

Every JWT carries exactly those scopes regardless of which tool is being called.

---

## Debug JWT rejections

Your MCP server is returning 401 and you're not sure what's in the JWT. Enable `debug_headers` and LiteLLM adds a `x-litellm-mcp-debug` response header with the key claims that were signed:

```yaml title="config.yaml"
guardrails:
  - guardrail_name: mcp-jwt-signer
    litellm_params:
      guardrail: mcp_jwt_signer
      mode: pre_mcp_call
      default_on: true
      debug_headers: true
```

Response header:
```
x-litellm-mcp-debug: v=1; kid=a3f1b2c4d5e6f708; sub=alice@corp.com; iss=https://my-litellm.example.com; exp=1712345678; scope=mcp:tools/call mcp:tools/get_weather:call
```

Check that `kid` matches what the MCP server fetched from JWKS, `iss`/`aud` match your server's expected values, and `exp` hasn't passed. Disable in production, since the header leaks claim metadata.

---

## JWT claims reference

| Claim | Value |
|-------|-------|
| `iss` | `issuer` config value (or request base URL) |
| `aud` | `audience` config value, a string or a list (default: `"mcp"`) |
| `sub` | Resolved via `end_user_claim_sources` (default: `user_id` → api-key hash → `"litellm-proxy"`) |
| `act.sub` | `team_id` → `org_id` → `"litellm-proxy"` (RFC 8693 delegation) |
| `email` | `user_email` from LiteLLM auth context (when available) |
| `scope` | Auto-generated per tool call, or `allowed_scopes` when set |
| `iat`, `exp`, `nbf` | Standard timing claims (RFC 7519) |

---

## Limitations

- **OpenAPI-backed MCP servers** (`spec_path` set) do not support JWT injection. LiteLLM logs a warning and skips the header. Use SSE/HTTP transport servers to get full JWT injection.
- The keypair is **in-memory by default** and rotated on each restart unless `MCP_JWT_SIGNING_KEY` is set. Each signer and each worker generates its own key, so set `MCP_JWT_SIGNING_KEY` when you run more than one worker or instance. FastMCP's `JWTVerifier` handles key rotation transparently via JWKS key ID matching.

---

## Related

- [MCP Guardrails](./mcp_guardrail) — PII masking and blocking for MCP calls
- [MCP OAuth](./mcp_oauth) — upstream OAuth2 for MCP server access
- [MCP AWS SigV4](./mcp_aws_sigv4) — AWS-signed requests to MCP servers
