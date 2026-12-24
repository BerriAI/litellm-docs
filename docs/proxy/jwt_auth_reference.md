# JWT configuration reference

{/* keep-version-note */}

Use this reference after [connecting your identity provider](./token_auth.md). Map the verified claims to [users and teams](./jwt_user_team_auth.md) or an [existing Virtual Key](./jwt_key_mapping.md). Configure resource and route permissions in [Access Management](./access_management/jwt_permissions.md).

<EnterpriseFeature feature="JWT-based Auth" />

## Multiple identity providers {#multiple-oidc-providers}

### Per-issuer configuration {#per-issuer-claim-mapping}

Configure `litellm_jwtauth.issuers` when you trust multiple providers or need different claim mappings for each provider. LiteLLM matches the token's `iss` to an entry, then validates its signature, issuer, and audience using that entry.

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_upsert: true
    issuers:
      - issuer: "https://keycloak.example.com/realms/my-realm"
        audience: "litellm-proxy"
        user_id_jwt_field: "sub"
        user_email_jwt_field: "email"
        team_ids_jwt_field: "groups"
      - issuer: "https://workloads.example.com"
        jwks_url: "https://workloads.example.com/.well-known/jwks.json"
        audience: "litellm-proxy"
        team_id_jwt_field: "sub"
```

The first provider's `sub` identifies a user; the second provider's `sub` identifies a team. Configure [permissions for the resolved identity](./access_management/jwt_permissions.md) alongside these mappings.

| Field | Behavior |
| --- | --- |
| `issuer` | Required. Exact expected `iss` value, including its scheme and trailing slash, or `https://*.tokens.sts.global.api.aws` for AWS Outbound Identity Federation across accounts in one AWS Organization. |
| `audience` | Expected audience. Required unless `disable_audience_validation: true` is set. |
| `disable_audience_validation` | Explicitly skip the audience check. Cannot be combined with `audience`, `spiffe_trust_domain`, or `aws_org_id`. |
| `jwks_url` | Optional JWKS URL. Otherwise LiteLLM reads the issuer's OIDC discovery document and follows `jwks_uri`. Cannot be set with `https://*.tokens.sts.global.api.aws`. |
| `aws_org_id` | <SinceVersion v="1.116.0" /> AWS Organization ID (such as `o-abc1234567`) required in `claims["https://sts.amazonaws.com/"]["org_id"]` after signature and audience verification. Required when `issuer` is `https://*.tokens.sts.global.api.aws`. |
| `spiffe_trust_domain` | <SinceVersion v="1.116.0" /> The SPIFFE trust domain this issuer signs for, such as `example.org`. When set, LiteLLM accepts only JWT-SVIDs for IDs in that domain, and this issuer's `virtual_key_claim_field` and `unregistered_jwt_client_behavior` default to `sub` and `reject` instead of the global values. See [Authenticate SPIFFE workloads](./spiffe_auth.md). |
| Claim mappings | `user_id_jwt_field`, `user_email_jwt_field`, `team_id_jwt_field`, `team_ids_jwt_field`, `org_id_jwt_field`, and `end_user_id_jwt_field` override their global counterparts for this issuer. |

Mappings omitted from an issuer entry fall back to global `litellm_jwtauth` settings. Move mappings into the issuer entries when a claim has different meanings across providers.

### AWS Outbound Identity Federation across an AWS Organization {#aws-outbound-identity-federation}

<SinceVersion v="1.116.0" />

AWS STS `GetWebIdentityToken` issues a distinct `iss` URL per AWS account (`https://<account-slug>.tokens.sts.global.api.aws`). To accept tokens from every account in an AWS Organization without listing each account separately, configure the literal wildcard `https://*.tokens.sts.global.api.aws` with `aws_org_id` and an explicit `audience`.

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://*.tokens.sts.global.api.aws"
        audience: "https://litellm.example.com"
        aws_org_id: "o-abc1234567"
        user_id_jwt_field: "sub"
