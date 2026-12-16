---
title: Redis and Valkey Cache
description: Credentials, namespaces, ACL users, cluster and sentinel topologies, and TLS for the LiteLLM proxy's Redis cache.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Redis and Valkey Cache

Redis is LiteLLM's default cache and the only one shared across workers and replicas. Valkey, AWS
ElastiCache and GCP Memorystore all speak the Redis protocol, so everything on this page applies to
them too.

## Connect the proxy to Redis

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
  - model_name: text-embedding-ada-002
    litellm_params:
      model: text-embedding-ada-002

litellm_settings:
  set_verbose: True
  cache: True # set cache responses to True, litellm defaults to using a redis cache
```

Set either `REDIS_URL` or the `REDIS_HOST` in your os environment, to enable caching.

  ```shell
  REDIS_URL = ""        # REDIS_URL='redis://username:password@hostname:port/database'
  ## OR ## 
  REDIS_HOST = ""       # REDIS_HOST='redis-18841.c274.us-east-1-3.ec2.cloud.redislabs.com'
  REDIS_PORT = ""       # REDIS_PORT='18841'
  REDIS_PASSWORD = ""   # REDIS_PASSWORD='liteLlmIsAmazing'
  REDIS_USERNAME = ""   # REDIS_USERNAME='my-redis-username' [OPTIONAL] if your redis server requires a username
  REDIS_SSL = "True"    # REDIS_SSL='True' to enable SSL by default is False
  ```

### Additional Redis kwargs

:::info
Use `REDIS_*` environment variables to configure all Redis client library parameters. This is the suggested mechanism for toggling Redis settings as it automatically maps environment variables to Redis client kwargs.
:::

You can pass in any additional redis.Redis arg, by storing the variable + value in your os
environment, like this:

```shell
REDIS_<redis-kwarg-name> = ""
```

For example:
```shell
REDIS_SSL = "True"
REDIS_SSL_CERT_REQS = "None" 
REDIS_MAX_CONNECTIONS = "20"
```

The variable name is `REDIS_` plus the upper-cased kwarg name, so the pool size is `REDIS_MAX_CONNECTIONS`. There is no `REDIS_CONNECTION_POOL_KWARGS` variable; setting it does nothing

:::warning
**Note**: For non-string Redis parameters (like integers, booleans, or complex objects), avoid using `REDIS_*` environment variables as they may fail during Redis client initialization. Instead, use `cache_kwargs` in your router configuration for such parameters.
:::

[**See how it's read from the environment**](https://github.com/BerriAI/litellm/blob/4d7ff1b33b9991dcf38d821266290631d9bcd2dd/litellm/_redis.py#L40)

Then run the proxy:

```shell
$ litellm --config /path/to/config.yaml
```

## Which Redis client serves each subsystem?

`general_settings.coordination_redis` separates proxy coordination from LLM response caching. The table assumes `litellm_settings.cache: true` with a Redis `cache_params` backend. Features use the listed client when enabled.

| Subsystem | With `coordination_redis` | Without `coordination_redis` |
| --- | --- | --- |
| LLM response caching | `cache_params` Redis | `cache_params` Redis |
| Spend and budget counters | Coordination Redis | `cache_params` Redis |
| Cross-worker rate limits (v3 limiter) | Coordination Redis | `cache_params` Redis |
| Redis transaction buffer for spend writes | Coordination Redis | `cache_params` Redis |
| Pod locks for scheduled jobs (except DB-coordinated spend log cleanup) | Coordination Redis | `cache_params` Redis |
| CLI SSO login sessions and SAML sign-in cache | Coordination Redis | `cache_params` Redis |
| Shared config cache (`litellm_config_cache`) | Coordination Redis | `cache_params` Redis |
| Virtual-key auth cache with `enable_redis_auth_cache: true` | Coordination Redis | `cache_params` Redis |
| Hook state, MCP state and per-user OAuth token cache, JWKS/OIDC documents, and UI settings with `enable_redis_auth_cache: true` | Coordination Redis | `cache_params` Redis |
| Router state (cooldowns, usage and latency routing) | Router's own Redis if configured, otherwise coordination Redis | Router's own Redis if configured, otherwise `cache_params` Redis |
| Alerting state | Coordination Redis | `cache_params` Redis |
| Config sync and auth invalidation pub/sub | Coordination Redis | `cache_params` Redis |
| Shared health checks | Coordination Redis | `cache_params` Redis |
| Login throttle counters and PKCE verifier storage | Coordination Redis | `cache_params` Redis |
| Vector store fallback cooldowns | Coordination Redis | `cache_params` Redis |
| Background response polling and cancellation | Coordination Redis | `cache_params` Redis |
| Anthropic message-thread ownership | Coordination Redis | `cache_params` Redis |
| Bedrock incremental guardrail scan state | Coordination Redis | `cache_params` Redis |
| MCP registration rate limits and JWT signer state | Coordination Redis | `cache_params` Redis |

With a separate coordination client, `cache_params` Redis serves only LLM response caching. Removing `coordination_redis` moves coordination traffic onto the response cache Redis, rather than removing that traffic. Response-cache traffic depends on the cache mode and request options, not just request volume.

Virtual-key auth entries stay in memory per worker unless `litellm_settings.enable_redis_auth_cache: true`. That flag adds a Redis tier on the coordination client, falling back to the response cache client when no coordination block is set. Auth invalidation pub/sub uses coordination Redis even when the auth entries themselves stay in memory.

The same flag shares hook state, MCP state and the per-user OAuth token cache, JWKS/OIDC documents, and UI settings through Redis. These caches otherwise stay local to each worker. Vector store fallback cooldowns, background response polling, and Bedrock incremental scan state use coordination Redis independently of that flag.

Response caching is not required for coordination. With no `coordination_redis` block and no Redis response cache, the proxy can build a coordination client from `REDIS_*` environment variables.

## Namespace

If you want to create some folder for your keys, you can set a namespace, like this:

```yaml
litellm_settings:
  cache: true
  cache_params: # set cache params for redis
    type: redis
    namespace: "litellm.caching.caching"
