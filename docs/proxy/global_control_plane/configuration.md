---
title: Configuration
sidebar_label: Configuration
toc_max_heading_level: 2
description: Environment variables, data plane registry fields, and JWT settings for the LiteLLM Global Control Plane.
---

# Configuration

{/* keep-version-note */}

## Overview

The control plane reads environment variables and its configured data plane registry at startup. Restart it after changing startup settings. With [runtime configuration](#runtime-configuration) enabled, API changes to runtime registry entries and roles propagate without a restart. See [API Reference](./api_reference.md) for endpoints and permissions.

### Server

```bash
litellm --control-plane --host 0.0.0.0 --port 4000 --num_workers 1
```

Run one worker per replica and scale with replicas. The control-plane server rejects `--num_workers` values above `1`, `--reload`, `--run_gunicorn`, `--run_hypercorn`, and `--run_granian`. For server-side TLS, set both `--ssl_keyfile_path` and `--ssl_certfile_path`.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `LITELLM_LICENSE` | Required | Enterprise license. |
| `LITELLM_MASTER_KEY` | Required | Static administrator API key sent as a bearer credential. Also signs session JWTs. Minimum 32 bytes. |
| `CONTROL_PLANE_API_PREFIX` | `/api/v1` | Prefix for management API routes and OpenAPI docs. |

## Authentication

### Control plane authentication

Send API credentials in `Authorization: Bearer <credential>` using the header syntax in [RFC 6750, Section 2.1](https://www.rfc-editor.org/rfc/rfc6750.html#section-2.1).

#### Username and password login {#password-sessions}

`POST /api/v1/auth/login` checks the configured username and password. It returns a session [JWT (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519.html) in `access_token`. Send that token as the bearer credential on later requests.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `UI_USERNAME`, `UI_PASSWORD` | Unset | Enable password login when both are set. |
| `CONTROL_PLANE_SESSION_TTL_SECONDS` | `43200` | Password-session lifetime in seconds. |
| `CONTROL_PLANE_SESSION_ISSUER` | `litellm-control-plane` | Issuer for password-session JWTs. |
| `CONTROL_PLANE_SESSION_AUDIENCE` | `litellm-control-plane-api` | Audience for password-session JWTs. |

#### OIDC provider JWT authentication {#oidc}

The control plane validates JWT access tokens from an [OpenID Connect (OIDC) provider](https://openid.net/specs/openid-connect-core-1_0.html). It checks the signature, issuer, audience, and expiry.

Allow HTTPS access to the IdP's [OpenID Connect Discovery](https://openid.net/specs/openid-connect-discovery-1_0.html) and JWKS endpoints. An explicit `CONTROL_PLANE_OIDC_JWKS_URL` skips discovery. Token exchange also requires HTTPS access to the IdP's token endpoint.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_OIDC_ISSUER`, `CONTROL_PLANE_OIDC_AUDIENCE` | Unset | Enable IdP JWT verification when both are set. |
| `CONTROL_PLANE_OIDC_JWKS_URL` | Discovered | IdP signing-key endpoint. |
| `CONTROL_PLANE_OIDC_ROLES_CLAIM` | `roles` | Claim containing control plane roles. |
| `CONTROL_PLANE_OIDC_SCOPE_CLAIM` | `scope` | Claim that limits the role's scopes. |
| `CONTROL_PLANE_OIDC_DATAPLANES_CLAIM` | `litellm_dataplanes` | Claim containing allowed data plane IDs. |
| `CONTROL_PLANE_OIDC_EMAIL_CLAIM` | `email` | Claim containing the caller's email. |
| `CONTROL_PLANE_OIDC_LEEWAY_SECONDS` | `30` | Clock tolerance in seconds for IdP JWT validation. |

<span id="roles" />

### Scopes and roles

Use roles to grant API scopes. See the [scope reference](./api_reference.md#scopes) for permissions and default grants.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_ROLES` | `{}` | JSON map of role names to `scopes` and optional `inherits`. Custom roles replace built-in roles with the same name. |
| `CONTROL_PLANE_INCLUDE_DEFAULT_ROLES` | `true` | Include the built-in roles. |

Config-defined roles and included default roles cannot be changed through the runtime API. Runtime role changes affect later JWT verification without rebuilding the service. JWT role names still come from the caller's claims, and a scope claim can still narrow the resolved grants.

### Data plane JWT authentication {#data-plane-jwt-authentication}

Set these values on each data plane that accepts an exchanged JWT. Each data plane must reach the IdP's discovery and JWKS endpoints over HTTPS. It fetches signing keys independently of the control plane.

For the `us-prod` registry entry, set these data plane environment variables:

```bash
export JWT_PUBLIC_KEY_URL=https://idp.example.com/.well-known/openid-configuration
export JWT_ISSUER=https://idp.example.com
export JWT_AUDIENCE=litellm-us-production
```

Match the issuer and audience to the exchanged token's `iss` and `aud`. Merge these fields into the data plane's configuration:

```yaml title="Data plane config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    user_id_jwt_field: sub
    user_email_jwt_field: email
    user_id_upsert: false
```

Provision each operator through [user management](../identity_provisioning.md). Match the local `user_id` to the exchanged token's `sub` and assign the local role needed for the management APIs. Control plane roles do not grant data plane permissions.

| Data plane environment variable | Default | Purpose |
| --- | --- | --- |
| `JWT_PUBLIC_KEY_URL` | Unset | Required JWKS or OIDC discovery URL for the exchanged token's issuer. |
| `JWT_ISSUER` | Unset | Expected `iss` claim. Issuer validation is disabled when unset. |
| `JWT_AUDIENCE` | Unset | Expected `aud` claim. Audience validation is disabled when unset. |

Configure these fields in the data plane's `config.yaml`:

| YAML field | Default | Purpose |
| --- | --- | --- |
| `general_settings.enable_jwt_auth` | `false` | Enable JWT authentication. |
| `general_settings.litellm_jwtauth.user_id_jwt_field` | Unset | Claim containing the local LiteLLM user ID. Use `sub` for the token exchange example. |
| `general_settings.litellm_jwtauth.user_email_jwt_field` | Unset | Claim containing the user's email. |
| `general_settings.litellm_jwtauth.user_id_upsert` | `false` | Create a user record if it does not exist. |

See the [JWT configuration reference](../jwt_auth_reference.md) for additional data plane settings.

<span id="data-plane-registry" />

## Data planes

Register each LiteLLM deployment as a data plane with static configuration, runtime configuration, or both. Runtime entries cannot replace static entries.

### Static configuration

Load registry entries from YAML or JSON at startup. This option needs no PostgreSQL or Redis for the control plane. Restart the control-plane replicas to apply changes.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_DATAPLANES_FILE` | Unset | Path to the YAML registry. |
| `CONTROL_PLANE_DATAPLANES` | `{}` | JSON registry map. Cannot be combined with `CONTROL_PLANE_DATAPLANES_FILE`. |

```yaml title="dataplanes.yaml"
dataplanes:
  us-prod:
    url: https://litellm-us.internal.example.com
    oidc_exchange:
      token_endpoint: https://idp.example.com/oauth2/token
      client_id: litellm-control-plane
      client_secret: REPLACE_WITH_CLIENT_SECRET
      profile: rfc8693
      audience: litellm-us-production
  eu-prod:
    url: https://litellm-eu.internal.example.com
    service_token:
      token: REPLACE_WITH_SERVICE_TOKEN
```

Store the YAML registry in a Secret and set `CONTROL_PLANE_DATAPLANES_FILE` to its mounted path. Registry values are literal and do not expand `os.environ/` references.

### Deploy with Helm

For a standalone control plane with a static registry, create these Secrets in the release namespace. Store the registry under the `dataplanes.yaml` key of `control-plane-dataplanes` and the Enterprise license under the `LITELLM_LICENSE` key of `control-plane-license`. The example generates a master key. To reuse an existing key, set `masterKey.secretName` and `masterKey.secretKey` to its Secret and key instead.

```yaml title="control-plane-values.yaml"
image:
  tag: "1.112.0"
controlPlane:
  enabled: true
  dataplanesSecretName: control-plane-dataplanes
  envSecrets:
    - control-plane-license
masterKey:
  secretName: ""
  generate: true
gateway:
  enabled: false
  config:
    create: false
backend:
  enabled: false
ui:
  enabled: false
monolith:
  enabled: false
migrationJob:
  enabled: false
```

Use a chart version that exposes `controlPlane.enabled` and set `image.tag` to `1.112.0` or later. Helm rejects older version tags. If you use a custom tag or a pinned digest, verify that the image supports `--control-plane`. Install the chart and forward the Service to check its health.

```bash
helm install litellm oci://ghcr.io/berriai/litellm/chart/litellm -f control-plane-values.yaml
kubectl port-forward svc/litellm-litellm-control-plane 4000:4000
curl http://localhost:4000/healthz
```

The chart mounts the Secret and sets `CONTROL_PLANE_DATAPLANES_FILE` for you. Restart the pods after changing the registry. Each pod runs one worker; set `controlPlane.replicaCount` to scale. This install needs no PostgreSQL, Redis, or migration Job.

### Runtime configuration

Add, update, or delete runtime registry entries through the [API](./api_reference.md#runtime-data-plane-writes) without a rolling restart. This option requires dedicated control-plane PostgreSQL and Redis.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_DATABASE_URL` | Unset | Dedicated control-plane PostgreSQL database for runtime data planes and roles. |
| `CONTROL_PLANE_REDIS_URL` | Unset | Shared Redis connection URL for runtime configuration events. |
| `CONTROL_PLANE_CONFIG_STREAM` | `litellm:control_plane:config` | Redis stream name shared by replicas of this control plane. |
| `CONTROL_PLANE_CONFIG_STREAM_MAXLEN` | `10000` | Approximate maximum stream length. Minimum `1`. PostgreSQL remains authoritative when older events are trimmed. |
| `CONTROL_PLANE_SALT_KEY` | Falls back to `LITELLM_SALT_KEY` | Encryption key for persisted data plane client secrets and service tokens. Required and nonempty when runtime storage is enabled. |

Set both storage URLs or neither. Setting only one is a startup error. Every replica must use the same dedicated database, Redis stream, and stable salt key. Keep the salt key available across restarts and protect it separately from database backups. Changing or losing it without re-encrypting stored secrets prevents those secrets from being loaded.

Use a separate PostgreSQL database owned by the control plane, not a data plane's database. The runtime store uses SQLAlchemy Core with the async psycopg driver and its own Alembic migrations. It does not use Prisma, `DATABASE_URL`, or the data plane's migration files. Both `postgresql://` and `postgresql+psycopg://` URLs are accepted. Runtime connections disable prepared statements with `prepare_threshold=None`.

For example, load these values from your secret manager before starting the replicas:

```bash
export CONTROL_PLANE_DATABASE_URL='postgresql://control_plane:REPLACE_WITH_PASSWORD@postgres.internal.example.com:5432/control_plane'
export CONTROL_PLANE_REDIS_URL='redis://redis.internal.example.com:6379/0'
export CONTROL_PLANE_CONFIG_STREAM='litellm:control_plane:config'
export CONTROL_PLANE_SALT_KEY='REPLACE_WITH_SHARED_ENCRYPTION_KEY'
```

Use a TLS-enabled Redis connection with `rediss://` when required by your Redis deployment.

#### Database migrations {#migration-job}

The Helm chart includes the migration Job. Set these values for a control plane with runtime configuration:

```yaml title="values.yaml"
migrationJob:
  enabled: true
  mode: control-plane
  controlPlane:
    databaseSecret:
      name: control-plane-migrations
      key: database-url
```

Create the Secret before installation. Its `database-url` key must contain a direct PostgreSQL URL for the control-plane database. Allow at least two database connections for the Job.

By default, the chart uses Helm's [`pre-install` and `pre-upgrade` hooks](https://helm.sh/docs/topics/charts_hooks/). Helm waits for the Job before deploying the control plane and stops the release if it fails.

For Argo CD, add these overrides to the same `migrationJob` values:

```yaml title="Argo CD overrides"
migrationJob:
  hooks:
    helm:
      enabled: false
    argocd:
      enabled: true
```

Argo CD runs the Job as a [PreSync hook](https://argo-cd.readthedocs.io/en/stable/user-guide/sync-waves/#initialize-or-migrate-a-database). Sync the full application because selective syncs skip hooks.

#### Effective state and secrets

Runtime entries merge into the configured registry and role policy. Config-defined entries and included default roles remain authoritative and read-only through the API. Runtime entries extend that base but cannot shadow or replace protected names. Use the [write APIs](./api_reference.md#runtime-data-plane-writes) for runtime entries and startup settings for protected entries.

The service encrypts `oidc_exchange.client_secret` and `service_token.token` before publishing to Redis or writing PostgreSQL. API responses expose credential method names, not secrets. Runtime deletes remove the database row. Replicas load persisted state after restart, so changes do not depend on retaining every stream event. Audit queues and recent audit records remain process-local and are not stored in the runtime configuration database or stream.

### Registry entries

Static and runtime entries use these fields. Each entry needs `service_token`, `oidc_exchange`, or both.

| Field | Default | Purpose |
| --- | --- | --- |
| Data plane ID | Required | Static registry map key or runtime API path ID. `control-plane` is reserved. |
| `url` | Required | Data plane base URL without userinfo. Use HTTPS. |
| `name` | Registry ID | Display name. |
| `service_token.token` | Unset | Data plane virtual key with impersonation permission. |
| `oidc_exchange.token_endpoint` | Required for exchange | IdP HTTPS token endpoint. |
| `oidc_exchange.client_id`, `oidc_exchange.client_secret` | Required for exchange | Token-exchange application credentials. |
| `oidc_exchange.profile` | `rfc8693` | `rfc8693` or `jwt_bearer_obo`. |
| `oidc_exchange.audience` | Unset | Target audience for RFC 8693 exchange. |
| `oidc_exchange.scope` | Unset | Requested scopes. Required for `jwt_bearer_obo`. |
| `allow_insecure_http` | `false` | Permit plain HTTP for a local or in-cluster data plane. |

With `profile: rfc8693`, the control plane uses [OAuth 2.0 Token Exchange (RFC 8693)](https://www.rfc-editor.org/rfc/rfc8693.html). It submits the caller's access token as `subject_token` with type `urn:ietf:params:oauth:token-type:access_token`. It includes `audience` and `scope` when configured.

With `profile: jwt_bearer_obo`, it uses the [Microsoft Entra on-behalf-of flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow). Set `scope` to the data plane API's delegated scope. This profile does not send `audience`.

Both profiles require an IdP JWT access token authenticated by the control plane. The IdP must return a signed JWT for the data plane. If both credential methods are configured, the control plane falls back to the service token when exchange cannot produce a token.

Service tokens are LiteLLM virtual API keys sent as bearer credentials. They need `permissions: {impersonate: true}`. Match each operator's local data plane `user_id` to their control plane OIDC `sub` or password-login username. The data plane applies that user's local permissions. This method does not require JWT authentication on the data plane. Calls with the control plane master key use the service token's own identity.

<span id="requests-and-usage" />

## Replicate request logs across regions

Run a request-log replication worker for each regional Postgres database. The worker runs as a component of the standard LiteLLM image. It publishes request-log metadata and counters to the fleet's `litellm-spend-logs` Redis Stream and copies records from other regions into its database. Use a distinct region ID for each database. Workers serving the same database use the same ID so they share a consumer group.

Apply the LiteLLM database migrations to each regional database before starting its worker. On PostgreSQL 10, install the `pgcrypto` extension before starting the worker. Use a fleet-wide, persistent Redis 7.0 or later primary endpoint with `noeviction`. Keep this Redis separate from regional caches and spend counters. All workers in one fleet must use the same Redis database. Use a separate Redis database or instance per fleet. Load the connection credentials from your secret manager and inject these variables into each worker:

| Environment variable | Value |
| --- | --- |
| `DATABASE_URL` | Direct connection string for the regional PostgreSQL database. The worker uses the URL's `schema` and ignores Prisma pool settings. Use libpq options for TLS. |
| `LITELLM_SPEND_LOG_REGION` | Stable, unique ID for the regional database, such as `us-east`. |
| `LITELLM_SPEND_LOG_REQUEST_ID_KEY` | A random 32-byte key encoded as 64 hex characters. Use the same key for every worker in the fleet and keep it stable to preserve request deduplication. |
| `LITELLM_SPEND_LOG_REDIS_URL` | Shared Redis connection URL. Use `rediss://` in production for TLS with certificate and hostname verification. Use `redis://` for local development. Restrict access to the replication workers, including the commands for consumer groups and stream trimming. |

```bash
docker run --rm \
  -e DATABASE_URL \
  -e LITELLM_SPEND_LOG_REGION \
  -e LITELLM_SPEND_LOG_REQUEST_ID_KEY \
  -e LITELLM_SPEND_LOG_REDIS_URL \
  ghcr.io/berriai/litellm:<version> spend-log-replication
```

To select the Docker component through an environment variable, set `LITELLM_COMPONENT=spend-log-replication` instead of passing the component as an argument. In a LiteLLM Python environment, run `python -m litellm.proxy.db.spend_log_replication` with the same worker variables. Replication does not require a proxy YAML setting.

The first startup enables capture for future inserts and updates in that database. Capture stays enabled when the worker stops. Redis outages keep unpublished metadata in the regional Postgres outbox. The worker clears a published batch from the outbox after Redis accepts it.

An importing worker acknowledges valid records after Postgres commits them. If Postgres rejects the batch with a non-transient error, the worker retries each entry separately and leaves rejected rows pending. It logs and acknowledges malformed entries without writing them. A worker in the same region can reclaim pending entries after 30 seconds of inactivity. Replaying an entry does not add a second copy of a request.

The worker trims entries older than seven days only once no registered region still needs them. A region that has never started its worker can replay only entries still retained. Start every region's worker when you deploy replication so its group is registered. An offline region can prevent trimming, so monitor Redis memory, each group's lag and pending entries, and the regional outbox sizes. Configure Redis persistence and failover for your required durability. An accepted write can still be lost if Redis fails before persisting it.

The worker omits oversized display fields and uses a SHA-256 digest for team, user, and end-user IDs larger than 2 KiB or starting with `sha256:`. The budget check uses the same digest to look up imported spend. Use the original ID in Admin Logs filters and search. The worker removes records that still exceed 256 KiB, logs the count, and continues publishing. The original request log stays in the source database.

In the regional Admin UI, open **Logs → Request Logs** and use **Capture local request log metadata for replication** to pause or resume capture for new local writes. Proxy admins and read-only proxy admins can view the capture state. Only proxy admins can change it. During a pause, the worker continues to publish already captured logs and import logs from other regions. Local spend still counts in the source region, but the worker does not backfill logs written during the pause when capture resumes.

Each Redis entry has an `event` field with the source `region` and a `row` object. The row contains identity and routing fields (`request_id`, `api_key`, `model`, `model_id`, `model_group`, `custom_llm_provider`, `user`, `end_user`, `team_id`, and `organization_id`). It also contains `call_type`, `status`, `spend`, `total_tokens`, `prompt_tokens`, `completion_tokens`, `request_duration_ms`, `startTime`, `completionStartTime`, `endTime`, `created_at`, and `updated_at`. The `api_key` field contains a 64-character hex hash or an empty string. Prompts, messages, responses, headers, request bodies, and free-form metadata stay in the source region.

When the request ID equals the call ID or begins with the call ID followed by an underscore, other regions display a stable replica ID derived with the fleet's request ID key. The source region keeps the original request ID.

Each database stores imported metadata in `LiteLLM_ReplicatedSpendLogs`. The regional Admin UI lists local and imported requests and shows the source region under each imported request ID. Open a request in its source region to see its original payload. For SQL reports across the fleet, query `LiteLLM_SpendLogReporting`. Its `source_region` column identifies imported rows and is null for local rows. When a local row and a replica share a request ID and start time, the view returns the local row.

Key, team, user, and end-user budget checks add peer spend after the regional worker commits it. Other budget scopes, such as organization and project, do not add imported spend. A budget window starts at the boundary configured in that region. Use matching entity IDs and budget schedules across regions and keep the Redis spend counters scoped to each regional database. Replication is asynchronous, so concurrent requests in different regions can exceed a shared limit before their spend arrives.

Once a worker has configured the regional database, the Rust gateway forwards budgeted requests to its Python backend for fleet budget checks, even if `general_settings.disable_budget_reservation` is `true` or local capture is paused. Run the gateway with a Python backend to serve these requests.

A manual key spend reset starts a new spend boundary for that key in the region where you issue it. The region ignores imported requests that started before that boundary, including during replay. To reset a key in every region, issue the reset in each region.

Regional counters, cold seeds, settlement, and daily rollups use local accounting data. The budget check adds imported spend from `LiteLLM_FleetBudgetSpend`, which counts each request ID and start time once and gives local accounting precedence. This table retains its spend records and deduplication keys after reporting logs expire so active budgets and replay protection survive log cleanup. `maximum_spend_logs_retention_period` expires local and imported reporting rows. `maximum_spend_logs_size` counts both sets of reporting rows toward the same regional storage limit.

When you backfill an existing request-log table after partitioning, run the backfill with `SET LOCAL litellm.spend_log_replica = 'on'` in the same transaction as the copy. This keeps historical rows out of the replication stream.

## Fleet

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_FANOUT_CONCURRENCY` | `16` | Maximum concurrent data plane calls for fleet and usage queries per replica. |
| `CONTROL_PLANE_USAGE_MAX_WINDOW_DAYS` | `366` | Largest usage query window in days. |

## Management requests

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_DATAPLANE_TIMEOUT_SECONDS` | `10` | Timeout in seconds for data plane requests and token exchanges. |
| `CONTROL_PLANE_DATAPLANE_RETRY_ATTEMPTS` | `3` | Maximum attempts for retryable data plane reads. |

## Audit logs

Audit events cover password login attempts, authentication and scope failures, management proxy calls, and authenticated runtime configuration write attempts. Runtime writes record events under `control-plane`, including allowed, denied, and failed attempts. Enable [tracing](#tracing) for successful fleet and usage queries.

### Delivery

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_AUDIT_SINKS` | `["log"]` | JSON array of enabled destinations. Accepts `log`, `otlp`, `s3`, `splunk_hec`, and `sentinel`. |
| `CONTROL_PLANE_AUDIT_CAPACITY` | `10000` | Capacity of each recent-event buffer. |
| `CONTROL_PLANE_AUDIT_QUEUE_SIZE` | `10000` | Queue capacity per destination. Minimum `2`. |
| `CONTROL_PLANE_AUDIT_BATCH_SIZE` | `100` | Maximum records in a delivery batch. |
| `CONTROL_PLANE_AUDIT_DRAIN_SECONDS` | `5` | Queue drain time in seconds at shutdown. |
| `CONTROL_PLANE_AUDIT_STRICT` | `false` | Refuse management proxy and runtime configuration writes when audit capacity is unavailable. |

S3, Splunk, and Sentinel URL settings require HTTPS. Only S3-compatible and Splunk destinations have an insecure HTTP opt-out. OTLP transport follows the exporter settings below. LiteLLM rejects startup if an enabled sink lacks required settings.

Delivery queues and recent records are local to each process. A full queue drops its oldest record by default. Strict mode returns HTTP `503` before management proxy or runtime configuration writes when any sink has no capacity or has permanently rejected records. Runtime writes reserve audit capacity before checking write scopes and data plane bindings. Restarts can lose queued records. Export records to a shared destination for retention across replicas and restarts.

Delivery workers retry transient failures. Permanent rejections count as lost records and release the batch instead of blocking later delivery. For OTLP/HTTP, client errors other than `408` and `429` are permanent. For OTLP/gRPC, the retryable error codes are `CANCELLED`, `DEADLINE_EXCEEDED`, `RESOURCE_EXHAUSTED`, `ABORTED`, `OUT_OF_RANGE`, `UNAVAILABLE`, and `DATA_LOSS`. Other non-OK codes, such as `INVALID_ARGUMENT`, are permanent. Collector partial rejections are also counted.

### Amazon S3

Grant the control plane's IAM role `s3:PutObject` on the audit prefix. Object retention also requires `s3:PutObjectRetention`, bucket versioning, and [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html).

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_AUDIT_S3_BUCKET` | Unset | Required destination bucket. |
| `CONTROL_PLANE_AUDIT_S3_PREFIX` | `control-plane-audit` | Object key prefix. |
| `CONTROL_PLANE_AUDIT_S3_REGION` | AWS region configuration | Bucket region. |
| `CONTROL_PLANE_AUDIT_S3_ENDPOINT_URL` | AWS S3 endpoint | Override for an S3-compatible service. |
| `CONTROL_PLANE_AUDIT_S3_OBJECT_LOCK_MODE` | Unset | `COMPLIANCE` or `GOVERNANCE` retention. |
| `CONTROL_PLANE_AUDIT_S3_RETENTION_DAYS` | `365` | Retention period when a lock mode is set. |
| `CONTROL_PLANE_AUDIT_S3_TIMEOUT_SECONDS` | `30` | Object upload timeout in seconds. |
| `CONTROL_PLANE_AUDIT_S3_ALLOW_INSECURE_HTTP` | `false` | Allow HTTP for an in-cluster destination. |

S3 uploads use SigV4 and conditional writes. An existing object response (`412`) is treated as delivered. Redirects and most client errors are permanent rejections. `408`, `429`, server errors, and transport failures remain retryable. Retryable S3 error codes also include `RequestTimeout`, `RequestTimeoutException`, `SlowDown`, `ConditionalRequestConflict`, `OperationAborted`, `ExpiredToken`, `ExpiredTokenException`, `RequestExpired`, and `TokenRefreshRequired`. Retried uploads are signed again so refreshed credentials can deliver pending records.

### Splunk HEC

Use the base HEC URL. LiteLLM appends `/services/collector/event`. The [HEC token](https://help.splunk.com/en/splunk-enterprise/get-data-in/collect-http-event-data/http-event-collector-rest-api-endpoints) must allow writes to the audit index.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_AUDIT_SPLUNK_URL`, `CONTROL_PLANE_AUDIT_SPLUNK_TOKEN` | Unset | Required base HEC URL and token. |
| `CONTROL_PLANE_AUDIT_SPLUNK_INDEX` | Token default | Destination index. |
| `CONTROL_PLANE_AUDIT_SPLUNK_SOURCE` | `litellm-control-plane` | HEC source. |
| `CONTROL_PLANE_AUDIT_SPLUNK_TIMEOUT_SECONDS` | `30` | HEC request timeout in seconds. |
| `CONTROL_PLANE_AUDIT_SPLUNK_ALLOW_INSECURE_HTTP` | `false` | Allow HTTP for an in-cluster destination. |

### Microsoft Sentinel

Create a Log Analytics custom table and a data collection rule (DCR). Grant the Entra application **Monitoring Metrics Publisher** on the DCR. Use its immutable ID and input stream name. Follow the [Azure Monitor setup guide](https://learn.microsoft.com/en-us/azure/azure-monitor/logs/tutorial-logs-ingestion-portal/).

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_AUDIT_SENTINEL_ENDPOINT` | Unset | Required Logs Ingestion base endpoint. |
| `CONTROL_PLANE_AUDIT_SENTINEL_DCR_IMMUTABLE_ID` | Unset | Required DCR immutable ID. |
| `CONTROL_PLANE_AUDIT_SENTINEL_STREAM_NAME` | `Custom-LiteLLMControlPlaneAudit_CL` | DCR input stream. |
| `CONTROL_PLANE_AUDIT_SENTINEL_TENANT_ID`, `CONTROL_PLANE_AUDIT_SENTINEL_CLIENT_ID`, `CONTROL_PLANE_AUDIT_SENTINEL_CLIENT_SECRET` | Unset | Required Entra application credentials. |
| `CONTROL_PLANE_AUDIT_SENTINEL_AUTHORITY_HOST` | `https://login.microsoftonline.com` | Entra token authority. |
| `CONTROL_PLANE_AUDIT_SENTINEL_TOKEN_SCOPE` | Derived from authority | Azure Monitor scope. Public Azure uses `https://monitor.azure.com/.default`. |
| `CONTROL_PLANE_AUDIT_SENTINEL_TIMEOUT_SECONDS` | `30` | Token and ingestion request timeout in seconds. |

Use this schema for the DCR input stream and destination table. Set the DCR transformation to `source`.

| Type | Columns |
| --- | --- |
| `datetime` | `TimeGenerated` |
| `int` | `ClassUid`, `ActivityId`, `StatusId`, `SeverityId`, `ResponseCode` |
| `long` | `Sequence` |
| `string` | `ClassName`, `ActivityName`, `ActorUid`, `ActorEmail`, `DataplaneId`, `HttpMethod`, `UrlPath`, `Decision`, `Detail`, `TraceId`, `Hash`, `PrevHash`, `Ocsf` |
| `boolean` | `Truncated` |

## Tracing

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `CONTROL_PLANE_OTEL_ENABLED` | Automatic | Enable traces. Automatically enabled when an OTLP base or trace endpoint is set. |
| `CONTROL_PLANE_OTEL_SERVICE_NAME` | `litellm-control-plane` | OpenTelemetry service name. |
| `CONTROL_PLANE_OTEL_IDENTITY_ATTRIBUTES` | `true` | Include caller ID and roles in trace attributes. |

The OTLP settings below configure audit-log and trace exporters.

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `console` | Exporter protocol. Set `http/protobuf` for OTLP/HTTP or `grpc` for OTLP/gRPC. An endpoint selects OTLP/HTTP by default. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Unset | Base collector endpoint. |
| `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT` | Unset | Complete log endpoint, such as `https://otel.internal.example.com/v1/logs`. Requires the `otlp` audit sink. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | Unset | Complete trace endpoint, such as `https://otel.internal.example.com/v1/traces`. |
| `OTEL_EXPORTER_OTLP_HEADERS` | Unset | Comma-separated `key=value` headers for collector authentication. |