```

LiteLLM matches only single-label lowercase HTTPS hosts under `.tokens.sts.global.api.aws`, fetches OIDC discovery from the token's concrete `iss`, verifies the signature, issuer, audience, and time claims, and then requires `claims["https://sts.amazonaws.com/"]["org_id"]` to equal `aws_org_id`. Tokens missing that claim or belonging to another organization are rejected with `401`. Exact issuer entries take precedence over the wildcard if you need account-specific overrides. Mapping `user_id_jwt_field: "sub"` attributes requests to each caller's IAM role ARN (`arn:aws:iam::<account>:role/<RoleName>`).

:::important

`issuers` is routing configuration, not an allowlist. An unmatched `iss` falls back to the global `JWT_PUBLIC_KEY_URL`, `JWT_ISSUER`, and `JWT_AUDIENCE` path, where `litellm_jwtauth.public_key_url` and `litellm_jwtauth.audience` replace their environment variables when set. Leave both key URL settings unset if only the configured issuers should authenticate.

:::

### Shared JWKS list

`JWT_PUBLIC_KEY_URL` also accepts comma-separated JWKS or discovery URLs:

```bash
export JWT_PUBLIC_KEY_URL="https://provider-a.example.com/.well-known/openid-configuration,https://provider-b.example.com/.well-known/jwks.json"
```

This path searches URLs in order and uses the first key matching the token header's `kid`. The `iss` claim does not select the provider. All providers share the same claim mappings and the single global `JWT_ISSUER` and `JWT_AUDIENCE` values. If two providers publish the same `kid`, the first matching key wins, even when it belongs to the wrong provider.

Prefer per-issuer configuration when you need to verify different issuers or audiences.

### Supported tokens {#provider-compatibility}

LiteLLM accepts asymmetric signatures using RS256/384/512, PS256/384/512, ES256/384/512, and EdDSA. HMAC algorithms (`HS*`) are rejected. Providers must publish their keys as JWKS, either directly or through OIDC discovery.

A token's `kid` selects a key in the JWKS. A token without `kid` can match a key set containing exactly one key. LiteLLM validates the signature and expiry, plus `nbf` and `iat` when present. Global issuer and audience checks are enabled only when their environment variables are set; per-issuer entries require an audience or an explicit opt-out.

## Sign in through an identity-aware proxy

Set `general_settings.litellm_key_header_name` to the assertion header your identity-aware proxy sends. With JWT auth enabled, LiteLLM accepts either the raw JWT or `Bearer <JWT>` in that header. The same JWT validation, user and team mapping, and route permissions apply to inference and management APIs. The assertion takes precedence when present and is removed from upstream requests and redacted in logged headers. If it is absent, the usual LiteLLM credential headers still work.

Use network rules or your identity-aware proxy's origin protection to make LiteLLM reachable only through the identity-aware proxy. This prevents someone with a leaked, still-valid assertion from replaying it directly against LiteLLM.

Configure your identity-aware proxy to replace any assertion header supplied by the client. Use the exact issuer and audience configured for your application. Map a stable identity claim to an authorized LiteLLM user or team.

The standalone Rust gateway does not yet support `litellm_key_header_name`. Use the Python-backed proxy for this setup.

IAP sign-in does not support MCP yet. Existing MCP JWT authentication is unchanged. An IAP dashboard session cannot issue standalone LiteLLM credentials for native clients.

For the dashboard, put both the UI and its API behind the identity-aware proxy. When the login page receives an assertion, it redirects to `/sso/key/generate` to validate the JWT and start a dashboard session. The proxy must attach an assertion to each dashboard API request; the dashboard session does not replace it. Include `/sso/key/generate` in any JWT route allowlist that applies to your dashboard users, and grant their normal dashboard API permissions. Dashboard sign-in requires a mapped LiteLLM user, a configured database and a proxy master key. The `restricted_sso_group` dashboard mode continues to require the existing SSO flow.

LiteLLM uses deployment credentials by default. To allow separate caller-supplied provider credentials on supported routes, configure `forward_llm_provider_auth_headers` and the applicable provider forwarding settings. The IAP assertion is for LiteLLM authentication only.

For IAP-authenticated HTTP requests and WebSocket upgrades, browser origins must match the proxy's origin or an explicit entry in `LITELLM_CORS_ORIGINS`. A wildcard does not admit credentialed requests. Clients with no `Origin` header can still connect unless the request is marked cross-site. Passthrough routes do not forward the incoming `Cookie` header when the request uses the IAP assertion, even with `forward_headers: true`.

For Cloudflare Access, use your team's domain and the application's Audience (AUD) tag:

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_key_header_name: Cf-Access-Jwt-Assertion
  litellm_jwtauth:
    issuers:
      - issuer: "https://<team>.cloudflareaccess.com"
        jwks_url: "https://<team>.cloudflareaccess.com/cdn-cgi/access/certs"
        audience: "<application-aud-tag>"
        user_id_jwt_field: sub
```