```

and keys will be stored like:

```
litellm.caching.caching:<hash>
```

## Restricted ACL users (Redis 7+ / Valkey)

If your security policy requires the proxy to connect as a least-privilege user instead of `default`, set a namespace (as above) and grant that user the namespace's key pattern and channel pattern plus the commands it needs:

```bash
ACL SETUSER litellm-proxy on '>your-password' '~litellm:*' '&litellm:*' +@all
```

replacing `litellm` with your namespace. With a namespace set, every key the proxy writes lives under `<namespace>:`, so `~<namespace>:*` covers all of them. Without a namespace the proxy's keys have assorted names, so there is no practical key pattern to scope an ACL to

The channel grant matters too: Redis 7+ and Valkey create ACL users with `resetchannels`, which denies all pub/sub channels. The proxy subscribes to channels for config sync and auth cache invalidation, and without `&<namespace>:*` (or `&litellm_proxy.*` when no namespace is set) your logs will repeat `No permissions to access a channel; reconnecting in 5s` every few seconds and config changes will only propagate on the periodic reload

Two more things to know when scoping ACLs:

- The `general_settings.coordination_redis` block (for pointing coordination at a different Redis than your response cache) also accepts `namespace`, so its user can be scoped the same way
- When coordination Redis is configured through `REDIS_HOST` / `REDIS_PORT` environment variables alone (no `cache_params` redis block), it cannot carry a namespace, so its keys are unprefixed and the connecting user needs an unscoped key grant

If you see `No permissions to access a key` in the proxy logs and spend tracking repeatedly logs `Restoring N transaction sets to in-memory queues`, the connecting user's ACL is missing one of the grants above. On proxy versions without [the namespace delimiter fix](https://github.com/BerriAI/litellm/pull/38403), internal keys whose literal names begin with the namespace string (for example `litellm_spend_update_buffer` under namespace `litellm`) were written outside the namespace and denied even with the grants in place; upgrade if the denied keys in your Redis `ACL LOG` show up unprefixed

## Redis Cluster

Point the proxy at a Redis Cluster either with `redis_startup_nodes` under `cache_params` in `config.yaml`, or with the `REDIS_CLUSTER_NODES` environment variable, a JSON list of `{"host": ..., "port": ...}` objects. Only one of the two is needed.

<Tabs>

<TabItem value="redis-cluster-config" label="Set on config.yaml">

```yaml
model_list:
  - model_name: "*"
    litellm_params:
      model: "*"

