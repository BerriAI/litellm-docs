---
title: Authenticate SPIFFE workloads
sidebar_label: SPIFFE workloads
description: Let workloads call LiteLLM with the JWT-SVIDs they get from SPIRE, mapped to Virtual Keys for model access, budgets, and spend tracking.
---

# Authenticate SPIFFE workloads

<SinceVersion v="1.116.0" />

<EnterpriseFeature feature="JWT authentication" />

Let services and agents call LiteLLM with the [SPIFFE](https://spiffe.io/docs/latest/spiffe-about/overview/) identity they already have. A workload sends its short-lived JWT-SVID as the bearer token, so you do not distribute or rotate a LiteLLM key for it.

## How it works

SPIFFE gives each workload an ID such as `spiffe://example.org/agents/research-bot`. An issuer such as [SPIRE](https://spiffe.io/docs/latest/spire-about/) proves that ID in a signed token called a JWT-SVID. LiteLLM verifies it through [JWT authentication](./token_auth.md), with extra rules for issuers that set `spiffe_trust_domain`.

LiteLLM checks the signature, issuer, audience, and expiry, then checks that `sub` is a SPIFFE ID in the issuer's trust domain. The ID maps to a [Virtual Key](./virtual_keys.md), which supplies the workload's models, MCP servers, budget, and rate limits.

## Prerequisites

You need a proxy with a PostgreSQL database and a model named `my-model`, and a SPIRE deployment with your workloads registered. LiteLLM must be able to reach the SPIRE [OIDC Discovery Provider](https://github.com/spiffe/spire/blob/main/support/oidc-discovery-provider/README.md), which publishes the public signing keys.

Set `jwt_issuer` in the SPIRE server configuration to the OIDC Discovery Provider's URL. SPIRE leaves `iss` out of its tokens when `jwt_issuer` is unset, and LiteLLM uses `iss` to select the trust domain.

```hcl title="server.conf"
server {
  trust_domain = "example.org"
  jwt_issuer   = "https://spire-oidc.example.org"
}
```

## Setup

### 1. Trust the SPIFFE issuer

Add the issuer and its trust domain to your proxy configuration, then restart LiteLLM.

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://spire-oidc.example.org"
        jwks_url: "https://spire-oidc.example.org/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "example.org"
```

An issuer with `spiffe_trust_domain` looks up the Virtual Key by `sub`, which holds the SPIFFE ID, and returns `403` to a workload whose ID has no mapping. To change either default, set `virtual_key_claim_field` or `unregistered_jwt_client_behavior` on the issuer entry. These issuers do not read the global values of the two settings.

:::warning Keep rejecting unmapped workloads

Any `unregistered_jwt_client_behavior` other than `reject` can let in a workload that has no mapping. With `fallback_team_mapping`, that workload can call every model on the proxy unless you [enforce team or role access](./access_management/jwt_permissions.md). Under those values, deleting a mapping does not revoke access. Only [blocking the Virtual Key](./virtual_keys.md) does.

:::

Give LiteLLM its own audience, and do not reuse it for another service. A service that receives a JWT-SVID can replay it to any other service that accepts the same audience until the token expires.

### 2. Create a key for the workload

The key holds the workload's permissions. The workload never sees it.

```bash
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key_alias": "research-bot", "models": ["my-model"], "max_budget": 50}'
```

### 3. Map the SPIFFE ID to the key

```bash
curl -X POST 'http://localhost:4000/jwt/key/mapping/new' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
    "jwt_issuer": "https://spire-oidc.example.org",
    "jwt_claim_name": "sub",
    "jwt_claim_value": "spiffe://example.org/agents/research-bot",
    "key": "<key-from-step-2>"
  }'
```

The match is exact and case-sensitive. There are no wildcard or path-prefix mappings, so register each SPIFFE ID. Use an ID that is stable for a service or agent. An ID that changes for every job needs a new mapping each time.

## Test authentication

From the workload, fetch a JWT-SVID for LiteLLM's audience and send it as the bearer token.

```bash
JWT_SVID="$(spire-agent api fetch jwt \
  -audience litellm-proxy \
  -socketPath /tmp/spire-agent/public/api.sock \
  -output json | jq -r '.[0].svids[0].svid')"

curl 'http://localhost:4000/v1/chat/completions' \
  -H "Authorization: Bearer $JWT_SVID" \
  -H 'Content-Type: application/json' \
  -d '{"model": "my-model", "messages": [{"role": "user", "content": "Hello"}]}'
```

The same token works for `/v1/responses`, `/v1/messages`, and MCP requests to `/mcp/`. Spend appears on the mapped key.

JWT-SVIDs are short-lived. Fetch a new one from the Workload API before the current one expires instead of storing it in an environment variable.

## Trust more than one domain

Add one `issuers` entry for each trust domain. LiteLLM verifies each token only with the keys of its own issuer, so one domain cannot sign an ID that belongs to another.

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://spire-oidc.example.org"
        jwks_url: "https://spire-oidc.example.org/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "example.org"
      - issuer: "https://spire-oidc.partner.example"
        jwks_url: "https://spire-oidc.partner.example/keys"
        audience: "litellm-proxy"
        spiffe_trust_domain: "partner.example"
```

Once an entry sets `spiffe_trust_domain`, LiteLLM refuses any token with a SPIFFE ID in `sub` whose `iss` matches no entry. `issuers` is not an allowlist for other tokens. A token without a SPIFFE ID whose `iss` matches no entry falls back to the global JWT settings. Leave `JWT_PUBLIC_KEY_URL` and `litellm_jwtauth.public_key_url` unset when only these issuers should authenticate.

## What LiteLLM checks {#what-litellm-checks}

These rules apply to an issuer with `spiffe_trust_domain`. Other issuers keep the normal [JWT rules](./jwt_auth_reference.md#provider-compatibility).

| Part of the token | Rule |
| --- | --- |
| `sub` | Required. A valid SPIFFE ID in the issuer's trust domain, with `spiffe://` and the trust domain in lowercase. Subdomains do not match. |
| `aud` | Required. Contains the configured `audience`. |
| `exp` | Required, and not in the past. |
| Algorithm | RS256, RS384, RS512, ES256, ES384, PS256, PS384, or PS512. |
| `typ` header | `JWT` or `JOSE` when present. |
| Signing key | Its `use` is `jwt-svid`, `sig`, or absent. X.509-SVID keys are never used. |

`spiffe_trust_domain` is the bare lowercase name, such as `example.org`, without `spiffe://`. LiteLLM does not start when the name is invalid or null, which includes an `os.environ/` reference to an unset variable. It also does not start when `disable_audience_validation` is `true` on the same issuer, or when another entry has the same `issuer`.

## Limitations

LiteLLM accepts JWT-SVIDs only. It does not accept X.509-SVIDs or read a SPIFFE ID from a client certificate, and it does not use the Workload API to get an SVID of its own for calls to model providers or MCP servers. To require client certificates at your ingress, see [Client Authentication with mTLS](./deploy/mtls.md).

ES512 and ML-DSA signatures are not supported.

A SPIFFE issuer turns on Virtual Key mapping, which affects the whole proxy and not only SPIFFE workloads. While any issuer sets `spiffe_trust_domain`, LiteLLM does not accept an [ID-JAG](./id_jag/resource_app.md) at `POST /token`, and the MCP gateway does not exchange identity provider tokens for LiteLLM credentials. It also refuses [Agent Identity](./agent_identity/overview.md) agents that authenticate with an Okta or Microsoft Entra token. To use those features, run SPIFFE authentication on a separate proxy.

## Key rotation

LiteLLM caches the issuer's signing keys for `public_key_ttl` seconds, 600 by default, and does not fetch them early for an unknown `kid`. SPIRE publishes a new key before it signs with it, so scheduled rotation works without a gap. If you activate a new authority by hand, wait at least `public_key_ttl` between preparing and activating it.

A key that you revoke in SPIRE stays trusted until the cache expires, and for up to `public_key_stale_ttl` longer if LiteLLM cannot reach the issuer. To stop one workload immediately, [block its Virtual Key](./virtual_keys.md). Deleting its mapping also works while the issuer rejects unmapped workloads, which is the default. See [key caching](./jwt_auth_reference.md#caching-public-keys).

## Troubleshooting

| Error | What to check |
| --- | --- |
| `401` `Issuer (iss) matches no configured SPIFFE issuer` | The token's `iss` is absent or matches no issuer entry. Set `jwt_issuer` in SPIRE, and compare it with `issuer` exactly, including any trailing slash. |
| `401` `No matching public key found` | The token was signed by a key LiteLLM has not fetched. After a manual rotation, wait for `public_key_ttl`. |
| `401` `Audience doesn't match` | Request the token with the configured `audience`. |
| `401` `Subject (sub) is not a SPIFFE ID` | The issuer signed a token that is not a JWT-SVID, or the scheme or trust domain in `sub` has uppercase letters. |
| `401` `Subject (sub) is not in the issuer's SPIFFE trust domain` | The ID belongs to another trust domain. Check `spiffe_trust_domain` and which issuer signed the token. |
| `401` `Token Expired` | Fetch a new JWT-SVID. |
| `403` `JWT Key Mapping: No registered mapping` | The token is valid, but its SPIFFE ID has no mapping. Compare `jwt_claim_value` with the full ID, including case. |

## Related guides

See [Map identities to Virtual Keys](./jwt_key_mapping.md) to update or delete mappings, and the [JWT configuration reference](./jwt_auth_reference.md) for every issuer setting.