For another proxy, use the same structure and replace the header and issuer entry with the values below.

| Proxy | Header | Issuer | JWKS URL | Audience |
| --- | --- | --- | --- | --- |
| Google Cloud IAP | `X-Goog-IAP-JWT-Assertion` | `https://cloud.google.com/iap` | `https://www.gstatic.com/iap/verify/public_key-jwk` | The signed header audience for your backend, for example `/projects/<project-number>/global/backendServices/<backend-service-id>`. |
| Pomerium | `X-Pomerium-Jwt-Assertion` | The exact `iss` configured for the route. | Your Pomerium deployment's `/.well-known/pomerium/jwks.json` endpoint. | The exact `aud` assigned to the route. |
| OAuth2 Proxy | `X-Forwarded-Access-Token` with `--pass-access-token` | Your OAuth provider's exact `iss`. | The provider's JWKS URL. | The JWT access token's audience for this service. This requires a signed JWT access token, not an opaque access token. |

AWS Application Load Balancer's `x-amzn-oidc-data` assertion is not supported by this setup. LiteLLM supports ES256 with JWKS, but ALB publishes a PEM key at a separate URL for each `kid` and places fields such as expiry and the signer in the JWT header. Do not point `jwks_url` at the ALB key endpoint.

## Key caching and provider outages {#caching-public-keys}

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    public_key_ttl: 600
    public_key_stale_ttl: 3600
```

JWKS and discovery responses are cached for `public_key_ttl` seconds, using Redis when configured or the in-process cache otherwise. A missing `kid` does not refresh the keys before that TTL expires.

For transport failures such as DNS, TLS, or timeouts, LiteLLM retries up to three times, then caches the outage for 30 seconds. It can use a previously successful response until its age exceeds `public_key_ttl + public_key_stale_ttl`. Otherwise authentication fails with `503`. Set `public_key_stale_ttl: 0` to reject requests as soon as the normal cache expires during an outage.

Non-200 responses and invalid response bodies do not use retries or stale keys and result in `401`. A provider failure also stops a shared-JWKS-list search; LiteLLM does not continue to later URLs after that error.

## Claim mappings {#tracking-end-users--internal-users--team--org}

All settings below go under `general_settings.litellm_jwtauth`. Identity claim fields default to unset. Paths support nested claims with dot notation, such as `user.email`. Escape literal dots in a claim name, such as `'kubernetes\.io.namespace'`.

| Setting | Maps a claim to |
| --- | --- |
| `user_id_jwt_field` | A LiteLLM user ID, for example `sub`. |
| `user_email_jwt_field` | A user's email, for example `email`. |
| `team_id_jwt_field` | One LiteLLM team ID. There is no implicit `client_id` mapping. |
| `team_ids_jwt_field` | A list of LiteLLM team IDs, for example `groups`. |
| `team_alias_jwt_field` | An existing team's unique `team_alias`. |
| `org_id_jwt_field` | A LiteLLM organization ID. |
| `org_alias_jwt_field` | An existing organization's unique `organization_alias`. |
| `end_user_id_jwt_field` | An end-user ID for customer spend attribution. The verified claim takes precedence over a customer ID supplied in request headers or body. |
| `customer_org_alias_jwt_field`, `customer_member_id_jwt_field`, `customer_team_id_jwt_field` | Customer Management organization alias, member ID, and optional customer-team selection. Available globally and per issuer. When any of them is mapped, JWT requests ignore the customer headers. See [customer identity through JWT claims](./customer_management/jwt-customer-identity.md). |
| `agent_id_jwt_field` | A registered agent's ID or name. See [registered agents](#bind-jwts-to-registered-agents). |

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_jwt_field: "user.id"
    user_email_jwt_field: "user.email"
    team_id_jwt_field: "tenant.team_id"
    org_id_jwt_field: "organization.id"
    end_user_id_jwt_field: "customer.id"
```