litellm_settings:
  cache: True
  cache_params:
    type: redis
    redis_startup_nodes: [{ "host": "127.0.0.1", "port": "7001" }]
```

</TabItem>

<TabItem value="redis-env" label="Set on .env">

You can configure redis cluster in your .env by setting `REDIS_CLUSTER_NODES` in your .env

**Example `REDIS_CLUSTER_NODES`** value

```
REDIS_CLUSTER_NODES = "[{"host": "127.0.0.1", "port": "7001"}, {"host": "127.0.0.1", "port": "7003"}, {"host": "127.0.0.1", "port": "7004"}, {"host": "127.0.0.1", "port": "7005"}, {"host": "127.0.0.1", "port": "7006"}, {"host": "127.0.0.1", "port": "7007"}]"
```

:::note

Example python script for setting redis cluster nodes in .env:

```python
# List of startup nodes
startup_nodes = [
    {"host": "127.0.0.1", "port": "7001"},
    {"host": "127.0.0.1", "port": "7003"},
    {"host": "127.0.0.1", "port": "7004"},
    {"host": "127.0.0.1", "port": "7005"},
    {"host": "127.0.0.1", "port": "7006"},
    {"host": "127.0.0.1", "port": "7007"},
]

# set startup nodes in environment variables
os.environ["REDIS_CLUSTER_NODES"] = json.dumps(startup_nodes)
print("REDIS_CLUSTER_NODES", os.environ["REDIS_CLUSTER_NODES"])
```

:::

</TabItem>

</Tabs>

## Redis Sentinel

Point the proxy at a Redis Sentinel deployment either with `service_name` and `sentinel_nodes` under `cache_params` in `config.yaml`, or with the `REDIS_SENTINEL_NODES`, `REDIS_SERVICE_NAME` and `REDIS_SENTINEL_PASSWORD` environment variables.

<Tabs>

<TabItem value="redis-sentinel-config" label="Set on config.yaml">

```yaml
model_list:
  - model_name: "*"
    litellm_params:
      model: "*"

litellm_settings:
  cache: true
  cache_params:
    type: "redis"
    service_name: "mymaster"
    sentinel_nodes: [["localhost", 26379]]
    sentinel_password: "password" # [OPTIONAL]
```

</TabItem>

<TabItem value="redis-env" label="Set on .env">

You can configure redis sentinel in your .env by setting `REDIS_SENTINEL_NODES` in your .env

**Example `REDIS_SENTINEL_NODES`** value

```env
REDIS_SENTINEL_NODES='[["localhost", 26379]]'
REDIS_SERVICE_NAME = "mymaster"
REDIS_SENTINEL_PASSWORD = "password"
```

:::note

Example python script for setting redis cluster nodes in .env:

```python
# List of startup nodes
sentinel_nodes = [["localhost", 26379]]

# set startup nodes in environment variables
os.environ["REDIS_SENTINEL_NODES"] = json.dumps(sentinel_nodes)
print("REDIS_SENTINEL_NODES", os.environ["REDIS_SENTINEL_NODES"])
```

:::

</TabItem>

</Tabs>

## TTL

```yaml
litellm_settings:
  cache: true
  cache_params: # set cache params for redis
    type: redis
    ttl: 600 # will be cached on redis for 600s
    # default_in_memory_ttl: Optional[float], default is None. time in seconds.
    # default_in_redis_ttl: Optional[float], default is None. time in seconds.
```

## Keep embeddings from evicting rate limits and spend

The response cache stores embeddings per input item, so one batched `/embeddings` request with N inputs writes N keys, each holding a full vector. A batch job over unique texts gets almost no cache hits, yet it can fill Redis. Once Redis reaches `maxmemory`, a `volatile-lru` policy evicts any key with a TTL, including rate limit counters, spend and budget state, and auth cache entries that share the instance. A shorter `ttl` does not prevent this, because a burst of unique embeddings fills memory before the keys expire.

To stop caching embeddings and keep every other call type cached, set `excluded_call_types` as described in [Exclude call types from caching](./caching_controls.md#exclude-call-types-from-caching). `excluded_call_types` is merged on LiteLLM `main` in [PR #52902](https://github.com/BerriAI/litellm/pull/52902) and is not in a tagged release yet. On earlier versions, list every call type you want cached in `supported_call_types` and leave out `embedding` and `aembedding`.

To keep caching embeddings, give the response cache its own Redis instance. A different `namespace` or database number on the same instance does not isolate memory, because `maxmemory` and eviction apply to the whole instance. Point `general_settings.coordination_redis`, which holds rate limits, spend tracking and pod locks, and the router Redis in `router_settings` at a different instance from `cache_params`:

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: redis
    host: cache-redis
    port: 6379

general_settings:
  coordination_redis:
    host: coordination-redis
    port: 6379

router_settings:
  redis_host: coordination-redis
  redis_port: 6379
```

## SSL

just set `REDIS_SSL="True"` in your .env, and LiteLLM will pick this up.

```env
REDIS_SSL="True"
```

For quick testing, you can also use REDIS_URL, eg.:

```
REDIS_URL="rediss://.."
```

but we **don't** recommend using REDIS_URL in prod. We've noticed a performance difference between
using it vs. redis_host, port, etc.

## IAM authentication

Both major managed Redis offerings can authenticate the proxy with a short-lived signed token
instead of a password, so no Redis password ever exists in your config or secret store. See
[AWS ElastiCache IAM Authentication](./elasticache_iam.md) for ElastiCache and Valkey, and
[GCP Memorystore IAM Authentication](./gcp_memorystore_iam.md) for Memorystore.

## Rotate the Redis password without a restart

By default the proxy reads the Redis password once at startup. If the password lives in a secret
manager and is rotated on a schedule, every new Redis connection after a rotation still sends the
old password and fails with `WRONGPASS` until the proxy restarts. Connections that were already
open keep working, so the failures start only when the pool opens a new one.

Set `password_refresh: true` to make the proxy read the password again, by the name in its
`os.environ/` reference, when it opens a new Redis connection.

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: redis
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
    password_refresh: true

general_settings:
  key_management_system: aws_secret_manager
```

The refresh reads the configured secret manager, so set `key_management_system`. Without one the
password comes from the process environment, which does not change while the proxy runs. This
matters on ECS and Kubernetes, where a secret injected as an environment variable keeps the value
it had when the task or pod started.

The password has to be an `os.environ/` reference, or be left out so that `REDIS_PASSWORD` is used.
A password written in the config cannot be read again, so it stays fixed and the proxy logs a
warning. The proxy also logs a warning when the refresh has no secret manager to read and can only
re-read its own environment.

When a Redis `url` holds a password, the proxy logs in with the user and password inside the url,
with or without the refresh, and a `password` or `username` setting does not change that. With the
refresh on, it re-reads the url and takes the password from it. Give the url as an `os.environ/`
reference, or leave it out so that `REDIS_URL` is used. A Redis Cluster with a `rediss://` url and
no `ssl: true` is the exception, listed below.

A password that was read is reused for 30 seconds, so a burst of new connections makes one secret
manager call. The proxy also runs a native Redis client beside redis-py, and
that one reads the password once per window instead of once per connection. Expect about one
secret manager read per window from each proxy process, even when no new connection opens. Change
the window with the `REDIS_PASSWORD_REFRESH_SECONDS` environment variable, set in the process
environment or in the `environment_variables` block of the config file. It takes 0 to 86400
seconds. With 0, every new connection reads the secret, and the native client reads it every second.