Use [user and team provisioning settings](./jwt_user_team_auth.md#2-map-the-claims) to control whether missing user records are created. `team_id_upsert: true` can create a missing team; leave it disabled when administrators must define team policies before access is granted. See [legacy customer ID precedence](./legacy_end_users.md#1-make-llm-api-call-w-customer-id) for JWT end-user tracking, or [Customer Management](./customers.md) for the recommended spend tracking setup from v1.111.

If the JWT identifies the app but not the customer, see [how to send a JWT and customer headers together](./customer_management/jwt-customer-identity.md#app-jwt-customer-headers).

## Add custom validation {#custom-jwt-validate}

`custom_validate` receives the verified claims. Raise an exception to reject the token and return `True` to accept it.

```python title="custom_validate.py"
from typing import Any, Literal


def validate_tenant(token: dict[str, Any]) -> Literal[True]:
    if token.get("tenant_id") != "my-tenant":
        raise ValueError("Invalid JWT tenant")
    return True
```

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_jwt_field: "sub"
    custom_validate: custom_validate.validate_tenant
```

Keep the module available to the proxy alongside your configuration. Custom validation is an additional check; signature, issuer, and audience validation still belong in the shared setup.

## Authenticate Kubernetes workloads {#kubernetes-serviceaccount-authentication}

Use a projected Kubernetes ServiceAccount token as the bearer token. Your proxy must be able to fetch the cluster issuer's OIDC discovery document and JWKS.

### 1. Trust the cluster issuer

Get the issuer URL from your cluster configuration, then configure LiteLLM with that exact issuer and a dedicated audience:

```bash
export JWT_PUBLIC_KEY_URL="https://your-cluster-issuer/.well-known/openid-configuration"
export JWT_ISSUER="https://your-cluster-issuer"
export JWT_AUDIENCE="litellm-proxy"
```

Map the token's namespace to a LiteLLM team alias:

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    team_alias_jwt_field: 'kubernetes\.io.namespace'
```

### 2. Resolve the namespace's team

The `my-app` namespace must match an existing LiteLLM team's `team_alias`. [Create the team and assign its model access](./access_management/llm.md#give-a-team-access) before testing. Use `my-app` as its alias and include the configured `my-model` model. For API setup and team enforcement settings, see [JWT team permissions](./access_management/jwt_permissions.md#control-model-access-with-teams).

### 3. Mount a token with the matching audience

Create the ServiceAccount and Pod in an existing `my-app` namespace. Replace `your-application-image` with your workload image.

```yaml
apiVersion: v1
kind: ServiceAccount
metadata:
  name: llm-client
  namespace: my-app
---
apiVersion: v1
kind: Pod
metadata:
  name: llm-client
  namespace: my-app
spec:
  serviceAccountName: llm-client
  containers:
    - name: app
      image: your-application-image
      volumeMounts:
        - name: litellm-token
          mountPath: /var/run/secrets/litellm
          readOnly: true
  volumes:
    - name: litellm-token
      projected:
        sources:
          - serviceAccountToken:
              path: token
              audience: litellm-proxy
              expirationSeconds: 3600
```

Kubernetes rotates the projected token. Read the mounted file when sending requests so the application uses the current token. See [Kubernetes ServiceAccount token projection](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/#serviceaccount-token-volume-projection) for cluster requirements and rotation behavior.

### 4. Call LiteLLM from the pod

Replace the proxy hostname with your deployment's address:

```bash
curl 'http://litellm:4000/v1/chat/completions' \
  -H "Authorization: Bearer $(cat /var/run/secrets/litellm/token)" \
  -H 'Content-Type: application/json' \
  -d '{"model":"my-model","messages":[{"role":"user","content":"Hello"}]}'
```

To track individual ServiceAccounts as users as well, add `user_id_jwt_field: "sub"` and `user_id_upsert: true`. The ServiceAccount subject has the form `system:serviceaccount:my-app:llm-client`.

## Authenticate AWS IAM workloads {#aws-iam-workload-authentication}

In this tutorial, you will give an AWS workload access to the `data-platform` LiteLLM team using a short-lived AWS STS token. The team ID appears in the IAM policy and in a signed token claim. LiteLLM uses that claim to apply the team's model permissions, budget, and spend tracking.

**IAM policy allows `data-platform` → AWS signs the team tag → LiteLLM resolves team `data-platform`**

You create the team once and configure LiteLLM to read `litellm_team_id` from AWS tokens. No Virtual Key or role-ARN mapping is required. AWS still includes the calling identity in `sub`, but this tutorial uses the team tag to select the LiteLLM team.

This works with credentials from an EC2 instance role, ECS task role, Lambda execution role, or a local AWS profile. AWS calls this [outbound identity federation](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound.html).

### Before you begin

Use a running LiteLLM Enterprise proxy with JWT authentication available, a PostgreSQL database, and a model named `my-model`. Replace that name below if your proxy uses a different model. Install AWS CLI v2, Python 3, and `jq`. Update the CLI if it does not recognize `get-web-identity-token` or its `--tags` option.

For the one-time setup, use a LiteLLM credential permitted to create teams; these examples use the proxy's master key. The AWS setup needs `iam:GetOutboundWebIdentityFederationInfo`, plus `iam:EnableOutboundWebIdentityFederation` if federation is disabled and `iam:PutRolePolicy` on the workload role if you add the policy in step 3. The workload needs `sts:GetWebIdentityToken` and `sts:TagGetWebIdentityToken`, restricted to its assigned team.

The examples use `http://localhost:4000` for a local proxy. Use your proxy's HTTPS URL when calling it over a network. Keep the master key in the setup terminal; the workload only needs its AWS credentials, team ID, and proxy URL.

In your setup terminal, set your AWS profile and the proxy connection:

```bash
export AWS_SETUP_PROFILE="your-setup-profile"
export AWS_REGION="us-west-1"
export LITELLM_PROXY_URL="http://localhost:4000"
export LITELLM_MASTER_KEY="<your-proxy-master-key>"
export TEAM_ID="data-platform"

# For an IAM Identity Center profile, sign in first.
aws sso login --profile "$AWS_SETUP_PROFILE"
aws sts get-caller-identity --profile "$AWS_SETUP_PROFILE"
```

### 1. Find your AWS account's issuer

Check whether outbound identity federation is already enabled:

```bash
aws iam get-outbound-web-identity-federation-info \
  --profile "$AWS_SETUP_PROFILE"
```

If AWS returns `FeatureDisabled`, enable it once for this account, then repeat the check:

```bash
aws iam enable-outbound-web-identity-federation \
  --profile "$AWS_SETUP_PROFILE"
```

An enabled account returns an issuer and `JwtVendingEnabled: true`:

```json
{
  "IssuerIdentifier": "https://<id>.tokens.sts.global.api.aws",
  "JwtVendingEnabled": true
}
```

Save the issuer for the remaining steps. Do not disable and re-enable federation to repeat the tutorial; that replaces the account's signing keys.

```bash
export AWS_ISSUER="$(aws iam get-outbound-web-identity-federation-info \
  --profile "$AWS_SETUP_PROFILE" \
  --query IssuerIdentifier --output text)"
```

### 2. Create the LiteLLM team

Create a team with the readable ID `data-platform`, access to `my-model`, and a shared $50 budget:

```bash
jq -n --arg team_id "$TEAM_ID" \
  '{team_id:$team_id, team_alias:"Data Platform", models:["my-model"], max_budget:50}' \
  | curl --fail-with-body -sS \
      "$LITELLM_PROXY_URL/team/new" \
      -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
      -H 'Content-Type: application/json' \
      --data-binary @- \
  | jq '{team_id, team_alias, models, max_budget}'
```

Expect `team_id: "data-platform"`. If your team already exists, skip creation and set `TEAM_ID` to its existing ID. Use that same ID in the IAM policy and workload commands below. `team_alias` is a display name; it is not used for authorization.

### 3. Allow the workload to request tokens for this team

Save this policy as `litellm-token-policy.json`. Replace all three `data-platform` values if you use a different team ID. Attach this policy to a workload role dedicated to this team.

**The team ID goes in `Condition`, not `Resource`.** AWS requires `"Resource": "*"` for these STS actions because they do not support resource-level permissions. The `aws:RequestTag/litellm_team_id` condition controls which team the workload can put in its token. See the [AWS STS authorization reference](https://docs.aws.amazon.com/service-authorization/latest/reference/list_sts.html).

```json title="litellm-token-policy.json"
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IssueTeamToken",
      "Effect": "Allow",
      "Action": "sts:GetWebIdentityToken",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        },
        "ForAllValues:StringEquals": {
          "sts:IdentityTokenAudience": "litellm-proxy",
          "aws:TagKeys": ["litellm_team_id"]
        },
        "Null": { "sts:IdentityTokenAudience": "false" }
      }
    },
    {
      "Sid": "IncludeTeamTag",
      "Effect": "Allow",
      "Action": "sts:TagGetWebIdentityToken",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        },
        "ForAllValues:StringEquals": {
          "aws:TagKeys": ["litellm_team_id"]
        }
      }
    },
    {
      "Sid": "DenyWrongOrMissingTeam",
      "Effect": "Deny",
      "Action": ["sts:GetWebIdentityToken", "sts:TagGetWebIdentityToken"],
      "Resource": "*",
      "Condition": {
        "StringNotEquals": {
          "aws:RequestTag/litellm_team_id": "data-platform"
        }
      }
    }
  ]
}
```

Both actions are required to issue a token with request tags. The explicit Deny blocks a different or missing team ID even if another policy grants broader token access. It also applies to this role's token requests for other services, so use a role dedicated to this flow. The audience condition applies to `GetWebIdentityToken`; LiteLLM also checks the audience independently.

Attach the policy to your existing workload role. `AWS_WORKLOAD_ROLE` is the role's name.

```bash
export AWS_WORKLOAD_ROLE="data-pipeline"

aws iam put-role-policy \
  --profile "$AWS_SETUP_PROFILE" \
  --role-name "$AWS_WORKLOAD_ROLE" \
  --policy-name LiteLLMTeamToken \
  --policy-document file://litellm-token-policy.json
```

For an IAM Identity Center role, manage permissions through its permission set. For a local trial, use a role profile that already permits both token actions with the required tag.

:::important Restrict who can assert a team ID

The workload supplies the tag; AWS signs it after checking IAM permissions. LiteLLM trusts this account's issuer, so every role allowed to issue tagged tokens for this proxy must be restricted to its assigned team IDs. A role with unrestricted token and tagging permissions could assert another team's ID. Apply equivalent restrictions to those roles or enforce them through a permissions boundary or organization policy.

:::

### 4. Configure LiteLLM to read the team ID

Merge this into your proxy's `config.yaml`, keeping its existing `model_list`. Replace the issuer placeholder with the `AWS_ISSUER` value from step 1, then restart the proxy with its existing database, master key, and license environment variables.

```yaml title="config.yaml"
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  enable_jwt_auth: true
  litellm_jwtauth:
    public_key_ttl: 600
    enforce_team_based_model_access: true
    team_id_upsert: false
    team_claim_fallback: false
    fallback_to_db_teams: false
    team_allowed_routes: ["openai_routes"]
    issuers:
      - issuer: https://<id>.tokens.sts.global.api.aws
        audience: litellm-proxy
        team_id_jwt_field: 'https://sts\.amazonaws\.com/.request_tags.litellm_team_id'
```

AWS puts request tags under the `https://sts.amazonaws.com/` claim. The backslashes escape the dots in that claim's name; keep the YAML single quotes. LiteLLM reads `litellm_team_id` from the verified token and looks up that exact team ID in its database. `enforce_team_based_model_access: true` rejects tokens without a team; the other flags prevent automatic team creation and fallback access.

Remove `virtual_key_claim_field` if you previously configured a Virtual Key mapping flow. This flow selects the team directly. LiteLLM reads the issuer's OIDC discovery document and fetches its public signing keys, so `jwks_url` is optional. The proxy needs outbound HTTPS access to that issuer.

For a proxy that trusts only these issuer entries, leave the global `JWT_PUBLIC_KEY_URL` environment variable and `litellm_jwtauth.public_key_url` unset. Unmatched issuers otherwise fall back to that global configuration; `issuers` alone is not an allowlist.

### 5. Request an AWS token with the team ID

Open a second terminal for the workload commands. For a local test, select its profile with `export AWS_PROFILE="your-workload-profile"` and sign in if it uses SSO. On EC2, ECS, or Lambda, use the role credentials supplied to the workload instead of setting a local profile.

```bash
export AWS_REGION="us-west-1"
export LITELLM_PROXY_URL="http://localhost:4000"
export TEAM_ID="data-platform"
aws sts get-caller-identity

get_litellm_token() {
  aws sts get-web-identity-token \
    --region "$AWS_REGION" \
    --endpoint-url "https://sts.${AWS_REGION}.amazonaws.com" \
    --audience litellm-proxy \
    --signing-algorithm ES384 \
    --duration-seconds 300 \
    --tags Key=litellm_team_id,Value="$TEAM_ID" \
    --query WebIdentityToken --output text
}

export AWS_JWT="$(get_litellm_token)"
```

`GetWebIdentityToken` requires a Regional STS endpoint. AWS supports `ES384` and `RS256`; both work with LiteLLM. The endpoint above is for standard AWS Regions; use your partition's Regional STS endpoint in AWS China.

Inspect the issuer, audience, and team tag without printing the full token:

```bash
python3 - <<'PY'
import base64
import json
import os

payload = os.environ["AWS_JWT"].split(".")[1]
claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
print(json.dumps({
    "iss": claims["iss"],
    "aud": claims["aud"],
    "team_id": claims["https://sts.amazonaws.com/"]["request_tags"]["litellm_team_id"],
}, indent=2))
PY
```

Expect your account's issuer, the `litellm-proxy` audience, and `team_id: "data-platform"`. This decode is for inspection only; LiteLLM verifies the token's signature on the next request. The token's `sub` still identifies the AWS caller, but you do not copy or register it in LiteLLM. See [AWS token claims](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound_token_claims.html).

### 6. Call LiteLLM and check team usage

Refresh the token if five minutes have passed, then call the team's model:

```bash
export AWS_JWT="$(get_litellm_token)"

curl --fail-with-body -sS -w '\nHTTP %{http_code}\n' \
  "$LITELLM_PROXY_URL/v1/chat/completions" \
  -H "Authorization: Bearer $AWS_JWT" \
  -H 'Content-Type: application/json' \
  -d '{"model":"my-model","messages":[{"role":"user","content":"Hello"}]}'
```

Expect `HTTP 200` and a chat completion in `choices`. LiteLLM resolves the signed `data-platform` tag to the team created in step 2. Calls use that team's model access and shared budget.

In the setup terminal, check the team after the proxy flushes its spend updates:

```bash
curl --fail-with-body -sS --get "$LITELLM_PROXY_URL/team/info" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --data-urlencode "team_id=$TEAM_ID" \
  | jq '.team_info | {team_id, team_alias, models, max_budget, spend}'
```

Expect `team_id: "data-platform"`, `team_alias: "Data Platform"`, and `max_budget: 50`. Successful calls to models with configured pricing increase this team's `spend`. To give another workload access to the same team, grant its role the same team-restricted token policy; no new LiteLLM mapping is needed.

### 7. Use the OpenAI SDK from your workload

Install current `boto3` and `openai` packages in your application's Python environment. The boto3 version must expose `get_web_identity_token` with `Tags` support.

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install --upgrade boto3 openai
```

Save this as `call_litellm.py` and run `python3 call_litellm.py` with the workload credentials, `TEAM_ID`, and `LITELLM_PROXY_URL`. It obtains a new token for this invocation and sends it as the OpenAI client's API key.

```python title="call_litellm.py"
import os

import boto3
from openai import OpenAI

region = os.environ.get("AWS_REGION", "us-west-1")
sts = boto3.client(
    "sts",
    region_name=region,
    endpoint_url=f"https://sts.{region}.amazonaws.com",
)
token = sts.get_web_identity_token(
    Audience=["litellm-proxy"],
    SigningAlgorithm="ES384",
    DurationSeconds=300,
    Tags=[{"Key": "litellm_team_id", "Value": os.environ["TEAM_ID"]}],
)["WebIdentityToken"]

with OpenAI(
    base_url=f"{os.environ['LITELLM_PROXY_URL'].rstrip('/')}/v1",
    api_key=token,
) as client:
    response = client.chat.completions.create(
        model="my-model",
        messages=[{"role": "user", "content": "Hello"}],
    )
    print(response.choices[0].message.content)
```

For a long-running application, refresh the token before its `Expiration` and update the client's API key. Reusing the client above does not refresh its JWT automatically.

### Troubleshooting and key rotation

| Result | What to check |
| --- | --- |
| AWS `FeatureEnabled` during setup | Federation is already enabled. Retrieve its issuer with `get-outbound-web-identity-federation-info`. |
| AWS `AccessDenied` when requesting a token | Check both token actions, the audience, the exact `litellm_team_id` tag, and any permissions boundary or organization policy. |
| AWS rejects the endpoint or duration | Use Regional STS. The requested token lifetime must not outlast the AWS session; refresh SSO credentials if needed. |
| LiteLLM `403` with no teams found | Include the team tag and preserve the escaped claim path in `team_id_jwt_field`. |
| LiteLLM rejects an unknown team | Create the team first or use its existing `team_id`; the display alias is not the ID. |
| LiteLLM `401` for audience, signature, or expiry | Use `litellm-proxy`, mint a fresh token, and check access to the trusted issuer's JWKS. |
| Authentication succeeds but model access fails | Use a model that exists on the proxy and is allowed by the team; check the team's budget. |

With the policy in step 3, changing or omitting the team tag is explicitly denied by AWS. LiteLLM also rejects a verified token with a missing or unknown team. A token for another audience is rejected by LiteLLM with `401`; the policy's Allow statements restrict issuance to the expected audience unless another policy grants broader access.

AWS publishes new signing keys before using them during automatic rotation. Disabling and re-enabling federation replaces the signing keys. LiteLLM caches discovery and JWKS responses for `public_key_ttl` and does not refresh early for an unknown `kid`. If a newly signed token fails after rotation or re-enablement, allow the configured cache TTL to expire and retry with a fresh token. See [key caching](#caching-public-keys) and [AWS rotation guidance](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_outbound.html#verification-key-rotation).


## Bind JWTs to registered agents

Set `agent_id_jwt_field` to identify a [registered agent](../a2a.md#adding-your-agent) from a verified claim. LiteLLM looks up the value first as `agent_id`, then as `agent_name`.

```yaml
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    agent_id_jwt_field: "agent_client_id"
    team_id_jwt_field: "team"
```

A present claim that matches no registered agent is rejected with `403`, including on administrator tokens. A missing claim leaves the normal authentication flow unchanged. Once resolved, the caller uses that agent's [policies and spend attribution](./access_management/jwt_permissions.md#registered-agent-policies).

Choose a claim carried only by callers that should be treated as agents. For example, Microsoft Entra ID's `azp` claim can also appear on delegated user tokens; mapping it would bind or reject those users too.

When a JWT resolves to an existing [virtual key mapping](./jwt_key_mapping.md), the mapped key's `agent_id` applies and `agent_id_jwt_field` is not consulted.

## Troubleshooting

Use `--detailed_debug` to inspect `JWT Auth:` log entries while diagnosing a rejected request.

| Error or symptom | Check |
| --- | --- |
| `No matching public key found` | Confirm the token's `kid` appears in the provider's JWKS. After key rotation, the cached key set may remain until `public_key_ttl` expires. Tokens without `kid` need a single-key JWKS. |
| `Signature verification failed` with multiple providers | Check for duplicate `kid` values across providers. Use per-issuer configuration to scope key lookup. |
| `Invalid issuer` | Compare the exact `iss` value with `JWT_ISSUER` or the matching issuer entry. |
| `Audience doesn't match` or missing `aud` | Have the provider issue the configured audience and verify the matching `JWT_AUDIENCE` or per-issuer `audience`. |
| Algorithm is not allowed | Use one of the supported asymmetric algorithms, such as RS256. |
| Discovery document has no `jwks_uri` | Supply a real discovery URL, or a JWKS URL whose path does not contain `/.well-known/openid-configuration`. |
| `Missing JWT Public Key URL` | The token matched no issuer entry and no global JWKS URL is configured. Add the intended issuer. |
| `503` for an unreachable JWKS endpoint | Check proxy egress to the provider and the configured cache/stale-key windows. |
| Team or model access denied | See [JWT permissions troubleshooting](./access_management/jwt_permissions.md#troubleshooting). |

<a id="all-jwt-params"></a>

For the complete configuration schema, see [`LiteLLM_JWTAuth` in the source](https://github.com/BerriAI/litellm/blob/main/litellm/proxy/_types.py).