Rotate in this order. First make Redis accept the new password next to the old one, then put the
new password in the secret, then remove the old password from Redis once the window has passed. The
proxy sends whatever the secret holds, so a secret that names a password Redis does not accept yet
makes new connections fail. On ElastiCache, wait for the `ROTATE` step to finish before you update
the secret, and run `SET` more than one window later.

The refresh reads past the secret manager client's own cache, so the Google Secret Manager,
HashiCorp Vault, and CyberArk clients return the current value instead of a copy kept for hours.

If a read fails, or the secret manager has no value for the name, the proxy keeps using the last
password it read and tries again after the window. It logs one warning for the outage, which names
the secret and never the password, and it hides the secret manager client's own errors for the
retries until a read works again. A new connection waits at most one second for a slow read, then
uses the last password read while the read finishes.

If the named secret has no value when the proxy starts, new Redis connections fail with an
authentication error until the secret has one. The proxy does not connect without a password in that
case.

The native Redis client reads the secret once per window on a timer, even when the proxy is idle,
so expect about 2,880 reads a day from each proxy process at the default 30 seconds.

Older LiteLLM versions do not know the `password_refresh` setting, and their Redis client refuses
to start with it. Remove it from the config before you roll back, or turn the refresh on with the
`REDIS_PASSWORD_REFRESH` environment variable instead, which older versions ignore.

The same setting works in `general_settings.coordination_redis`, and in `router_settings` as
`cache_kwargs: {password_refresh: true}` next to a `redis_password` given as an `os.environ/`
reference. To turn it on for every Redis
client the proxy builds, including a config with no `cache_params` that relies on `REDIS_HOST`,
`REDIS_PORT`, and `REDIS_PASSWORD`, set the environment variable `REDIS_PASSWORD_REFRESH=true`.
The proxy reads this switch from its process environment or from the `environment_variables` block
of the config file, not from the secret manager.

A few cases are not refreshed:

- A Redis `url` written in the config with its password in it. It stays fixed and the proxy logs a
  warning.
- A Redis Cluster (`startup_nodes`) with a password in a `rediss://` `url` and no `ssl: true`. Only
  one of the proxy's cluster clients reads the url, and the others would send its password without
  TLS, so no password of that cluster is re-read and the proxy logs a warning. To have it re-read
  over TLS, leave the url out and give the password in the `password` setting, as an `os.environ/`
  reference, with `ssl: true`.
- The `redis-semantic` cache. The proxy logs a warning when `password_refresh` is set on it.
- A client that already uses IAM authentication, which signs a new token for every connection.
- The Sentinel monitors' own password, `sentinel_password`. It is read once, and the proxy logs a
  warning when the refresh is on next to it.
- The Redis clients of the Rust gateway that `LITELLM_RUST_FIRST` turns on. They read the password
  once at startup, and the gateway logs a warning when the refresh is on.

IAM authentication above avoids a stored password altogether and stays the recommended setup where
the Redis cluster supports it.

## Redis max_connections

You can set the `max_connections` parameter in your `cache_params` for Redis. This is passed directly to the Redis client and controls the maximum number of simultaneous connections in the pool. If you see errors like `No connection available`, try increasing this value:

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: redis
    max_connections: 100
```

`cache_params` sizes the response cache client, which also handles coordination when no separate coordination client is configured. The proxy can hold two more Redis clients, each with its own pool: the coordination Redis from `general_settings.coordination_redis` (see the [subsystem table](#which-redis-client-serves-each-subsystem)) and the router Redis from `router_settings.redis_host` / `redis_port` / `redis_password`. Set `max_connections` inside those blocks to size them; `coordination_redis` forwards any extra key to the Redis client, and `router_settings.cache_kwargs` does the same for the router client:

```yaml
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: 6379
    max_connections: 100

router_settings:
  redis_host: os.environ/REDIS_HOST
  redis_port: 6379
  cache_kwargs:
    max_connections: 100
```

With response caching disabled and no `coordination_redis` block, the coordination client is built from the `REDIS_*` environment variables alone, so `REDIS_MAX_CONNECTIONS` is the way to size its pool

Bedrock guardrails also use the coordination cache to [remember previously scanned request text across workers](./guardrails/bedrock.md#only-scan-new-input-text-in-a-session).

## Redis socket_timeout

The proxy cache client waits at most `socket_timeout` seconds for each Redis command before it raises a timeout. The default is **5.0 s**, set by `RedisCache.__init__` in `litellm/caching/redis_cache.py`. Set it with `cache_params.socket_timeout`; the value is passed to the Redis client as is and applies to every topology (standalone, `REDIS_URL`, cluster and Sentinel):

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: redis
    socket_timeout: 1.0 # seconds per Redis command, default 5.0
```

The coordination and router clients have their own 5.0 s default and read the same key from their own blocks. A `Timeout reading from <host>:6379` logged by spend tracking or rate limiting under load comes from the coordination client, so raise `socket_timeout` there rather than in `cache_params`:

```yaml
general_settings:
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: 6379
    socket_timeout: 10.0

router_settings:
  redis_host: os.environ/REDIS_HOST
  redis_port: 6379
  cache_kwargs:
    socket_timeout: 10.0
```

The `REDIS_SOCKET_TIMEOUT` environment variable (default `5`) does not change the cache client's timeout. LiteLLM applies it as the fallback for every Redis client it builds without an explicit `socket_timeout`, whether standalone, `REDIS_URL`, cluster or Sentinel, sync or async. The proxy cache client always passes its own `socket_timeout` (the 5.0 s default or your `cache_params` value), and a caller kwarg outranks the `REDIS_*` environment mapping, so with `REDIS_SOCKET_TIMEOUT` set the cache client still runs at 5.0 s. The same applies to the coordination and router clients, which are built the same way. The one exception is `socket_timeout: null` in `cache_params`, which drops the kwarg so the client falls back to `REDIS_SOCKET_TIMEOUT`. A `null` never turns the timeout off on any topology, so to effectively remove the limit set `socket_timeout` to a large number.

## Virtual Key Authentication Cache (Redis)

When the proxy verifies a **virtual key** (customer API key), results are cached so the database is not queried on every request. By default that cache lives **only in each worker process**, so after a deploy, new pods or extra Uvicorn workers each warm their own cache and can trigger more DB reads until warmed.

Set `litellm_settings.enable_redis_auth_cache: true` to mirror virtual-key auth data into **coordination Redis**, or the Redis response cache when no separate coordination client is configured. Workers and replicas then share cached auth entries across the cluster.

**Requirements**

- Configure `general_settings.coordination_redis`, a Redis response cache, or the `REDIS_*` environment fallback. Response caching does not need to be enabled when a coordination client is available. See the [subsystem table](#which-redis-client-serves-each-subsystem).
- Optionally set **`general_settings.user_api_key_cache_ttl`** (seconds): TTL applies to both the in-memory and Redis tiers when Redis auth caching is enabled, so stale keys expire consistently.

Example:

```yaml
litellm_settings:
  cache: true
  enable_redis_auth_cache: true
  cache_params:
    type: redis
    host: os.environ/REDIS_HOST
    port: 6379

general_settings:
  user_api_key_cache_ttl: 300 # optional; seconds
```

:::tip

Startup logs distinguish the two modes: with `enable_redis_auth_cache: true`, you should see a message that virtual-key lookups are shared across workers.

:::

### Cache TTL for the key object

Configure how long the in-memory cache stores the key object (prevents db requests)

```yaml
general_settings:
  user_api_key_cache_ttl: <your-number> #time in seconds
```

By default this value is set to 60s.

### Cache capacity for the key object

The in-memory tier holds 200 entries per worker by default, shared by virtual keys, teams, users, end users and memberships. With more active keys than that, entries get evicted between requests and every auth lookup falls through to the DB. Raise the cap to fit your key count:

```yaml
general_settings:
  user_api_key_cache_max_size: 5000 # entries per worker, must be a positive integer
```

The same knob is editable at runtime from the Admin UI under Settings > Router Settings > General, or via `POST /config/field/update`; the running cache is resized on the next config reload without a restart. A value set in `config.yaml` takes precedence over the DB value
