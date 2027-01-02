---
displayed_sidebar: tutorialSidebar
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

<GitHubSourceCard
  items={[
    {
      title: 'Proxy Config Schemas',
      path: 'litellm/types/proxy',
      description: 'Inspect the Pydantic definitions behind router_settings, litellm_settings, and general_settings.',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/types/proxy',
    },
    {
      title: 'Example config.yaml Files',
      path: 'litellm/proxy/example_config_yaml',
      description: 'Copy complete YAML templates directly from BerriAI/litellm.',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/proxy/example_config_yaml',
    },
  ]}
/>

```yaml
environment_variables: {}

model_list:
  - model_name: string
    litellm_params: {}
    model_info:
      id: string
      mode: embedding
      input_cost_per_token: 0
      output_cost_per_token: 0
      max_tokens: 2048
      base_model: {{openai_large}}
      supported_endpoints: ["/v1/chat/completions", "/v1/responses"]  # opt an OpenAI-compatible deployment into native /v1/responses or /v1/messages passthrough, see /docs/response_api_native_passthrough and /docs/anthropic_unified/native_passthrough
      additionalProp1: {}

litellm_settings:
  # Logging/Callback settings
  success_callback: ["langfuse"]  # list of success callbacks
  failure_callback: ["sentry"]  # list of failure callbacks
  callbacks: ["otel"]  # list of callbacks - runs on success and failure
  service_callback: ["datadog", "prometheus"]  # logs redis, postgres failures on datadog, prometheus
  turn_off_message_logging: boolean  # prevent the messages and responses from being logged to on your callbacks, but request metadata will still be logged. Useful for privacy/compliance when handling sensitive data.
  redact_user_api_key_info: boolean  # Redact information about the user api key (hashed token, user_id, team id, etc.), from logs. Currently supported for Langfuse, OpenTelemetry, Logfire, ArizeAI logging.
  langfuse_default_tags: ["cache_hit", "cache_key", "proxy_base_url", "user_api_key_alias", "user_api_key_user_id", "user_api_key_user_email", "user_api_key_team_alias", "semantic-similarity", "proxy_base_url"] # default tags for Langfuse Logging
  langfuse_enable_update_trace_keys: boolean  # allow callers to copy named request metadata onto an existing Langfuse trace.
  # Networking settings
  request_timeout: 10 # (int) llm requesttimeout in seconds. Raise Timeout error if call takes longer than 10s. Sets litellm.request_timeout
  force_ipv4: boolean # If true, litellm will force ipv4 for all LLM requests. Some users have seen httpx ConnectionError when using ipv6 + Anthropic API. HTTP(S)_PROXY / NO_PROXY are still honored

  # Cost tracking settings
  cost_discount_config:
    vertex_ai: 0.05 # Apply a 5% discount to Vertex AI costs
    gemini: 0.05 # Apply a 5% discount to Gemini costs
  cost_margin_config:
    global: 0.05 # Apply a 5% margin to all providers
    openai: 0.10 # Apply a 10% margin to OpenAI costs
  
  # Debugging - see debugging docs for more options
  # Use `--debug` or `--detailed_debug` CLI flags, or set LITELLM_LOG env var to "INFO", "DEBUG", or "ERROR"
  json_logs: boolean # if true, logs will be in json format
  request_correlation_in_logs: boolean # if true, stamps every log line with the request's trace_id and session_id
  strip_base64_files_from_logs: boolean # if true, drops file, image, audio, and video parts from the request messages in the logging payload

  # Fallbacks, reliability
  default_fallbacks: ["claude-opus"] # set default_fallbacks, in case a specific model group is misconfigured / bad.
  content_policy_fallbacks: [{ "small-model": ["claude-opus"] }] # fallbacks for ContentPolicyErrors
  context_window_fallbacks: [{ "small-model": ["large-model", "claude-opus"] }] # fallbacks for ContextWindowExceededErrors

  # MCP Aliases - Map aliases to MCP server names for easier tool access
  mcp_aliases: {
      "github": "github_mcp_server",
      "zapier": "zapier_mcp_server",
      "deepwiki": "deepwiki_mcp_server",
    } # Maps friendly aliases to MCP server names. Only the first alias for each server is used

  # Caching settings
  cache: true
  cache_params: # set cache params for redis
    type: redis # type of cache to initialize (options: "local", "redis", "s3", "gcs")

    # Optional - Redis Settings
    host: "localhost" # The host address for the Redis cache. Required if type is "redis".
    port: 6379 # The port number for the Redis cache. Required if type is "redis".
    password: "your_password" # The password for the Redis cache. Required if type is "redis".
    namespace: "litellm.caching.caching" # namespace for redis cache
    max_connections: 100  # [OPTIONAL] Set Maximum number of Redis connections. Passed directly to redis-py. 
    # Optional - Redis Cluster Settings
    redis_startup_nodes: [{ "host": "127.0.0.1", "port": "7001" }]

    # Optional - Redis Sentinel Settings
    service_name: "mymaster"
    sentinel_nodes: [["localhost", 26379]]

    # Optional - GCP IAM Authentication for Redis
    gcp_service_account: "projects/-/serviceAccounts/your-sa@project.iam.gserviceaccount.com" # GCP service account for IAM authentication
    gcp_ssl_ca_certs: "./server-ca.pem" # Path to SSL CA certificate file for GCP Memorystore Redis
    ssl: true # Enable SSL for secure connections
    ssl_cert_reqs: null # Set to null for self-signed certificates
    ssl_check_hostname: false # Set to false for self-signed certificates

    # Optional - Qdrant Semantic Cache Settings
    qdrant_semantic_cache_embedding_model: openai-embedding # the model should be defined on the model_list
    qdrant_collection_name: test_collection
    qdrant_quantization_config: binary
    qdrant_semantic_cache_vector_size: 1536 # vector size must match embedding model dimensionality
    similarity_threshold: 0.8 # similarity threshold for semantic cache

    # Optional - S3 Cache Settings
    s3_bucket_name: cache-bucket-litellm # AWS Bucket Name for S3
    s3_region_name: us-west-2 # AWS Region Name for S3
    s3_aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID # us os.environ/<variable name> to pass environment variables. This is AWS Access Key ID for S3
    s3_aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY # AWS Secret Access Key for S3
    s3_endpoint_url: https://s3.amazonaws.com # [OPTIONAL] S3 endpoint URL, if you want to use Backblaze/cloudflare s3 bucket

    # Optional - GCS Cache Settings
    gcs_bucket_name: cache-bucket-litellm # GCS Bucket Name for caching
    gcs_path_service_account: os.environ/GCS_PATH_SERVICE_ACCOUNT # Path to GCS service account JSON file
    gcs_path: cache/ # [OPTIONAL] GCS path prefix for cache objects

    # Common Cache settings
    # Optional - Supported call types for caching
    supported_call_types:
      ["acompletion", "atext_completion", "aembedding", "atranscription"]
      # /chat/completions, /completions, /embeddings, /audio/transcriptions
    mode: default_off # if default_off, you need to opt in to caching on a per call basis
    ttl: 600 # ttl for caching
    disable_copilot_system_to_assistant: False # DEPRECATED - GitHub Copilot API supports system prompts.

  # Virtual key auth cache - shares API key / virtual-key auth across workers via Redis.
  # Reduces DB round trips when caches are cold on new workers or pods.
  # Requires a Redis client on the proxy: general_settings.coordination_redis,
  # or a plain-redis response cache (cache: true AND cache_params.type: redis above).
  enable_redis_auth_cache: false

callback_settings:
  otel:
    message_logging: boolean # OTEL logging callback specific settings

general_settings:
  completion_model: string
  store_prompts_in_spend_logs: boolean
  redact_tokens_in_spend_logs: boolean
  spend_logs_metadata_fields: object  # {include: [string]} or {exclude: [string]}, which LiteLLM_SpendLogs.metadata keys are written to the db
  forward_client_headers_to_llm_api: boolean
  disable_spend_logs: boolean  # turn off writing each transaction to the db
  use_spend_logs_ledger: boolean  # if true, every request is accounted through the SpendLogs ledger. Unset or false, only customer usage requests are
  return_raw_model_name: boolean  # if true, return the upstream model name instead of the requested alias in responses
  agentcore_caller_token_runtime_arns: list  # YAML-only allowlist of Bedrock AgentCore runtime ARNs that receive verified caller tokens
  disable_requester_ip_address_logging: boolean  # if true, new spend log rows store no requester IP address
  disable_master_key_return: boolean  # turn off returning master key on UI (checked on '/user/info' endpoint)
  disable_blog_posts: boolean  # hide LiteLLM blog content in the Admin UI for every user
  disable_retry_on_max_parallel_request_limit_error: boolean  # turn off retries when max parallel request limit is reached
  disable_reset_budget: boolean  # turn off reset budget scheduled task
  disable_adding_master_key_hash_to_db: boolean  # turn off storing master key hash in db, for spend tracking
  disable_responses_id_security: boolean  # turn off response ID security checks that prevent users from accessing other users' responses
  responses_websocket_session_limit_seconds: 3600  # max lifetime of a /v1/responses WebSocket session, from connect. 60-7200, default 3600
  allow_unmanaged_response_ids: boolean  # let keys address response IDs this proxy never issued, e.g. raw provider IDs
  vector_store_deny_by_default: boolean  # if true, a vector store must be granted in object_permission.vector_stores of the key and its team (or the user when there is neither); empty lists grant nothing
  disable_auto_add_proxy_admin_to_teams: boolean  # if true, a proxy admin calling /team/new is no longer auto-added to the new team as team admin
  search_tool_deny_by_default: boolean  # if true, a search tool must be granted in object_permission.search_tools of the key and its team (or the user when there is neither); empty lists grant nothing
  disable_fallbacks_on_per_model_rate_limits: boolean  # if true, a key/team/org/project per-model rate limit (model_rpm_limit / model_tpm_limit) returns 429 instead of retrying on router_settings fallbacks
  enforce_fallback_model_access: boolean  # default true; router_settings fallbacks only run when the calling key, team and project may call the fallback model. Set false to run them regardless
  enforce_fallback_budget: boolean  # default true; set false to let router_settings fallbacks run even when the calling key or user is out of budget
  enable_jwt_auth: boolean  # allow proxy admin to auth in via jwt tokens with 'litellm_proxy_admin' in claims
  enforce_user_param: boolean  # requires all openai endpoint requests to have a 'user' param
  enforce_rpm_tpm_on_model_add: boolean  # or a {default, providers, models} mapping; new models must set a positive rpm and tpm
  enforce_project_model_quota: boolean  # or a {default, providers, models} mapping; project models must have a positive model_rpm_limit and model_tpm_limit
  reject_clientside_metadata_tags: boolean  # if true, rejects requests with client-side 'metadata.tags' to prevent users from influencing budgets
  request_tag_mappings: [{"key": "service", "tag_prefix": "app:"}]  # map W3C baggage values to request tags for spend tracking and tag budgets
  missing_session_id: generate  # or "reject". What to do with LLM API requests that carry no session id; unset keeps the legacy behavior
  disable_batch_input_file_rate_limiting: boolean  # skip TPM/RPM accounting for batch input files
  skip_batch_input_file_rate_limiting_for_providers: ["hosted_vllm"]  # apply the batch accounting skip only to these providers
  disable_budget_reservation: boolean  # disable pre-request budget reservation; may allow overspend under concurrency
  allowed_routes: ["route1", "route2"]  # list of allowed proxy API routes - a user can access. (currently JWT-Auth only)
  allowed_client_side_s3_buckets: ["my-batch-bucket"]  # buckets a client may pick with s3_bucket_name or s3_output_bucket_name in a request body, e.g. on /v1/batches
  allowed_client_side_s3_endpoint_urls: ["https://s3.us-west-2.amazonaws.com"]  # exact s3_endpoint_url values a client may send in a request body
  key_management_system: google_kms  # either google_kms or azure_kms
  key_expiry_alert_days: 7  # email a key's owner when the key has this many days (1-365) or fewer left; metadata.key_expiry_alert_days overrides it per key
  master_key: string  # falls back to LITELLM_MASTER_KEY; the proxy will not start when the master key is unset, empty, or has a known unsafe value
  dangerously_permit_weak_or_unset_master_key: boolean  # local development only; lets the proxy start with no master key or a known unsafe value
  maximum_spend_logs_retention_period: 30d # The maximum time to retain spend logs before deletion.
  maximum_spend_logs_retention_interval: 1d # interval in which the spend log cleanup task should run in.
  maximum_daily_tag_spend_retention_period: 90d # Optional. Prune LiteLLM_DailyTagSpend rows for days older than this.
  user_mcp_management_mode: restricted  # or "view_all"
  access_group_rules: [{"attribute": "jwt_claims.groups", "contains": "Anthropic_Access", "access_group": "claude-models"}]  # grant Access Groups from JWT claims per request

  # Coordination Redis - shared state across pods (rate limits, parallel request
  # limits, spend buffer, pod lock, shared health checks). Independent of the
  # response cache under litellm_settings.cache.
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
    # url: os.environ/REDIS_URL  # alternative to host/port/password
    # ssl: true
    # startup_nodes: [{host: ..., port: ...}]  # Redis Cluster
    # sentinel_nodes: [[host, port]]           # Redis Sentinel
    # service_name: mymaster
    # sentinel_password: os.environ/REDIS_SENTINEL_PASSWORD

  # Database Settings
  database_url: string
  database_connection_pool_limit: 0  # default 10
  database_connection_timeout: 0  # default 60s
  database_connect_timeout: 0  # Prisma `connect_timeout` URL param (seconds), also bounds a new native database pool connection. Unset => Prisma default, 5s on the native pool.
  database_socket_timeout: 0  # Prisma `socket_timeout` URL param (seconds). Idle/slow connections beyond this are closed.
  database_statement_timeout: 0  # Postgres statement_timeout (seconds). Caps how long any one statement may run, and therefore how long it can hold locks. Unset => no bound.
  database_lock_timeout: 0  # Postgres lock_timeout (seconds). Caps how long a statement waits for a lock another transaction holds. Unset => no bound.
  database_extra_connection_params: {}  # Extra key/value pairs appended to the Prisma DATABASE_URL / DIRECT_URL query string (e.g. sslmode, pgbouncer, statement_cache_size). Overrides LiteLLM defaults.
  database_disable_prepared_statements: boolean  # if true, appends pgbouncer=true to the Prisma connection URL, disabling server-side prepared statements. For PgBouncer transaction pooling and avoiding "cached plan must not change result type" errors during rolling migrations.
  allow_requests_on_db_unavailable: boolean  # if true, will allow requests that can not connect to the DB to verify Virtual Key to still work 
  fail_closed_budget_enforcement: boolean  # if true, validates spend against the DB for every budgeted request and rejects with 503 when spend cannot be verified against Redis or the DB
  fail_closed_rate_limit_enforcement: boolean  # if true, rejects requests with 503 while the tpm/rpm/max_parallel_requests counters in Redis are unreachable, instead of enforcing the limits per instance from memory

  custom_auth: string
  max_parallel_requests: 0 # the max parallel requests allowed per deployment
  global_max_parallel_requests: 0 # the max parallel requests allowed on the proxy all up
  infer_model_from_keys: true
  background_health_checks: true
  health_check_interval: 300
  alerting: ["slack", "email"]
  alerting_threshold: 0
  use_client_credentials_pass_through_routes: boolean  # use client credentials for all pass through routes like "/vertex-ai", /bedrock/. When this is True Virtual Key auth will not be applied on these endpoints

worker_registry:                    # top-level key, not nested under general_settings
  - worker_id: string               # unique id for the worker
    name: string                    # display name shown in the UI
    url: string                     # full URL of the worker, must start with http:// or https://

router_settings:
  routing_strategy: simple-shuffle # Literal["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle" - RECOMMENDED for best performance
  redis_host: <your-redis-host>           # string
  redis_password: <your-redis-password>   # string
  redis_port: <your-redis-port>           # string
  enable_pre_call_checks: true            # bool - Before call is made check if a call is within model context window 
  allowed_fails: 3 # cooldown a deployment once it fails more than 3 calls within cooldown_time
  cooldown_time: 30 # (in seconds) how long a deployment stays in cooldown
  disable_cooldowns: True                  # bool - Disable cooldowns for all models 
  enable_tag_filtering: True                # bool - Use tag based routing for requests
  tag_filtering_match_any: True             # bool - Tag matching behavior (only when enable_tag_filtering=true). `true`: match if deployment has ANY requested tag; `false`: match only if deployment has ALL requested tags
  tag_routing_prefix: "route:"              # string - Opt-in marker prefix (default ""). A request tag starting with this exact string is stripped and matched as an explicit routing directive, skipping the known-tag-vocabulary heuristic. Once set, unprefixed request tags are ignored by routing, except key/team/project tags, which keep applying.
  retry_policy: {                          # Dict[str, int]: retry policy for different types of exceptions
    "AuthenticationErrorRetries": 3,
    "TimeoutErrorRetries": 3,
    "RateLimitErrorRetries": 3,
    "ContentPolicyViolationErrorRetries": 4,
    "InternalServerErrorRetries": 4,
    "ServiceUnavailableErrorRetries": 4,
    "NotFoundErrorRetries": 0,             # never retry a 404
    "DefaultRetries": 2                    # retries for every error with no field of its own
  }
  allowed_fails_policy: {
    "BadRequestErrorAllowedFails": 1000, # Allow 1000 BadRequestErrors before cooling down a deployment
    "AuthenticationErrorAllowedFails": 10, # int 
    "TimeoutErrorAllowedFails": 12, # int 
    "RateLimitErrorAllowedFails": 10000, # int 
    "ContentPolicyViolationErrorAllowedFails": 15, # int 
    "InternalServerErrorAllowedFails": 20, # int 
  }
  content_policy_fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}] # List[Dict[str, List[str]]]: Fallback model for content policy violations
  fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}] # List[Dict[str, List[str]]]: Fallback model for all errors, except a create the provider may already have

```

### litellm_settings - Reference

The **Default** column is the value LiteLLM uses when the setting is omitted from `config.yaml`. `null` means the setting is unset, and the Description explains what LiteLLM does in that case. Settings that are read from an environment variable when unset list the environment variable in their Description.

| Name | Type | Default | Description |
|------|------|---------|-------------|
| success_callback | array of strings | `[]` | List of success callbacks. [Doc Proxy logging callbacks](logging), [Doc Metrics](prometheus) |
| failure_callback | array of strings | `[]` | List of failure callbacks [Doc Proxy logging callbacks](logging), [Doc Metrics](prometheus) |
| callbacks | array of strings | `[]` | List of callbacks - runs on success and failure [Doc Proxy logging callbacks](logging), [Doc Metrics](prometheus) |
| service_callback | array of strings | `[]` | System health monitoring - Logs redis, postgres failures on specified services (e.g. datadog, prometheus) [Doc Metrics](prometheus) |
| turn_off_message_logging | boolean | `false` | If true, prevents messages and responses from being logged to callbacks, but request metadata will still be logged. Useful for privacy/compliance when handling sensitive data [Proxy Logging](logging) |
| no_log_mode | string | `skip` | What a request that sends `"no-log": true` does. `skip` keeps it out of every logging callback. `redact` logs it with the prompt and the response redacted, so metrics, traces, and budgets still include it. <SinceVersion v="1.117.0" /> [Proxy Logging](logging#keep-metrics-and-spend-for-no-log-requests) |
| modify_params | boolean | `false` | If true, allows modifying the parameters of the request before it is sent to the LLM provider |
| reasoning_effort_rounding | string | `up` | How a request's `reasoning_effort` maps onto the levels a deployment declares in `model_info.reasoning_effort_levels`. `up` sends the weakest declared level at least as strong as the request, `down` the strongest declared level at most as strong. A deployment's own `model_info.reasoning_effort_rounding` wins over this. <SinceVersion v="1.108.0" /> [Further docs](../reasoning_content#reasoning-effort-levels) |
| enable_preview_features | boolean | `false` | If true, enables preview features - e.g. Azure O1 Models with streaming support.|
| disable_stop_sequence_limit | boolean | `false` | If true, disables truncation of the `stop` parameter to the 4 sequences allowed by the OpenAI spec. |
| redact_user_api_key_info | boolean | `false` | If true, redacts information about the user api key from logs [Proxy Logging](logging#redacting-userapikeyinfo) |
| mcp_aliases | object | `{}` | Maps friendly aliases to MCP server names for easier tool access. Only the first alias for each server is used. [MCP Aliases](../mcp#mcp-aliases) |
| mcp_tool_search | object | `null` | How the `mcp_tool_search` virtual tool and `/mcp/proxy` `search_tools` rank tools. Fields are `embedding_model` (a `model_list` entry, unset keeps keyword ranking), `top_k` (default `5`, 1 to 100), `similarity_threshold` (default `0.0`, 0.0 to 1.0), and `core_tools` (default `[]`). [MCP Tool Search ranking](../mcp_tool_search#ranking) |
| langfuse_default_tags | array of strings | `[]` | Default tags for Langfuse Logging. Use this if you want to control which LiteLLM-specific fields are logged as tags by the LiteLLM proxy. By default LiteLLM Proxy logs no LiteLLM-specific fields as tags. [Further docs](/docs/proxy/logging#litellm-tags---cache_hit-cache_key) |
| set_verbose | boolean | `false` | [DEPRECATED - see debugging docs](./debugging) Use `--debug` or `--detailed_debug` CLI flags, or set `LITELLM_LOG` env var to "INFO", "DEBUG", or "ERROR" instead. |
| json_logs | boolean | `false` | If true, logs will be in json format. If you need to store the logs as JSON, just set the `litellm.json_logs = True`. We currently just log the raw POST request from litellm as a JSON [Further docs](./debugging) |
| request_correlation_in_logs | boolean | `false` | If true, stamps every log line (plaintext or JSON) with the request's `trace_id` and `session_id`, and adds a `session_id` field to `StandardLoggingPayload`. [Further docs](./debugging#request-correlation-ids) |
| strip_base64_files_from_logs | boolean | `false` | <SinceVersion v="1.116.0" /> If true, drops file, image, audio, and video parts from the request messages in the logging payload that callbacks receive, and keeps the text parts. The request sent to the provider is unchanged. [Further docs](./logging#drop-files-images-and-audio-from-logs) |
| suppress_startup_output | boolean | `false` | <SinceVersion v="1.109.0" /> If true, the proxy prints none of its routine startup messages, such as the banner, the model list and the Search Tools list. A few startup warnings that need action still print. Log lines still follow `LITELLM_LOG`. Only `true` turns it on. Can also be set with the `LITELLM_SUPPRESS_STARTUP_OUTPUT` env var. [Further docs](./debugging#suppress-startup-output) |
| default_fallbacks | array of strings | `[]` | List of fallback models to use if a specific model group is misconfigured / bad. [Further docs](./reliability#default-fallbacks) |
| request_timeout | integer | `6000` (seconds) | The timeout for requests in seconds. If not set, the default value is `6000 seconds`. [For reference OpenAI Python SDK defaults to `600 seconds`.](https://github.com/openai/openai-python/blob/main/src/openai/_constants.py) When set, it also applies to native provider passthrough routes (`/v1/responses`, `/v1/messages`, Bedrock `/converse`), where it outranks `general_settings.pass_through_request_timeout` and sits below any deployment or router timeout. [Docs](./pass_through#request-timeouts) |
| force_ipv4 | boolean | `false` | If true, litellm will force ipv4 for all LLM requests. Some users have seen httpx ConnectionError when using ipv6 + Anthropic API. `HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY` are still honored on both the aiohttp and httpx transports; on the httpx transport only direct connections are pinned to IPv4, the hop to the proxy itself is not |
| disable_aiohttp_transport | boolean | `false` | If true, LLM requests go through plain httpx instead of the default aiohttp transport. Set this (or the `DISABLE_AIOHTTP_TRANSPORT` env var) if you see aiohttp connector errors such as a `CancelledError` surfacing as `No response returned` on `/v1/responses`, `/v1/chat/completions` or `/v1/messages`. **Default is False** |
| http2 | boolean | unset | <SinceVersion v="1.103.0" /> Controls HTTP/2 from LiteLLM to LLM providers over TLS (falls back to HTTP/1.1 when the provider does not support it). When unset, LiteLLM's HTTP client uses HTTP/1.1 for every provider except async Vertex AI Search vector store searches, which use HTTP/2 <SinceVersion v="1.109.0" />. If true, providers negotiate HTTP/2, and traffic goes through httpx instead of the default aiohttp transport (Further docs lists the exceptions), and synchronous calls run in several threads at once can fail. If false, LiteLLM's HTTP client uses HTTP/1.1 for every provider, Vertex AI Search included. Use an unquoted `true` or `false`, since a quoted `"true"` counts as unset. Can also be set with the `LITELLM_HTTP2` env var, and a true value in either place wins over a false one. [Further docs](./server_tuning#outbound-http2-to-providers). **Default is unset** |
| content_policy_fallbacks | array of objects | `[]` | Fallbacks to use when a ContentPolicyViolationError is encountered. [Further docs](./reliability#content-policy-fallbacks) |
| context_window_fallbacks | array of objects | `[]` | Fallbacks to use when a ContextWindowExceededError is encountered. [Further docs](./reliability#context-window-fallbacks) |
| cache | boolean | `false` | If true, enables caching. [Further docs](./caching) |
| cache_params | object | `{}` (`type` defaults to `redis`) | Parameters for the cache. [Further docs](./caching_settings#supported-cache_params-on-proxy-configyaml) |
| enable_redis_auth_cache | boolean | `false` | When `true`, stores virtual-key auth payloads in the proxy's Redis so every worker/pod shares cached auth lookups; fewer repeated database reads on cache misses. **Requires a Redis client on the proxy**, from [`general_settings.coordination_redis`](./coordination_redis) or from a plain-Redis response cache (`cache: true` and `cache_params.type: redis`, or Redis Cluster). Optional: set `general_settings.user_api_key_cache_ttl` so TTL applies consistently to memory and Redis. [Further docs](./caching_redis#virtual-key-authentication-cache-redis) |
| force_redis_hash_tag_grouping | boolean | `false` | When `true`, the rate limiter groups the keys of its Redis Lua scripts by hash slot even when the cache is a plain Redis connection rather than a Redis Cluster. Set this for single-endpoint Redis services that still reject cross-slot commands, such as Azure Managed Redis with the Enterprise clustering policy; without it those services fail the batched `EVALSHA` calls with `CROSSSLOT Keys in request don't hash to the same slot` and rate limits fall back to per-pod memory. |
| disable_end_user_cost_tracking | boolean | `false` | If true, turns off end user cost tracking on prometheus metrics + litellm spend logs table on proxy. From v1.107.0, spend log rows (Postgres, ClickHouse, the Lens export, and Pub/Sub with `gcs_pub_sub_use_v1`) store no end user, failed requests create no customer rows, and the customer and daily end-user spend views get no new data. Request bodies, headers, and client metadata keep the ids the client sent, and callbacks that receive the standard logging payload still get the end user. |
| enable_end_user_cost_tracking_prometheus_only | boolean | `false` | If true, includes the `end_user` label on Prometheus metrics. Disabled by default to keep Prometheus cardinality bounded. [Further docs](./prometheus#tracking-end_user-on-prometheus) |
| cost_discount_config | object | `{}` | Percentage discounts per provider or per `<provider>/<model>` applied to cost calculations. Configure under `litellm_settings`. [Further docs](./provider_discounts) |
| cost_margin_config | object | `{}` | Provider-specific or global percentage/fixed margins applied to cost calculations. Configure under `litellm_settings`. [Further docs](./provider_margins) |
| key_generation_settings | object | `null` (no restrictions) | Restricts who can generate keys. [Further docs](./virtual_keys.md#restricting-key-generation) |
| disable_add_transform_inline_image_block | boolean | `false` | For Fireworks AI models - if true, turns off the auto-add of `#transform=inline` to the url of the image_url, if the model is not a vision model. |
| use_chat_completions_url_for_anthropic_messages | boolean | `false` | If true, routes OpenAI `/v1/messages` requests through chat/completions instead of the Responses API. Can also be set via env var `LITELLM_USE_CHAT_COMPLETIONS_URL_FOR_ANTHROPIC_MESSAGES=true`. |
| route_all_chat_openai_to_responses | boolean | `false` | If true, routes all OpenAI `/chat/completions` requests through the Responses API bridge. Recommended for OpenAI models. Can also be set via env var `LITELLM_ROUTE_ALL_CHAT_OPENAI_TO_RESPONSES=true`. |
| skip_system_message_in_guardrail | boolean | `false` | If true, unified guardrails omit system prompts from scanned input on **chat completions** (every `role: system` message) and **Anthropic `/v1/messages`** (the top-level `system` field only; `role: system` entries inside `messages`, which Claude Code sends, are still scanned); Lakera v2 also honors this on chat completions. The LLM still receives full messages. Per-guardrail override: `litellm_params.skip_system_message_in_guardrail` on each guardrail. [Guardrails quick start](./guardrails/quick_start#skip-system-messages-in-guardrail-evaluation) |
| skip_tool_message_in_guardrail | boolean | `false` | If true, unified guardrails omit `role: tool` from scanned input on **chat completions** and **Anthropic `/v1/messages`** only; Lakera v2 also honors this on chat completions, and hide-secrets on chat completions and `/v1/messages`. The LLM still receives full messages. Per-guardrail override: `litellm_params.skip_tool_message_in_guardrail` on each guardrail. [Guardrails quick start](./guardrails/quick_start#skip-tool-messages-in-guardrail-evaluation) |
| disable_hf_tokenizer_download | boolean | `false` | If true, it defaults to using the openai tokenizer for all models (including huggingface models). |
| enable_json_schema_validation | boolean | `false` | If true, enables json schema validation for all requests. |
| enable_key_alias_format_validation | boolean | `false` | If true, validates `key_alias` format on `/key/generate` and `/key/update`. Must be 2-255 chars, start/end with alphanumeric, only allow `a-zA-Z0-9_-/.@`. |
| key_alias_pattern | string | `None` | Regex every `key_alias` must fully match on `/key/generate`, `/key/update`, and `/key/{key}/regenerate`. Replaces the built-in rule `enable_key_alias_format_validation` turns on. Aliases are capped at 255 characters. A non-matching alias is rejected with a `400` that names the pattern. [Further docs](./virtual_keys#enforce-a-key_alias-naming-pattern) |
| require_managed_files | boolean | `false` | When `true`, `POST /v1/files` requires `target_model_names` and rejects classic provider file uploads with `400`. Use to enforce LiteLLM managed files for file ownership and access control. [Further docs](./litellm_managed_files#optional-enforce-managed-files-on-upload) |
| user_url_validation | boolean | `true` | When `true`, the proxy validates user-controlled URLs before fetching them and blocks private or internal addresses unless the URL hostname is allowlisted. Set this in `litellm_settings` or `general_settings`. If both sections set it, the boolean in `general_settings` wins. Set to `false` to skip validation only if you trust everyone who can supply URLs. |
| user_url_allowed_hosts | array of strings | `[]` | Configure trusted internal hosts under `general_settings.user_url_allowed_hosts`. This list replaces the entire list in `litellm_settings`, even if it is empty. If you move an existing list, copy every host you still need. The proxy uses `litellm_settings` as a fallback when `general_settings` omits the key. Enter the hostname from the URL, with an optional port, such as `api.corp.internal:8443`. Use brackets for IPv6 addresses, such as `[::1]:443`. See [MCP from OpenAPI](../mcp_openapi#internal-spec-urls-ssrf) and the [custom code guardrail](guardrails/custom_code_guardrail#blocked-destinations). |
| disable_copilot_system_to_assistant | boolean | `false` | **DEPRECATED** - GitHub Copilot API supports system prompts. |
| default_team_params | object | `null` | Default parameters applied to every new team created via `/team/new` (including SSO auto-created teams). Fills in fields that are omitted or `null` in the request, except `budget_duration`: an explicit `"budget_duration": null` skips the default and creates a never-resetting budget. Sub-fields: `max_budget` (float), `budget_duration` (string, e.g. `"30d"`), `tpm_limit` (integer), `rpm_limit` (integer), `team_member_permissions` (array of strings, e.g. `["/team/daily/activity", "/key/generate"]`), `access_group_ids` (array of strings, access group ids attached to teams created without their own `access_group_ids`, the ids must exist when the setting is saved), `models` (array of strings, only applied to SSO auto-created teams). |
| budget_reset_time | string | `null` (midnight) | <SinceVersion v="1.95.0" /> Wall-clock time of day (in the configured `timezone`) that day/week/month budgets reset at, as a quoted 24-hour `"HH:MM"` or `"HH:MM:SS"` string, e.g. `"09:00"`. Defaults to midnight when unset; sub-day durations ignore it. A malformed value fails config load at startup. [Further docs](./budget_reset_and_tz#configuring-the-reset-time-of-day) |
| overwrite_user_with_key_hash | boolean | `false` | <SinceVersion v="1.95.0" /> When `true`, force-sets the outgoing `user` on chat/completions to the calling key's identity, overriding any client-supplied value and setting it even when absent: a virtual key's sha256 hash (equal to `user_api_key_hash` in spend logs) or the `litellm_proxy_master_key` alias for master-key requests. Gives a stable, tamper-proof end-user id so provider-side abuse monitoring or other handling keyed on `user` maps back to one key. Only affects proxy-validated keys; custom-auth and JWT requests are left untouched. [Further docs](./virtual_keys#overwrite-outgoing-user-with-the-key-hash) |
| bedrock_request_metadata_fields | array of strings | `null` | <SinceVersion v="1.99.0" /> Fields forwarded to AWS Bedrock as request metadata on every Bedrock call, so model invocation logs carry the calling key, team, and org. Takes text `user_api_key_*` fields (for example `user_api_key_team_alias`, `user_api_key_org_alias`) and `spend_logs_metadata`. [Further docs](../providers/bedrock#forward-key-team-and-org-identity-from-the-proxy) |
| vertex_request_label_fields | array of strings | `null` | <SinceVersion v="1.111.0" /> Fields sent to Vertex AI as request labels, so Cloud Billing splits costs by the calling key, team, org, and project. Takes text `user_api_key_*` fields (for example `user_api_key_team_alias`, `user_api_key_project_alias`) and `spend_logs_metadata`. [Further docs](../providers/vertex#label-requests-with-key-team-org-and-project-identity) |
| drop_params | boolean | `null` | If true, silently drops any request params the target provider does not support instead of raising. Also accepts the `best_effort` alias <SinceVersion v="1.116.0" /> and env var `LITELLM_DROP_PARAMS=true`. When neither is set, unsupported params raise, except that requests from Claude Code and Codex drop them by default. Set `false` to turn that default off for them too. On v1.103.0 to v1.108.x a bug makes Claude Code and Codex requests ignore `false` here, and v1.109.0 fixes it. [Further docs](../completion/drop_params#claude-code-and-codex-on-the-proxy) |
| custom_pricing_overrides_provider_returned_cost | boolean | `false` | <SinceVersion v="1.116.0" /> If true, a custom price set on a deployment (`litellm_params` or `model_info`) beats a cost returned by the upstream provider (such as OpenRouter `usage.cost` or an upstream LiteLLM proxy's `x-litellm-response-cost`). When `false` (default), the provider's returned total bills over a deployment's custom price. [Further docs](./custom_pricing#making-a-deployment-price-beat-the-providers-cost) |
| add_function_to_prompt | boolean | `false` | If true, when the provider does not support function/tool calling, appends the function definitions to the prompt instead of raising. |
| ssl_verify | boolean or string | `true` | Controls TLS certificate verification for outgoing LLM requests. Set to `false` to disable verification, or to a string path to a CA bundle. |
| return_response_headers | boolean | `false` | If true, surfaces the provider's rate-limit response headers (e.g. `x-ratelimit-remaining-requests`) on the response. |
| max_budget | float | `0` (no cap) | Global spend cap in USD across all providers for this instance. `0` disables the cap. |
| max_internal_user_budget | float | `null` | Default max budget (USD) applied to every internal user. `null` means no per-user cap. [Further docs](./default_budgets#set-default-budget-for-all-internal-users) |
| default_max_internal_user_budget | float | `null` | Fallback max budget (USD) for internal users when `max_internal_user_budget` is unset. `null` means no cap. |
| max_ui_session_budget | float | `1.0` | Max spend (USD) per Admin UI login session (playground, test connection). `null` disables the cap. |
| store_audit_logs | boolean | `null` | If true, writes audit logs for create/update/delete actions on keys, teams, and users. Needs an enterprise license, without which no audit logs are written. When unset, reads the `LITELLM_STORE_AUDIT_LOGS` env var; if that is also unset, audit logging is on for enterprise deployments and off otherwise. |
| default_key_generate_params | object | `null` | Default params applied to `/key/generate` requests when the caller omits them. [Further docs](./virtual_keys#default-keygenerate-params) |
| upperbound_key_generate_params | object | `null` | Hard upper bounds enforced on `/key/generate` params (e.g. max `max_budget`, `duration`); requests exceeding them are rejected. [Further docs](./virtual_keys#upperbound-keygenerate-params) |
| default_internal_user_params | object | `null` | Default params (role, models, budgets) applied to internal users auto-created on first SSO login. [Further docs](./self_serve) |
| default_team_settings | array of objects | `null` | Per-team default logging settings, each entry keyed by `team_id` (e.g. team-specific Langfuse credentials). Validated against `TeamDefaultSettings` at startup. |

### general_settings - Reference

| Name | Type | Default | Description |
|------|------|---------|-------------|
| access_group_rules | array of objects | `null` | <SinceVersion v="1.110.0" /> Grant Access Groups per request when a JWT claim matches. [Doc](jwt_access_group_rules) |
| completion_model | string | `null` | The model to use for all completions, overriding any `model` specified in the request |
| enable_drain_endpoint | boolean | `false` | If true, exposes the unauthenticated `GET /health/drain` endpoint used by Kubernetes `preStop` hooks to drain in-flight requests before shutdown. Off by default; only enable it when the health port is reachable solely from inside the cluster, since any caller that reaches it can take the pod out of rotation. See `GRACEFUL_SHUTDOWN_TIMEOUT`. |
| drain_endpoint_token | string | `null` | Shared secret for the `/health/drain` endpoint. When set, drain calls must carry a matching `X-Drain-Token` header (compared with `secrets.compare_digest`) or are rejected with 401; the kubelet supplies it from the preStop `httpGet.httpHeaders`. Also settable via the `DRAIN_ENDPOINT_TOKEN` env var. |
| disable_spend_logs | boolean | `false` | If true, turns off writing each transaction to the database |
| use_spend_logs_ledger | boolean | `null` (unset) | <SinceVersion v="1.112.7" /> Selects which requests apply their key, team, user, and daily spend through stored `LiteLLM_SpendLogDelivery` rows (the SpendLogs ledger). Unset and `false` mean the same: requests charged to a customer organization use the ledger, and every other request uses the in-memory and Redis spend queues and stores no delivery row, so a proxy that serves no customer usage request never queries `LiteLLM_SpendLogDelivery`. `true` puts every request on the ledger. Earlier releases treated unset as `true`, so set `use_spend_logs_ledger: true` before you upgrade to keep every request on the ledger. `false` used to turn the ledger off everywhere and reject customer usage requests with `503`; those requests now store a delivery. [Customer budget webhooks](./customer_management/track-customer-spend.md#1-set-up-budget-webhooks) |
| return_raw_model_name | boolean | `false` | <SinceVersion v="1.114.0" /> If `true`, responses keep the upstream provider's model name in the response body `model` field instead of restamping it to the alias the client requested, and strip any provider prefix that LiteLLM added (such as `openai/` or `anthropic/`). Also toggleable from the Admin UI under **Settings > Router Settings > General Settings** when not pinned in `config.yaml`. [Response headers and model names](./response_headers.md#litellm-specific-headers) |
| agentcore_caller_token_runtime_arns | array of strings | `[]` | <SinceVersion v="1.114.0" /> YAML-only allowlist of complete AWS Bedrock AgentCore runtime ARNs (`arn:aws...:bedrock-agentcore:<region>:<account>:runtime/<id>`) that receive a verified caller bearer token attached by `custom_auth` via `set_agentcore_caller_token`. Rejected if updated through the settings API. [Bedrock AgentCore caller token forwarding](../providers/bedrock_agentcore.md#verified-caller-token-forwarding) |
| disable_requester_ip_address_logging | boolean | `false` | <SinceVersion v="1.107.0" /> If true, new spend log rows store `requester_ip_address` as null in `LiteLLM_SpendLogs` (column, metadata and, with `store_prompts_in_spend_logs`, the stored request, which also drops common client-IP forwarding headers such as `x-forwarded-for` and `x-real-ip` and masks IP addresses in its other header values) on success and failure rows, and IP addresses inside stored error messages (for example an `allowed_ips` denial) are masked, so the Admin UI Logs page shows no IP. Guardrails, logging callbacks, metrics and traces still receive the IP, so IP-aware guardrails keep working. With cold storage configured, the Logs page request view loads from your bucket, which this setting does not change. Rows written before the setting was turned on keep their IP. Any value the settings API accepts as true turns it on (`true`, `"true"`, `"yes"`, `"on"`, `1`). Also toggleable from the Admin UI under **Settings > Router Settings > General Settings** |
| disable_spend_updates | boolean | `false` | If true, turns off all spend updates to the DB. Including key/user/team spend updates. |
| disable_master_key_return | boolean | `false` | If true, turns off returning master key on UI. (checked on '/user/info' endpoint) |
| disable_blog_posts | boolean | `false` | <SinceVersion v="1.116.0" /> If true, the Admin UI hides LiteLLM blog content for every user. That covers What's new and Updates on Home, the latest posts and Blog link in the notifications bell, the navbar Blog menu and the Blog link on the public model hub, and the dashboard stops requesting `/public/litellm_blog_posts`. Admins can also turn it on in Admin Settings > UI Settings > Hide blog posts for everyone, and a value set here wins over that switch. The dashboard keeps blog content hidden while it cannot load the UI settings, for example while a configured database is unavailable. On a proxy without a database the UI settings come from this file and the defaults, so blog content shows there unless this is set to `true`. To stop the proxy itself from fetching the remote feed, set `LITELLM_LOCAL_BLOG_POSTS=True`. |
| show_agents_and_mcp_on_public_ai_hub | boolean | `false` | <SinceVersion v="1.116.0" /> If true, the public AI Hub also shows the Agent Hub and MCP Hub tabs between Model Hub and Skills Hub, listing agents and MCP servers marked public. Admins can also toggle this in Admin Settings > UI Settings when not pinned in `config.yaml`. |
| skill_hub_refresh_tokens | map of string to string | `null` | <SinceVersion v="1.116.0" /> Read-only access tokens used by the scheduled Skills Hub refresh, one per Git host (for example `{"gitlab.example.com": "os.environ/GITLAB_SKILLS_TOKEN"}`, or `"host:port"` when not on port 443). Each token is sent only to its own host. Can only be set in `config.yaml` and is redacted from config reads and audit logs. [Skills Hub API](../skills_gateway/api) |
| disable_env_credential_login | boolean | `false` | Default `false`. If true, the Admin UI no longer accepts the environment credentials (`UI_USERNAME`/`UI_PASSWORD`, or the master key when `UI_PASSWORD` is unset); only database users and SSO can sign in. Create a `proxy_admin` user with a password first; if enabled too early, remove the setting and restart to restore the environment login. [Disable environment credential login](./ui#5-create-your-own-admin-account-and-disable-environment-credential-login) |
| disable_retry_on_max_parallel_request_limit_error | boolean | `false` | If true, turns off retries when max parallel request limit is reached |
| disable_reset_budget | boolean | `false` | If true, turns off reset budget scheduled task |
| disable_adding_master_key_hash_to_db | boolean | n/a | **No longer read by the proxy**; the code that wrote the master key hash to the DB was removed in [litellm#8268](https://github.com/BerriAI/litellm/pull/8268). If true, turns off storing master key hash in db |
| disable_responses_id_security | boolean | `false` | If true, disables response ID security checks that prevent users from accessing response IDs from other users. When false (default), response IDs are encrypted with user information to ensure users can only access their own responses. Applies to /v1/responses endpoints |
| responses_websocket_session_limit_seconds | float | `3600` | Maximum lifetime in seconds of a Responses API WebSocket session on `/v1/responses` and `/responses`, counted from when the connection is accepted. Idle connections stay open until their first `response.create` frame, up to this limit. When it is reached the proxy closes the socket with code `1000` and reason `Session duration limit reached`. Must be between 60 and 7200; any other value logs a warning and falls back to 3600. [Docs](../response_api#session-duration-limit) |
| allow_unmanaged_response_ids | boolean | `false` | If true, lets keys address response IDs this proxy never issued, such as raw provider IDs or IDs handed out before response ID encryption was on. When false (default), those IDs are refused with 403 because the proxy cannot tell who owns them. IDs the proxy did issue stay owner-checked either way. Applies to /v1/responses endpoints |
| disable_auto_add_proxy_admin_to_teams | boolean | `false` | When a user calls `/team/new`, LiteLLM auto-adds that caller to the new team as a team admin. Set this to `true` so proxy admins are no longer auto-added; members you explicitly list in `members_with_roles` are still added, and non-admin callers (e.g. internal users) are still auto-added. Also toggleable from the Admin UI under **Settings > Router Settings > General Settings**. |
| search_tool_deny_by_default | boolean | `false` | If true, a request may only use a search tool listed in `object_permission.search_tools` of its key and team, of the team for a keyless team member, or of the user when there is neither. Missing or empty lists grant nothing, and web search interception no longer falls back to the default provider. The master key and dashboard sessions are exempt. [More information here](../search/index.md#restrict-search-tool-access) |
| disable_fallbacks_on_per_model_rate_limits | boolean | `false` | Default `false`. When `true`, a request rejected by a key, team, organization or project per-model rate limit (`model_rpm_limit` / `model_tpm_limit`) returns 429 instead of retrying on the `router_settings` fallbacks. Other local rate limits keep falling back as before. [More information here](./rate_limits#per-model-rate-limits-and-fallbacks) |
| enforce_fallback_model_access | boolean | `true` | Default `true`. A fallback configured in `router_settings` (`fallbacks`, `context_window_fallbacks`, `content_policy_fallbacks`, `default_fallbacks`) only runs if the calling key, its team and its project are allowed to call the fallback model; unauthorized targets are skipped and the primary model's error is returned when none remain. Set to `false` to let fallbacks run regardless of model access. [More information here](reliability#enforce-key-model-access-on-fallbacks) |
| enforce_fallback_budget | boolean | `true` | Default `true`. A fallback configured in `router_settings` only runs if the calling key and user are still within budget; over-budget targets are skipped and the primary model's error is returned when none remain. Zero-cost fallback targets are always allowed, and the primary attempt is never blocked. Set to `false` to let fallbacks run regardless of budget. [More information here](reliability#enforce-budget-on-fallbacks) |
| enable_jwt_auth | boolean | `false` | allow proxy admin to auth in via jwt tokens with 'litellm_proxy_admin' in claims. [Doc on JWT Tokens](token_auth) |
| ldap_sync | object | `null` | <SinceVersion v="1.113.0" /> Sync LDAP groups to teams on a schedule. LiteLLM creates missing teams, adds existing users and deletes team keys when it removes members. Start with `dry_run: true`. [LDAP setup and settings](./ldap_sync.md) |
| enforce_user_param | boolean | `false` | If true, requires all OpenAI endpoint requests to have a 'user' param. [Doc on call hooks](call_hooks)|
| enforce_rpm_tpm_on_model_add | boolean or mapping | `false` | <SinceVersion v="1.100.0" /> If `true`, `POST /model/new` answers `400` unless the model's `litellm_params` sets a positive `rpm` and `tpm`. A mapping with `default`, `providers`, and `models` keys sets which of the two limits each provider and model needs instead <SinceVersion v="1.109.0" />. [Require rpm and tpm on new models](model_management#require-rpm-and-tpm-on-new-models) |
| enforce_project_model_quota | boolean or mapping | `false` | (Enterprise Feature) <SinceVersion v="1.100.0" /> If `true`, `POST /project/new` and `POST /project/update` answer `400` unless every model on the project has a positive `model_rpm_limit` and `model_tpm_limit`. A mapping with `default`, `providers`, and `models` keys sets which of the two limits each provider and model needs instead <SinceVersion v="1.109.0" />. [Require quotas on project models](project_management#require-quotas-on-project-models) |
| reject_clientside_metadata_tags | boolean | `false` | If true, rejects requests that contain client-side 'metadata.tags' to prevent users from influencing budgets by sending different tags. Tags can only be inherited from the API key metadata. Tags mapped by `request_tag_mappings` are still added. |
| request_tag_mappings | List[Dict] | `null` | Rules that map values of the W3C `baggage` request header to request tags, for spend tracking and tag budgets. Each rule sets `key` and either `value` with `tag` or `tag_prefix`, plus optional `required` and `require_budgeted_tag`. <SinceVersion v="1.109.0" /> [Doc on mapping baggage to tags](./tag_budgets#map-baggage-values-to-tags) |
| missing_session_id | string | `null` (legacy behavior) | What to do with LLM API requests that carry no session id (`x-litellm-session-id` header, `metadata.session_id`, W3C `baggage` `session.id`, etc.). `generate` creates one id per request and stamps it into `litellm_session_id`, `litellm_trace_id` and `metadata.session_id`, so the `session_id` column in SpendLogs and the session id sent to logging callbacks such as Langfuse match. `reject` returns a `400` for such requests. Unset keeps the legacy behavior, where SpendLogs falls back to the trace id while callbacks receive no session id. MCP routes are not affected. |
| disable_batch_input_file_rate_limiting | boolean | `false` | Default `false`. Set to `true` to skip reading batch input files at submission (so those batches aren't charged against TPM, RPM, enqueued-token limits or per-model pools). This will never apply to API keys with a model allowlist (the files for those will always be read and counted). See [Batch rate limiting](../batches#how-rate-limiting-for-batches-api-works). |
| skip_batch_input_file_rate_limiting_for_providers | array of strings | `[]` | Skips the reading of batch input files for the specified providers (e.g. `["hosted_vllm"]`) so those batches aren't charged against the TPM, RPM, enqueued-token limits or per-model pools. LiteLLM will determine the provider from the selected route. It will never apply to API keys that have a model allowlist. |
| skip_batch_input_file_rate_limiting_for_models | array of strings | `[]` | Deprecated. This setting has no effect and produces a startup warning. Use `skip_batch_input_file_rate_limiting_for_providers` or `disable_batch_input_file_rate_limiting` instead. |
| disable_budget_reservation | boolean | `false` | Default `false`. Set to `true` to disable pre-request cost reservation. This can allow concurrent requests to exceed a configured budget; requests are still rejected when the budget is already exhausted. LiteLLM logs a warning while this option is enabled. See [Budget reservation](./budget_reservation). |
| allowed_routes | array of strings | `null` (all routes) | List of allowed proxy API routes a user can access [Doc on controlling allowed routes](/docs/proxy/public_routes#define-public-admin-only-and-allowed-routes)|
| artifacts_enabled | boolean | `false` | <SinceVersion v="1.115.0" /> A proxy admin can enable [Artifacts](../mcp_artifacts.md) in the dashboard. An explicit value in `config.yaml` overrides the dashboard setting. Requires Postgres. |
| artifact_settings | mapping | `{}` | <SinceVersion v="1.115.0" /> Configure [storage, public links, and per-user limits](../artifacts/setup.md#settings-reference) or [external links, images, and data](../artifacts/viewer.md). |
| key_management_system | string | `null` | Specifies the key management system. [Doc Secret Managers](../secret) |
| master_key | string | `null` (falls back to `LITELLM_MASTER_KEY`) | The master key for the proxy. The proxy will not start when it is not set, is empty, or has a known unsafe value. [Set up Virtual Keys](virtual_keys), [Proxy refuses to start with a known unsafe master key](./master_key_rotations.md#proxy-refuses-to-start) |
| meter_webrtc_calls | boolean | `true` | <SinceVersion v="1.112.0" /> If false, Realtime, GPT-Live, and translation WebRTC calls start without the proxy's billing connection, so they are not billed and not counted against budgets, and a call the proxy cannot join is no longer refused with `503`. [Doc](realtime_webrtc#billing-and-limits) |
| dangerously_permit_weak_or_unset_master_key | boolean | `false` | For local development only: if true, the proxy starts even when the master key is not set, is empty, or has a known unsafe value, and logs a warning on every boot. Also settable via the `LITELLM_DANGEROUSLY_PERMIT_WEAK_OR_UNSET_MASTER_KEY` env var. [Proxy refuses to start with a known unsafe master key](./master_key_rotations.md#proxy-refuses-to-start) |
| database_url | string | `null` (falls back to `DATABASE_URL`) | The URL for the database connection [Set up Virtual Keys](virtual_keys) |
| database_connection_pool_limit | integer | `10` | The limit for database connection pool [Setting DB Connection Pool limit](./configs.md#configure-db-pool-limits--connection-timeouts) |
| database_connection_timeout | integer | `60` (seconds) | The timeout for database connections in seconds [Setting DB Connection Pool limit, timeout](./configs.md#configure-db-pool-limits--connection-timeouts) |
| database_connect_timeout | float | `null` | Maps to the Prisma [`connect_timeout`](https://www.prisma.io/docs/orm/overview/databases/postgresql) URL param (seconds). Bounds how long the engine waits to establish a new connection before failing. Defaults to Prisma's built-in value when unset. <SinceVersion v="1.112.7" /> Also bounds how long the native (Rust) database pool waits for a new connection, so a gateway whose database host drops packets fails within this time instead of waiting for `pool_timeout`. When unset, the native pool uses a `connect_timeout` pinned on the database URL, or 5 seconds. A configured value wins over the URL. |
| database_socket_timeout | float | `null` | Maps to the Prisma [`socket_timeout`](https://www.prisma.io/docs/orm/overview/databases/postgresql) URL param (seconds). When set, an idle or slow connection that has not produced data within this window is closed. **Use this to cap idle Prisma connections from LiteLLM.** |
| database_statement_timeout | float | `null` | Postgres [`statement_timeout`](https://www.postgresql.org/docs/current/runtime-config-client.html) in seconds, delivered on `DATABASE_URL` as `options=-c statement_timeout=<ms>`. Caps how long any single statement may run, and therefore how long it can hold its row locks. Without it a batch write that outlives the Prisma client's HTTP read timeout keeps running server side after the client has given up, and later writes queue behind those locks. Not applied to `DIRECT_URL`, so migrations are never cancelled. Unset means no bound. [Bounding statement and lock time](configs#bounding-statement-and-lock-time) |
| database_lock_timeout | float | `null` | Postgres [`lock_timeout`](https://www.postgresql.org/docs/current/runtime-config-client.html) in seconds, delivered on `DATABASE_URL` as `options=-c lock_timeout=<ms>`. Caps how long a statement waits for a lock another transaction already holds, so a blocked write fails fast instead of consuming the whole statement budget. Keep it well below `database_statement_timeout`. Unset means no bound. [Bounding statement and lock time](configs#bounding-statement-and-lock-time) |
| database_extra_connection_params | object | `{}` | Escape hatch — extra key/value pairs appended verbatim to the Prisma `DATABASE_URL` / `DIRECT_URL` query string (e.g. `sslmode`, `pgbouncer`, `statement_cache_size`). Keys here override any default LiteLLM sets. |
| database_disable_prepared_statements | boolean | `false` | Appends `pgbouncer=true` to the Prisma connection URL, disabling reuse of server-side prepared statements. Use behind PgBouncer transaction pooling, or to avoid `cached plan must not change result type` errors during rolling schema migrations. An explicit `pgbouncer` key in `database_extra_connection_params` takes precedence. [Disable Server-Side Prepared Statements](configs#disable-server-side-prepared-statements) |
| allow_requests_on_db_unavailable | boolean | `false` | If true, allows requests to succeed even if DB is unreachable. **Only use this if running LiteLLM in your VPC** This will allow requests to work even when LiteLLM cannot connect to the DB to verify a Virtual Key [Doc on graceful db unavailability](prod#gracefully-handle-db-unavailability) |
| fail_closed_budget_enforcement | boolean | `false` | When `true`, budget checks validate spend against the authoritative database for every budgeted request (key, team, user, organization, end-user, tag, and per-window budgets) instead of trusting only the cross-pod Redis counter, and a request is rejected with a `503` when current spend can be verified against neither Redis nor the database. Use this when a configured budget must be a hard ceiling even while Redis is degraded or restarting; leave it off to keep healthy under-budget traffic off the database. [Doc on budget enforcement](./fail_closed_budgets) |
| fail_closed_rate_limit_enforcement | boolean | `false` | When `true`, a request whose tpm, rpm, or max_parallel_requests counters cannot be verified against Redis is rejected with a `503` instead of being admitted against a per-worker in-memory counter, which admits up to N times the limit across N workers. Use this when a configured rate limit must be a hard ceiling even while Redis is down; leave it off to keep serving through a Redis outage. Has no effect without Redis configured. [Doc on rate limit enforcement](./rate_limits#hard-rate-limit-enforcement-fail-closed) |
| fail_startup_on_invalid_guardrail | boolean | `false` | <SinceVersion v="1.116.0" /> If true, the proxy refuses to start when a guardrail in the config file fails to initialize, instead of logging the error and serving traffic without that guardrail. Set it in `config.yaml`, because the proxy reads it before it connects to its database, so `/config/update` and `/config/field/update` refuse it. [Further docs](./guardrails/quick_start#refuse-to-start-when-a-guardrail-fails-to-load) |
| custom_auth | string | `null` | Write your own custom authentication logic [Doc Custom Auth](./custom_auth) |
| max_parallel_requests | integer | `null` (no limit) | The max parallel requests allowed per deployment |
| global_max_parallel_requests | integer | `null` (no limit) | The max parallel requests allowed on the proxy overall |
| max_in_flight_requests_per_worker | integer | `null` (admission control off) | Per worker process cap on concurrently admitted requests. Requests above it wait in a bounded queue, and the rest get a `503` with `retry-after: 1`. Off unless set. See [Per-worker admission control](./server_tuning#per-worker-admission-control) |
| max_queued_requests_per_worker | integer | `null` (same as `max_in_flight_requests_per_worker`) | How many requests may wait for a slot per worker before new arrivals are rejected. Defaults to `max_in_flight_requests_per_worker` |
| admission_queue_timeout_seconds | float | `1.0` | Default `1.0`. A queued request that gets no slot within this time is rejected with a `503` |
| cancel_on_disconnect | boolean | `false` | If true, cancels the in-flight upstream LLM request (non-streaming) when the client disconnects, freeing backend capacity (e.g. a vLLM GPU slot). The cancelled request is logged as a 499 failure. Default `false` |
| infer_model_from_keys | boolean | `false` | If true, infers the model from the provided keys |
| background_health_checks | boolean | `false` | If true, enables background health checks. [Doc on health checks](health) |
| health_check_interval | integer | `300` (seconds) | The interval for health checks in seconds [Doc on health checks](health) |
| alerting | array of strings | `null` | List of alerting methods [Doc on Slack Alerting](alerting) |
| alerting_threshold | integer | `600` (seconds) | The threshold for triggering alerts [Doc on Slack Alerting](alerting) |
| use_client_credentials_pass_through_routes | boolean | n/a | **No longer read by the proxy**; pass-through auth checks were reworked in [litellm#12847](https://github.com/BerriAI/litellm/pull/12847). If true, uses client credentials for all pass-through routes. [Doc on pass through routes](pass_through) |
| health_check_details | boolean | `true` | If false, hides health check details (e.g. remaining rate limit). [Doc on health checks](health) |
| public_routes | List[str] | `[]` | (Enterprise Feature) Control list of public routes |
| alert_types | List[str] | `null` (all alert types) | Control list of alert types to send to slack (Doc on alert types)[./alerting.md] |
| enforced_params | List[str] | `null` | (Enterprise Feature) List of params that must be included in all requests to the proxy |
| enable_oauth2_auth | boolean | `false` | (Enterprise Feature) If true, enables oauth2.0 authentication on LLM + info routes |
| use_x_forwarded_for | str | `false` | If true, uses the `X-Forwarded-For` header to derive the client IP and the proxy's public origin from `X-Forwarded-Proto` / `X-Forwarded-Host` / `X-Forwarded-Port` (used for MCP OAuth, and for deciding whether session/SSO/SAML cookies should be marked `Secure` behind a TLS-terminating reverse proxy). Headers are honored only when `mcp_trusted_proxy_ranges` is also set and the request peer's IP falls inside one of those CIDRs. For ingressed deployments, prefer [`PROXY_BASE_URL`](#environment-variables---reference). See [Security best practices — Secure cookies behind a reverse proxy](./security_best_practices#8-configure-secure-cookies-behind-a-tls-terminating-reverse-proxy) and [MCP OAuth — Reverse proxy and ingress configuration](../mcp_oauth#reverse-proxy-and-ingress-configuration). |
| service_account_settings | List[Dict[str, Any]] | `null` | Set `service_account_settings` if you want to create settings that only apply to service account keys (Doc on service accounts)[./service_accounts.md] |
| image_generation_model | str | `null` | The default model to use for image generation - ignores model set in request |
| store_model_in_db | boolean | `false` | If true, enables storing model + credential information in the DB. |
| supported_db_objects | List[str] | `null` | Fine-grained control over which object types to load from the database when `store_model_in_db` is True. Available types: `"models"`, `"mcp"`, `"guardrails"`, `"policies"`, `"vector_stores"`, `"vector_store_indexes"`, `"agents"`, `"pass_through_endpoints"`, `"prompts"`, `"model_cost_map"`, `"search_tools"`, `"tools"`, `"anthropic_beta_headers"`, `"sso_settings"`, `"cache_settings"`, `"semantic_filter_settings"`, `"config_overrides"`, `"websearch_interception_settings"`. If not set, all object types are loaded (default behavior). Example: `supported_db_objects: ["mcp"]` to only load MCP servers from DB. |
| vector_store_deny_by_default | boolean | `false` | If true, a request may only use a vector store listed in `object_permission.vector_stores` of its key and team, of the team for a keyless team member, or of the user when there is neither. Missing or empty lists grant nothing. The master key and dashboard sessions are exempt. [Doc on denying vector stores by default](../vector_stores/managed_vector_stores#deny-vector-stores-by-default) |
| user_mcp_management_mode | string | `null` | Controls what non-admins can see on the MCP dashboard. `restricted` (default) only lists MCP servers that the user’s teams are explicitly allowed to access. `view_all` lets every user see the full MCP server list. Tool list/call always respects per-key permissions, so users still cannot run MCP calls without access. |
| store_prompts_in_spend_logs | boolean | `false` | If true, allows prompts and responses to be stored in the spend logs table. A key or team can opt out with `store_prompts_in_spend_logs: false` in its metadata, see [UI Logs](./ui_logs.md#turn-off-prompt-storage-for-a-key-or-team). |
| redact_tokens_in_spend_logs | boolean | `true` | <SinceVersion v="1.110.0" /> Masks known token-shaped secrets in stored request and response content when `store_prompts_in_spend_logs` is enabled. Set `false` to opt out. Does not change provider requests, client responses or logging callbacks. See [Token Redaction in Spend Logs](./token_redaction_spend_logs.md). |
| spend_logs_metadata_fields | object | `null` (every key written) | Which top-level keys of `LiteLLM_SpendLogs.metadata` are written to the database. Set exactly one of `include` (write only these keys) or `exclude` (drop these keys); setting both, neither, or an unknown key stops the proxy at startup. `status` and `cold_storage_object_key` are always written. Daily spend tables, budgets and logging callbacks still see every key. See [Choose which metadata fields are stored](./ui_logs.md#choose-which-metadata-fields-are-stored) |
| scope_spend_list_endpoints_to_caller | boolean | n/a | **No longer read by the proxy**; `/spend/keys` and `/spend/users` always scope non-admin callers to their own rows. When `true` (default), `/spend/keys` and `/spend/users` return only the caller's rows for non-admin API keys. Set to `false` to disable scoping. See [Spend list endpoints](./cost_tracking.md#spend-list-endpoints-spendkeys-and-spendusers). |
| legacy_unscoped_spend_list_endpoints | boolean | n/a | **No longer read by the proxy**; `/spend/keys` and `/spend/users` always scope non-admin callers to their own rows. When `true`, restores pre-scoping behavior for `/spend/keys` and `/spend/users` (non-admin keys may list all rows). Overrides `scope_spend_list_endpoints_to_caller`. Env: `LITELLM_LEGACY_UNSCOPED_SPEND_LIST_ENDPOINTS`. |
| max_request_size_mb | int | `null` (no limit) | The maximum size for requests in MB. Requests above this size will be rejected. |
| max_response_size_mb | int | `null` (no limit) | The maximum size for responses in MB. LLM Responses above this size will not be sent. |
| max_batch_file_size_mb | int | `null` (no cap) | The maximum size in MB for a batch input file uploaded to `/v1/files` with `purpose="batch"`. Larger uploads are rejected with a `413` before reaching the provider. Unset means no cap. See [Batch input file validation](../batches#batch-input-file-validation) |
| max_batch_file_records | int | `null` (no cap) | The maximum number of request lines in a batch input file uploaded to `/v1/files` with `purpose="batch"`. Blank lines are not counted. A file with more records is rejected with a `413` before reaching the provider. Applies per key; a proxy admin can override it in a key's metadata and add a team cap in a team's metadata, and the lower of the key's and the team's value wins. Must be a positive integer. See [Batch input file validation](../batches#limit-the-number-of-records-in-a-batch-file) |
| max_batch_file_uploads_per_day | int | `null` (no cap) | How many batch input files each key (or each user, for JWT callers without a key) can upload to `/v1/files` in one UTC day. Past the limit, uploads get a `429` with a `Retry-After` header counting down to 00:00 UTC. A proxy admin can override it in a key's metadata and add a team-wide limit in a team's metadata. Must be a positive integer. See [Batch upload and download limits](../batches#batch-upload-and-download-limits) |
| max_file_downloads_per_minute | int | `null` (no cap) | How many times each key (or each user, for JWT callers without a key) can download the content of one file through `/v1/files/{file_id}/content` in one minute. Past the limit, downloads of that file get a `429` with a `Retry-After` header; other files are unaffected. A proxy admin can override it in a key's metadata and add a team-wide limit in a team's metadata. Must be a positive integer. See [Batch upload and download limits](../batches#batch-upload-and-download-limits) |
| max_file_size_mb | int | `null` (no cap) | The maximum size in MB for a file uploaded to `/v1/files`, for any `purpose`. Larger uploads are rejected with a `413` before reaching the provider. Unset means no cap. |
| allowed_file_extensions | List[str] | `null` (any extension) | The only file extensions (e.g. `[".jsonl", ".pdf", ".txt"]`) accepted on upload to `/v1/files`, for any `purpose`. Matched case-insensitively against the uploaded filename. Files with any other extension, or with no extension, are rejected with a `400` before reaching the provider. An empty list rejects every upload. Unset means no allowlist is applied. See [Restrict file uploads](./security_best_practices#10-restrict-file-uploads) |
| blocked_file_extensions | List[str] | `null` (none blocked) | Deprecated, prefer `allowed_file_extensions`. File extensions (e.g. `[".exe", ".sh"]`) rejected on upload to `/v1/files`, for any `purpose`. Matched case-insensitively against the uploaded filename. Still enforced after the allowlist when both are set. Unset means no extensions are blocked. |
| proxy_budget_rescheduler_min_time | int | `597` (seconds) | The minimum time (in seconds) to wait before checking db for budget resets. **Default is 597 seconds** |
| proxy_budget_rescheduler_max_time | int | `605` (seconds) | The maximum time (in seconds) to wait before checking db for budget resets. **Default is 605 seconds** |
| proxy_batch_write_at | int | `10` (seconds) | Time (in seconds) to wait before batch writing spend logs to the db. **Default is 10 seconds**. It also sets the Redis TTL of the spend counters that enforce budgets to 10x this value, with a floor of 1 hour, so a counter outlives the batched write. A larger `litellm_settings.default_redis_ttl` applies to those counters instead |
| proxy_batch_polling_interval | int | `3600` (seconds) | Time (in seconds) to wait before polling a batch, to check if it's completed. The poller adds up to 30s of jitter on top. **Default is 3600 seconds (1 hour)** |
| proxy_config_reload_interval_seconds | int | `30` | How often each pod reloads config-in-DB objects (models, credentials, guardrails, etc.) from the database when `store_model_in_db` is enabled, and a config read from a bucket with `LITELLM_CONFIG_BUCKET_NAME`. Lower values speed up cross-pod convergence at the cost of more DB load; applied on proxy startup. Env: `PROXY_CONFIG_RELOAD_INTERVAL_SECONDS`. **Default is 30 seconds** |
| scheduled_job_stagger | dict | `null` (staggering on, 300s window) | Spreads the proxy's scheduled background jobs across a window instead of firing them together on every replica. Keys: `enabled` (bool, default `true`), `window_seconds` (int, default `300`), `identity` (str, replaces the `POD_NAME`/`HOSTNAME`-derived component of the offset hash), `offsets` (dict of scheduler job id to seconds, where `0` pins a job to its unshifted schedule). See [Staggering scheduled jobs](./prod.md#stagger-scheduled-background-jobs) |
| alerting_args | dict | `null` | Args for Slack Alerting [Doc on Slack Alerting](./alerting.md) |
| custom_key_generate | str | `null` | Custom function for key generation [Doc on custom key generation](./virtual_keys.md#custom-keygenerate) |
| custom_key_update | str | `null` | Custom function for key updates. Required if `custom_key_generate` policies should also apply to key edits [Doc on custom key update](./virtual_keys.md#custom-keyupdate) |
| custom_key_policy | str | `null` | Custom function that runs on every key operation (generate, update, regenerate) with the operation and the effective key state [Doc on custom key policy](./virtual_keys.md#custom-key-policy-one-hook-for-every-key-operation) |
| self_serve_budget_policy | string | `disabled` | Lets the owner of a key (its creator, who still owns it) change `max_budget`, `budget_limits`, and `budget_duration` on that key through `/key/update` without an admin. `lower_only` allows adding budget windows, lowering caps, or clearing `budget_duration`, and `ceiling` also allows raising or removing limits or setting a new `budget_duration`, within what the owner could have set on `/key/generate`. `spend`, `soft_budget`, `budget_id`, and `max_budget` or `budget_duration` on a key with a linked `budget_id` stay admin-only. An unknown value logs a warning and behaves as `disabled`. [Doc on self-serve key budget edits](./virtual_keys.md#let-key-owners-edit-their-own-key-budgets) |
| allowed_ips | List[str] | `null` (all IPs) | List of IPs allowed to access the proxy. If not set, all IPs are allowed. |
| embedding_model | str | n/a | **No longer read by the proxy**; the `/embeddings` route does not read it; set a default model on the request or use `model_list` aliases. The default model to use for embeddings - ignores model set in request |
| alert_to_webhook_url | Dict[str] | `null` | [Specify a webhook url for each alert type.](./alerting.md#map-slack-channels-to-alert-type) |
| key_management_settings | List[Dict[str, Any]] | `null` | Settings for key management system (e.g. AWS KMS, Azure Key Vault) [Doc on key management](../secret.md) |
| allow_user_auth | boolean | `false` | (Deprecated) old approach for user authentication. |
| user_api_key_cache_ttl | int | `null` | The time (in seconds) to cache user api keys in memory. |
| user_api_key_cache_max_size | int | `200` | Max number of entries (virtual keys, teams, users, end users, memberships, ...) each worker keeps in its in-memory auth cache. Defaults to 200. Raise it when you have more active keys than that, otherwise entries are evicted between requests and every auth lookup hits the DB. Editable at runtime from the Admin UI under Settings > Router Settings > General. |
| disable_prisma_schema_update | boolean | `false` | If true, turns off automatic schema updates to DB |
| litellm_key_header_name | str | `null` (reads `Authorization`) | If set, allows passing LiteLLM keys as a custom header. [Doc on custom headers](./virtual_keys.md#pass-litellm-key-in-custom-header) |
| moderation_model | str | `null` | The default model to use for moderation. |
| custom_sso | str | `null` | Path to a python file that implements custom SSO logic. [Doc on custom SSO](./custom_sso.md) |
| allow_cli_sso_verification_uri_complete | boolean | `false` | Default `false`. When `true`, `POST /sso/cli/start` also returns `verification_uri_complete`, and `lite login` opens the browser verification page with the code already filled in so the user only confirms it. Off by default so the code has to be typed by hand. [Doc on CLI SSO](./cli_sso.md#pre-fill-the-verification-code) |
| include_call_id_in_error_body | boolean | `false` | Default `false`. When `true`, JSON error bodies also carry the value of the `x-litellm-call-id` response header, as `error.litellm_call_id` on the OpenAI-shaped routes and `/v1/messages` and as a top-level `litellm_call_id` on pass-through routes, so a client that only prints the body still names the request to look up. [Doc on reporting a problem](./error_reference.md#reporting-a-problem) |
| allow_client_side_credentials | boolean | `false` | If true, allows passing client side credentials to the proxy. (Useful when testing finetuning models) [Doc on client side credentials](./virtual_keys.md) |
| allow_non_admin_guardrail_opt_outs | boolean | `false` | <SinceVersion v="1.114.0" /> When `false`, only proxy admins can add entries to `metadata.opted_out_global_guardrails` on keys or teams; non-admin callers receive `403`. Set to `true` to let non-admins opt out of `default_on` guardrails. [Turn off global guardrails](./guardrails/realtime_guardrails.md#turn-off-global-guardrails-for-a-key-or-team) |
| allowed_client_side_s3_buckets | List[str] | `null` (none allowed) | S3 bucket names a client may send as `s3_bucket_name` or `s3_output_bucket_name` in a request body, for example on `/v1/batches`. Any other bucket is rejected, as is `allow_legacy_cloud_file_ids`, unless `allow_client_side_credentials` is on or the deployment lists the field in `configurable_clientside_auth_params`. [Doc on choosing the batch bucket per request](../providers/bedrock_batches#can-a-client-choose-the-s3-bucket-per-request) |
| allowed_client_side_s3_endpoint_urls | List[str] | `null` (none allowed) | Exact `s3_endpoint_url` values a client may send in a request body. Any other value is rejected unless `allow_client_side_credentials` is on or the deployment lists the field in `configurable_clientside_auth_params`. |
| admin_only_routes | List[str] | `null` | (Enterprise Feature) List of routes that are only accessible to admin users. [Doc on admin only routes](/docs/proxy/public_routes#define-public-admin-only-and-allowed-routes) |
| use_azure_key_vault | boolean | `false` | If true, load keys from azure key vault |
| use_google_kms | boolean | `false` | If true, load keys from google kms |
| spend_report_frequency | str | `7d` | Specify how often you want a Spend Report to be sent (e.g. "1d", "2d", "30d") [More on this](./alerting.md) |
| spend_capture_rate_check | object | `null` (off) | Daily check of LiteLLM captured spend against the provider bill, alerting when the rate is under `threshold` (default 0.9) or over `upper_threshold` (default 1.1). Keys include `providers`, `threshold`, `upper_threshold`, `lookback_days`, `settle_days` and per-provider billing filters. <SinceVersion v="1.114.2" /> Requires `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` (env var or hosted secret manager); without it, the scheduled check skips its run, `GET /spend/capture_rate` returns `404`, and the Admin UI tab is hidden. [Doc on provider cost reconciliation](./spend_capture_rate.md) |
| prompt_cache_alerts | boolean | `false` | <SinceVersion v="1.114.2" /> Registers the prompt cache hit-rate alert callback (requires a database and shared salt). Requires `LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS=true` (env var or hosted secret manager); without that flag, alerts do not fire even when `prompt_cache_alerts: true` is set, and the Usage page hides the Prompt Caching tab and low cache hit banner. Saved config and alerts are preserved when the flag is off |
| key_expiry_alert_days | integer | `null` (off) | <SinceVersion v="1.111.0" /> Emails a key's owner once when the key has this many days or fewer left before it expires, from 1 to 365. Applies to every key with an expiry date and an owner email. A key's `metadata.key_expiry_alert_days` overrides it. Needs the `Virtual Key Expiring` email event turned on. [Doc on key expiry alerts](./email.md#4-configure-key-expiry-alerts-optional) |
| ui_access_mode | Literal["admin_only"] | `all` | If set, restricts access to the UI to admin users only. [Docs](./ui.md#disable-admin-ui) |
| max_failed_login_attempts_per_source | integer | `10` | Failed Admin UI sign-in attempts allowed from one source address, across all usernames, within `failed_login_window_seconds`; exceeding it blocks the address for `failed_login_block_seconds`. Half this value (rounded down, at least 1) is the allowance for a single username from that address, which blocks only that address and username pair. The per-address limit only applies when `trusted_proxy_ranges` is set (`[]` when clients connect directly); left unset, only the per-username half applies. IPv6 addresses are grouped by /64. [Docs](./ui#limit-failed-sign-in-attempts) |
| max_failed_login_attempts_per_source_overrides | dict | `null` | Per-address overrides of `max_failed_login_attempts_per_source`, keyed by IP address or CIDR range, e.g. `{"203.0.113.7": 50, "10.0.0.0/8": 100}`. The most specific match wins, the per-username allowance follows as half the override, and `0` exempts the address from both limits |
| failed_login_window_seconds | integer | `60` | Fixed window in seconds over which failed Admin UI sign-in attempts are counted, starting at the first failure |
| failed_login_block_seconds | integer | `300` | How long a blocked address, or address and username pair, stays blocked. Every attempt from a blocked key is refused with 429 before the password is checked, and refused attempts do not extend the block |
| litellm_jwtauth | Dict[str, Any] | `null` | Settings for JWT authentication. [Docs](./jwt_auth_reference.md) |
| litellm_jwtauth.public_key_url | string | `null` | JWKS or OIDC discovery URL for the global JWT path, comma-separated for several. Takes precedence over `JWT_PUBLIC_KEY_URL`. [Docs](./token_auth.md#usage) <SinceVersion v="1.112.0" /> |
| litellm_jwtauth.audience | string | `null` | Expected `aud` claim on the global JWT path. Takes precedence over `JWT_AUDIENCE`. [Docs](./token_auth.md#usage) <SinceVersion v="1.112.0" /> |
| litellm_jwtauth.unregistered_jwt_client_behavior | string | `fallback_team_mapping` | What to do when a JWT has no key mapping: `fallback_team_mapping`, `reject`, `auto_register`, or `link_only` <SinceVersion v="1.109.0" />. [Docs](./jwt_key_mapping.md#step-1-configure-the-claim-and-unmapped-client-policy) |
| litellm_jwtauth.auto_register_map_existing_key | boolean | `false` | With `auto_register`, reuse the user's newest eligible key instead of creating one. [Docs](./jwt_key_mapping.md#which-existing-key-is-selected) {/* keep-version-note */} |
| litellm_jwtauth.issuers[].spiffe_trust_domain | string | `null` | SPIFFE trust domain the issuer signs for. When set, its tokens must be JWT-SVIDs for IDs in that domain. [Docs](./spiffe_auth.md) <SinceVersion v="1.116.0" /> |
| litellm_license | str | `null` | The license key for the proxy. [Docs](../enterprise/activate.md) |
| oauth2_config_mappings | Dict[str, str] | `{}` | Define the OAuth2 config mappings |
| pass_through_endpoints | List[Dict[str, Any]] | `null` | Define the pass through endpoints. [Docs](./pass_through) |
| pass_through_request_timeout | float | `null` | Upstream request timeout in seconds for pass-through routes (custom endpoints and native provider passthrough). Default: `600`. Per-endpoint `timeout` overrides this on custom endpoints. On native provider passthrough routes a deployment or router timeout and an explicitly set `litellm_settings.request_timeout` override it. [Docs](./pass_through#request-timeouts) |
| vertex_ai_pass_through_drop_anthropic_betas | List[str] | `null` | <SinceVersion v="1.108.0" /> `anthropic-beta` values that the Vertex AI pass-through routes (`/vertex_ai/*` and `/vertex-ai/*`) remove before calling Vertex AI, for a beta that Claude on Vertex AI rejects. Values sent as `x-pass-anthropic-beta` are removed too. Matching is exact and case-sensitive after trimming spaces, the client's other values keep their order, and the header is left out when no value remains. One list applies to every Vertex AI Claude model. [Doc on removing Anthropic beta values](../pass_through/vertex_ai#removing-anthropic-beta-values-vertex-ai-rejects) |
| enable_oauth2_proxy_auth | boolean | `false` | (Enterprise Feature) If true, enables oauth2.0 authentication |
| oauth2_proxy_resolve_user_role | boolean | `true` | <SinceVersion v="1.114.0" /> When `true` and `enable_oauth2_proxy_auth` is enabled, resolves the signed-in user's internal role from the database (`LiteLLM_UserTable`) instead of leaving `user_role` unset. Set to `false` to skip the database role lookup. |
| forward_openai_org_id | boolean | `false` | If true, forwards the OpenAI Organization ID to the backend LLM call (if it's OpenAI). |
| forward_client_headers_to_llm_api | boolean | `false` | If true, forwards the client headers (any `x-` headers and `anthropic-beta` headers) to the backend LLM call |
| maximum_spend_logs_retention_period | str                   | `null` (cleanup disabled) | Used to set the max retention time for spend logs in the db, after which they will be auto-purged                                                                                                                                                                                                                             |
| maximum_daily_tag_spend_retention_period | str                   | `null` (table never pruned) | Deletes `LiteLLM_DailyTagSpend` rows whose day is strictly older than the retention horizon, on the same cleanup job. See [spend logs deletion](./spend_logs_deletion) |
| maximum_spend_logs_retention_interval | str                   | `1d` | Used to set the interval in which the spend log cleanup task should run in.                                                                                                                                                                                                                                                   |
| alert_type_config | dict | `null` | Configuration mapping alert types to their handler settings |
| always_include_stream_usage | boolean | `false` | If true, includes usage metrics in every streaming response chunk |
| sse_keepalive_ping_interval_seconds | Optional[float] | `null` (off) | Proxy-wide default for the streaming keepalive described in [Timeouts](./timeout#keepalive-pings-for-idle-streaming-connections). Applies to every deployment that doesn't set its own `keepalive_seconds`, and to pass-through routes, which have no deployment of their own. Also covers the window before the upstream has answered at all, which per-deployment `keepalive_seconds` cannot reach. Defaults to None (off). |
| auto_redirect_ui_login_to_sso | boolean | `false` | If true, automatically redirects UI login page to SSO provider |
| claude_code_marketplace_auth_required | boolean | `false` | If true, `GET /claude-code/marketplace.json` requires a LiteLLM key sent as `Authorization: Bearer <key>` or `x-litellm-api-key: Bearer <key>`, and the `?key=` query param is no longer accepted. A request with no key, an unknown key, or a `?key=` param gets `401` with `WWW-Authenticate: Bearer`, and a key whose `allowed_routes` does not include the route gets `403`. `GET /public/skill_hub` then returns an empty list. A quoted `"true"` also counts as on, and a value that is not a boolean in `config.yaml` stops the proxy at startup. <SinceVersion v="1.109.0" /> [Require a key for the marketplace](../tutorials/claude_code_plugin_marketplace.md#require-a-key-for-the-marketplace) |
| control_plane_url | string | `null` | URL of the Global Control Plane that administers this instance. Enables the `/v3/login` and `/v3/login/exchange` endpoints so the control plane UI can authenticate against this instance cross-origin. No state is shared with the control plane. [Docs](./global_control_plane.md) |
| coordination_redis | object | `null` | <SinceVersion v="1.93.0" /> Redis connection used for cross-pod state: key/user/team rate limits, parallel request limits, the Redis spend transaction buffer, the pod lock manager, and shared health checks. Takes precedence over borrowing a plain-Redis response cache, which in turn takes precedence over building a client from `REDIS_*` environment variables. Supports `host`/`port`/`password`, `url`, `ssl`, Cluster `startup_nodes`, and Sentinel `sentinel_nodes`/`service_name`/`sentinel_password`. [Further docs](./coordination_redis) |
| custom_auth_run_common_checks | boolean | `false` | If true, runs LiteLLM's standard auth validation alongside custom auth (key/team/user/project model allowlists, budgets, rate limits). Default is `false` — see [Custom Auth — Enforce model access](/docs/proxy/access_management/custom_auth_permissions#enforce-budgets-and-model-access) |
| custom_ui_sso_sign_in_handler | string | `null` | Custom handler for SSO sign-in logic in the UI |
| database_connection_pool_timeout | integer | `60` (seconds) | Database connection pool timeout in seconds |
| disable_error_logs | boolean | `false` | If true, suppresses error tracking and storage in the database |
| disable_pre_routing_error_logs | boolean | `false` | If true, requests the proxy rejects before selecting a deployment (invalid or expired key, budget exceeded, model access denied, unknown model, unparsable body) are not written to `LiteLLM_SpendLogs` or the daily spend tables. Provider errors, guardrail blocks and rate limits are still logged. See [DB info](./db_info.md#disable-litellm_spendlogs) |
| bill_all_guardrail_entries_on_failure | boolean | `false` | <SinceVersion v="1.112.9" /> On failed requests, the proxy bills only proxy-recorded guardrail cost entries by default and ignores unrecorded or client-supplied `standard_logging_guardrail_information` entries. Set to `true` to also bill custom guardrail charges added after the proxy cleans request metadata on failed calls. |
| parse_request_body_like_route | boolean | `true` | <SinceVersion v="1.112.9" /> Parses request bodies consistently during authentication and route handling so authorization inspects the same JSON or form fields the route handler reads. Set to `false` to restore the prior authorization body parsing behavior. |
| enable_health_check_routing | boolean | `false` | If true, enables health check-driven request routing to avoid unhealthy deployments |
| background_health_check_model_groups | Optional[List[str]] | `null` (all groups) | Opt-in allowlist of model group names for background health checks. When set, only listed groups are probed and health-check routing applies only to them; unlisted groups keep their configured routing behavior. Defaults to None (all groups) |
| health_check_ignore_transient_errors | boolean | `false` | If true, 429 (rate limit) and 408 (timeout) health check failures are ignored and do not affect routing or cooldown |
| enable_mcp_registry | boolean | `false` | If true, enables access to the centralized MCP server registry |
| enforce_rbac | boolean | `false` | If true, enables role-based access control (RBAC) for all proxy operations |
| forward_llm_provider_auth_headers | boolean | `false` | If true, forwards provider-specific auth headers to LLM API calls |
| health_check_concurrency | integer | `null` (unbounded) | Maximum number of concurrent health check operations |
| health_check_skip_blocked_background_models | boolean | `false` | If true, the background health check loop skips deployments paused with `model_info.blocked: true`, including public models that only a paused wildcard serves <SinceVersion v="1.113.0" />. [Doc on health checks](health#skip-paused-models) |
| health_check_skip_disabled_background_models | boolean | `false` | If true, skips health probes for deployments with `model_info.disable_background_health_check: true` on on-demand `GET /health` and related health runs (not only the background loop). [Doc on health checks](health) |
| health_check_staleness_threshold | integer | `600` (seconds) | Maximum age in seconds for health check results before marking deployments as stale |
| maximum_spend_logs_cleanup_batch_size | integer | `1000` | Rows deleted per `DELETE` statement during spend log cleanup. Default is 1000. Overrides the `SPEND_LOG_CLEANUP_BATCH_SIZE` environment default when both are set. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_size | string | unset | Size rule: when `LiteLLM_SpendLogs` plus `LiteLLM_SpendLogToolIndex` take more than this on disk (e.g. `"180GB"`), the next size check deletes the oldest spend logs. Unset means no size rule. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_cleanup_target_size | string | unset | How far a size-triggered run cleans (e.g. `"20GB"`), must be below `maximum_spend_logs_size`; unset means down to the size itself. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_size_check_interval | string | `1d` | How often the size rule is checked when `maximum_spend_logs_size` is set. Ignored when `maximum_spend_logs_cleanup_cron` is set, that cron then runs both the retention and the size pass. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_cleanup_max_batches | integer | `500` | `DELETE` statements issued per table per spend log cleanup run, exactly that many and no more. Default is 500, so a run deletes at most 500,000 rows per table at the default batch size. Overrides the `SPEND_LOG_RUN_LOOPS` environment default when both are set. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_cleanup_run_budget | string | `5m` | Wall-clock budget for an entire spend log cleanup run, shared across every table it cleans, as a duration string such as `5m`. Default is `5m`. When it is spent the run stops and resumes from the same cutoff on the next tick, though it can overrun by at most one batch timeout since the budget is checked between statements. Overrides the `SPEND_LOG_CLEANUP_RUN_BUDGET_SECONDS` environment default when both are set. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_cleanup_batch_timeout | string | `30s` | Postgres `statement_timeout` and `lock_timeout` applied to every statement a spend log cleanup run issues, as a duration string such as `30s`. Default is `30s`, so no single statement can pin a lock while user traffic queues behind it. Cancelled statements count as batch failures, so do not set this below the time one batch legitimately needs. Overrides the `SPEND_LOG_CLEANUP_BATCH_TIMEOUT_SECONDS` environment default when both are set. See [spend log deletion](spend_logs_deletion) |
| maximum_spend_logs_cleanup_cron | string | `null` | Cron expression for scheduling automatic spend log cleanup tasks. Use day names (`sun`, `mon`, ...) rather than numbers in the weekday field: the scheduler numbers weekdays 0=Monday through 6=Sunday, unlike standard cron. See [spend log deletion](spend_logs_deletion) |
| mcp_client_side_auth_header_name | string | `null` | HTTP header name for client-side MCP server credentials |
| mcp_disabled_capabilities | list | `null` | MCP capabilities the gateway stops serving, any of `prompts` and `resources`. A disabled capability is left out of the `initialize` and `server/discover` responses, its list calls return an empty list without contacting any MCP server, and its get/read calls return `METHOD_NOT_FOUND`. Unset keeps prompts and resources advertised. [Disable prompts or resources](../mcp_deployment.md#disable-prompts-or-resources) |
| mcp_internal_ip_ranges | list | `null` (RFC1918 + loopback) | CIDR ranges considered internal for non-public MCP server access control |
| mcp_remove_single_server_prefix | boolean | `false` | <SinceVersion v="1.117.0" /> If `true`, a client that connects to one MCP server's URL sees tool names without the server name, such as `ask_wiki_question` instead of `deepwiki_mcp-ask_wiki_question`. [Remove the server name from tool names](../mcp_config_reference#remove-the-server-name-from-tool-names) |
| mcp_required_fields | list | `null` | List of required field names for MCP server submissions |
| mcp_stdio_true_passthrough_key_sign_in | boolean | `true` | <SinceVersion v="1.114.0" /> Keeps `stdio` MCP servers on normal LiteLLM key authentication even when `auth_type: true_passthrough` is configured, because local stdio processes have no upstream HTTP auth boundary. Set to `false` to allow unauthenticated ingress on stdio `true_passthrough` servers. [MCP OAuth passthrough](../mcp_oauth_passthrough.md#fail-closed-behavior) |
| mcp_trusted_proxy_ranges | list | `null` | CIDR ranges of proxies trusted to forward `X-Forwarded-*` headers. Required (in addition to `use_x_forwarded_for: true`) for the MCP OAuth `authorize` endpoint to derive its public origin from those headers, and for session/SSO/SAML cookies to be marked `Secure` from `X-Forwarded-Proto` behind a TLS-terminating reverse proxy. Without this, headers are ignored and the proxy falls back to the request's literal scheme/base URL. For ingressed deployments, prefer [`PROXY_BASE_URL`](#environment-variables---reference). Despite the `mcp_` prefix, this is the general request trust boundary LiteLLM uses for `X-Forwarded-*` headers, not an MCP-only setting. See [Security best practices — Secure cookies behind a reverse proxy](./security_best_practices#8-configure-secure-cookies-behind-a-tls-terminating-reverse-proxy) and [MCP OAuth — Reverse proxy and ingress configuration](../mcp_oauth#reverse-proxy-and-ingress-configuration). |
| trusted_proxy_ranges | list | `null` | CIDR ranges of the reverse proxies trusted to supply identity headers for header-based auth (`enable_oauth2_proxy_auth`, `custom_ui_sso_sign_in_handler`) and whose `X-Forwarded-For` gives the source address for the Admin UI sign-in limit. Set to `[]` when clients connect directly so the peer address is used. Left unset, `X-Forwarded-For` is ignored and only the per-username sign-in limit applies. [Docs](./ui#limit-failed-sign-in-attempts) |
| require_end_user_mcp_access_defined | boolean | `false` | If true, requires end users to have explicit MCP access permissions defined |
| mcp_user_permissions_mode | string | `null` | <SinceVersion v="1.117.0" /> How an internal user's MCP grant combines with their team's. `additive` adds the user's servers, toolsets, access groups and tools to what the team grants. `restrictive`, or unset, lets the user's grant only narrow it. [Let a user's grant add to the team's](../mcp_control#let-a-users-grant-add-to-the-teams) |
| require_key_mcp_access_defined | boolean | `false` | If true, a key with an empty MCP server list no longer inherits its team's servers; the team becomes a ceiling and the key must grant MCP servers explicitly (directly or via an access group). See [MCP Permission Management](../mcp_control#require-keys-to-define-their-own-mcp-access) |
| role_permissions | list | `null` | List of role-based permission configurations |
| search_tools | list | `null` | List of search tool configurations for enabling web search capabilities |
| safeguards_classifier_model | string | `null` (off) | A `model_name` from `model_list` that judges Claude Code auto mode tool calls for models without their own `safeguard_results`, such as open models on Fireworks. A `decisions` mode model works too. <SinceVersion v="1.107.0" /> [Doc on Claude Code auto mode](../claude_code_auto_mode) |
| safeguards_classifier_prompt | string | Built-in policy | Replaces the policy part of the system prompt sent to the Claude Code auto mode classifier. The JSON reply format is always appended. <SinceVersion v="1.114.0" /> [Doc on tuning the classifier](../claude_code_auto_mode#tune-the-classifier) |
| safeguards_classifier_threshold | float | 0.7 | The probability at or above which a `decisions` mode `safeguards_classifier_model` flags a Claude Code auto mode tool call. Takes a number above 0 and at most 1, and any other value leads to the default. <SinceVersion v="1.117.0" /> [Doc on decisions classifiers](../claude_code_auto_mode#use-a-decisions-model-as-the-classifier) |
| safeguards_classifier_tool_result_char_limit | integer | 500 | Characters of each tool result sent to the Claude Code auto mode classifier. <SinceVersion v="1.114.0" /> [Doc on tuning the classifier](../claude_code_auto_mode#tune-the-classifier) |
| safeguards_classifier_transcript_char_budget | integer | 24000 | Total characters of conversation sent to the Claude Code auto mode classifier. <SinceVersion v="1.114.0" /> [Doc on tuning the classifier](../claude_code_auto_mode#tune-the-classifier) |
| safeguards_classifier_transcript_entry_char_limit | integer | 2000 | Characters of each message, earlier tool call, and compaction summary sent to the Claude Code auto mode classifier. <SinceVersion v="1.114.0" /> [Doc on tuning the classifier](../claude_code_auto_mode#tune-the-classifier) |
| token_rate_limit_type | string | `total` | Rate limit counting method: "total", "output", or "input" tokens |
| team_guardrails_apply_to_all_teams | boolean | `false` | <SinceVersion v="1.114.0" /> When `true`, runs team-submitted guardrails on every team's requests. When `false`, a team-submitted guardrail runs only on requests whose key belongs to the submitting team. Changes apply to loaded guardrails on the next database sync. [Team Bring-Your-Own Guardrails](./guardrails/team_based_guardrails.md#security-and-scoping-defaults) |
| team_guardrails_resolve_os_environ | boolean | `false` | <SinceVersion v="1.114.0" /> When `true`, resolves `os.environ/` references in `api_key` and `api_base` on team-submitted guardrails, matching config guardrails. When `false`, those values stay literal as submitted. [Team Bring-Your-Own Guardrails](./guardrails/team_based_guardrails.md#security-and-scoping-defaults) |
| use_redis_transaction_buffer | boolean | `false` | If true, buffers database transactions in Redis before writing |
| use_shared_health_check | boolean | `false` | If true, uses Redis-backed shared health check state across multiple proxy instances |
| user_header_mappings | dict | `null` | Map custom request headers to user IDs using lookup rules |
| user_header_name | string | `null` | HTTP header name to extract user identity from requests |

### worker_registry - Reference

Top-level key. Set it on a [Global Control Plane](./global_control_plane.md) to list the independent proxies its UI administers.

| Name | Type | Description |
|------|------|-------------|
| worker_id | string | Unique identifier for the worker. Required |
| name | string | Display name shown in the worker selector. Required |
| url | string | Full URL of the worker instance, must start with `http://` or `https://`. Required |

### logging_settings - Reference

<SinceVersion v="1.117.0" /> Top-level key for per-facility log levels and the structured access log. See [Per-facility log levels](./debugging#per-facility-log-levels).

| Name | Type | Default | Description |
|------|------|---------|-------------|
| level | string | unset | <SinceVersion v="1.117.0" /> Level for every facility without a level of its own: `DEBUG`, `INFO`, `WARNING`, `ERROR` or `CRITICAL`. Unset keeps the levels `LITELLM_LOG` and `--debug` give |
| facilities | dict | `{}` | <SinceVersion v="1.117.0" /> Level per facility. Keys are `access`, `database`, `proxy`, `router`, `sdk` and `server`. Giving `access` a level turns on the structured access log |

### scim_settings - Reference

Top-level key for SCIM 2.0 provisioning behavior. See [SCIM with LiteLLM](../tutorials/scim_litellm.md#map-scim-username-to-user_id-microsoft-entra-id).

| Name | Type | Default | Description |
|------|------|---------|-------------|
| attribute_mapping.userName | string | unset | <SinceVersion v="1.114.2" /> Set to `user_id` to return `user_id` as SCIM `userName` on reads, match `userName eq` filters only against `user_id`, mark `userName` immutable in the SCIM User schema, require `userName` on create, and reject conflicting email re-keys (`409`) or `userName` mutations (`400`, `scimType: "mutability"`). Does not migrate existing accounts; reconcile mismatched user IDs before enabling |

### router_settings - Reference

:::info

Most values can also be set via `litellm_settings`. If you see overlapping values, settings on
`router_settings` will override those on `litellm_settings`.

:::

A proxy admin can change saved router settings on a running proxy with `PATCH /router/settings`. The body takes only `router_settings`, settings left out stay unchanged, and any other config section returns a 422. It needs a database, like `POST /config/update`. <SinceVersion v="1.117.0" />

```bash
curl -X PATCH "http://localhost:4000/router/settings" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"router_settings": {"num_retries": 1}}'
```

```yaml
router_settings:
  routing_strategy: simple-shuffle # Literal["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle" - RECOMMENDED for best performance
  redis_host: <your-redis-host>           # string
  redis_password: <your-redis-password>   # string
  redis_port: <your-redis-port>           # string
  enable_pre_call_checks: true            # bool - Before call is made check if a call is within model context window
  allowed_fails: 3 # cooldown a deployment once it fails more than 3 calls within cooldown_time
  cooldown_time: 30 # (in seconds) how long a deployment stays in cooldown
  disable_cooldowns: True                  # bool - Disable cooldowns for all models
  enable_tag_filtering: True                # bool - Use tag based routing for requests
  tag_filtering_match_any: True             # bool - Tag matching behavior (only when enable_tag_filtering=true). `true`: match if deployment has ANY requested tag; `false`: match only if deployment has ALL requested tags
  tag_routing_prefix: "route:"              # string - Opt-in marker prefix (default ""). A request tag starting with this exact string is stripped and matched as an explicit routing directive, skipping the known-tag-vocabulary heuristic. Once set, unprefixed request tags are ignored by routing, except key/team/project tags, which keep applying.
  retry_policy: {                          # Dict[str, int]: retry policy for different types of exceptions
    "AuthenticationErrorRetries": 3,
    "TimeoutErrorRetries": 3,
    "RateLimitErrorRetries": 3,
    "ContentPolicyViolationErrorRetries": 4,
    "InternalServerErrorRetries": 4,
    "ServiceUnavailableErrorRetries": 4,
    "NotFoundErrorRetries": 0,             # never retry a 404
    "DefaultRetries": 2                    # retries for every error with no field of its own
  }
  allowed_fails_policy: {
    "BadRequestErrorAllowedFails": 1000, # Allow 1000 BadRequestErrors before cooling down a deployment
    "AuthenticationErrorAllowedFails": 10, # int
    "TimeoutErrorAllowedFails": 12, # int
    "RateLimitErrorAllowedFails": 10000, # int
    "ContentPolicyViolationErrorAllowedFails": 15, # int
    "InternalServerErrorAllowedFails": 20, # int
  }
  content_policy_fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}] # List[Dict[str, List[str]]]: Fallback model for content policy violations
  fallbacks: [{"{{anthropic}}": ["my-fallback-model"]}] # List[Dict[str, List[str]]]: Fallback model for all errors, except a create the provider may already have
```

| Name | Type | Default | Description |
|------|------|---------|-------------|
| routing_strategy | string | `simple-shuffle` | The strategy used for routing requests. Options: "simple-shuffle", "least-busy", "usage-based-routing", "latency-based-routing". Default is "simple-shuffle". [More information here](../routing) |
| redis_host | string | `null` | Redis host for shared router state, including TPM/RPM tracking and [Kubernetes pod pins and in-flight counts](./cache_aware_routing.md). |
| redis_password | string | `null` | Password for the router's Redis server, if required. |
| redis_port | string | `null` | Port for the router's Redis server. |
| redis_db | int | `null` | Database number for the router's Redis server. |
| content_policy_fallbacks | array of objects | `[]` | Specifies fallback models for content policy violations. [More information here](reliability) |
| fallbacks | array of objects | `[]` | Specifies fallback models for all types of errors. [More information here](reliability) |
| enable_tag_filtering | boolean | `false` | If true, uses tag based routing for requests [Tag Based Routing](tag_routing) |
| enable_weighted_failover | boolean | `false` | If true and `routing_strategy` is `simple-shuffle`, a retryable failure on one deployment re-picks (weighted) across other deployments in the same model group before cross-group fallbacks. Default: false. |
| enable_mid_stream_fallback_continuation | boolean | `false` | If true, a streaming chat completion that breaks after plain assistant text has been delivered continues on a prefill-capable fallback deployment via assistant prefill, instead of surfacing the error. Only deployments whose model supports assistant prefill, and whose own config sets none of the output constraints below, are eligible. The original error surfaces instead when the request sets `n` above 1, a structured `response_format`, a required or named `tool_choice`, or a fallback target, in the request or in config, that sets anything besides `model`, when the broken stream already used up the request's `max_tokens` or `max_completion_tokens`, top level or in `extra_body`, or when a guardrail with a `post_call` hook is registered. The fallback gets those limits minus the tokens already sent. Async only. |
| enable_cross_model_group_collision_check | boolean | `false` | <SinceVersion v="1.112.0" /> If true, a request that names a raw `litellm_params.model` string shared by deployments in more than one model group is refused with a 400 instead of being load-balanced across those groups. Requests that name a model group are unaffected. Can also be set with the `LITELLM_ENABLE_CROSS_MODEL_GROUP_COLLISION_CHECK` environment variable. |
| fallback_access_check | Optional[FallbackAccessCheck] | `null` | SDK only. An async predicate `(model, request_kwargs, llm_router) -> bool` the router consults before each cross-model fallback attempt; targets it rejects are skipped. The proxy injects its own check and exposes it through `general_settings.enforce_fallback_model_access`. [More information here](reliability#enforce-key-model-access-on-fallbacks) |
| fallback_budget_check | Optional[FallbackBudgetCheck] | `null` | SDK only. An async predicate `(model, request_kwargs, llm_router) -> bool` the router consults before each cross-model fallback attempt; targets it rejects as over budget are skipped. The proxy injects its own check and exposes it through `general_settings.enforce_fallback_budget`. [More information here](reliability#enforce-budget-on-fallbacks) |
| fallback_rate_limit_check | Optional[FallbackRateLimitCheck] | `null` | <SinceVersion v="1.110.0" /> SDK only. An async predicate `(model, request_kwargs, ctx) -> bool` the router consults before each cross-model fallback attempt; targets it rejects as over their per-model rate limit are skipped. The proxy injects its own check, which reserves the fallback target's per-model TPM and RPM limits in the v3 rate limiter, so a provider error fallback cannot bypass a key, team, organization, project or customer limit on the fallback model. |
| fallback_on_unsupported_params | bool | `true` | When `false`, a 400 for the model the caller named is raised to the caller instead of trying fallbacks, both a param LiteLLM rejects before sending (`UnsupportedParamsError`, for example a `stop` list longer than the model allows) and a 400 the provider answers (for example `reasoning_effort="none"` on a model that does not accept it). The Router's own 400s (a deployment reserved for another team, no healthy deployments), context window errors and content policy errors keep falling back |
| tag_filtering_match_any | boolean | `true` | Tag matching behavior (only when enable_tag_filtering=true). `true`: match if deployment has ANY requested tag; `false`: match only if deployment has ALL requested tags |
| tag_routing_prefix | string | `""` (off) | Default `""` (no-op). A request tag starting with this exact string is stripped and matched as an explicit, trusted routing directive, exempt from the heuristic that otherwise infers routing intent from deployment tag vocabulary. Once set, unprefixed request tags are ignored by routing, except key/team/project tags, which keep applying. [Tag Based Routing](tag_routing) |
| cooldown_time | integer | `5` (seconds) | The duration (in seconds) to cooldown a model if it exceeds the allowed failures. |
| disable_cooldowns | boolean | `false` | If true, disables cooldowns for all models. [More information here](reliability) |
| retry_policy | object | `null` | Specifies the number of retries for different types of exceptions. [More information here](reliability) |
| allowed_fails | integer | `null` | How many calls a deployment can fail within `cooldown_time` before it cools down. When unset, a rate-based cooldown applies instead. [More information here](../routing#cooldowns) |
| allowed_fails_policy | object | `null` | Specifies the number of allowed failures for different error types before cooling down a deployment. [More information here](reliability) |
| default_max_parallel_requests | Optional[int] | `null` (no limit) | The default maximum number of parallel requests for a deployment. |
| default_priority | (Optional[int]) | `null` | The priority a `/chat/completions`, `/completions` or `/queue/chat/completions` request is queued at when it sends no `priority`. Lower numbers are served first. Default is None, so only requests that send a `priority` are queued. |
| dynamic_queue | Optional[dict] | `null` (off) | <SinceVersion v="1.111.0" /> Opt-in congestion priority queue for asynchronous, non-streaming chat completions. Requires `enabled: true`, `default_priority`, router Redis, and an explicit `max_waiting` integer from 1 to 64 per deployment. There is no default queue size. `queue_timeout` defaults to 30 seconds of cumulative queue waiting. Fixed upstream statuses 429 and 529 mark congestion. Queue grants use request priority and FIFO ties. Redis coordination failure resumes ordinary routing. Streaming, text completions, synchronous calls and other endpoints retain their existing behavior. |
| polling_interval | (Optional[float]) | `0.03` (seconds) | frequency of polling queue. Only for '.scheduler_acompletion()'. Default is 3ms. |
| max_fallbacks | Optional[int] | `5` | The maximum number of fallbacks to try before exiting the call. |
| default_litellm_params | Optional[dict] | `null` | The default litellm parameters to add to all requests (e.g. `temperature`, `max_tokens`). |
| timeout | Optional[float] | `null` (uses `litellm_settings.request_timeout`) | The default timeout for a request. Default is 10 minutes. |
| stream_timeout | Optional[float] | `null` (uses `timeout`) | The default timeout for a streaming request. If not set, the 'timeout' value is used. |
| debug_level | Literal["DEBUG", "INFO"] | `INFO` | The debug level for the logging library in the router. |
| client_ttl | int | `3600` (seconds) | Time-to-live for cached clients in seconds. |
| cache_kwargs | dict | `{}` | Additional keyword arguments for the cache initialization. Use this for non-string Redis parameters that may fail when set via `REDIS_*` environment variables. |
| routing_strategy_args | dict | `{}` | Additional keyword arguments for the routing strategy - e.g. lowest latency routing default ttl |
| model_group_alias | dict | `{}` | Model group alias mapping. E.g. `{"claude-3-haiku": "claude-3-haiku-20240229"}` |
| num_retries | int | `2` | Number of retries for a request. |
| default_fallbacks | Optional[List[str]] | `null` | Fallbacks to try if no model group-specific fallbacks are defined. |
| caching_groups | Optional[List[tuple]] | `null` | List of model groups for caching across model groups. - e.g. `caching_groups=[("openai-{{openai_small}}", "azure-{{openai_small}}")]`|
| alerting_config | AlertingConfig | `null` | [SDK-only arg] Slack alerting configuration. [Further Docs](../routing.md#alerting-) |
| assistants_config | AssistantsConfig | `null` | **DEPRECATED** - Accepted and ignored. LiteLLM removed the Assistants API after OpenAI and Azure OpenAI retired it. The proxy logs a startup warning when `assistant_settings` is set. Use the [Responses API](../response_api.md) instead. |
| set_verbose | boolean | `false` | [DEPRECATED PARAM - see debug docs](./debugging) If true, sets the logging level to verbose. |
| retry_after | int | `0` (seconds) | Time to wait before retrying a request in seconds. If `x-retry-after` is received from LLM API, this value is overridden. |
| provider_budget_config | ProviderBudgetConfig | `null` | Provider budget configuration. Use this to set llm_provider budget limits. example $100/day to OpenAI, $100/day to Azure, etc. [Further Docs](./provider_budget_routing.md) |
| enable_pre_call_checks | boolean | `false` | If true, checks if a call is within the model's context window before making the call. **Required** for `model_info.max_input_tokens` enforcement. [More information here](reliability) |
| model_group_retry_policy | Dict[str, RetryPolicy] | `{}` | [SDK-only arg] Set retry policy for model groups. |
| context_window_fallbacks | List[Dict[str, List[str]]] | `[]` | Fallback models for context window violations. |
| redis_url | str | `null` | URL for Redis server. **Known performance issue with Redis URL.** |
| cache_responses | boolean | `false` | Flag to enable caching LLM Responses, if cache set under `router_settings`. If true, caches responses. |
| router_general_settings | RouterGeneralSettings | `{async_only_mode: true, pass_through_all_models: false}` on the proxy (`async_only_mode: false` in the SDK) | [SDK-Only] Router general settings - contains optimizations like 'async_only_mode'. [Docs](../routing.md#router-general-settings) |
| optional_pre_call_checks | List[str] | `null` | List of pre-call checks to add to the router. Supported: `router_budget_limiting`, `prompt_caching`, `responses_api_deployment_check`, `encrypted_content_affinity` <SinceVersion v="1.82.3" />, `deployment_affinity`, `session_affinity`, `forward_client_headers_by_model_group` |
| deployment_affinity_ttl_seconds | int | `3600` (seconds) | TTL (seconds) for user-key → deployment affinity mapping when `deployment_affinity` is enabled (configured at Router init / proxy startup). |
| session_affinity_repin_on_failover | boolean | `false` | Opt in to moving a session pin after its deployment enters cooldown or is removed and a replacement responds successfully. Applies to proxy and async Router requests. Set at startup. See [PR #48206](https://github.com/BerriAI/litellm/pull/48206). [Re-pinning guide](../routing.md#keep-the-replacement-after-failover). |
| model_group_affinity_config | Dict[str, List[str]] | `null` | Per-model-group affinity flags. Keys are model group names; values are lists of checks to enable (`deployment_affinity`, `responses_api_deployment_check`, `session_affinity`). Groups not listed fall back to the global `optional_pre_call_checks`. [Docs](../response_api.md#per-model-group-affinity-configuration) |
| ignore_invalid_deployments | boolean | `true` on the proxy (`false` in the SDK) | If true, ignores invalid deployments. The proxy always sets this so an invalid model does not block the rest of the `model_list` from loading. |
| auto_router_capability_limit | Optional[AutoRouterCapabilityLimit] | `null` | SDK only. A callable `() -> Optional[int]` the router consults on every registration and model write for how many complexity routers may claim each licensed auto-router capability (`classifier_type: heuristic_v2`, and operator-defined `tier_definitions`); None means unlimited. Each capability holds its own count. The proxy injects its own resolver backed by the license (one router per capability unless the license `allowed_features` includes `auto_router`) and ignores this key in `router_settings`. |
| search_tools | List[SearchToolTypedDict] | `null` | List of search tool configurations for Search API integration. Each tool specifies a search_tool_name and litellm_params with search_provider, api_key, api_base, etc. [Further Docs](../search/index.md) |
| guardrail_list | List[GuardrailTypedDict] | `null` | List of guardrail configurations for guardrail load balancing. Enables load balancing across multiple guardrail deployments with the same guardrail_name. [Further Docs](./guardrails/guardrail_load_balancing.md) |
| enable_health_check_routing | boolean | `false` | If true, enables health check-driven deployment filtering to avoid routing requests to unhealthy deployments |
| background_health_check_model_groups | Optional[List[str]] | `null` (all groups) | Model groups that background health checks and health-check routing are scoped to. On the proxy this is usually set via `general_settings.background_health_check_model_groups`. Defaults to None (all groups) |
| health_check_staleness_threshold | integer | `600` (seconds) | Maximum age in seconds for cached health check results before marking deployments as stale |
| health_check_ignore_transient_errors | boolean | `false` | If true, 429 (rate limit) and 408 (timeout) health check failures are ignored and do not affect routing or cooldown |
| routing_groups | Optional[List[RoutingGroup]] | `null` | List of model groups that each apply their own routing strategy to a subset of models. Each group has a `group_name`, `models` (list of model names matched against the request's model), `routing_strategy`, and optional `routing_strategy_args`. |
| plugins | Optional[List[RoutingPlugin]] | `null` | [SDK-only arg] Pipeline of routing plugins that run before the routing decision is made. Each plugin implements `async def run(context: RoutingContext) -> RoutingContext`, reading/narrowing `candidate_models` and attaching `signals` for the next plugin (or the final routing decision) to read. A plugin narrowing candidates to zero raises rather than falling back to the unfiltered pool. |


#### Congestion priority queues

`dynamic_queue` supports asynchronous, non-streaming chat completions only. Streaming, text completions, synchronous calls and other endpoints keep their existing behavior, including when this setting is enabled. Workers share one Redis queue per configured deployment ID. Deployments from the same provider do not automatically share a queue.

```yaml
router_settings:
  redis_host: os.environ/REDIS_HOST
  redis_port: os.environ/REDIS_PORT
  default_priority: 5
  dynamic_queue:
    enabled: true
    max_waiting: 8
    queue_timeout: 30
```

`max_waiting: 8` is an example, not a default or a capacity recommendation. When enabled, `max_waiting` must be an integer from 1 to 64. The same operator-set limit applies separately to every deployment queue. API callers cannot override it. A full queue does not evict an existing waiter when a higher-priority request arrives.

Upstream 429 and 529 responses mark a deployment congested. These trigger statuses are fixed. The queue applies after ordinary routing selects an eligible deployment. It does not alter deployment selection, make cooling deployments eligible, replace retry backoff, or change fallback policy.

Applications set the existing request `priority`. Lower values receive queue grants first, with FIFO ordering for ties. Provider arrival and completion order can differ because requests proceed concurrently. Enabling the feature requires `default_priority`, which applies to requests without an explicit priority. Caller-owned credentials retain their existing routing behavior. The queue uses caller-supplied priorities and does not reserve waiting slots per tenant.

Queue overflow returns 503. Exhausting `queue_timeout`, the cumulative queue wait across the request's attempts, returns 408. These queue rejections end the request without another retry or fallback. A selected deployment can therefore time out even when another deployment could serve the request. Ordinary retry sleeping is separate from queue waiting and does not consume `queue_timeout`. Provider retry delays and the request's total deadline still apply.

When Redis coordination fails or a queue operation times out, requests resume ordinary routing and retries with their remaining budgets. Priority ordering is best-effort during that period. Ordinary cooldown and rate-limit behavior still apply. The existing Redis circuit breaker can delay recovery after Redis becomes available again.

Size for the total number of waiting requests across deployments and workers. Ten full queues with `max_waiting: 64` mean 640 waiting requests. The per-deployment cap does not bound aggregate proxy CPU use. Test both waiting and simultaneous recovery under the intended workload, watching proxy CPU, healthy-request latency and Redis latency. Benchmark results are not universal capacity guarantees.

### environment variables - Reference

| Name | Description |
|------|-------------|
| LITELLM_DISABLE_LOGIN_RATE_LIMIT | Set to `true` to turn off the Admin UI failed sign-in limit. Read once at startup. [Docs](./ui#limit-failed-sign-in-attempts) |
| A2A_API_BASE | Base URL for A2A agent requests
| ACTIONS_ID_TOKEN_REQUEST_TOKEN | Token for requesting ID in GitHub Actions
| ACTIONS_ID_TOKEN_REQUEST_URL | URL for requesting ID token in GitHub Actions
| AGENT365_CLIENT_ID | Client id of the gateway's Entra app registration for the `agent_365` guardrail On-Behalf-Of exchange
| AGENT365_CLIENT_SECRET | Client secret of the gateway's Entra app registration for the `agent_365` guardrail
| AGENT365_TENANT_ID | Entra tenant id used by the `agent_365` guardrail for the On-Behalf-Of token exchange
| AGENTOPS_ENVIRONMENT | Environment for AgentOps logging integration
| AGENTOPS_API_KEY | API Key for AgentOps logging integration
| AGENTOPS_SERVICE_NAME | Service Name for AgentOps logging integration
| AI21_API_BASE | Base URL for AI21. Default is https://api.ai21.com/studio/v1
| AIMLAPI_KEY | Alternative spelling of `AIML_API_KEY` for AI/ML API image generation, read only when `AIML_API_KEY` is unset
| AIOHTTP_CONNECTOR_LIMIT | Connection limit for aiohttp connector. When set to 0, LiteLLM does not pass a limit, so aiohttp uses its own default of 100. Under the default settings, it also caps Vertex AI Search vector store searches at one HTTP/2 connection per 100 of this value, rounded up, and 0 removes that cap ([Further docs](./server_tuning#vertex-ai-search-vector-stores)). **Default is 1000**
| AIOHTTP_CONNECTOR_LIMIT_PER_HOST | Connection limit per host for aiohttp connector. When set to 0, no limit is applied. **Default is 500**
| AIOHTTP_KEEPALIVE_TIMEOUT | Seconds an idle pooled upstream connection is kept for reuse, in both the Python (aiohttp) and Rust HTTP clients. Under the default settings, it also applies to Vertex AI Search vector store searches over HTTP/2 ([Further docs](./server_tuning#vertex-ai-search-vector-stores)). If a gateway or self-hosted server in front of your provider closes idle connections sooner, set this below its idle timeout, or a request that reuses a closed connection fails. To override this timeout for a single deployment without changing other providers, set `keepalive_timeout` under `model_list[].litellm_params` ([Upstream Connection Keep-Alive Timeout](./timeout#upstream-connection-keep-alive-timeout)). **Default is 15** (120 before v1.107.0)
| AIOHTTP_SO_KEEPALIVE | Enable TCP `SO_KEEPALIVE` on aiohttp sockets so idle provider connections are detected and reaped before NAT/load balancers silently drop them. **Default is False**
| AIOHTTP_TCP_KEEPCNT | Number of unacknowledged TCP keepalive probes before the connection is considered dead (applies when `AIOHTTP_SO_KEEPALIVE=True`). **Default is 5**
| AIOHTTP_TCP_KEEPIDLE | Seconds an aiohttp TCP connection must be idle before keepalive probes are sent (applies when `AIOHTTP_SO_KEEPALIVE=True`). **Default is 60**
| AIOHTTP_TCP_KEEPINTVL | Seconds between successive aiohttp TCP keepalive probes (applies when `AIOHTTP_SO_KEEPALIVE=True`). **Default is 30**
| AIOHTTP_TRUST_ENV | Flag to pass `trust_env=True` to the underlying aiohttp `ClientSession`, so aiohttp itself also reads `~/.netrc` and the `SSL_CERT_FILE` / `SSL_CERT_DIR` env vars. Not required for proxies: LiteLLM already resolves `HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY` for every request unless `DISABLE_AIOHTTP_TRUST_ENV` is set. **Default is False**
| AIOHTTP_TTL_DNS_CACHE | DNS cache time-to-live for aiohttp in seconds. **Default is 300**
| AKTO_GUARDRAIL_API_BASE | Base URL for the Akto Guardrail API (e.g. `http://localhost:9090`). Used by the Akto guardrail integration.
| AKTO_API_KEY | API key for authenticating with the Akto Guardrail service.
| ALEPH_ALPHA_API_BASE | Base URL for Aleph Alpha. Default is https://api.aleph-alpha.com/complete
| ALEPH_ALPHA_API_KEY | API key for Aleph Alpha
| ALERTING_WEBHOOK_URL | Provider-neutral fallback for `SLACK_WEBHOOK_URL`; used for Slack-format alerts when `SLACK_WEBHOOK_URL` is unset (e.g. Rocket.Chat or Mattermost incoming webhooks)
| ALLOWED_EMAIL_DOMAINS | List of email domains allowed for access
| AMAZON_NOVA_API_BASE | Base URL for Amazon Nova. Default is https://api.nova.amazon.com/v1
| ANTHROPIC_AWS_API_BASE | Base URL for Claude on AWS, read after `ANTHROPIC_AWS_BASE_URL`
| ANTHROPIC_AWS_API_KEY | API key for Claude on AWS. When it is set, requests carry the key instead of being signed with AWS SigV4
| ANTHROPIC_AWS_BASE_URL | Base URL for Claude on AWS, read before `ANTHROPIC_AWS_API_BASE`. When neither is set the endpoint is derived from the resolved AWS region
| ANTHROPIC_AWS_WORKSPACE_ID | Anthropic workspace ID sent with Claude on AWS requests, unless a workspace ID is passed per request. `ANTHROPIC_WORKSPACE_ID` is accepted as a fallback
| ANTHROPIC_GOOGLE_CLOUD_BASE_URL | <SinceVersion v="1.116.0" /> Full `.../invoke` base URL for Claude on Google Cloud (Anthropic managed), used when a deployment sets none of `api_base`, `vertex_project` and `workspace_id`. It replaces the URL LiteLLM builds from the project and workspace
| ANTHROPIC_GOOGLE_CLOUD_PROJECT | <SinceVersion v="1.116.0" /> Google Cloud project for Claude on Google Cloud (Anthropic managed), used when a deployment sets no `vertex_project`. Without it, the project of the credentials is used
| ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID | <SinceVersion v="1.116.0" /> Claude workspace ID for Claude on Google Cloud (Anthropic managed), used when a deployment sets no `workspace_id`
| ANTHROPIC_WORKSPACE_ID | Fallback for `ANTHROPIC_AWS_WORKSPACE_ID`
| ANYSCALE_API_BASE | Base URL for Anyscale. Default is https://api.endpoints.anyscale.com/v1
| APISERPENT_API_BASE | Base URL for the APISerpent search provider
| APSCHEDULER_COALESCE | Whether to combine multiple pending executions of a job into one. **Default is False**
| APSCHEDULER_MAX_INSTANCES | Maximum number of concurrent instances of each job. **Default is 1**
| APSCHEDULER_MISFIRE_GRACE_TIME | Grace time in seconds for misfired jobs. **Default is 1**
| APSCHEDULER_REPLACE_EXISTING | Whether to replace existing jobs with the same ID. **Default is False**
| ARIZE_API_KEY | API key for Arize platform integration
| ARIZE_SPACE_KEY | Space key for Arize platform
| ARGILLA_BATCH_SIZE | Batch size for Argilla logging
| ARGILLA_API_KEY | API key for Argilla platform
| ARGILLA_SAMPLING_RATE | Sampling rate for Argilla logging
| ARGILLA_DATASET_NAME | Dataset name for Argilla logging
| ARGILLA_BASE_URL | Base URL for Argilla service
| ARK_API_BASE | Base URL for Volcengine Ark responses, read after `VOLCENGINE_API_BASE`
| ATHINA_API_KEY | API key for Athina service
| ATHINA_BASE_URL | Base URL for Athina service (defaults to `https://log.athina.ai`)
| AUTO_REDIRECT_UI_LOGIN_TO_SSO | Flag to enable automatic redirect of UI login page to SSO when SSO is configured. Default is **false**
| AUDIO_SPEECH_CHUNK_SIZE | Chunk size for audio speech processing. Default is 1024
| ANTHROPIC_API_KEY | API key for Anthropic service. Uses `x-api-key` header for authentication.
| ANTHROPIC_AUTH_TOKEN | Alternative auth token for Anthropic service. Uses `Authorization: Bearer` header instead of `x-api-key`. Used as fallback when `ANTHROPIC_API_KEY` is not set.
| ANTHROPIC_API_BASE | Base URL for Anthropic API. Default is https://api.anthropic.com
| ANTHROPIC_BASE_URL | Alternative to `ANTHROPIC_API_BASE` for setting the Anthropic API base URL. Used as fallback when `ANTHROPIC_API_BASE` is not set.
| ANTHROPIC_TOKEN_COUNTING_BETA_VERSION | Beta version header for Anthropic token counting API. Default is `token-counting-2024-11-01`
| AWS_ACCESS_KEY_ID | Access Key ID for AWS services
| AWS_BATCH_ROLE_ARN | ARN of the AWS IAM role for batch operations
| AWS_BEDROCK_RUNTIME_ENDPOINT | Endpoint URL for the Bedrock runtime, used when neither `api_base` nor `aws_bedrock_runtime_endpoint` is passed per request. Overrides the endpoint LiteLLM would otherwise derive from the AWS region
| AWS_DEFAULT_REGION | Default AWS region for service interactions when AWS_REGION is not set
| AWS_PROFILE_NAME | AWS CLI profile name to be used
| AWS_RDS_READ_REPLICA_REGION | Signing-region override for the read-replica RDS IAM token when `IAM_TOKEN_DB_AUTH=True`. Defaults to the region in the replica's RDS hostname, then the process AWS region. Never inherits `AWS_RDS_REGION`; empty or whitespace values count as unset
| AWS_RDS_REGION | Signing-region override for the writer RDS IAM token when `IAM_TOKEN_DB_AUTH=True`. Defaults to the region in the writer's RDS hostname, then the process AWS region. Empty or whitespace values count as unset
| AWS_REGION | AWS region for service interactions (takes precedence over AWS_DEFAULT_REGION)
| AWS_REGION_NAME | Default AWS region for service interactions
| AWS_ROLE_ARN | ARN of the AWS IAM role to assume for authentication
| AWS_ROLE_NAME | Role name for AWS IAM usage
| AWS_S3_BUCKET_NAME | Name of the AWS S3 bucket for file operations
| AWS_S3_OUTPUT_BUCKET_NAME | Name of the AWS S3 output bucket for batch operations
| AWS_SECRET_ACCESS_KEY | Secret Access Key for AWS services
| AWS_SESSION_NAME | Name for AWS session
| AWS_WEB_IDENTITY_TOKEN | Web identity token for AWS
| AWS_WEB_IDENTITY_TOKEN_FILE | Path to file containing web identity token for AWS
| AZURE_API_VERSION | Version of the Azure API being used
| AZURE_AI_API_BASE | Base URL for Azure AI services (e.g., Azure AI Anthropic)
| AZURE_AI_API_KEY | API key for Azure AI services (e.g., Azure AI Anthropic)
| AZURE_AUTHORITY_HOST | Azure authority host URL
| AZURE_CERTIFICATE_PASSWORD | Password for Azure OpenAI certificate
| AZURE_CLIENT_ID | Client ID for Azure services
| AZURE_CLIENT_SECRET | Client secret for Azure services
| AZURE_COMPUTER_USE_INPUT_COST_PER_1K_TOKENS | Input cost per 1K tokens for Azure Computer Use service
| AZURE_COMPUTER_USE_OUTPUT_COST_PER_1K_TOKENS | Output cost per 1K tokens for Azure Computer Use service
| AZURE_DEFAULT_RESPONSES_API_VERSION | Version of the Azure Default Responses API being used. Default is "preview"
| AZURE_DOCUMENT_INTELLIGENCE_API_VERSION | API version for Azure Document Intelligence service
| AZURE_DOCUMENT_INTELLIGENCE_DEFAULT_DPI | Default DPI (dots per inch) setting for Azure Document Intelligence service
| AZURE_SPEECH_API_BASE | Base URL for Azure Speech audio transcription
| AZURE_SPEECH_API_KEY | API key for Azure Speech audio transcription
| AZURE_TENANT_ID | Tenant ID for Azure Active Directory
| AZURE_USERNAME | Username for Azure services, use in conjunction with AZURE_PASSWORD for azure ad token with basic username/password workflow
| AZURE_PASSWORD | Password for Azure services, use in conjunction with AZURE_USERNAME for azure ad token with basic username/password workflow
| AZURE_FEDERATED_TOKEN_FILE | File path to Azure federated token
| AZURE_FILE_SEARCH_COST_PER_GB_PER_DAY | Cost per GB per day for Azure File Search service
| AZURE_POSTGRESQL_AUTH | Set to `True` to authenticate Azure Database for PostgreSQL Flexible Server with a short-lived Microsoft Entra ID access token. LiteLLM requests the token for the `https://ossrdbms-aad.database.windows.net/.default` scope through the Azure Identity library and refreshes it before it expires. Cannot be combined with `IAM_TOKEN_DB_AUTH`. Requires `DATABASE_HOST`, `DATABASE_USER`, and `DATABASE_NAME`. For identity options and AKS workload identity setup, see [`--azure_postgresql_auth`](./cli#--azure_postgresql_auth). |
| AZURE_SCOPE | For EntraID Auth, Scope for Azure services, defaults to "https://cognitiveservices.azure.com/.default". Foundry agents and `azure_ai` Responses API calls to a Foundry project endpoint (`/api/projects/<project>` in `api_base`) default to "https://ai.azure.com/.default" instead
| AZURE_SENTINEL_DCR_IMMUTABLE_ID | Immutable ID of the Data Collection Rule for Azure Sentinel logging
| AZURE_SENTINEL_STREAM_NAME | Stream name for Azure Sentinel logging
| AZURE_SENTINEL_AUDIT_STREAM_NAME | Stream name for Azure Sentinel audit logs; falls back to AZURE_SENTINEL_STREAM_NAME when unset
| AZURE_SENTINEL_CLIENT_SECRET | Client secret for Azure Sentinel authentication
| AZURE_SENTINEL_ENDPOINT | Endpoint for Azure Sentinel logging
| AZURE_SENTINEL_TENANT_ID | Tenant ID for Azure Sentinel authentication
| AZURE_SENTINEL_CLIENT_ID | Client ID for Azure Sentinel authentication
| AZURE_SENTINEL_AUTHORITY_HOST | Microsoft Entra authority host for Azure Sentinel logging, e.g. "https://login.microsoftonline.us" for Azure Government; falls back to AZURE_AUTHORITY_HOST, then to the Azure Public Cloud authority
| AZURE_KEY_VAULT_URI | URI for Azure Key Vault
| AZURE_OPERATION_POLLING_TIMEOUT | Timeout in seconds for Azure operation polling
| AZURE_STORAGE_ACCOUNT_KEY | The Azure Storage Account Key to use for Authentication to Azure Blob Storage logging
| AZURE_STORAGE_ACCOUNT_NAME | Name of the Azure Storage Account to use for logging to Azure Blob Storage
| AZURE_STORAGE_FILE_SYSTEM | Name of the Azure Storage File System to use for logging to Azure Blob Storage.  (Typically the Container name)
| AZURE_STORAGE_TENANT_ID | The Application Tenant ID to use for Authentication to Azure Blob Storage logging
| AZURE_STORAGE_CLIENT_ID | The Application Client ID to use for Authentication to Azure Blob Storage logging
| AZURE_STORAGE_CLIENT_SECRET | The Application Client Secret to use for Authentication to Azure Blob Storage logging
| AZURE_STORAGE_ENDPOINT_SUFFIX | The storage endpoint suffix to use for Azure Blob Storage logging, e.g. core.usgovcloudapi.net for Azure Government. Defaults to core.windows.net
| AZURE_STORAGE_USE_KEY_PREFIX | <SinceVersion v="1.116.0" /> When `true`, Azure Blob Storage logging writes each log under a folder named after the key alias. Defaults to `false`
| AZURE_STORAGE_USE_TEAM_PREFIX | <SinceVersion v="1.116.0" /> When `true`, Azure Blob Storage logging writes each log under a folder named after the key's team alias. Defaults to `false`
| AZURE_VECTOR_STORE_COST_PER_GB_PER_DAY | Cost per GB per day for Azure Vector Store service
| BACKGROUND_HEALTH_CHECK_MAX_TOKENS | Optional global default for `max_tokens` on proxy background health checks when a model has no `health_check_max_tokens`. If unset, non-wildcard models default to 5. Applies to wildcard routes when set. Default is unset
| BACKGROUND_HEALTH_CHECK_MAX_TOKENS_REASONING | For **non-wildcard** reasoning models (`supports_reasoning(model)=true`), this takes precedence over `BACKGROUND_HEALTH_CHECK_MAX_TOKENS` when set. If unset, reasoning models fall back to `BACKGROUND_HEALTH_CHECK_MAX_TOKENS` (if set) or default behavior. Wildcard routes ignore this. Default is unset
| BACKGROUND_INTERACTION_COST_POLLING_ENABLED | Set to `false` to stop the proxy polling `background=true` Interactions API requests for their final usage. Cost for those requests then goes untracked. Default is `true`
| BACKGROUND_INTERACTION_COST_POLL_INITIAL_INTERVAL_SECONDS | Delay in seconds before the first poll of a background interaction. The interval doubles on each retry. Default is 5
| BACKGROUND_INTERACTION_COST_POLL_MAX_INTERVAL_SECONDS | Ceiling in seconds that the background interaction poll interval backs off to. Default is 60
| BACKGROUND_INTERACTION_COST_POLL_TIMEOUT_SECONDS | How long in seconds to keep polling a background interaction before giving up and releasing its budget reservation. Default is 7800 (2 hours 10 minutes), long enough for a 120-minute Deep Research run on Vertex AI. Older releases default to 3600
| BASETEN_API_BASE | Base URL for Baseten. Default is https://inference.baseten.co/v1
| BATCH_LINE_ITEMS_MAX_PART_BYTES | Raw request and result bytes after which a batch line-item part object closes and the next record starts a new part, see [Storing every line's request and response](./managed_batches#storing-every-lines-request-and-response). Default is `16777216` (16 MB)
| BATCH_STATUS_POLL_INTERVAL_SECONDS | Interval in seconds for polling batch status. Default is 3600 (1 hour)
| BATCH_STATUS_POLL_MAX_ATTEMPTS | Maximum number of attempts for polling batch status. Default is 24 (for 24 hours)
| BEDROCK_API_BASE | Base URL for Bedrock rerank requests
| BEDROCK_MANTLE_API_BASE | Base URL for Bedrock Mantle
| BEDROCK_MAX_POLICY_SIZE | Maximum size for Bedrock policy. Default is 75
| BEDROCK_MIN_THINKING_BUDGET_TOKENS | Minimum thinking budget in tokens for Bedrock reasoning models. Bedrock returns a 400 error if budget_tokens is below this value. Requests with lower values are clamped to this minimum. Default is 1024
| BEDROCK_REALTIME_CLOSE_TIMEOUT_SECONDS | Timeout in seconds for the Bedrock Nova Sonic realtime input-stream close sequence after a client disconnects. Default is 5.0
| BFL_API_BASE | Base URL for Black Forest Labs image generation and editing
| BLACK_FOREST_LABS_API_KEY | API key for Black Forest Labs, read after `BFL_API_KEY`
| BRAINTRUST_API_KEY | API key for Braintrust integration
| BRAINTRUST_API_BASE | Base URL for Braintrust API. Default is https://api.braintrustdata.com/v1
| BRAINTRUST_MOCK | Enable mock mode for Braintrust integration testing. When set to true, intercepts Braintrust API calls and returns mock responses without making actual network calls. Default is false
| BRAINTRUST_MOCK_LATENCY_MS | Mock latency in milliseconds for Braintrust API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| BRAVE_API_BASE | Base URL for the Brave search provider
| CACHED_STREAMING_CHUNK_DELAY | Delay in seconds for cached streaming chunks. Default is 0.02
| CEREBRAS_API_BASE | Base URL for Cerebras. Default is https://api.cerebras.ai/v1
| CHATGPT_API_BASE | Base URL for ChatGPT API. Default is https://chatgpt.com/backend-api/codex
| CHATGPT_AUTH_FILE | Filename for ChatGPT authentication data. Default is "auth.json"
| CHATGPT_DEFAULT_INSTRUCTIONS | Default system instructions for ChatGPT provider
| CHATGPT_ORIGINATOR | Originator identifier for ChatGPT API requests. Default is "codex_cli_rs"
| CHATGPT_TOKEN_DIR | Directory to store ChatGPT authentication tokens. Default is "~/.config/litellm/chatgpt"
| CHATGPT_USER_AGENT | Custom user agent string for ChatGPT API requests
| CHATGPT_USER_AGENT_SUFFIX | Suffix to append to the ChatGPT user agent string
| CIRCLE_OIDC_TOKEN | OpenID Connect token for CircleCI
| CIRCLE_OIDC_TOKEN_V2 | Version 2 of the OpenID Connect token for CircleCI
| CLI_JWT_EXPIRATION_HOURS | Expiration time in hours for CLI session tokens. Default is 24 hours. Can also be set via LITELLM_CLI_JWT_EXPIRATION_HOURS
| CLI_SSO_CLAIM_MAP | Comma-separated allowlist mapping OIDC claim paths to LiteLLM user `metadata` keys for CLI SSO (e.g. `employment_type->acme_employment_type,org_info.department->department`). Scalar values are also returned in `/sso/cli/poll` as `attribution_metadata`. Alias: `LITELLM_CLI_SSO_CLAIM_MAP`
| CLICKHOUSE_BATCH_SIZE | Rows per insert for the `clickhouse` callback. A full batch is sent before the flush interval. Default `10000`. See [ClickHouse](../observability/clickhouse) <SinceVersion v="1.105.0" />
| CLICKHOUSE_DATABASE | ClickHouse database that holds the `spend_logs` table the `clickhouse` callback writes to. Default `litellm`. See [ClickHouse](../observability/clickhouse)
| CLICKHOUSE_FLUSH_INTERVAL_SECONDS | Seconds between flushes of the rows the `clickhouse` callback buffers. Default `1.0`
| CLICKHOUSE_MAX_RETRIES | Consecutive failed inserts before the `clickhouse` callback drops the batch it is retrying. Default `3` <SinceVersion v="1.105.0" />
| CLICKHOUSE_URL | ClickHouse HTTP endpoint the `clickhouse` callback writes spend logs to, for example `https://<user>:<password>@<host>:8443`. Required for the callback. See [ClickHouse](../observability/clickhouse)
| CLOUDFLARE_API_BASE | Base URL for Cloudflare Workers AI
| CLOUDZERO_API_KEY | CloudZero API key for authentication
| CLOUDZERO_CONNECTION_ID | CloudZero connection ID for data submission
| CLOUDZERO_EXPORT_INTERVAL_MINUTES | Interval in minutes for CloudZero data export operations
| CLOUDZERO_MAX_FETCHED_DATA_RECORDS | Maximum number of data records to fetch from CloudZero
| CLOUDZERO_TIMEZONE | Timezone for date handling (default: UTC)
| CODESTRAL_API_BASE | Base URL for Codestral. Default is https://codestral.mistral.ai/v1
| COGNITION_API_BASE | Base URL for Cognition. Default is https://api.cognition.ai/v1
| COGNITION_API_KEY | API key for Cognition
| COMETAPI_API_BASE | Base URL for CometAPI, read after `COMETAPI_BASE_URL`. Default is https://api.cometapi.com/v1
| COMETAPI_API_KEY | API key for CometAPI, read after `COMETAPI_KEY`
| COMETAPI_BASE_URL | Base URL for CometAPI image generation, read before `COMETAPI_API_BASE`
| CONFIG_FILE_PATH | File path for configuration file
| CRW_API_BASE | Base URL for the FastCRW search provider
| CYBERARK_ACCOUNT | CyberArk account name for secret management
| CYBERARK_API_BASE | Base URL for CyberArk API
| CYBERARK_API_KEY | API key for CyberArk secret management service
| CYBERARK_CLIENT_CERT | Path to client certificate for CyberArk authentication
| CYBERARK_CLIENT_KEY | Path to client key for CyberArk authentication
| CYBERARK_USERNAME | Username for CyberArk authentication
| CYBERARK_SSL_VERIFY | Flag to enable or disable SSL certificate verification for CyberArk. Default is True
| CONFIDENT_API_KEY | API key for DeepEval integration
| CUSTOM_TIKTOKEN_CACHE_DIR | Custom directory for Tiktoken cache
| CONFIDENT_API_KEY | API key for Confident AI (Deepeval) Logging service
| COHERE_API_BASE | Base URL for Cohere API. Default is https://api.cohere.com
| COMPETITOR_LLM_TEMPERATURE | Temperature setting for the LLM used in competitor discovery. Default is 0.3
| CURSOR_API_BASE | API base URL for Cursor AI provider integration. Default is https://api.cursor.com
| DASHSCOPE_API_BASE_IMAGE | Base URL for DashScope image generation. Default is https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
| DASHSCOPE_API_BASE_RERANK | Base URL for DashScope rerank. Default is https://dashscope.aliyuncs.com/compatible-api/v1/reranks
| DASHSCOPE_API_BASE_VIDEO | Base URL for DashScope video generation. Falls back to DASHSCOPE_API_BASE without its /compatible-mode/v1 path, then https://dashscope.aliyuncs.com
| DATABASE_HOST | Hostname for the database server
| DATABASE_HOST_READ_REPLICA | Hostname for the read-replica database server. The shared image entrypoint uses it to build `DATABASE_URL_READ_REPLICA` when that URL is unset
| DATABASE_NAME | Name of the database
| DATABASE_NAME_READ_REPLICA | Database name for the read replica (defaults to `DATABASE_NAME`). The shared image entrypoint uses it to build `DATABASE_URL_READ_REPLICA` from separate connection fields
| DATABASE_PASSWORD | Password for the database user
| DATABASE_PORT | Port number for database connection
| DATABASE_PORT_READ_REPLICA | Port number for the read replica (default 5432). The shared image entrypoint uses it to build `DATABASE_URL_READ_REPLICA` from separate connection fields
| DATABASE_SCHEMA | Schema name used in the database
| DATABASE_SCHEMA_READ_REPLICA | Schema name for the read replica (defaults to `DATABASE_SCHEMA`). The shared image entrypoint uses it to build `DATABASE_URL_READ_REPLICA` from separate connection fields
| DATABASE_URL | Connection URL for the database
| DATABASE_URL_READ_REPLICA | Optional read-replica connection URL. When set, the proxy routes read-only queries (find_*, count, group_by, query_raw/_first) to this endpoint while writes continue to use `DATABASE_URL`. Falls back to writer-only behavior when unset. With `IAM_TOKEN_DB_AUTH=True` or `AZURE_POSTGRESQL_AUTH=True`, the reader token is auto-refreshed alongside the writer
| DATABASE_USER | Username for database connection
| DATABASE_USER_READ_REPLICA | Database user for the read replica (defaults to `DATABASE_USER`). The shared image entrypoint uses it to build `DATABASE_URL_READ_REPLICA` from separate connection fields
| DATABASE_USERNAME | Alias for database user
| DATABRICKS_API_BASE | Base URL for Databricks API
| DATABRICKS_API_KEY | API key (Personal Access Token) for Databricks API authentication
| DATABRICKS_CLIENT_ID | Client ID for Databricks OAuth M2M authentication (Service Principal application ID)
| DATABRICKS_CLIENT_SECRET | Client secret for Databricks OAuth M2M authentication
| DATABRICKS_USER_AGENT | Custom user agent string for Databricks API requests. Used for partner telemetry attribution
| DATAFORSEO_API_BASE | Base URL for the DataForSEO search provider
| DAYS_IN_A_MONTH | Days in a month for calculation purposes. Default is 28
| DAYS_IN_A_WEEK | Days in a week for calculation purposes. Default is 7
| DAYS_IN_A_YEAR | Days in a year for calculation purposes. Default is 365
| DEEPGRAM_API_BASE | Base URL for Deepgram audio transcription. Default is https://api.deepgram.com/v1
| DEEPINFRA_API_BASE | Base URL for DeepInfra. Default is https://api.deepinfra.com/v1/openai
| DEEPSEEK_ANTHROPIC_API_BASE | Base URL for DeepSeek's Anthropic-compatible `/messages` endpoint, read before `DEEPSEEK_API_BASE`
| DEEPSEEK_API_BASE | Base URL for DeepSeek. Default is https://api.deepseek.com/beta
| DISABLE_KEY_NAME | Flag to stop storing the abbreviated key name on generated keys. That abbreviation is what the UI shows to identify which key spent what, so setting this makes spend harder to attribute to a key. **Default is False**
| DRAIN_ENDPOINT_TOKEN | Shared secret required on the `X-Drain-Token` header to call the `/health/drain` endpoint. When set (here or via `general_settings.drain_endpoint_token`), drain calls without the matching token are rejected with 401; when unset the endpoint keeps its opt-in-only behavior. Have the kubelet send it from the preStop `httpGet.httpHeaders`. |
| DYNAMOAI_API_KEY | API key for DynamoAI Guardrails service
| DYNAMOAI_API_BASE | Base URL for DynamoAI API. Default is https://api.dynamo.ai
| DYNAMOAI_MODEL_ID | Model ID for DynamoAI tracking/logging purposes
| DYNAMOAI_POLICY_IDS | Comma-separated list of DynamoAI policy IDs to apply
| DD_BASE_URL | Base URL for Datadog integration
| EDENAI_API_BASE | Base URL for Eden AI. Default is https://api.edenai.run/v3; set https://api.eu.edenai.run/v3 for the EU endpoint
| EDENAI_API_KEY | API key for Eden AI
| ELEVENLABS_API_BASE | Base URL for ElevenLabs. Default is https://api.elevenlabs.io
| EMPOWER_API_BASE | Base URL for Empower. Default is https://app.empower.dev/api/v1
| EXA_API_BASE | Base URL for the Exa AI search provider
| FAL_AI_API_BASE | Base URL for fal.ai image generation
| FAL_AI_QUEUE_API_BASE | Base URL for fal.ai queue requests forwarded through the `/fal_ai` pass-through route. Default is https://queue.fal.run
| FEATHERLESS_AI_API_BASE | Base URL for Featherless AI, read before `FEATHERLESS_API_BASE`
| FEATHERLESS_API_BASE | Alias for `FEATHERLESS_AI_API_BASE`
| FEATHERLESS_API_KEY | Alias for `FEATHERLESS_AI_API_KEY`
| FIRECRAWL_API_BASE | Base URL for the Firecrawl search provider
| FIREWORKSAI_API_KEY | Alias for the Fireworks AI API key, read after `FIREWORKS_API_KEY` and `FIREWORKS_AI_API_KEY`
| FIREWORKS_ACCOUNT_ID | Fireworks AI account ID, required to list models from Fireworks AI's `/models` endpoint. That request fails with an explicit error when it is unset
| FIREWORKS_AI_TOKEN | Last of the four accepted names for the Fireworks AI API key, after `FIREWORKS_API_KEY`, `FIREWORKS_AI_API_KEY` and `FIREWORKSAI_API_KEY`
| FIREWORKS_API_BASE | Base URL for Fireworks AI. Default is https://api.fireworks.ai/inference/v1
| FRIENDLIAI_API_KEY | API key for FriendliAI, with `FRIENDLI_TOKEN` accepted as a fallback
| FRIENDLI_API_BASE | Base URL for FriendliAI. Default is https://api.friendli.ai/serverless/v1
| GALADRIEL_API_BASE | Base URL for Galadriel. Default is https://api.galadriel.com/v1
| GDC_API_BASE | Base URL for GDC
| GDC_API_KEY | API key for GDC
| GIGACHAT_ACCESS_TOKEN | Pre-issued access token for GigaChat which is used directly rather than having the credentials exchanged at `GIGACHAT_AUTH_URL`. A call that brings its own credentials (i.e. an `api_key` on the deployment or in the request which is different from the host's `GIGACHAT_CREDENTIALS`, `GIGACHAT_API_KEY`, `litellm.api_key` and `litellm.gigachat_key`, or its own `gigachat_access_token`) will authenticate using those instead.
| GIGACHAT_API_BASE | Base URL for GigaChat
| GIGACHAT_API_KEY | Credentials for GigaChat, read after `GIGACHAT_CREDENTIALS` and exchanged for an access token at `GIGACHAT_AUTH_URL`
| GIGACHAT_AUTH_URL | OAuth token endpoint used to exchange GigaChat credentials for an access token. Defaults to the GigaChat production auth URL
| GITHUB_API_BASE | Base URL for GitHub Models. Default is https://models.inference.ai.azure.com
| GOOGLE_PSE_API_BASE | Base URL for the Google Programmable Search Engine search provider
| GROQ_API_BASE | Base URL for Groq. Default is https://api.groq.com/openai/v1
| HYPERBOLIC_API_BASE | Base URL for Hyperbolic
| INCEPTION_API_BASE | Base URL for Inception. Default is https://api.inceptionlabs.ai/v1
| JINA_AI_API_BASE | Base URL for Jina AI embeddings. Default is https://api.jina.ai/v1
| JINA_AI_API_KEY | API key for Jina AI
| JINA_AI_TOKEN | Fallback for `JINA_AI_API_KEY`
| JINA_API_KEY | Fallback for `JINA_AI_API_KEY`
| KUBERNETES_POD_DISCOVERY_IDLE_EVICTION_SECONDS | Seconds a Kubernetes pod discovery entry can go unused before it is dropped from the cache. Default is 300
| KUBERNETES_POD_DISCOVERY_REFRESH_INTERVAL_SECONDS | Seconds between DNS refreshes of a headless service's pod IPs when `kubernetes_pod_discovery` is on. Default is 5
| LANGFLOW_API_BASE | Base URL for Langflow. Default is http://localhost:7860
| LANGFLOW_API_KEY | API key for Langflow
| BESPOKE_API_BASE | HTTP(S) base URL of a Bespoke Nimble System One server, without `/v1/systemone`, for `/bespoke/v1/systemone`, `bespoke/*` [decision models](/docs/decisions), and [OSS classifiers](/docs/auto_router/decision_classifiers) with `provider: bespoke`. Required when no classifier endpoint is supplied |
| BESPOKE_API_KEY | Optional bearer key paired with `BESPOKE_API_BASE`. It goes only to a classifier or a `bespoke/*` deployment whose `api_base` is unset or matches `BESPOKE_API_BASE`, ignoring a trailing `/` or `/v1`, and an explicit `api_key` always wins. Builds before [LiteLLM #45260](https://github.com/BerriAI/litellm/pull/45260) never send it to an explicit `api_base` |
| LAYA_API_BASE | HTTP(S) base URL of a self-hosted Laya server, without `/v1/systemone`, for native gateway decisions, `laya/*` [decision models](/docs/decisions), and [OSS classifiers](/docs/auto_router/decision_classifiers) with `opensource_classifier_config.provider: laya` that omit `api_base`. Required when no classifier endpoint is supplied. Requires a build containing [LiteLLM #43626](https://github.com/BerriAI/litellm/pull/43626) |
| LAYA_API_KEY | Optional bearer key paired with `LAYA_API_BASE`. It goes only to a classifier or a `laya/*` deployment whose `api_base` is unset or matches `LAYA_API_BASE`, ignoring a trailing `/` or `/v1`, and an explicit `api_key` always wins. Builds before [LiteLLM #45260](https://github.com/BerriAI/litellm/pull/45260) never send it to an explicit `api_base` |
| LEMONADE_API_KEY | API key for Lemonade
| LINKUP_API_BASE | Base URL for the Linkup search provider
| LLAMAFILE_API_KEY | API key for llamafile. llamafile does not require one, so a placeholder is used when this is unset
| LLAMA_API_BASE | Base URL for Llama API. Default is https://api.llama.com/compat/v1
| MANUS_API_BASE | Base URL for Manus. Default is https://api.manus.im
| MARITALK_API_BASE | Base URL for MariTalk. Default is https://chat.maritaca.ai/api
| MARITALK_API_KEY | API key for MariTalk
| MISTRAL_AZURE_API_BASE | Base URL for Mistral models served through Azure AI
| MISTRAL_AZURE_API_KEY | API key for Mistral models served through Azure AI
| MODELSCOPE_API_BASE | Base URL for ModelScope
| MODELSCOPE_API_KEY | API key for ModelScope
| MORPH_API_BASE | Base URL for Morph. Default is https://api.morphllm.com/v1
| NEBIUS_API_BASE | Base URL for Nebius. Default is https://api.studio.nebius.ai/v1
| NIMBLE_API_BASE | Base URL for the Nimble search provider. Default is https://sdk.nimbleway.com/v2
| NLP_CLOUD_API_BASE | Base URL for NLP Cloud. Default is https://api.nlpcloud.io/v1/gpu/
| NOVITA_API_BASE | Base URL for Novita. Default is https://api.novita.ai/v3/openai
| NSCALE_API_BASE | Base URL for Nscale
| OLLAMA_API_BASE | Base URL for Ollama. Default is http://localhost:11434
| OLLAMA_API_KEY | API key for Ollama, for deployments that sit behind an authenticating proxy
| OPENAI_LIKE_API_BASE | Base URL for the `openai_like` provider, used to reach any OpenAI-compatible endpoint
| OPENAI_LIKE_API_KEY | API key for the `openai_like` provider. Left empty when unset, since some OpenAI-compatible servers need no key
| OPENAI_PROJECT | OpenAI project ID sent on OpenAI requests, equivalent to passing `project`
| OPENINFER_API_BASE | Base URL for OpenInfer. Default is https://api.openinfer.ai/v1
| OPENINFER_API_KEY | API key for OpenInfer
| OR_API_KEY | API key for OpenRouter, read after `OPENROUTER_API_KEY`
| OVHCLOUD_API_BASE | Base URL for OVHcloud AI Endpoints
| PARALLEL_AI_API_BASE | Base URL for the Parallel AI search provider
| PARETO_API_BASE | Base URL for Pareto Inference. Default is https://api.paretoinference.com/v1 <SinceVersion v="1.117.0" />
| PARETO_API_KEY | API key for Pareto Inference <SinceVersion v="1.117.0" />
| PERPLEXITY_API_BASE | Base URL for Perplexity. Default is https://api.perplexity.ai
| PG_VECTOR_API_BASE | Base URL for a pgvector vector store
| PG_VECTOR_API_KEY | API key for a pgvector vector store
| PINSTRIPES_API_KEY | API key for Pinstripes
| PROMETHEUS_SELECTED_INSTANCE | Prometheus `instance` label to restrict to when the proxy queries `PROMETHEUS_URL` for fallback metrics. Series carrying any other instance are skipped; when unset, every instance is counted
| QWEN_AI_PLATFORM_API_BASE | Base URL for Qianwen AI Platform (mainland China). Default is https://dashscope.aliyuncs.com/compatible-mode/v1
| QWEN_AI_PLATFORM_API_BASE_IMAGE | Base URL for Qianwen AI Platform image generation. Default is https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
| QWEN_AI_PLATFORM_API_BASE_RERANK | Base URL for Qianwen AI Platform rerank. Default is https://dashscope.aliyuncs.com/compatible-api/v1/reranks
| QWEN_AI_PLATFORM_API_BASE_VIDEO | Base URL for Qianwen AI Platform video generation. Default is https://dashscope.aliyuncs.com
| QWEN_AI_PLATFORM_API_KEY | API key for Qianwen AI Platform, read before the `DASHSCOPE_API_KEY` fallback
| QWENCLOUD_API_BASE | Base URL for QwenCloud. Default is https://dashscope-intl.aliyuncs.com/compatible-mode/v1
| QWENCLOUD_API_BASE_IMAGE | Base URL for QwenCloud image generation. Default is https://dashscope-intl.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
| QWENCLOUD_API_BASE_RERANK | Base URL for QwenCloud rerank. Default is https://dashscope-intl.aliyuncs.com/compatible-api/v1/reranks
| QWENCLOUD_API_BASE_VIDEO | Base URL for QwenCloud video generation. Default is https://dashscope-intl.aliyuncs.com
| QWENCLOUD_API_KEY | API key for QwenCloud, read before the `DASHSCOPE_API_KEY` fallback
| REDIS_AZURE_AD_TOKEN | Flag enabling Azure AD authentication for Redis. Set it to `true`, not to a token. Ignored with a warning when a GCP IAM service account is configured as well. **Default is False**
| REDUCTO_API_KEY | API key for Reducto OCR
| REPLICATE_API_BASE | Base URL for Replicate. Default is https://api.replicate.com/v1
| RUNWAYML_API_BASE | Base URL for RunwayML
| RUNWAYML_API_SECRET | API key for RunwayML, read before `RUNWAYML_API_KEY`
| SAMBANOVA_API_BASE | Base URL for SambaNova. Default is https://api.sambanova.ai/v1
| SCHEDULED_JOB_LEASE_GRACE_SECONDS | <SinceVersion v="1.110.0" /> Seconds added to a scheduled job's run budget to form its lease in `LiteLLM_ScheduledJobRun`. A `RUNNING` row whose lease has expired is marked `FAILED` by the next worker to poll and the job is rescheduled. Default 300
| SCHEDULED_JOB_POLL_INTERVAL_SECONDS | <SinceVersion v="1.110.0" /> How often each proxy worker polls the `LiteLLM_ScheduledJobRun` table to plan and claim spend log cleanup and size check runs. Default 30
| SCHEDULED_JOB_RUN_HISTORY_LIMIT | <SinceVersion v="1.110.0" /> Finished `LiteLLM_ScheduledJobRun` rows kept per job; older ones are pruned when a run finishes. Default 1000
| SCHEDULED_JOB_SHUTDOWN_CANCEL_TIMEOUT_SECONDS | Seconds proxy shutdown waits for cancelled scheduled jobs to record their outcome before giving up on them. Default 5
| SCHEDULED_JOB_SHUTDOWN_FINISH_TIMEOUT_SECONDS | Seconds proxy shutdown waits for in-flight scheduled jobs (spend log cleanup, spend writes) to finish before cancelling them. Default 5
| SCHEDULED_JOB_TICK_TIMEOUT_SECONDS | <SinceVersion v="1.110.0" /> `statement_timeout` and `lock_timeout` in seconds for the transaction that plans and claims a scheduled job run, so a poll can never block user traffic on the job table. Default 10
| SCX_API_BASE | Base URL for SCX.ai. Default is https://api.scx.ai/v1
| SCX_API_KEY | API key for SCX.ai
| SEARCHAPI_API_BASE | Base URL for the SearchApi search provider
| SERPER_API_BASE | Base URL for the Serper search provider
| SONIOX_API_BASE | Base URL for Soniox. Default is https://api.soniox.com
| SONIOX_API_KEY | API key for Soniox
| SONIOX_REALTIME_API_BASE | <SinceVersion v="1.115.0" /> The upstream WebSocket URL for the native `/soniox` route. Defaults to `wss://stt-rt.soniox.com/transcribe-websocket`. Must be a trusted endpoint as the proxy will send `SONIOX_API_KEY` in the setup frame. LiteLLM closes native `/soniox` streams after around 59 minutes when the virtual key has a parallel request limit. LiteLLM uses a WebSocket close code of `4001` when that session deadline is hit or when the key/JWT has expired.
| SPACE_ID | Last of the four accepted names for the watsonx deployment space ID, after `WATSONX_DEPLOYMENT_SPACE_ID`, `WATSONX_SPACE_ID` and `WX_SPACE_ID`
| STABILITY_API_BASE | Base URL for Stability AI image generation and editing
| STRANDS_DECIDER_API_BASE | Base URL of a Strands Decider server, without `/v1/systemone`, for `strands_decider/*` [decision models](/docs/providers/strands_decider). There is no default host, so a deployment needs this or its own `api_base`
| STRANDS_DECIDER_API_KEY | Optional bearer token sent to the Strands Decider server for a `strands_decider/*` deployment that sets no `api_key`. `strands-decider serve` has no authentication, so set it only when something in front of the server checks it
| TAVILY_API_BASE | Base URL for the Tavily search provider
| TINYFISH_AGENT_API_BASE | Base URL for the TinyFish Agent pass-through. Default is https://agent.tinyfish.ai
| TINYFISH_ALLOW_AUTHENTICATED_RUNS | Set to `true` to let TinyFish Agent pass-through requests use vault and browser-profile fields
| TINYFISH_API_BASE | Base URL for the TinyFish search provider
| TINYFISH_COST_PER_STEP | Per-step USD rate for TinyFish Agent pass-through spend tracking. Default is 0.016
| TOGETHER_AI_API_BASE | Base URL for Together AI. Default is https://api.together.xyz/v1
| TOGETHER_AI_API_KEY | Alias for the Together AI API key, read after `TOGETHER_API_KEY` and before `TOGETHERAI_API_KEY`
| TOGETHER_AI_TOKEN | Last of the four accepted names for the Together AI API key, after `TOGETHER_API_KEY`, `TOGETHER_AI_API_KEY` and `TOGETHERAI_API_KEY`
| TOGETHER_API_KEY | First of the four accepted names for the Together AI API key, ahead of `TOGETHER_AI_API_KEY`, `TOGETHERAI_API_KEY` and `TOGETHER_AI_TOKEN`
| TOPAZ_API_BASE | Base URL for Topaz Labs. Default is https://api.topazlabs.com
| V0_API_BASE | Base URL for v0. Default is https://api.v0.dev/v1
| VERCEL_AI_GATEWAY_API_BASE | Base URL for the Vercel AI Gateway. Default is https://ai-gateway.vercel.sh/v1
| VERTEXAI_API_BASE | Base URL for Vertex AI, read before `VERTEX_API_BASE`
| VERTEX_API_BASE | Alias for `VERTEXAI_API_BASE`
| VERTEX_CREDENTIALS | Fallback for `VERTEXAI_CREDENTIALS`: either a path to a Vertex AI service account JSON file or the JSON itself
| VLLM_API_BASE | Base URL for a self-hosted vLLM server
| VOLCENGINE_API_BASE | Base URL for Volcengine. Default is https://ark.cn-beijing.volces.com/api/v3
| VOYAGE_AI_API_KEY | Alias for the VoyageAI by MongoDB API key, read after `VOYAGE_API_KEY`
| VOYAGE_AI_TOKEN | Last of the three accepted names for the VoyageAI by MongoDB API key, after `VOYAGE_API_KEY` and `VOYAGE_AI_API_KEY`
| VOYAGE_API_BASE | Base URL for VoyageAI by MongoDB rerank requests; without it a MongoDB-issued key (`al-`) goes to ai.mongodb.com and any other key to api.voyageai.com
| WANDB_API_BASE | Base URL for [CoreWeave Serverless Inference with the `wandb/` prefix](../providers/wandb_inference.md). Default is https://api.inference.wandb.ai/v1
| WATSONX_IAM_URL | IBM Cloud IAM token endpoint used to exchange a watsonx API key for a bearer token. Default is https://iam.cloud.ibm.com/identity/token
| WATSONX_REGION | Region for watsonx.ai, with `WX_REGION` and then `REGION` accepted as fallbacks
| WATSONX_SPACE_ID | Deployment space ID for watsonx.ai, read after `WATSONX_DEPLOYMENT_SPACE_ID`
| WML_URL | Last of the four accepted names for the watsonx base URL, after `WATSONX_API_BASE`, `WATSONX_URL` and `WX_URL`
| WORKER_CONFIG | Serialized proxy configuration that the `litellm` CLI passes to the worker processes it starts. Set by the CLI itself; to point the proxy at a config file of your own use `CONFIG_FILE_PATH`
| WX_API_KEY | Alias for the watsonx API key, read first when generating an IAM token and after `WATSONX_APIKEY` and `WATSONX_API_KEY` when authenticating a request
| WX_PROJECT_ID | Alias for `WATSONX_PROJECT_ID`, with `PROJECT_ID` accepted as a further fallback
| WX_REGION | Alias for `WATSONX_REGION`
| WX_SPACE_ID | Alias for `WATSONX_SPACE_ID`
| WX_URL | Alias for the watsonx base URL, read after `WATSONX_API_BASE` and `WATSONX_URL`
| XAI_API_BASE | Base URL for xAI. Default is https://api.x.ai
| XAI_OAUTH_API_BASE | Base URL for the xAI OAuth flow, read before `XAI_API_BASE`
| XAI_OAUTH_AUTH_FILE | Name of the file, inside `XAI_OAUTH_TOKEN_DIR`, that holds the xAI OAuth tokens written by `litellm xai-oauth login`. Default is auth.json
| XAI_OAUTH_TOKEN_DIR | Directory holding the xAI OAuth token file. Default is ~/.config/litellm/xai_oauth
| YOUCOM_API_BASE | Base URL for the You.com search provider
| ZAI_API_BASE | Base URL for Z.ai
| ZEROGPU_API_BASE | Base URL for ZeroGPU. Default is https://api.zerogpu.ai/v1
| ZEROGPU_API_KEY | API key for ZeroGPU
| ZOOM_AI_API_BASE | <SinceVersion v="1.114.0" /> Base URL for Zoom AI Services. Default is https://api.zoom.us/v2/aiservices
| ZOOM_AI_API_KEY | <SinceVersion v="1.114.0" /> API key for Zoom AI Services
| DD_AGENT_HOST | Hostname or IP of DataDog agent (e.g., "localhost"). When set, logs are sent to agent instead of direct API
| DD_AGENT_PORT | Port of DataDog agent for log intake. Default is 10518
| DD_API_KEY | API key for Datadog integration
| DD_APP_KEY | Application key for Datadog Cost Management integration. Required along with DD_API_KEY for cost metrics
| DD_BATCH_SIZE | Number of log events buffered before flushing to Datadog. Clamped to [1, 1000]; defaults to 1000. Lower it (e.g. 50) if batches exceed Datadog's 5MB request limit
| DD_SITE | Site URL for Datadog (e.g., datadoghq.com)
| DD_SOURCE | Source identifier for Datadog logs
| DD_TRACER_STREAMING_CHUNK_YIELD_RESOURCE | Resource name for Datadog tracing of streaming chunk yields. Default is "streaming.chunk.yield"
| DD_ENV | Environment identifier for Datadog logs. Only supported for `datadog_llm_observability` callback
| DD_SERVICE | Service identifier for Datadog logs. Defaults to "litellm-server"
| DD_VERSION | Version identifier for Datadog logs. Defaults to "unknown"
| DATADOG_MOCK | Enable mock mode for Datadog integration testing. When set to true, intercepts Datadog API calls and returns mock responses without making actual network calls. Default is false
| DATADOG_MOCK_LATENCY_MS | Mock latency in milliseconds for Datadog API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| DEBUG_OTEL | Enable debug mode for OpenTelemetry
| DEFAULT_ALLOWED_FAILS | Maximum failures allowed before cooling down a model. Default is 3
| DEFAULT_A2A_AGENT_TIMEOUT | Default timeout in seconds for A2A (Agent-to-Agent) protocol requests. Default is 6000
| DEFAULT_ACCESS_GROUP_CACHE_TTL | Time-to-live in seconds for cached access group information. Default is 600 (10 minutes)
| DEFAULT_ANTHROPIC_CHAT_MAX_TOKENS | Default maximum tokens for Anthropic chat completions. Default is 128000
| DEFAULT_BATCH_SIZE | Default batch size for operations. Default is 512
| DEFAULT_CHUNK_OVERLAP | Default chunk overlap for RAG text splitters. Default is 200
| DEFAULT_CHUNK_SIZE | Default chunk size for RAG text splitters. Default is 1000
| DEFAULT_CLIENT_DISCONNECT_CHECK_TIMEOUT_SECONDS | Timeout in seconds for checking client disconnection. Default is 1
| DEFAULT_COOLDOWN_REDIS_READ_INTERVAL_SECONDS | How often each worker re-reads deployment cooldowns from Redis, in seconds. A lower value lets a cooldown set by one replica reach the others sooner, at the cost of more Redis reads. Default is 1
| DEFAULT_COOLDOWN_TIME_SECONDS | Duration in seconds to cooldown a model after failures. Default is 5
| DEFAULT_CRON_JOB_LOCK_TTL_SECONDS | Time-to-live for cron job locks in seconds. <SinceVersion v="1.112.6" /> Also governs the single-pod SpendLogs accounting delivery drain lock (`accounting_delivery` in `LiteLLM_CronJob`), bounding how long one flush starts batches (`TTL / 2`, 30 seconds at the default), how long a spend transaction may run (`TTL - 15` seconds, 45 seconds at the default), and when an in-flight flush is cancelled (`TTL - 5` seconds). Setting this to `15` or less causes the pod to acquire the lock and apply no deliveries. Default is 60 (1 minute)
| DEFAULT_DATAFORSEO_LOCATION_CODE | Default location code for DataForSEO search API. Default is 2250 (France)
| DEFAULT_FAILURE_THRESHOLD_PERCENT | Threshold percentage of failures to cool down a deployment. Default is 0.5 (50%)
| DEFAULT_FAILURE_THRESHOLD_MINIMUM_REQUESTS | Minimum number of requests before applying error rate cooldown. Prevents cooldown from triggering on first failure. Default is 5
| DEFAULT_FLUSH_INTERVAL_SECONDS | Default interval in seconds for flushing operations. Default is 5
| DEFAULT_HEALTH_CHECK_INTERVAL | Default interval in seconds for health checks. Default is 300 (5 minutes)
| DEFAULT_HEALTH_CHECK_PROMPT | Default prompt used during health checks for non-image models. Default is "test from litellm"
| DEFAULT_IMAGE_HEIGHT | Default height for images. Default is 300
| DEFAULT_IMAGE_TOKEN_COUNT | Default token count for images. Default is 250
| DEFAULT_IMAGE_WIDTH | Default width for images. Default is 300
| DEFAULT_IN_MEMORY_TTL | Default time-to-live for in-memory cache in seconds. Default is 5
| DEFAULT_MANAGEMENT_OBJECT_IN_MEMORY_CACHE_TTL | Default time-to-live in seconds for management objects (User, Team, Key, Organization) in memory cache. Default is 60 seconds.
| DEFAULT_MAX_LRU_CACHE_SIZE | Default maximum size for LRU cache. Default is 64
| DEFAULT_MAX_RECURSE_DEPTH | Default maximum recursion depth. Default is 100
| DEFAULT_MAX_RECURSE_DEPTH_SENSITIVE_DATA_MASKER | Default maximum recursion depth for sensitive data masker. Default is 10
| DEFAULT_MAX_RETRIES | Default maximum retry attempts. Default is 2
| DEFAULT_MAX_TOKENS | Default maximum tokens for LLM calls. Default is 4096
| DEFAULT_MAX_TOKENS_FOR_TRITON | Default maximum tokens for Triton models. Default is 2000
| DEFAULT_MAX_REDIS_BATCH_CACHE_SIZE | Default maximum size for redis batch cache. Default is 1000
| DEFAULT_MCP_SEMANTIC_FILTER_EMBEDDING_MODEL | Default embedding model for MCP semantic tool filtering. Default is "text-embedding-3-small"
| DEFAULT_MCP_SEMANTIC_FILTER_SIMILARITY_THRESHOLD | Default similarity threshold for MCP semantic tool filtering. Default is 0.3
| DEFAULT_MCP_SEMANTIC_FILTER_TOP_K | Default number of top results to return for MCP semantic tool filtering. Default is 10
| MCP_NPM_CACHE_DIR | Directory for npm cache used by STDIO MCP servers. In containers the default (~/.npm) may not exist or be read-only. Default is `/tmp/.npm_mcp_cache`
| LITELLM_CREDENTIAL_TARGETS | <SinceVersion v="1.116.0" /> JSON array of HTTPS operations that a signed-in user can save a credential for and attach to a Moyai sandbox. Defaults to `[]`. An entry looks like `[{"id":"orders","host":"api.example.com","method":"GET","path":"/orders/{id}"}]`, where `{id}` accepts one numeric resource ID. `method` defaults to `GET`. `header` selects `Authorization`, sent as a bearer token and the default, or `X-API-Key`. Two entries cannot match the same request.
| LITELLM_CREDENTIAL_JWKS | <SinceVersion v="1.116.0" /> Trusted OpenSandbox key service base URL ending in `/v1/credential-vault`. Required for sandbox requests through OpenSandbox Exchange. Without it `POST /resolve` returns 404 and saved credentials cannot be attached. Install the `credential-exchange` extra.
| LITELLM_CREDENTIAL_JWKS_CA | <SinceVersion v="1.116.0" /> Optional path to the CA certificate file for HTTPS requests to the OpenSandbox key service.
| LITELLM_CREDENTIAL_RESOLVER_ENDPOINT | <SinceVersion v="1.116.0" /> Optional HTTPS base URL for OpenSandbox Exchange. Defaults to `PROXY_BASE_URL` over HTTPS. Override it only when the egress proxy reaches LiteLLM through a separate endpoint. Route `POST /resolve` to LiteLLM and keep the resolver outside the sandbox workload’s egress allowlist. Moyai reads this address from the gateway each time it attaches credentials to a sandbox.
| LITELLM_MCP_DCR_GATEWAY_CLIENT | <SinceVersion v="1.111.0" /> Set to `true` to let the proxy register its own gateway-owned OAuth client for new MCP DCR bridges that have no client of their own (`oauth_delegate` or `true_passthrough`). Needs `PROXY_BASE_URL` and a database. Tokens from that flow are bound to the browser user, not the calling key. Default is `false`: new clientless bridges relay the client's own registration upstream, and clients that are already configured or saved keep their current flow
| LITELLM_MCP_CLIENT_TIMEOUT | MCP client connection timeout in seconds (stdio and HTTP/SSE transports). Default is 60
| LITELLM_MCP_TOOL_LISTING_TIMEOUT | Timeout in seconds for listing tools from an MCP server. Default is 30
| LITELLM_MCP_METADATA_TIMEOUT | HTTP client timeout in seconds for OAuth metadata fetching. Default is 10
| LITELLM_MCP_OAUTH_DISCOVERY_ON_STARTUP | Set to `1`, `true`, `yes`, or `on` to fetch remote MCP OAuth metadata eagerly while servers are registered at startup, which lets an unreachable OAuth server delay proxy readiness. Default is unset: metadata is fetched in a background task that the first request needing it joins, and a failed fetch is retried after a cooldown
| LITELLM_MCP_HEALTH_CHECK_TIMEOUT | Health check timeout in seconds for MCP servers. Default is 10
| LITELLM_ENABLE_ADMIN_MCP | Opt in to embedded LiteAdmin MCP at `/admin/mcp` on the unified proxy or backend component. Default `false`. Requires a valid `LITELLM_LICENSE`; unlicensed opt-in fails startup. See [Enterprise deployment and image availability](./liteadmin_mcp_enterprise.md) |
| LITELLM_ADMIN_READ_ONLY | Set to `true` to expose only reviewed read operations through LiteAdmin MCP. Default `false`; callers still require the `proxy_admin` role. [Docs](./liteadmin_mcp.md#restrict-the-available-tools) |
| LITELLM_ADMIN_TOOLS | Comma-separated tool names allowed through LiteAdmin MCP. Unset permits all reviewed operations. The MCP server the proxy hosts also lists the router settings and fallback tools when unset, and `*` lists every management route there. Combines with read-only restrictions. [Docs](./liteadmin_mcp.md#restrict-the-available-tools) |
| LITELLM_ADMIN_RESPONSE_VIEW | LiteAdmin MCP response mode: `full` or `compact`. Defaults to `full` for embedded hosting and `compact` for the standalone connector. Compact saved-result reads require the same worker process. [Docs](./liteadmin_mcp_enterprise.md#tool-and-response-settings) |
| LITELLM_ADMIN_SCHEMA_MODE | LiteAdmin MCP input schema mode: `full` (default) or `discovery`. Discovery defers parameter details to `describe_admin_tool`; execution still validates the complete schema. [Docs](./liteadmin_mcp_enterprise.md#tool-and-response-settings) |
| LITELLM_MCP_PUBLIC_URL | Public HTTPS origin used by LiteAdmin MCP to validate Host and Origin headers. Embedded hosting falls back to `PROXY_BASE_URL` when unset. [Docs](./liteadmin_mcp_enterprise.md#enable-the-endpoint) |
| LITELLM_ENABLE_MCP_STDIO | Set to `true` to allow stdio MCP servers on the proxy. **Default is false**: stdio servers cannot be created or updated, and existing ones are not started. Only read from the proxy's process environment, not from `environment_variables` in config.yaml or the database. See [Add STDIO MCP Server](../mcp#add-stdio-mcp-server)
| LITELLM_MCP_STDIO_EXTRA_COMMANDS | Comma-separated extra command basenames allowed for MCP stdio transport beyond the built-in allowlist. Example: `my-mcp-bin`. Empty by default
| MCP_OAUTH2_TOKEN_CACHE_DEFAULT_TTL | Default TTL in seconds for MCP OAuth2 token cache. Default is 3600
| MCP_OAUTH2_TOKEN_CACHE_MAX_SIZE | Maximum number of entries in MCP OAuth2 token cache. Default is 200
| MCP_OAUTH2_TOKEN_CACHE_MIN_TTL | Minimum TTL in seconds for MCP OAuth2 token cache. Default is 10
| MCP_OAUTH2_TOKEN_EXPIRY_BUFFER_SECONDS | Seconds to subtract from token expiry when computing cache TTL. Default is 60
| MCP_SSO_ASSERTION_CACHE_TTL_SECONDS | TTL in seconds for the per-process cache of SSO identity assertions read on the MCP `oauth2_id_jag` path. A login on another pod becomes visible within one TTL. Default is 60
| MCP_PER_USER_TOKEN_DEFAULT_TTL | Default TTL in seconds for per-user MCP OAuth tokens stored in Redis. Default is 43200 (12 hours)
| MCP_PER_USER_TOKEN_EXPIRY_BUFFER_SECONDS | Seconds to subtract from per-user MCP OAuth token expiry when computing Redis TTL. Default is 60
| MCP_TOKEN_EXCHANGE_CACHE_MAX_SIZE | Maximum number of entries in the MCP OAuth2 token exchange cache. Default is 500
| MCP_TRUSTED_REDIRECT_ORIGINS | Comma-separated allowlist of additional `redirect_uri` origins accepted by the MCP OAuth `authorize` endpoint, beyond same-origin and loopback. Each entry is `host` or `host:port`; a `*.suffix` prefix matches any strictly-deeper subdomain. HTTPS only. Use this for first-party OAuth clients on sister domains (e.g. `app.example.com`). For ingressed deployments where the proxy's own origin is wrong, set [`PROXY_BASE_URL`](#environment-variables---reference) instead. See [MCP OAuth — Reverse proxy and ingress configuration](../mcp_oauth#reverse-proxy-and-ingress-configuration).
| MCP_TRUSTED_NATIVE_REDIRECT_URIS | Comma-separated list of trusted native MCP client callback URIs, such as `myclient://auth/callback`. Extends the built-in trusted callback `cursor://anysphere.cursor-mcp/oauth/callback`. Include the callback path in each entry. See [MCP OAuth: Redirect URLs for static OAuth clients](../mcp_oauth#static-client-redirect-urls). |
| DEFAULT_MOCK_RESPONSE_COMPLETION_TOKEN_COUNT | Default token count for mock response completions. Default is 20
| DEFAULT_MOCK_RESPONSE_PROMPT_TOKEN_COUNT | Default token count for mock response prompts. Default is 10
| DEFAULT_MODEL_CREATED_AT_TIME | Default creation timestamp for models. Default is 1677610602
| DEFAULT_NUM_WORKERS_LITELLM_PROXY | Default number of workers for LiteLLM proxy when `NUM_WORKERS` is not set. Default is 1. **On a single container, VM, or bare-metal host, set NUM_WORKERS to the number of vCPUs available** (e.g. `NUM_WORKERS=8` or `--num_workers 8`); CPU, memory, and the database connection pool are all per worker, so size the host and `database_connection_pool_limit` accordingly. On Kubernetes run one worker per pod and scale with replicas instead, see [Production Best Practices](./prod.md#workers-and-scaling).
| DEFAULT_PROMPT_INJECTION_SIMILARITY_THRESHOLD | Default threshold for prompt injection similarity. Default is 0.7
| DEFAULT_POLLING_INTERVAL | Default polling interval for schedulers in seconds. Default is 0.03
| DEFAULT_REASONING_EFFORT_DISABLE_THINKING_BUDGET | Default reasoning effort disable thinking budget. Default is 0
| DEFAULT_REASONING_EFFORT_HIGH_THINKING_BUDGET | Default high reasoning effort thinking budget. Default is 4096
| DEFAULT_REASONING_EFFORT_LOW_THINKING_BUDGET | Default low reasoning effort thinking budget. Default is 1024
| DEFAULT_REASONING_EFFORT_MAX_THINKING_BUDGET | Default `max` reasoning effort thinking budget for legacy Anthropic models that use `thinking.budget_tokens` (Claude 4.5 series + Haiku). On Claude 4.6/4.7 the `max` tier is routed via adaptive `output_config.effort=max` instead and ignores this constant. Default is 16384
| DEFAULT_REASONING_EFFORT_MEDIUM_THINKING_BUDGET | Default medium reasoning effort thinking budget. Default is 2048
| DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET | Default minimal reasoning effort thinking budget. Default is 512
| DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET_GEMINI_2_5_FLASH | Default minimal reasoning effort thinking budget for Gemini 2.5 Flash. Default is 512
| DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET_GEMINI_2_5_FLASH_LITE | Default minimal reasoning effort thinking budget for Gemini 2.5 Flash Lite. Default is 512
| DEFAULT_REASONING_EFFORT_MINIMAL_THINKING_BUDGET_GEMINI_2_5_PRO | Default minimal reasoning effort thinking budget for Gemini 2.5 Pro. Default is 512
| DEFAULT_REASONING_EFFORT_XHIGH_THINKING_BUDGET | Default `xhigh` reasoning effort thinking budget for legacy Anthropic models that use `thinking.budget_tokens`. Continues the 2&times; progression 1024 &rarr; 2048 &rarr; 4096 &rarr; 8192 from low/medium/high. On Claude 4.6/4.7 the `xhigh` tier is routed via adaptive `output_config.effort=xhigh` instead and ignores this constant. Default is 8192
| DEFAULT_REDIS_MAJOR_VERSION | Default Redis major version to assume when version cannot be determined. Default is 7
| DEFAULT_REDIS_SYNC_INTERVAL | Default Redis synchronization interval in seconds. Default is 1
| DEFAULT_SEMANTIC_GUARD_EMBEDDING_MODEL | Default embedding model for Semantic Guard (route-matching guardrail). Default is "text-embedding-3-small"
| DEFAULT_SEMANTIC_GUARD_SIMILARITY_THRESHOLD | Default similarity threshold for Semantic Guard route matching. Default is 0.75
| DEFAULT_REPLICATE_GPU_PRICE_PER_SECOND | Default price per second for Replicate GPU. Default is 0.001400
| DEFAULT_REPLICATE_POLLING_DELAY_SECONDS | Default delay in seconds for Replicate polling. Default is 1
| DEFAULT_REPLICATE_POLLING_RETRIES | Default number of retries for Replicate polling. Default is 5
| DEFAULT_SQS_BATCH_SIZE | Default batch size for SQS logging. Default is 512
| DEFAULT_SQS_FLUSH_INTERVAL_SECONDS | Default flush interval for SQS logging. Default is 10
| DEFAULT_S3_BATCH_SIZE | Default batch size for S3 logging. Default is 512
| DEFAULT_S3_FLUSH_INTERVAL_SECONDS | Default flush interval for S3 logging. Default is 10
| DEFAULT_S3_MAX_CONCURRENT_UPLOADS | Maximum simultaneous S3 PUT uploads per flush for s3_v2 logging. Default is 16
| DEFAULT_SLACK_ALERTING_THRESHOLD | Default threshold for Slack alerting. Default is 300
| DEFAULT_SOFT_BUDGET | Default soft budget for LiteLLM proxy keys. Default is 50.0
| DEFAULT_TRIM_RATIO | Default ratio of tokens to trim from prompt end. Default is 0.75
| DEFAULT_GOOGLE_VIDEO_DURATION_SECONDS | Default duration for video generation in seconds in google. Default is 8
| DEFER_PYDANTIC_BUILD | Defer building LiteLLM's pydantic model schemas until each model is first used, which speeds up proxy startup and lowers memory. `true`, `1`, or `on` enable it; any other value builds every schema at import time. The OpenAI and Anthropic SDKs read the same variable. Default is true
| DIRECT_URL | Direct URL for service endpoint
| DISABLE_ADMIN_UI | Toggle to disable the admin UI
| LITELLM_HIDE_DEFAULT_CREDENTIALS_HINT | Flag to hide the "Default Credentials" info card on the admin UI login page (`/ui/login` and `/fallback/login`). Useful when UI credentials are managed via `UI_USERNAME` / `UI_PASSWORD` or SSO and the hardcoded hint about `admin` + `MASTER_KEY` becomes misleading or is flagged by security scanners. **Default is false**
| LITELLM_ENABLE_HSTS | Flag to send the `Strict-Transport-Security` response header on proxy and UI responses. Only takes effect for deployments served over HTTPS. **Default is false**
| DISABLE_AIOHTTP_TRANSPORT | Flag to disable aiohttp transport. When this is set to True, litellm will use httpx instead of aiohttp. **Default is False**
| DISABLE_AIOHTTP_TRUST_ENV | Flag to stop LiteLLM from resolving `HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY` for requests on the aiohttp transport. By default these env vars are honored without any extra setting. It also applies to Vertex AI Search vector store searches, which use httpx over HTTP/2 under the default settings ([Further docs](./server_tuning#vertex-ai-search-vector-stores)). Has no effect when traffic runs on the httpx transport (`DISABLE_AIOHTTP_TRANSPORT=True` or `http2` true), which always honors them. **Default is False**
| DISABLE_PRISMA_HEALTH_CHECK_ON_STARTUP | Flag to skip the reachability check the proxy runs at startup. <SinceVersion v="1.112.7" /> The check pings both the Prisma connection and the native (Rust) database pool, and the proxy refuses to boot when either cannot reach the database. `allow_requests_on_db_unavailable: true` keeps the proxy booting through a connection outage, but a failed TLS handshake on the native pool still stops the boot, and only this flag skips it. With the flag set, the connections themselves are unaffected, so a database that one pool cannot reach is discovered on the first request that uses it instead of at startup. See [Startup database check](./prod.md#startup-database-check). **Default is False**
| DISABLE_SCHEMA_UPDATE | Toggle to disable schema updates
| DYNAMIC_RATE_LIMIT_ERROR_THRESHOLD_PER_MINUTE | Threshold for deployment failures per minute before enforcing rate limits in parallel request limiter. Default is 1
| DOCS_DESCRIPTION | Replaces the introduction text on the API reference and Swagger UI pages and `info.description` in `/openapi.json`. Rendered as Markdown. Requires an Enterprise license; ignored without one. See [Customize the API docs page](./configs.md#customize-the-api-docs-page)
| DOCS_FILTERED | Set to `True` to list only the OpenAI-compatible endpoints in `/openapi.json` and on the API reference and Swagger UI pages. Endpoints of optional features that load on first use are still listed unless `LITELLM_DISABLE_LAZY_ROUTES` is also set. Hidden endpoints stay callable. Requires an Enterprise license; ignored without one. See [Customize the API docs page](./configs.md#customize-the-api-docs-page)
| DOCS_TITLE | Replaces `LiteLLM API` as the heading and browser tab title of the API reference and Swagger UI pages and as `info.title` in `/openapi.json`. Requires an Enterprise license; ignored without one. See [Customize the API docs page](./configs.md#customize-the-api-docs-page)
| DOCS_URL | Path to the Scalar API reference. Defaults to `/`.
| EMAIL_LOGO_URL | URL for the logo used in emails
| EMAIL_BUDGET_ALERT_TTL | Time-to-live for email budget alerts in seconds
| EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE | Maximum spend percentage for triggering email budget alerts
| EMAIL_SUPPORT_CONTACT | Support contact email address
| EMAIL_SIGNATURE | Custom HTML footer/signature for all emails. Can include HTML tags for formatting and links.
| EMAIL_SUBJECT_INVITATION | Custom subject template for invitation emails. 
| EMAIL_SUBJECT_KEY_CREATED | Custom subject template for key creation emails. 
| EMAIL_BUDGET_ALERT_MAX_SPEND_ALERT_PERCENTAGE | Percentage of max budget that triggers alerts (as decimal: 0.8 = 80%). Default is 0.8
| EMAIL_BUDGET_ALERT_TTL | Time-to-live for budget alert deduplication in seconds. Default is 86400 (24 hours)
| ENABLE_SSO_DEBUG | Flag to enable the [SSO debug routes](./admin_ui_sso.md#debugging-sso-jwt-fields) (`/sso/debug/login` and `/sso/debug/callback`). These routes return 404 unless this is set. Enable it while debugging an SSO setup and unset it afterwards. **Default is false**
| ENFORCE_PRISMA_MIGRATION_CHECK | Deprecated and ignored. The proxy always exits nonzero when database setup fails at startup (unreachable database, exhausted connection retries, or a failed `prisma migrate deploy`), and the standalone migration entrypoint (`litellm/proxy/prisma_migration.py`, used by the Helm migrations Job and the Docker entrypoint) fails the same way, so a deploy never proceeds against a stale schema. Setting this variable, or passing `--enforce_prisma_migration_check`, changes nothing; remove it from your deployment
| ENKRYPTAI_API_BASE | Base URL for EnkryptAI Guardrails API. **Default is https://api.enkryptai.com**
| ENKRYPTAI_API_KEY | API key for EnkryptAI Guardrails service
| EXPERIMENTAL_OPENAI_BASE_LLM_HTTP_HANDLER | Flag to send `openai` chat completion requests through LiteLLM's shared HTTP handler instead of the OpenAI Python SDK client. **Default is False**
| EXPERIMENTAL_UI_LOGIN | Controls the self-signed admin UI session token. When true, a successful UI login returns an encrypted token carrying the user's role and model access with a fixed 10 minute expiry rather than issuing a database-backed virtual key. Independently of that, the proxy tries to decrypt any incoming token that does not start with `sk-` as one of these session tokens unless this is explicitly set to false. **Default is unset**
| FAROS_API_KEY | API key for sending LLM usage data to Faros AI
| FAROS_API_URL | Base URL for the Faros AI API. Default is https://prod.api.faros.ai
| FAROS_GRAPH | Faros graph that LiteLLM usage data is written to. Default is "default"
| FAROS_ORIGIN | Origin recorded on rows written to Faros by LiteLLM. Default is "litellm"
| FAROS_TOOL_CATEGORY | Tool category recorded on Faros vcs_UserTool rows. Default is "LiteLLM"
| FAROS_USER_SOURCE | Source recorded on Faros vcs_User rows for LiteLLM users. Default is "LiteLLM"
| FIREWORKS_AI_4_B | Size parameter for Fireworks AI 4B model. Default is 4
| FIREWORKS_AI_16_B | Size parameter for Fireworks AI 16B model. Default is 16
| FIREWORKS_AI_56_B_MOE | Size parameter for Fireworks AI 56B MOE model. Default is 56
| FIREWORKS_AI_80_B | Size parameter for Fireworks AI 80B model. Default is 80
| FIREWORKS_AI_176_B_MOE | Size parameter for Fireworks AI 176B MOE model. Default is 176
| FOCUS_PROVIDER | Destination provider for Focus exports (e.g., `s3`). Defaults to `s3`.
| FOCUS_FORMAT | Output format for Focus exports. Defaults to `parquet`.
| FOCUS_FREQUENCY | Frequency for scheduled Focus exports (`hourly`, `daily`, or `interval`). Defaults to `hourly`.
| FOCUS_CRON_OFFSET | Minute offset used when scheduling hourly/daily Focus exports. Defaults to `5` minutes.
| FOCUS_INTERVAL_SECONDS | Interval (in seconds) for Focus exports when `frequency` is `interval`.
| FOCUS_PREFIX | Object key prefix (or folder) used when uploading Focus export files. Defaults to `focus_exports`.
| FOCUS_S3_BUCKET_NAME | S3 bucket to upload Focus export files when using the S3 destination.
| HEX_S3_BUCKET_NAME | <SinceVersion v="1.110.0" /> Required S3 bucket for the Hex spend callback. See [Hex](../observability/hex.md).
| HEX_S3_PATH | <SinceVersion v="1.110.0" /> S3 object prefix for Hex spend exports. Default is `litellm-spend`.
| HEX_S3_REGION_NAME | <SinceVersion v="1.110.0" /> Region for Hex spend exports. Falls back to `AWS_REGION`, then `us-east-1`.
| HEX_S3_ENDPOINT_URL | <SinceVersion v="1.110.0" /> Optional custom S3-compatible endpoint for the Hex callback. Athena requires AWS S3.
| FOCUS_S3_REGION_NAME | AWS region for the Focus export S3 bucket.
| FOCUS_S3_ENDPOINT_URL | Custom endpoint for the Focus export S3 client (optional; useful for S3-compatible storage).
| FOCUS_S3_ACCESS_KEY | AWS access key ID used by the Focus export S3 client.
| FOCUS_S3_SECRET_KEY | AWS secret access key used by the Focus export S3 client.
| FOCUS_S3_SESSION_TOKEN | AWS session token used by the Focus export S3 client (optional).
| MAVVRIK_API_KEY | API key for the Mavvrik FOCUS export integration.
| MAVVRIK_API_ENDPOINT | Tenant API endpoint for the Mavvrik FOCUS export, e.g. `https://api.mavvrik.ai/<tenant_id>`.
| MAVVRIK_CONNECTION_ID | AI cost connection ID for the Mavvrik FOCUS export.
| MAVVRIK_FOCUS_MAX_ROWS | Maximum rows per export window for the Mavvrik FOCUS destination. Default is 500000.
| FOCUS_GCS_BUCKET_NAME | GCS bucket to upload Focus export files when using the GCS destination.
| FOCUS_GCS_PATH_SERVICE_ACCOUNT | Path to a service account JSON key file for the Focus export GCS client. Falls back to Application Default Credentials if unset.
| FUNCTION_DEFINITION_TOKEN_COUNT | Token count for function definitions. Default is 9
| GALILEO_API_KEY | API key for Galileo Cloud (hosted). Used with the v2 spans API when `success_callback` includes `galileo`.
| GALILEO_BASE_URL | Base URL for Galileo platform. For Galileo Cloud, use `https://api.galileo.ai`. For enterprise/self-hosted, replace `console` with `api` in your console URL.
| GALILEO_LOG_STREAM_ID | Log stream ID for Galileo Cloud v2 spans logging (optional).
| GALILEO_PASSWORD | Password for Galileo enterprise Observe authentication
| GALILEO_PROJECT_ID | Project ID for Galileo usage
| GALILEO_USERNAME | Username for Galileo enterprise Observe authentication
| GCE_METADATA_HOST | <SinceVersion v="1.109.0" /> Host, or host:port with no scheme, of the Google Cloud metadata server that `oidc/google/` secret references get ID tokens from. Google's client libraries read it too. Default is `metadata.google.internal`. [Doc on OIDC in a model's api_key](./model_management#using-oidc-as-a-models-api_key)
| GCE_METADATA_TIMEOUT | <SinceVersion v="1.109.0" /> Seconds each read from the Google Cloud metadata server waits when a model's `api_key` is an `oidc/google/` secret reference. Google's client libraries read it too. Default is 3, which is also used when the value is not a positive number. [Doc on OIDC in a model's api_key](./model_management#using-oidc-as-a-models-api_key)
| GOOGLE_SECRET_MANAGER_PROJECT_ID | Project ID for Google Secret Manager
| GRACEFUL_SHUTDOWN_TIMEOUT | Seconds the proxy waits for in-flight requests to drain on shutdown (i.e. on receipt of a SIGTERM, SIGINT (such as one Ctrl-C) or the `/health/drain` preStop hook) before commencing teardown. An MCP tool call that completes within this window will return its result to the client, whilst idle MCP streams will close upon receipt of the signal. **Default is 30**
| GCS_BATCH_BUCKET_NAME | GCS bucket used by Vertex AI files and batches. Takes precedence over GCS_BUCKET_NAME so batch data can live apart from the logging bucket
| GCS_BUCKET_NAME | Name of the Google Cloud Storage bucket
| GCS_MOCK | Enable mock mode for GCS integration testing. When set to true, intercepts GCS API calls and returns mock responses without making actual network calls. Default is false
| GCS_MOCK_LATENCY_MS | Mock latency in milliseconds for GCS API calls when mock mode is enabled. Simulates network round-trip time. Default is 150ms
| GCS_PATH_SERVICE_ACCOUNT | Path to the Google Cloud service account JSON file
| GCS_FLUSH_INTERVAL | Flush interval for GCS logging (in seconds). Specify how often you want a log to be sent to GCS. **Default is 20 seconds**
| GCS_BATCH_SIZE | Batch size for GCS logging. Specify after how many logs you want to flush to GCS. If `BATCH_SIZE` is set to 10, logs are flushed every 10 logs. **Default is 2048**
| GCS_USE_BATCHED_LOGGING | Enable batched logging for GCS. When enabled (default), multiple log payloads are combined into single GCS object uploads (NDJSON format), dramatically reducing API calls. When disabled, sends each log individually as separate GCS objects (legacy behavior). **Default is true**
| GCS_PUBSUB_TOPIC_ID | PubSub Topic ID to send LiteLLM SpendLogs to.
| GCS_PUBSUB_PROJECT_ID | PubSub Project ID to send LiteLLM SpendLogs to.
| GENERIC_AUTHORIZATION_ENDPOINT | Authorization endpoint for generic OAuth providers
| GENERIC_CLIENT_ID | Client ID for generic OAuth providers
| GENERIC_CLIENT_SECRET | Client secret for generic OAuth providers
| GENERIC_CLIENT_STATE | Optional state parameter for generic client authentication. Leave unset to generate a random state for each UI login. CLI start/poll logins supply their own state and ignore this setting. A fixed value breaks concurrent logins when PKCE is enabled, including browser sign-in for `login --pkce`.
| GENERIC_CLIENT_USE_PKCE | Enable PKCE (Proof Key for Code Exchange) for generic OAuth providers. Set to "true" when your OAuth provider requires PKCE. **Default is false**
| GENERIC_SSO_HEADERS | Comma-separated list of additional headers to add to the request - e.g. Authorization=Bearer `<token>`, Content-Type=application/json, etc.
| GENERIC_INCLUDE_CLIENT_ID | Include client ID in requests for OAuth
| GENERIC_INCLUDE_TOKEN_CLAIMS | When true, also source generic OIDC SSO user claims from the ID token and access token when UserInfo is incomplete. UserInfo claims take precedence
| GENERIC_SCOPE | Scope settings for generic OAuth providers
| GENERIC_TOKEN_ENDPOINT | Token endpoint for generic OAuth providers
| GENERIC_USER_DISPLAY_NAME_ATTRIBUTE | Attribute for user's display name in generic auth
| GENERIC_USER_EMAIL_ATTRIBUTE | Attribute for user's email in generic auth
| GENERIC_USER_EXTRA_ATTRIBUTES | Comma-separated list of additional fields to extract from generic SSO provider response (e.g., "department,employee_id,groups"). Accessible via `CustomOpenID.extra_fields` in custom SSO handlers. Supports dot notation for nested fields
| GENERIC_USER_FIRST_NAME_ATTRIBUTE | Attribute for user's first name in generic auth
| GENERIC_USER_ID_ATTRIBUTE | Attribute for user ID in generic auth. Use a claim that is unique and immutable per account, such as `sub`; defaults to `preferred_username`
| GENERIC_USER_LAST_NAME_ATTRIBUTE | Attribute for user's last name in generic auth
| GENERIC_USER_PROVIDER_ATTRIBUTE | Attribute specifying the user's provider
| GENERIC_USER_ROLE_ATTRIBUTE | Attribute specifying the user's role
| GENERIC_USERINFO_ENDPOINT | Endpoint to fetch user information in generic OAuth
| GENERIC_LOGGER_ENDPOINT | Endpoint URL for the Generic Logger callback to send logs to
| GENERIC_LOGGER_HEADERS | JSON string of headers to include in Generic Logger callback requests
| GENERIC_ROLE_MAPPINGS_DEFAULT_ROLE | Default LiteLLM role to assign when no role mapping matches in generic SSO. Used with GENERIC_ROLE_MAPPINGS_ROLES
| GENERIC_ROLE_MAPPINGS_GROUP_CLAIM | The claim/attribute name in the SSO token that contains the user's groups. Used for role mapping
| GENERIC_ROLE_MAPPINGS_ROLES | Python dict string mapping LiteLLM roles to SSO group names. Example: `{"proxy_admin": ["admin-group"], "internal_user": ["users"]}`
| GEMINI_API_BASE | Base URL for Gemini API. Default is https://generativelanguage.googleapis.com
| GALILEO_API_KEY | API key for Galileo Cloud (hosted). Used with the v2 spans API when `success_callback` includes `galileo`.
| GALILEO_BASE_URL | Base URL for Galileo platform. For Galileo Cloud, use `https://api.galileo.ai`. For enterprise/self-hosted, replace `console` with `api` in your console URL.
| GALILEO_LOG_STREAM_ID | Log stream ID for Galileo Cloud v2 spans logging (optional).
| GALILEO_PASSWORD | Password for Galileo enterprise Observe authentication
| GALILEO_PROJECT_ID | Project ID for Galileo usage
| GALILEO_USERNAME | Username for Galileo enterprise Observe authentication
| GITHUB_COPILOT_TOKEN_DIR | Directory to store GitHub Copilot token for `github_copilot` llm provider
| GITHUB_COPILOT_API_KEY_FILE | File to store GitHub Copilot API key for `github_copilot` llm provider
| GITHUB_COPILOT_ACCESS_TOKEN_FILE | File to store GitHub Copilot access token for `github_copilot` llm provider
| GITHUB_COPILOT_API_BASE | Fallback base URL for the shared GitHub Copilot sign-in (used when the Copilot user lookup returns no usable API host). The default is https://api.githubcopilot.com, or https://copilot-api.my-company.ghe.com when the shared sign-in is on a GitHub Enterprise Cloud tenant
| GITHUB_COPILOT_DEVICE_CODE_URL | URL for GitHub Copilot device code authentication. For GitHub Enterprise subscriptions with custom host, it is similar to https://my-company.ghe.com/login/device/code. Default is https://github.com/login/device/code
| GITHUB_COPILOT_ACCESS_TOKEN_URL | URL for GitHub Copilot access token retrieval. For GitHub Enterprise subscriptions with custom host, it is similar to https://my-company.ghe.com/login/oauth/access_token. Default is https://github.com/login/oauth/access_token
| GITHUB_COPILOT_API_KEY_URL | Legacy.  LiteLLM no longer calls that URL.  If GITHUB_COPILOT_ACCESS_TOKEN_URL is unset or names neither github.com nor a GHE.com host then a URL on api.my-company.ghe.com will point the shared sign-in's Copilot user lookup at that GitHub Enterprise Cloud tenant.
| GITHUB_COPILOT_CLIENT_ID | Client ID for GitHub Copilot device flow authentication. This is used by the `github_copilot` provider for device code authentication. Default is "Iv1.b507a08c87ecfe98"
| GITHUB_COPILOT_API_VERSION | <SinceVersion v="1.116.0" /> `x-github-api-version` header on GitHub Copilot requests. Default is 2025-04-01. Set to an empty string to leave the header out. Anthropic Messages always sends 2026-06-01
| GITHUB_COPILOT_EDITOR_PLUGIN_VERSION | <SinceVersion v="1.116.0" /> `editor-plugin-version` header on GitHub Copilot requests. Default is copilot-chat/0.26.7. Set to an empty string to leave the header out
| GITHUB_COPILOT_EDITOR_VERSION | <SinceVersion v="1.116.0" /> `editor-version` header on GitHub Copilot requests. Default is vscode/1.95.0. Set to an empty string to leave the header out
| GITHUB_COPILOT_INTEGRATION_ID | <SinceVersion v="1.116.0" /> `copilot-integration-id` header on GitHub Copilot requests. Default is vscode-chat, or copilot-developer-cli when GITHUB_COPILOT_CLIENT_ID names your own GitHub App. Set to an empty string to leave the header out. GitHub App deployments always send copilot-developer-cli
| GITHUB_COPILOT_OPENAI_INTENT | <SinceVersion v="1.116.0" /> `openai-intent` header on GitHub Copilot requests. Default is conversation-panel. Set to an empty string to leave the header out. Anthropic Messages always sends messages-proxy
| GITHUB_COPILOT_USER_AGENT | <SinceVersion v="1.116.0" /> `user-agent` header on GitHub Copilot requests. Default is GitHubCopilotChat/0.26.7. Set to an empty string to send the HTTP client's own User-Agent instead
| GITHUB_COPILOT_USER_AGENT_LIBRARY_VERSION | <SinceVersion v="1.116.0" /> `x-vscode-user-agent-library-version` header on GitHub Copilot requests. Default is electron-fetch. Set to an empty string to leave the header out
| GREENSCALE_API_KEY | API key for Greenscale service
| GREENSCALE_ENDPOINT | Endpoint URL for Greenscale service
| GRAYSWAN_API_BASE | Base URL for GraySwan API. Default is https://api.grayswan.ai
| GRAYSWAN_API_KEY | API key for GraySwan Cygnal service
| GRAYSWAN_REASONING_MODE | Reasoning mode for GraySwan guardrail
| GRAYSWAN_VIOLATION_THRESHOLD | Violation threshold for GraySwan guardrail
| GOOGLE_APPLICATION_CREDENTIALS | Path to Google Cloud credentials JSON file
| GOOGLE_CLIENT_ID | Client ID for Google OAuth
| GOOGLE_CLIENT_SECRET | Client secret for Google OAuth
| GOOGLE_KMS_RESOURCE_NAME | Name of the resource in Google KMS
| GUARDRAILS_AI_API_BASE | Base URL for Guardrails AI API
| GUARDRAIL_SCANNED_MESSAGES_CACHE_TTL_SECONDS | TTL in seconds for the per-session cache that remembers which message segments a guardrail already scanned when `only_scan_new_messages` is enabled. Default is 86400 (24 hours)
| HEALTH_CHECK_TIMEOUT_SECONDS | Timeout in seconds for health checks. Default is 60
| HEROKU_API_BASE | Base URL for Heroku API
| HEROKU_API_KEY | API key for Heroku services
| HF_API_BASE | Base URL for Hugging Face API
| HCP_VAULT_ADDR | Address for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_APPROLE_MOUNT_PATH | Mount path for AppRole authentication in [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md). Default is "approle"
| HCP_VAULT_APPROLE_ROLE_ID | Role ID for AppRole authentication in [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_APPROLE_SECRET_ID | Secret ID for AppRole authentication in [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_CLIENT_CERT | Path to client certificate for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_CLIENT_KEY | Path to client key for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_DATA_KEY | <SinceVersion v="1.116.0" /> Field that holds the value inside each secret, for reads and writes in [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md). Defaults to `key`
| HCP_VAULT_LOGIN_NAMESPACE | Namespace sent as the `X-Vault-Namespace` header on AppRole and TLS cert login for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md). Falls back to HCP_VAULT_NAMESPACE
| HCP_VAULT_MOUNT_NAME | Mount name for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_NAMESPACE | Namespace for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_PATH_PREFIX | Path prefix for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_SECRET_NAMESPACE | Namespace used in the URL path for secret reads and writes in [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md). Falls back to HCP_VAULT_NAMESPACE
| HCP_VAULT_TOKEN | Token for [Hashicorp Vault Secret Manager](../secret_managers/hashicorp_vault.md)
| HCP_VAULT_CERT_ROLE | Role for [Hashicorp Vault Secret Manager Auth](../secret_managers/hashicorp_vault.md)
| HELICONE_API_KEY | API key for Helicone service
| HELICONE_API_BASE | Base URL for Helicone service, defaults to `https://api.helicone.ai`
| HELICONE_MOCK | Enable mock mode for Helicone integration testing. When set to true, intercepts Helicone API calls and returns mock responses without making actual network calls. Default is false
| HELICONE_MOCK_LATENCY_MS | Mock latency in milliseconds for Helicone API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| HOSTNAME | Hostname for the server, this will be [emitted to `datadog` logs](https://docs.litellm.ai/docs/proxy/logging#datadog)
| HOURS_IN_A_DAY | Hours in a day for calculation purposes. Default is 24
| HIDDENLAYER_API_BASE | Base URL for HiddenLayer API. Defaults to `https://api.hiddenlayer.ai`
| HIDDENLAYER_AUTH_URL | Authentication URL for HiddenLayer. Defaults to `https://auth.hiddenlayer.ai`
| HIDDENLAYER_CLIENT_ID | Client ID for HiddenLayer SaaS authentication
| HIDDENLAYER_CLIENT_SECRET | Client secret for HiddenLayer SaaS authentication
| HUGGINGFACE_API_BASE | Base URL for Hugging Face API
| HUGGINGFACE_API_KEY | API key for Hugging Face API
| HUGGINGFACE_TOKENIZER_LOAD_RETRY_SECONDS | <SinceVersion v="1.109.0" /> Seconds a failed load of a built-in Hugging Face tokenizer (e.g. a Llama tokenizer download) is remembered prior to token counting attempting it again. Counts use tiktoken until then. Between 1 and 86400. Any value outside that range falls back to the default. The default is 60.
| HUMANLOOP_PROMPT_CACHE_TTL_SECONDS | Time-to-live in seconds for cached prompts in Humanloop. Default is 60
| IAM_TOKEN_DB_AUTH | Set to `True` to authenticate PostgreSQL on Amazon RDS or Amazon Aurora with a short-lived IAM token. LiteLLM generates and refreshes the token with boto3. This option does not support Google Cloud SQL; use the Cloud SQL Auth Proxy with `--auto-iam-authn` instead. Cannot be combined with `AZURE_POSTGRESQL_AUTH`. Requires `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, and `DATABASE_NAME`. For ECS task-role setup and restart behavior, see [`--iam_token_db_auth`](./cli#--iam_token_db_auth). |
| IBM_GUARDRAILS_API_BASE | Base URL for IBM Guardrails API
| IBM_GUARDRAILS_AUTH_TOKEN | Authorization bearer token for IBM Guardrails API
| INITIAL_RETRY_DELAY | Initial delay in seconds for retrying requests. Default is 0.5
| JITTER | Jitter factor for retry delay calculations. Default is 0.75
| JSON_LOGS | Enable JSON formatted logging
| JWT_AUDIENCE | Expected audience for JWT tokens
| JWT_ISSUER | Expected issuer (`iss` claim) for JWT tokens. When set, PyJWT verifies the `iss` claim and rejects tokens from other issuers
| JWT_PUBLIC_KEY_URL | URL to fetch public key for JWT verification
| LAGO_API_BASE | Base URL for Lago API
| LAGO_API_CHARGE_BY | Parameter to determine charge basis in Lago
| LAGO_API_EVENT_CODE | Event code for Lago API events
| LAGO_API_KEY | API key for accessing Lago services
| LANGFUSE_BASE_URL | Base URL for Langfuse service. Read as a fallback when `LANGFUSE_HOST` is unset; a per-key/per-team `langfuse_host` always wins over both |
| LANGFUSE_DEBUG | Toggle debug mode for Langfuse. Only `true` or `1` enable it; any other value is off
| LANGFUSE_FLUSH_AT | Number of spans the Langfuse callback batches per OTLP export request; defaults to `512`. Values that are not a whole number between `1` and `100000` log a warning and use the default
| LANGFUSE_FLUSH_INTERVAL | Seconds the Langfuse callback waits between OTLP export batches; defaults to `1`. Values that are not a whole number above `0` log a warning and use the default
| LANGFUSE_MEDIA_QUEUE_MAX_BYTES | Memory budget, in bytes, for base64 media the `langfuse` callback holds while it waits to upload it to Langfuse media storage, for each set of Langfuse credentials in each worker; defaults to `104857600` (100 MB). Media that does not fit is skipped with a warning and its trace keeps a reference with no file. Values below `1` are treated as `1`
| LANGFUSE_PROMPT_CACHE_DEFAULT_TTL_SECONDS | How long the Langfuse callback caches a fetched prompt before refreshing it on the next request; defaults to `60`. A refresh that fails keeps serving the cached prompt. Must be a whole number of seconds: the Langfuse SDK reads it as an integer when it is imported, so any other value (for example `abc` or `2.5`) fails the callback with an error naming this variable; a negative value logs a warning and uses the default
| LANGFUSE_TRACING_ENVIRONMENT | Environment for Langfuse tracing. On OTel v2, keys and teams without their own `langfuse_environment` use it too
| LANGFUSE_HOST | Host URL for Langfuse service. Takes precedence over `LANGFUSE_BASE_URL` |
| LANGFUSE_MOCK | Enable mock mode for Langfuse integration testing. When set to true, intercepts Langfuse API calls and returns mock responses without making actual network calls. Default is false
| LANGFUSE_MOCK_LATENCY_MS | Mock latency in milliseconds for Langfuse API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| LANGFUSE_PUBLIC_KEY | Public key for Langfuse authentication
| LANGFUSE_MAX_RETRIES | How many times the Langfuse callback retries an OTLP export request that times out, fails to connect or gets a retryable status before the batch is dropped; defaults to `3`, with waits of 1, 2 and 4 seconds between attempts that keep doubling up to 64 seconds. Values that are not a whole number log a warning and use the default, and values above `1000` log a warning and use `1000`
| LANGFUSE_RELEASE | Release recorded on every Langfuse trace. When unset, the callback falls back to the first of `RENDER_GIT_COMMIT`, `CI_COMMIT_SHA`, `CIRCLE_SHA1`, `SOURCE_VERSION`, `TRAVIS_COMMIT`, `GIT_COMMIT`, `GITHUB_SHA`, `BITBUCKET_COMMIT`, `BUILD_SOURCEVERSION` and `DRONE_COMMIT_SHA` that is set, the same list the Langfuse SDK reads. OTel v2 doesn't read it; send `metadata.trace_release` instead
| LANGFUSE_SECRET_KEY | Secret key for Langfuse authentication
| LANGFUSE_TIMEOUT | Timeout in seconds for each OTLP export request and each REST request (prompts, credential check, project lookup) the Langfuse callback sends; defaults to `20` and accepts decimals such as `2.5`. An export request that times out or fails to connect is retried `LANGFUSE_MAX_RETRIES` times before the batch is dropped
| LANGFUSE_OTEL_TRACES_EXPORT_PATH | Optional OTLP HTTP path for Langfuse trace export; defaults to `/api/public/otel/v1/traces`
| LANGFUSE_SAMPLE_RATE | Fraction of traces to export through the Langfuse callback, from `0.0` to `1.0`; defaults to `1.0`. Values outside that range or not numeric log a warning and export every trace
| LANGSMITH_API_KEY | API key for Langsmith platform
| LANGSMITH_BASE_URL | Base URL for Langsmith service
| LANGSMITH_BATCH_SIZE | Batch size for operations in Langsmith
| LANGSMITH_DEFAULT_RUN_NAME | Default name for Langsmith run
| LANGSMITH_PROJECT | Project name for Langsmith integration
| LANGSMITH_SAMPLING_RATE | Sampling rate for Langsmith logging
| LANGSMITH_TENANT_ID | Tenant ID for Langsmith multi-tenant deployments
| LANGSMITH_MOCK | Enable mock mode for Langsmith integration testing. When set to true, intercepts Langsmith API calls and returns mock responses without making actual network calls. Default is false
| LANGSMITH_MOCK_LATENCY_MS | Mock latency in milliseconds for Langsmith API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| LANGTRACE_API_HOST | Base URL of a self-hosted Langtrace server for the `langtrace` callback, e.g. `https://langtrace.example.com`; the callback posts to `<host>/api/trace`. Default is `https://app.langtrace.ai`
| LANGTRACE_API_KEY | API key for Langtrace service, sent as the `x-api-key` header by the `langtrace` callback
| LASSO_API_BASE | Base URL for Lasso API
| LASSO_API_KEY | API key for Lasso service
| LASSO_USER_ID | User ID for Lasso service
| LASSO_CONVERSATION_ID | Conversation ID for Lasso service
| LENGTH_OF_LITELLM_GENERATED_KEY | Length of keys generated by LiteLLM. Default is 16
| LEGACY_MULTI_INSTANCE_RATE_LIMITING | Flag to enable legacy multi-instance rate limiting. **Default is False**
| LITERAL_API_KEY | API key for Literal integration
| LITERAL_API_URL | API URL for Literal service
| LITERAL_BATCH_SIZE | Batch size for Literal operations
| LITELLM_ACCOUNTING_DELIVERY_DRAIN_TIMEOUT_SECONDS | <SinceVersion v="1.112.6" /> Maximum time in seconds that one SpendLogs accounting delivery flush keeps starting batches, capped at half of `DEFAULT_CRON_JOB_LOCK_TTL_SECONDS` (30 seconds at the default 60-second TTL). The last 5 seconds before this deadline are reserved for retry batches so fresh deliveries do not starve retries. Failed batches retry whole (4 seconds, then 8 seconds) and park all rows in the batch after 3 failures of any recordable error (row-lock waits defer the contended team for about 10 seconds without charging an attempt). Default is `30`
| LITELLM_ACCOUNTING_DELIVERY_ENABLED | <SinceVersion v="1.112.6" /> Set to `false` (case-insensitive) to opt a deployment out of draining `LiteLLM_SpendLogDelivery` rows into key, team, user, and daily spend totals while continuing to write spend logs and delivery rows. Use this in multi-region deployments to keep pods far from the database from taking the single-pod drain lock. Do not set it to `false` on every deployment, or spend totals stop updating and pending rows accumulate. Any value other than `false` keeps draining enabled. Default is `true`
| LITELLM_ACCOUNTING_DELIVERY_TRANSACTION_TIMEOUT_SECONDS | <SinceVersion v="1.112.6" /> Maximum duration in seconds for a single SpendLogs accounting delivery database transaction. Spend-applying transactions are also capped at `DEFAULT_CRON_JOB_LOCK_TTL_SECONDS - 15` seconds (45 seconds at the default 60-second TTL) and enforced with PostgreSQL `statement_timeout`. Must be a positive number. Default is `60`
| LITELLM_ANTHROPIC_BETA_HEADERS_URL | Custom URL for fetching Anthropic beta headers configuration. Default is the GitHub main branch URL
| LITELLM_ANTHROPIC_DISABLE_URL_SUFFIX | Disable automatic URL suffix appending for Anthropic API base URLs. When set to `true`, prevents LiteLLM from automatically adding `/v1/messages` or `/v1/complete` to custom Anthropic API endpoints
| LITELLM_ANTHROPIC_PROMPT_CACHING_TTL | Cache lifetime for the breakpoints injected by `LITELLM_ENABLE_ANTHROPIC_PROMPT_CACHING`, either `5m` or `1h`. Defaults to Anthropic's 5 minute ephemeral cache. `1h` suits long agentic sessions but doubles the cache write premium. Any other value falls back to the default. Can also be set via `litellm_settings.anthropic_prompt_caching_ttl`
| LITELLM_ENABLE_ANTHROPIC_PROMPT_CACHING | When set to `true`, automatically injects Anthropic `cache_control` breakpoints on the system prompt and the trailing turn for Anthropic and Bedrock Claude models, so clients such as Claude Code that never set `cache_control` themselves still get prompt caching. Default is `false`. Requests that already carry their own `cache_control` are left untouched. Note that the provider caches a prefix against the upstream credentials that sent it rather than per end user, so enabling this makes every caller's prompts cacheable on that shared account; leave it off if callers sharing a set of credentials must not learn whether another caller recently sent a given prompt. Can also be set via `litellm_settings.enable_anthropic_prompt_caching`
| LITELLM_ASSETS_PATH | Path to directory for UI assets and logos. Used when running with read-only filesystem (e.g., Kubernetes). Default is `/var/lib/litellm/assets` in Docker.
| LITELLM_AUTOROUTER_PRESETS_URL | Custom URL for fetching the auto-router preset catalog. Default is the GitHub main branch URL
| LITELLM_BILLING_METRICS_ENDPOINT | Collector URL for [enterprise billable-request metering](billing_metrics). Requires an enterprise license; unset disables metering
| LITELLM_BILLING_METRICS_CLIENT_ID | OAuth client ID for billable-request metering {/* keep-version-note */}
| LITELLM_BILLING_METRICS_CLIENT_SECRET | OAuth client secret for billable-request metering. Supply it through your secret manager {/* keep-version-note */}
| LITELLM_BILLING_METRICS_TOKEN_URL | HTTPS OAuth client-credentials token endpoint for billable-request metering {/* keep-version-note */}
| LITELLM_BILLING_METRICS_EXPORT_INTERVAL_MS | Push cadence for billable-request metering in milliseconds. Default is 60000
| LITELLM_BLOG_POSTS_URL | Custom URL for fetching LiteLLM blog posts JSON. Default is the GitHub main branch URL
| LITELLM_CLI_DISABLE_KEYRING | Set on the machine running the `lite` CLI to `1`, `true`, `yes`, or `on` to keep the CLI away from the OS keychain, so the credential from `lite login` stays in `~/.litellm/token.json` (`0600`) instead. Unset by default, which stores the credential in the keychain whenever one is reachable
| LITELLM_CLI_JWT_EXPIRATION_HOURS | Expiration time in hours for CLI session tokens. Default is 24 hours
| LITELLM_ENABLE_CLI_LOCAL_PROXY | <SinceVersion v="1.115.0" /> On gateways that support `lite local-proxy`, set to `true` in order to allow the command to sign in with PKCE and renew its inference-only gateway credential. Disabled by default. Requires [CLI browser sign-in with PKCE](./cli_sso.md#browser-sign-in-with-pkce) |
| LITELLM_PROXY_API_OAUTH_REDIRECT_URIS | Comma-separated exact HTTPS callbacks trusted for hosted `proxy:read` grants, which permit model listings and aggregate usage reports. Empty by default. Does not permit admin operations or model calls. See [hosted app sign-in](./cli_sso.md#hosted-app-sign-in)
| LITELLM_PROXY_API_OAUTH_ADMIN_REDIRECT_URIS | Comma-separated exact HTTPS callbacks trusted to request hosted `proxy:admin` grants. Requires explicit consent from a current `proxy_admin`; the gateway rechecks the role and existing policies on use. Empty by default. Listed apps can also request `proxy:read`. See [hosted app sign-in](./cli_sso.md#hosted-app-sign-in)
| LITELLM_CLI_SSO_CLAIM_MAP | Alias for `CLI_SSO_CLAIM_MAP` — allowlisted OIDC claims for CLI SSO attribution metadata
| LITELLM_CONFIG_BUCKET_RELOAD | <SinceVersion v="1.117.0" /> Set to `false` to load a config read from a bucket with `LITELLM_CONFIG_BUCKET_NAME` only at startup. Default `true`, which [reloads the bucket file](./configs#bucket-config-changes-reload-without-a-restart) on every `PROXY_CONFIG_RELOAD_INTERVAL_SECONDS` interval
| LITELLM_CORS_ALLOW_CREDENTIALS | Set to `true` to explicitly allow credentials in CORS responses. When not set, credentials are disabled automatically if `LITELLM_CORS_ORIGINS` is `*` (wildcard) to prevent the browser security misconfiguration of reflecting any origin with credentials
| LITELLM_CORS_ORIGINS | Comma-separated list of allowed CORS origins (e.g. `https://app.example.com,https://admin.example.com`). Defaults to `*` (all origins) when not set
| LITELLM_DANGEROUSLY_PERMIT_WEAK_OR_UNSET_MASTER_KEY | For local development only: set to `true` to let the proxy start when the master key is not set, is empty, or has a known unsafe value. Same as `general_settings.dangerously_permit_weak_or_unset_master_key`. **Default is false**. [Proxy refuses to start with a known unsafe master key](./master_key_rotations.md#proxy-refuses-to-start)
| LITELLM_DD_AGENT_HOST | Hostname or IP of DataDog agent for LiteLLM-specific logging. When set, logs are sent to agent instead of direct API
| LITELLM_DEPLOYMENT_ENVIRONMENT | Environment name for the deployment (e.g., "production", "staging"). Used as a fallback when OTEL_ENVIRONMENT_NAME is not set. Sets the `environment` tag in telemetry data
| LITELLM_DETAILED_TIMING | When true, adds detailed per-phase timing headers to responses (`x-litellm-timing-{pre-processing,llm-api,post-processing,message-copy}-ms`). Default is false. See [latency overhead docs](../troubleshoot/latency_overhead.md)
| LITELLM_DD_AGENT_PORT | Port of DataDog agent for LiteLLM-specific log intake. Default is 10518
| LITELLM_DD_LLM_OBS_PORT | Port for Datadog LLM Observability agent. Default is 8126
| LITELLM_DEFAULT_EMBEDDING_ENCODING_FORMAT | Default `encoding_format` for OpenAI-compatible embedding calls when it is not set on the request or in model `litellm_params` (e.g. `float`, `base64`). Fallback is `float`. See [Embeddings](./embedding.md#embedding-encoding-format).
| LITELLM_DEV_ENV_HOT_RELOAD | Internal flag the proxy sets on itself when started with `--reload`, signalling reloaded workers to re-read `.env` with `override=True` so edits to existing keys take effect on reload. Not meant to be set by users
| LITELLM_DONT_SHOW_FEEDBACK_BOX | Flag to hide feedback box in LiteLLM UI
| LITELLM_DROP_PARAMS | Set to `true` to drop request params the target provider does not support on every request instead of raising, same as `litellm_settings.drop_params: true`. It is a flag, not a list of params. Accepts true/false, 1/0, yes/no, on/off, t/f and y/n in any letter case. An empty value counts as `false`, and any other value that does not read as true or false, such as a param name, logs a warning and counts as `true`. Before v1.102.0, any non-empty value turned it on, `false` included. Only read from the proxy's process environment, not from `environment_variables` in config.yaml, and `litellm_settings.drop_params` in config.yaml wins when both are set. To drop specific params, use [`additional_drop_params`](../completion/drop_params#specify-params-to-drop) on the model instead, and with this flag unset any other unsupported param returns a 400 again. Requests from Claude Code and Codex, found by their user agent, drop unsupported params by default whatever this flag says, unless the request sets `drop_params` itself. `litellm_settings.drop_params: false` also turns that default off. On v1.103.0 to v1.108.x a bug makes Claude Code and Codex requests ignore that setting, and v1.109.0 fixes it. Default is `false`.
| LITELLM_MODIFY_PARAMS | Set to `true` to let LiteLLM change a request so the provider accepts it, same as `litellm_settings.modify_params: true`. This changes params as well as messages, such as adding a result for a tool call that has none (see [Message Sanitization](../completion/message_sanitization)), lowering `max_tokens` to fit the model's limit, dropping `thinking` on Claude models when the earlier assistant tool calls carry no thinking blocks, and leaving out the system prompt and tools on Gemini requests that use `cached_content`, which Gemini would otherwise reject with a 400. It is a flag, not a list of params. Any non-empty value turns it on, `false`, `0` and `no` included, so leave it unset to keep it off. Only read from the proxy's process environment, not from `environment_variables` in config.yaml. Default is off.
| LITELLM_EMAIL | Email associated with LiteLLM account
| LITELLM_EMAIL_FALLBACK_LINKS_ANY_USER | <SinceVersion v="1.111.0" /> Set to `true` to keep the earlier email fallback for JWT and UI SSO sign-in. When a sign-in matches no user by id, LiteLLM looks the user up by email. **By default** that lookup skips a user already linked to a different sign-in id, skips the match when the identity provider sends `email_verified: false`, and does not fill a user's empty email with an email another user already has. With `true`, the lookup links any user with that email, as before. **Default is false**
| LITELLM_ENABLE_EXPERIMENTAL_PROMPT_CACHE_ALERTS | <SinceVersion v="1.114.2" /> Set to `true` to enable prompt cache alerts (`general_settings.prompt_cache_alerts`), the Prompt Caching tab and analytics on the Usage page, and the low cache hit banner on Overview. Read from the process environment or a hosted secret manager (polled at most once a minute); cannot be toggled from the Admin UI. **Default is false**
| LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION | <SinceVersion v="1.114.2" /> Set to `true` to enable [Provider Cost Reconciliation](./spend_capture_rate.md), including `GET /spend/capture_rate`, the scheduled `spend_capture_rate_check` job, its Prometheus gauge, and the Usage page tab. Read from the process environment or a hosted secret manager (polled at most once a minute); cannot be toggled from the Admin UI. **Default is false**
| LITELLM_EVENT_LOOP | <SinceVersion v="1.109.0" /> Event loop the proxy runs on with the default Uvicorn server. `uvloop` is the default on Linux and macOS. Set to `asyncio` to run on the standard library asyncio loop instead, for example to rule out uvloop as the cause of worker crashes. Any other value keeps uvloop, and Windows always uses Uvicorn's own default. `--run_hypercorn` always runs on asyncio, while `--run_gunicorn` and `--run_granian` pick their own loop and ignore this variable. Not available on v1.108.x. [Docs](./server_tuning#event-loop)
| LITELLM_FAVICON_URL | Custom URL for the LiteLLM UI favicon. When set, overrides the default favicon
| LITELLM_GATEWAY_URL | <SinceVersion v="1.115.0" /> Base URL the Admin UI shows as the Gateway URL after you create a key, and uses for every endpoint in the agent instructions in that dialog (first in `v1.115.0-rc.1`). Set it when users send requests to a different host than the one that serves the Admin UI, such as a dedicated admin hostname. It takes one URL. When unset, the dialog shows the address the Admin UI uses to reach the proxy
| LITELLM_GEMINI_DEFAULT_MAX_OUTPUT_TOKENS | <SinceVersion v="1.108.0" /> Output token budget for a Gemini chat completion, text completion or Responses API request, through the proxy or the Python SDK, on Google AI Studio or Vertex AI (Gemini Enterprise Agent Platform), that sends no output limit. On a model that returns a continuation token, such as Gemini 4 Argon, [long outputs](/blog/gemini-4-argon#long-outputs) keep going past Google's per-request cap until it is spent, and on other models it is a plain output limit. Capped at the model's `max_output_tokens` in the cost map, or at the deployment's own `model_info.max_output_tokens` when that is lower. Not applied to a model missing from the cost map or listed there as anything besides a chat model, such as an image model, to a chat model whose cost map entry leaves text out of `supported_output_modalities`, such as a Lyria music model, to a request whose `modalities` asks for anything besides text, to a request whose `extra_body` field holds a snake_case `generation_config`, to a request that resumes with a `continuation_token`, to `/v1/messages`, which requires `max_tokens`, to the native `:generateContent` route on a `gemini/` or `vertex_ai/` model or to Vertex AI batch jobs. Any output limit the request already carries wins, such as its own `max_tokens`, `max_completion_tokens` or `max_output_tokens`, or a deployment's `litellm_params.max_tokens`. Zero, a negative number or a value that is not an integer counts as unset. A value below the model's own per-request limit cuts shorter answers off sooner, and thinking tokens count against it. A large value makes a non-streamed request run as long as the answer, which can pass the client's timeout. It bounds output tokens, not cost, since each continuation request sends the prompt again. Default is unset
| LITELLM_GLOBAL_MAX_PARALLEL_REQUEST_RETRIES | Maximum retries for parallel requests in LiteLLM
| LITELLM_GLOBAL_MAX_PARALLEL_REQUEST_RETRY_TIMEOUT | Timeout for retries of parallel requests in LiteLLM
| LITELLM_HTTP2 | Env var form of `litellm_settings.http2`. `True` makes LiteLLM negotiate HTTP/2 with LLM providers over TLS. `False` (or `0`, `no`, `off`) keeps LiteLLM's HTTP client on HTTP/1.1 for every provider, async Vertex AI Search vector store searches included, which use HTTP/2 when this is unset <SinceVersion v="1.109.0" />. Any other value, `1` included, counts as unset. A true value here or in `litellm_settings.http2` wins over a false one in the other. [Further docs](./server_tuning#outbound-http2-to-providers). **Default is unset**
| LITELLM_DISABLE_ACCESS_LOG_PATHS | Comma-separated list of URL paths to exclude from uvicorn access logs (e.g., `/health,/metrics`). Useful for suppressing noisy health-check log entries. |
| LITELLM_DISABLE_CODEX_OPENAI_CATALOG | <SinceVersion v="1.115.0" /> Set to `true` to stop the gateway asking OpenAI's Codex catalog at `chatgpt.com` with an OpenAI deployment key when Codex lists the models (so each model retains the Codex release's own entry). Default is `false`. See [Codex CLI](./client_setup/codex_cli) and [Outbound requests and offline mode](./outbound_requests).
| LITELLM_DISABLE_LATEST_RELEASE_CHECK | Set to `true` to stop the proxy from looking up the latest LiteLLM release for the Admin UI upgrade notice. `/get/latest_release_info` then returns `null` without making any outbound request, and the notice doesn't show. Default is `false`.
| LITELLM_DISABLE_LAZY_LOADING | When set to "1", "true", "yes", or "on", disables lazy loading of attributes (currently only affects encoding/tiktoken). This ensures encoding is initialized before VCR starts recording HTTP requests, fixing VCR cassette creation issues. See [issue #18659](https://github.com/BerriAI/litellm/issues/18659)
| LITELLM_DISABLE_LAZY_ROUTES | When set to "1", "true", "yes", or "on", registers every optional feature router (MCP, guardrails, agents, vector stores, pass-throughs, and the rest) at worker startup, before `LITELLM_WORKER_STARTUP_HOOKS` run and before the first request, instead of on the first request to their path. Use it when you need the complete route table at startup, for example to filter `app.routes` from a startup hook or audit `GET /routes` before serving traffic. Default: unset, so optional routers load lazily. |
| LITELLM_DISABLE_NO_REDIS_WARNING | When set to "true", hides the Admin UI banner shown while no Redis is configured. Set it only on single-worker deployments; see [What Needs Redis](./redis_requirements.md).
| LITELLM_DISABLE_REDACT_SECRETS | When set to "true", disables automatic redaction of secrets (API keys, tokens, credentials) from proxy log output. Secret redaction is enabled by default.
| LITELLM_DISABLE_ACCESS_LOG_PATHS | Comma-separated list of exact request paths whose uvicorn access-log lines should be dropped (e.g. health checks, root probes, metrics scrapes that flood logs). Path is matched against the portion before any query string. Empty/unset disables filtering.
| LITELLM_MIGRATION_DIR | Custom migrations directory for prisma migrations, used for baselining db in read-only file systems.
| LITELLM_LITEASK_MODEL | Model alias used by the native LiteAsk admin chat, on gateway versions that include LiteAsk. Unset by default, which hides the widget. Configure a tool-calling model on the gateway or management backend. Only current proxy admins can use it, under their own credentials. Reads work without Redis; approved changes require shared Redis for single-use approvals.
| LITELLM_UI_API_DOC_BASE_URL | Optional override for the API Reference base URL (used in sample code/docs) when the admin UI runs on a different host than the proxy. Defaults to `PROXY_BASE_URL` when unset.
| LITELLM_UI_PATH | Path to directory for Admin UI files. Used when running with read-only filesystem (e.g., Kubernetes). Default is `/var/lib/litellm/ui` in Docker.
| LITELLM_UI_SESSION_DURATION | Duration for UI login session (username/password, SSO, invitation links). Format: "30s", "30m", "24h", "7d". Does not apply to EXPERIMENTAL_UI_LOGIN flow, which uses a fixed 10-minute expiry for security. Default is "24h"
| LITELLM_UI_ALLOW_MULTIPLE_SESSIONS | <SinceVersion v="1.111.0" /> When "true", a user can stay signed in to the Admin UI from several browsers or devices at once, and people sharing the `UI_USERNAME` login don't sign each other out. By default each Admin UI sign-in (username/password or SSO) ends that user's other Admin UI sessions. Default is "false"
| LITELLM_UI_USE_SI_TERMINOLOGY | When `true`, the Admin UI shows "SI" in place of "AI" and "Super Intelligence" in place of "Artificial Intelligence" in its own text. Third-party product and provider names are left unchanged. Default is `false`.
| LITELLM_EXECUTED_BATCH_CONCURRENCY | How many lines of one batch LiteLLM runs in parallel when it executes the batch itself, which it does for `hosted_vllm` deployments whose server has no Files API. Default is 4. See [vLLM batches](../providers/vllm_batches)
| LITELLM_EXPIRED_UI_SESSION_KEY_CLEANUP_BATCH_SIZE | Maximum number of expired LiteLLM dashboard session keys to delete per cleanup run. Default is 1000.
| LITELLM_EXPIRED_UI_SESSION_KEY_CLEANUP_ENABLED | Set to `true` to enable the background cleanup job for expired LiteLLM dashboard session keys. Default is `false`.
| LITELLM_EXPIRED_UI_SESSION_KEY_CLEANUP_INTERVAL_SECONDS | Interval in seconds for how often to run the expired LiteLLM dashboard session key cleanup job. Default is 86400 (24 hours).
| LITELM_ENVIRONMENT | Environment of LiteLLM Instance, used by logging services. Currently only used by DeepEval.
| LITELLM_KEY_EXPIRY_ALERT_CHECK_INTERVAL_SECONDS | <SinceVersion v="1.111.0" /> Interval in seconds for how often the key expiry alert job checks for keys to email about. Default is 43200 (12 hours). [Doc on key expiry alerts](./email.md#4-configure-key-expiry-alerts-optional)
| LITELLM_KEY_ROTATION_ENABLED | Enable auto-key rotation for LiteLLM (boolean). Default is false.
| LITELLM_KEY_ROTATION_CHECK_INTERVAL_SECONDS | Interval in seconds for how often to run job that auto-rotates keys. Default is 86400 (24 hours).
| LITELLM_KEY_ROTATION_GRACE_PERIOD | Duration to keep old key valid after rotation (e.g. "24h", "2d"). Default is empty (immediate revoke). Used for scheduled rotations and as fallback when not specified in regenerate request.
| LITELLM_KEY_ROTATION_LOCK_TTL_SECONDS | TTL in seconds for the distributed lock used by the key rotation job. Default is 600 (10 minutes).
| LITELLM_JOB_ROLE | Which scheduled background jobs this process registers. `all` (the default when unset) and `worker` register every job; `serving` registers no single-owner job, so a serving deployment can leave budget resets, spend log cleanup, key rotation, usage exports and the other shared jobs to a dedicated worker deployment. Case insensitive; an unrecognized value falls back to `all` with a warning. See [Run background jobs on a dedicated worker](./prod.md#run-background-jobs-on-a-dedicated-worker).
| LITELLM_LICENSE | License key for LiteLLM usage
| LITELLM_LOCAL_ANTHROPIC_BETA_HEADERS | Set to `True` to use the local bundled Anthropic beta headers config only, disabling remote fetching. Default is `False`
| LITELLM_LOCAL_AUTOROUTER_PRESETS | Set to `True` to serve the auto-router preset catalog bundled with the package only, disabling remote fetching. Default is `False`
| LITELLM_OIDC_ALLOWED_CREDENTIAL_DIRS | Comma-separated list of absolute directories from which the `oidc/file/` provider is permitted to read token files. Defaults to `/var/run/secrets,/run/secrets`.
| LITELLM_LOCAL_BLOG_POSTS | When set to `True`, uses the local bundled blog posts only, disabling remote fetching from GitHub. Default is `False`
| LITELLM_LOCAL_MODEL_COST_MAP | Set to `True` to use the model cost map bundled with the package (`litellm/model_prices_and_context_window_backup.json`) only, disabling the remote fetch from GitHub at startup and on `/reload/model_cost_map`. Default is `False`: the remote file is fetched at startup and the bundled copy is only used as a fallback if the fetch fails
| LITELLM_LOCAL_POLICY_TEMPLATES | When set to "true", uses local backup policy templates instead of fetching from GitHub. Policy templates are fetched from https://raw.githubusercontent.com/BerriAI/litellm/main/policy_templates.json by default, with automatic fallback to local backup on failure
| LITELLM_LOCAL_WHATS_NEW | When set to `True`, uses the What's new launch list bundled with the package only, disabling the remote fetch from GitHub. Default is `False`
| LITELLM_LOG | Enable detailed logging for LiteLLM
| LITELLM_MODEL_COST_MAP_URL | URL to fetch the model cost map data (either HTTP(S), `s3://bucket/key` (read via the proxy's AWS credentials, see [Keep Model Prices Up to Date](./keep_prices_up_to_date#reading-the-map-from-s3)), `gs://bucket/object` (read via Google application default credentials, see [Keep Model Prices Up to Date](./keep_prices_up_to_date#reading-the-map-from-google-cloud-storage)), or `file:///absolute/path.json` <SinceVersion v="1.117.0" /> (read from the proxy's host, only from the process environment, see [Keep Model Prices Up to Date](./keep_prices_up_to_date#reading-the-map-from-a-local-file))). Default is https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json
| LITELLM_LOGGER_NAME | Name for OTEL logger 
| LITELLM_METER_NAME | Name for OTEL Meter 
| LITELLM_OTEL_INTEGRATION_ENABLE_EVENTS | Optionally enable semantic logs (`gen_ai.content.prompt`/`gen_ai.content.completion`, or `gen_ai.client.inference.operation.details` in semconv mode) for OTEL. Default `false`. See [OpenTelemetry](/docs/observability/opentelemetry_integration#configuration-reference)
| LITELLM_OTEL_INTEGRATION_ENABLE_METRICS | Optionally enable semantic metrics (TTFT, TPOT, response duration, cost, token usage) for OTEL. Default `false`. See [OpenTelemetry](/docs/observability/opentelemetry_integration#metrics-reference)
| LITELLM_OTEL_EXCLUDED_SERVICES_SCOPE | <SinceVersion v="1.114.0" /> Where the OpenTelemetry v2 datastore list applies. See [Keeping Redis/Postgres spans out of traces](/docs/observability/opentelemetry_v2#keeping-redis-postgres-spans-out-of-traces). |
| LITELLM_OTEL_BAGGAGE_METADATA_KEYS | <SinceVersion v="1.88.0" /> Comma-separated allowlist of request-metadata keys promoted onto OTEL v2 spans as `litellm.metadata.<key>`. Default `user_api_key_org_id,user_api_key_user_id,user_api_key_alias,user_api_key_end_user_id,requester_ip_address`. Setting it replaces the default list. Use `requester_metadata.<key>` for a key the caller sends in the request body's `metadata`. Also settable as `baggage_metadata_keys` under `callback_settings.otel` in config.yaml. See [OpenTelemetry v2](/docs/observability/opentelemetry_v2#request-identity-on-every-span).
| LITELLM_OTEL_BAGGAGE_PROMOTED_KEYS | <SinceVersion v="1.88.0" /> Comma-separated list of identity attributes stamped on every OTEL v2 span in a request. Default `litellm.team.id,litellm.team.alias,litellm.team.metadata,litellm.api_key.hash,gen_ai.request.model,litellm.provider.model`; `litellm.end_user.id` is also accepted. Setting it replaces the default list. Also settable as `baggage_promoted_keys` under `callback_settings.otel` in config.yaml. See [OpenTelemetry v2](/docs/observability/opentelemetry_v2#request-identity-on-every-span).
| LITELLM_OTEL_BAGGAGE_TEAM_METADATA_KEYS | Comma-separated allowlist of sub-keys of the team's stored metadata promoted onto OTEL v2 spans as one JSON attribute, `litellm.team.metadata`. Empty by default, so none of a team's free-form metadata is sent to your tracing backend until each sub-key is explicitly allowlisted. Also settable as `baggage_team_metadata_keys` under `callback_settings.otel` in config.yaml. See [OpenTelemetry v2](/docs/observability/opentelemetry_v2#team-metadata).
| LITELLM_OTEL_PROVIDER_MODEL_AS_REQUEST_MODEL | <SinceVersion v="1.118.0" /> Set to `true` to report the model sent to the provider as `gen_ai.request.model` on OTEL v2 LLM-call spans, with the model group in `litellm.model_group`. Default `false`. Also settable as `provider_model_as_request_model` under `callback_settings.otel` in config.yaml, which applies to the `otel` callback and not to presets such as `arize`. See [OpenTelemetry v2](/docs/observability/opentelemetry_v2#provider-model-as-request-model).
| LITELLM_OTEL_SERVER_SPAN_METADATA_KEYS | <SinceVersion v="1.117.0" /> Comma-separated `spend_logs_metadata.<key>` entries copied onto the OTEL v2 server span as `litellm.spend_logs_metadata.<key>`, after the guardrails run. Empty by default. Also settable as `server_span_metadata_keys` under `callback_settings.otel` in config.yaml. See [Spend logs metadata on the server span](/docs/observability/opentelemetry_v2#spend-logs-metadata-on-the-server-span). |
| LITELLM_ENABLE_PYROSCOPE | If true, enables Pyroscope CPU profiling. Profiles are sent to PYROSCOPE_SERVER_ADDRESS. Off by default. See [Pyroscope profiling](/docs/proxy/pyroscope_profiling).
| LITELLM_ENABLE_TEAM_STALE_ALIAS_BYPASS | When `true`, if a team's legacy `model_aliases` entry maps a public model name to an internal `model_name_<team_id>_<uuid>` deployment, pre-call handling can skip that rewrite when team-scoped sibling deployments exist for the public name—so load balancing / `order` apply across siblings. Default is `false` for backwards compatibility. See [Team-scoped models and legacy aliases](./load_balancing#team-scoped-models-and-legacy-model_aliases). When stale aliases are detected and this flag is off, the proxy may log a one-time warning.
| PYROSCOPE_APP_NAME | Application name reported to Pyroscope. Required when LITELLM_ENABLE_PYROSCOPE is true. No default.
| PYROSCOPE_SERVER_ADDRESS | Pyroscope server URL to send profiles to. Required when LITELLM_ENABLE_PYROSCOPE is true. No default.
| PYROSCOPE_SAMPLE_RATE | Optional. Sample rate for Pyroscope profiling (integer). No default; when unset, the pyroscope-io library default is used.
| PYROSCOPE_GRAFANA_USER | Optional. Grafana Cloud Pyroscope user/tenant ID for basic auth. Required when PYROSCOPE_GRAFANA_API_TOKEN is set.
| PYROSCOPE_GRAFANA_API_TOKEN | Optional. Grafana Cloud API/access policy token for Pyroscope basic auth. Required when PYROSCOPE_GRAFANA_USER is set.
| LITELLM_MASTER_KEY | Master key for proxy authentication. The proxy will not start when it is not set, is empty, or has a known unsafe value. [Proxy refuses to start with a known unsafe master key](./master_key_rotations.md#proxy-refuses-to-start)
| LITELLM_MIGRATE_FROM_MASTER_KEY | The previous master key. When set together with a new, safe `LITELLM_MASTER_KEY` and no `LITELLM_SALT_KEY`, the proxy re-encrypts every stored value that decrypts under the previous key at boot, before serving traffic, and logs when the variable can be deleted. Leaving it set afterwards is a no-op. [Proxy refuses to start with a known unsafe master key](./master_key_rotations.md#proxy-refuses-to-start)
| LITELLM_MAX_BUDGET_PER_SESSION_TTL | TTL in seconds for session budget counters used by the max-budget-per-session limiter. Default is 3600 (1 hour)
| LITELLM_MAX_ITERATIONS_TTL | TTL in seconds for session iteration counters used by the max-iterations limiter. Default is 3600 (1 hour)
| LITELLM_MAX_STREAMING_DURATION_SECONDS | Maximum duration in seconds allowed for a streaming response. Streams exceeding this duration are terminated with a Timeout error. Default is None (no limit)
| LITELLM_STORE_AUDIT_LOGS | Flag to record an audit log entry for every create, update and delete performed on management objects such as keys, teams and users. Environment equivalent of `litellm_settings.store_audit_logs`, read only when the config leaves that setting unset, and writing the entries requires an enterprise license. **Defaults to True on an enterprise license, False otherwise**
| LITELLM_MODE | Operating mode for LiteLLM (e.g., production, development)
| LITELLM_NON_ROOT | When `true`, the proxy defaults to `/var/lib/litellm/ui` and `/var/lib/litellm/assets` instead of the packaged paths. Before v1.111.0, the `litellm-non_root` image set it by default; the standard image did not. The v1.111.0 consolidation moved that default to the [standard image](./docker_quick_start.md#non-root-docker-image). The variable does not change the container's UID.
| LITELLM_OFFLINE_MODE | Set to `true` to stop every request LiteLLM makes on its own, such as fetching the model cost map, Anthropic beta headers, auto router presets, policy templates, blog posts and the latest release, the breached password check and Hugging Face tokenizer downloads. Bundled copies are used instead. Requests to providers and other destinations you configure are unaffected. Default is `false`. See [Outbound requests and offline mode](./outbound_requests).
| LITELLM_PREFIX_BLOCK_HASHES_SECRET | <SinceVersion v="1.111.0" /> Dedicated HMAC secret for prompt-prefix block hash IDs when the `prefix_block_hashes` callback is enabled, with hashing skipped when unset and no fallback to the salt or master key. See [Prefix Block Hash IDs](./prefix_block_hashes.md).
| LITELLM_RATE_LIMIT_WINDOW_SIZE | Rate limit window size for LiteLLM. Default is 60
| LITELLM_REASONING_AUTO_SUMMARY | If set to "true", automatically enables detailed reasoning summaries (`summary: "detailed"`) for reasoning models across all translation paths (Anthropic adapter, Responses API, etc.). Default is "false"
| LITELLM_SALT_KEY | Salt key for encryption in LiteLLM
| LITELLM_SET_REPLICA_IDENTITY_FULL | Set to `true` to run `ALTER TABLE ... REPLICA IDENTITY FULL` on every LiteLLM table at the end of each migration run. Logical replication consumers such as Neon or lakehouse sync need FULL replica identity to read the old row of an UPDATE or DELETE; Prisma leaves new tables at the Postgres default. Requires the migration user to own the tables. Default is `false`
| LITELLM_SENSITIVE_ROUTING_TTL | TTL in seconds for sticky sensitive-data routing decisions; controls how long a session stays pinned to the on-premise model selected by a routing guardrail. Default is 3600
| LITELLM_SSL_CIPHERS | SSL/TLS cipher configuration for faster handshakes. Controls cipher suite preferences for OpenSSL connections.
| LITELLM_SUPPRESS_STARTUP_OUTPUT | <SinceVersion v="1.109.0" /> Set to `true` to stop the proxy from printing its routine startup messages, such as the banner, the model list and the Search Tools list. A few startup warnings that need action still print. Same as `litellm_settings.suppress_startup_output`. [Further docs](./debugging#suppress-startup-output)
| LITELLM_SECRET_AWS_KMS_LITELLM_LICENSE | AWS KMS encrypted license for LiteLLM
| LITELLM_TELEMETRY_DESTINATION | Where usage telemetry reports go: `local_table` or `http`. Overrides the destination saved in the Admin UI. Nothing is recorded until a destination is chosen. See [Usage telemetry](./telemetry)
| LITELLM_TELEMETRY_DISABLED | Set to `true` to force usage telemetry off, overriding `LITELLM_TELEMETRY_GROUPS` and the Admin UI settings. See [Usage telemetry](./telemetry)
| LITELLM_TELEMETRY_ENDPOINT | HTTP or HTTPS URL that receives one JSON usage telemetry report per window when `LITELLM_TELEMETRY_DESTINATION` is `http`. See [Usage telemetry](./telemetry)
| LITELLM_TELEMETRY_GROUPS | Comma-separated usage telemetry groups to turn on, such as `heartbeat,request_success`. Overrides the Admin UI settings when set. See [Usage telemetry](./telemetry)
| LITELLM_TELEMETRY_RETENTION_DAYS | Days to keep usage telemetry reports stored in the proxy database. Default is `30`
| LITELLM_TELEMETRY_SETTLE_TIMEOUT_SECONDS | Seconds a finished request waits for its provider attempts to be logged before its telemetry row is written. Default is `2`
| LITELLM_TPM_TOKEN_RESERVATION_ENABLED | Default `true`. Set to `false` to disable pre-request TPM reservation in the v3 rate limiter and apply actual usage after each real-time request completes. This removes one Redis operation per request, but concurrent requests may temporarily exceed the TPM limit. This setting does not apply to `POST /v1/batches`, which uses a [separate input-file limiter](../batches#how-rate-limiting-for-batches-api-works). See [Estimated output tokens](./rate_limits#estimated-output-tokens-requests-without-max_tokens). |
| LITELLM_USE_CHAT_COMPLETIONS_URL_FOR_ANTHROPIC_MESSAGES | When set to "true", routes OpenAI /v1/messages requests through chat/completions instead of the Responses API for Anthropic models. Can also be set via `litellm_settings.use_chat_completions_url_for_anthropic_messages`
| LITELLM_ROUTE_ALL_CHAT_OPENAI_TO_RESPONSES | When set to "true", routes all OpenAI /chat/completions requests through the Responses API bridge. Recommended for OpenAI models. Can also be set via `litellm_settings.route_all_chat_openai_to_responses`
| LITELLM_GEMINI_LIVE_DEFER_SETUP | When set to "true", defers Gemini/Vertex Live setup until the client sends `session.update` (required for runtime tool injection). Default is "false" for backwards compatibility, which auto-sends setup on connect. Can also be set via `litellm.gemini_live_defer_setup`
| LITELLM_USER_AGENT | Custom user agent string for LiteLLM API requests. Used for partner telemetry attribution
| LITELLM_WHATS_NEW_URL | Custom URL for the JSON list of launches shown under What's new on the Admin UI Home page. Default is the `litellm/proxy/public_endpoints/whats_new.json` file on the GitHub main branch
| LITELLM_WORKER_STARTUP_HOOKS | Comma-separated list of `module.path:function_name` callables to run in each worker process during startup. Runs early in the worker lifecycle (before config/DB loading). Useful for re-initializing per-process state like [gflags](https://github.com/google/python-gflags). See [Worker Startup Hooks](/docs/proxy/worker_startup_hooks) for details
| LITELLM_PRINT_STANDARD_LOGGING_PAYLOAD | If true, prints the standard logging payload to the console - useful for debugging
| LITELLM_PRISMA_BOOTSTRAP_TIMEOUT | Seconds allowed for the one-time install of the Node toolchain the Prisma CLI runs on, performed once per container before any migration. Raise it on slow or bandwidth-constrained nodes where the install takes longer than ten minutes. A non-positive or non-numeric value is ignored with a warning and the default applies. **Default is 600**
| LITELLM_PRISMA_COMMAND_TIMEOUT | Seconds any single Prisma command other than `prisma migrate deploy` may run before it is killed and retried. Raise it when the migration status, resolve, or db push steps against a large or heavily loaded database legitimately take longer than a minute. A value that is not a positive number is ignored with a warning and the default applies, so a typo cannot accidentally disable the timeout. **Default is 60**
| LITELLM_PRISMA_MIGRATE_DEPLOY_TIMEOUT | Seconds one `prisma migrate deploy` may run before it is killed and retried. That command applies every pending migration in one go, so a fresh or long-idle database needs far longer than any other Prisma command. Raise it when applying the backlog takes longer than ten minutes; lower it to fail faster on a database that never answers. A value that is not a positive number is ignored with a warning and the default applies. When it is not set, the budget is the larger of 600 and `LITELLM_PRISMA_COMMAND_TIMEOUT`, so a deployment that already raised the per-command timeout to get through a slow deploy keeps that larger budget. **Default is 600**
| LITELM_ENVIRONMENT | Environment for LiteLLM Instance. This is currently only logged to DeepEval to determine the environment for DeepEval integration.
| LITELLM_ASYNCIO_QUEUE_MAXSIZE | Maximum size for asyncio queues (e.g. log queues, spend update queues, and cookbook examples such as realtime audio in `nova_sonic_realtime.py`). Bounds in-memory growth to prevent OOM. Default is 1000.
| LOGFIRE_TOKEN | Token for Logfire logging service
| LOGFIRE_BASE_URL | Base URL for Logfire logging service (useful for self hosted deployments)
| LOGGING_WORKER_CONCURRENCY | Maximum number of concurrent coroutine slots for the logging worker on the asyncio event loop. Default is 100. Setting too high will flood the event loop with logging tasks which will lower the overall latency of the requests.
| LOGGING_WORKER_MAX_QUEUE_SIZE | Maximum size of the logging worker queue. When the queue is full, the worker aggressively clears tasks to make room instead of dropping logs. Default is 50,000
| LOGGING_WORKER_MAX_TIME_PER_COROUTINE | Maximum time in seconds allowed for each coroutine in the logging worker before timing out. Default is 20.0
| LOGGING_WORKER_CLEAR_PERCENTAGE | Percentage of the queue to extract when clearing. Default is 50% 
| MAX_BASE64_LENGTH_FOR_LOGGING | Maximum number of base64 characters to keep in logging payloads. Data URIs, Anthropic base64 source data, and OpenAI `input_audio` data <SinceVersion v="1.116.0" /> exceeding this are replaced with a size placeholder. Set to 0 to disable truncation. Default is 64
| MAX_BASE64_LENGTH_STDOUT_LOG | Maximum length, in characters, of a base64 run kept as is in a log line written to stdout, at every log level including DEBUG. A longer run is replaced with a size placeholder such as `[base64_data truncated: 2.86MB]`, in the message and in any traceback, and the text around it stays. Hex and decimal runs (digests, numeric ids) are left alone. Logging callbacks (OTEL, Datadog, etc.) still receive the full record. Set to 0 to disable. Default is 4096
| MAX_COMPETITOR_NAMES | Maximum number of competitor names allowed in policy template enrichment. Default is 100
| MAX_DECOMPRESSED_REQUEST_BODIES_IN_FLIGHT_MB | <SinceVersion v="1.108.0" /> Maximum total size in MB of the decoded request bodies one proxy worker holds at a time for requests sent with `Content-Encoding: gzip` or `zstd`. Each compressed request counts the decoded size its gzip or zstd data declares, or the largest size it may decode to when it declares none. A request that would take the worker past this limit gets a 503 with `Retry-After: 1` before it reaches auth or the route. A single request is always let through when no other decoded body is held. Default is 200
| MAX_DECOMPRESSED_REQUEST_BODY_SIZE_MB | <SinceVersion v="1.108.0" /> Maximum size in MB of a request body sent with `Content-Encoding: gzip` or `zstd`, checked both before and after the proxy decodes it. When `max_request_size_mb` is set on a proxy with an enterprise license, the smaller of the two applies. A larger body gets a 413 before it reaches auth or the route. Set to 0 to reject every compressed body. Default is 50
| MAX_EXCEPTION_MESSAGE_LENGTH | Maximum length for exception messages. Default is 2000
| MAX_ITERATIONS_TO_CLEAR_QUEUE | Maximum number of iterations to attempt when clearing the logging worker queue during shutdown. Default is 200
| MAX_REQUEST_HEADER_SIZE | {/* keep-version-note: unversioned reference requested by maintainer */} Positive integer byte size for Uvicorn's h11 incomplete HTTP header buffer. **Default is 16384** (16 KiB). For example, set `MAX_REQUEST_HEADER_SIZE=131072` for 128 KiB. Applies to the default server and `--run_gunicorn` when h11 is used. Preserves automatic parser selection and is ignored by httptools, Hypercorn, and Granian. `--max_request_header_size` takes precedence. Export this variable before starting the proxy. This is not a strict total-header limit. [Further docs](./cli#--max_request_header_size). |
| MAX_TIME_TO_CLEAR_QUEUE | Maximum time in seconds to spend clearing the logging worker queue during shutdown. Default is 5.0
| LOGGING_WORKER_AGGRESSIVE_CLEAR_COOLDOWN_SECONDS | Cooldown time in seconds before allowing another aggressive clear operation when the queue is full. Default is 0.5 
| MAX_STRING_LENGTH_PROMPT_IN_DB | Maximum length for strings in spend logs when sanitizing request bodies. Strings longer than this will be truncated. Provider-signed reasoning fields of `/v1/responses` calls served through chat completions follow `MAX_STRING_LENGTH_PROVIDER_SIGNED_IN_DB` when it is larger. Default is 2048
| MAX_STRING_LENGTH_PROVIDER_SIGNED_IN_DB | <SinceVersion v="1.113.0" /> Maximum length of a provider-signed reasoning field (a signed Claude thinking block with its text, `redacted_thinking` data, `encrypted_content`, a Gemini thought signature) kept in a spend log row of a `/v1/responses` call that LiteLLM serves through chat completions, so a `previous_response_id` follow-up sends it back unchanged. A cut signature makes the provider reject the follow-up. A larger `MAX_STRING_LENGTH_PROMPT_IN_DB` wins, and a smaller one does not lower this limit. The 1.108 LTS line has it in releases after 1.108.15. Default is 1048576 (1 MiB)
| MAX_STRING_LENGTH_STDOUT_LOG | Maximum number of characters an INFO-or-higher log line (message or traceback) may write to stdout. A longer line keeps its head and tail around a `litellm_truncated skipped N chars` marker, which counts toward the cap. DEBUG lines are never cut, so `--detailed_debug` still prints whole payloads, and logging callbacks (OTEL, Datadog, etc.) still receive the full record. Set to 0 to disable. Default is 4096
| MAX_IN_MEMORY_QUEUE_FLUSH_COUNT | Maximum count for in-memory queue flush operations. Default is 1000
| MAX_IMAGE_URL_DOWNLOAD_SIZE_MB | Maximum size in MB for downloading images from URLs. Prevents memory issues from downloading very large images. Images exceeding this limit will be rejected before download. Set to 0 to completely disable image URL handling (all image_url requests will be blocked). Default is 50MB (matching [OpenAI's limit](https://platform.openai.com/docs/guides/images-vision?api-mode=chat#image-input-requirements))
| MAX_LONG_SIDE_FOR_IMAGE_HIGH_RES | Maximum length for the long side of high-resolution images. Default is 2000
| MAX_REDIS_BUFFER_DEQUEUE_COUNT | Maximum count for Redis buffer dequeue operations. Default is 100
| MAX_REQUEST_BODY_DECOMPRESSION_RATIO | <SinceVersion v="1.108.0" /> Maximum number of times a request body sent with `Content-Encoding: gzip` or `zstd` may expand when the proxy decodes it. A body that expands more gets a 413 before it reaches auth or the route. Default is 200
| MAX_REQUEST_BODY_SIZE_TO_REPAIR_MB | Maximum request body size in MB that LiteLLM will attempt to repair when it fails to parse as JSON. The repair fallback runs two full-body regex passes to fix invalid surrogate escapes, which blocks the event loop on large malformed payloads. Bodies above this size skip the repair and return a 400 immediately; bodies at or below it are still repaired. Set to 0 to disable the cap and always attempt repair. Default is 1 (MB)
| MAX_SHORT_SIDE_FOR_IMAGE_HIGH_RES | Maximum length for the short side of high-resolution images. Default is 768
| MAX_SIZE_IN_MEMORY_QUEUE | Maximum size for in-memory queue. Default is 10000
| MAX_SIZE_PER_ITEM_IN_MEMORY_CACHE_IN_KB | Maximum size in KB for each item in memory cache. Default is 512 or 1024
| MAX_SPENDLOG_ROWS_TO_QUERY | Maximum number of spend log rows to query. Default is 1,000,000
| MAX_TEAM_LIST_LIMIT | Maximum number of teams to list. Default is 20
| MAX_TILE_HEIGHT | Maximum height for image tiles. Default is 512
| MAX_TILE_WIDTH | Maximum width for image tiles. Default is 512
| MAX_TOKEN_TRIMMING_ATTEMPTS | Maximum number of attempts to trim a token message. Default is 10
| MAXIMUM_TRACEBACK_LINES_TO_LOG | Maximum number of lines to log in traceback in LiteLLM Logs UI. Default is 100
| MAX_RETRY_DELAY | Maximum delay in seconds for retrying requests. Default is 8.0
| MAX_LANGFUSE_INITIALIZED_CLIENTS | Maximum number of Langfuse clients to initialize on proxy. Default is 50. This is set since langfuse initializes 1 thread every time a client is initialized. We've had an incident in the past where we reached 100% cpu utilization because Langfuse was initialized several times.
| MAX_MCP_SEMANTIC_FILTER_TOOLS_HEADER_LENGTH | Maximum header length for MCP semantic filter tools. Default is 150
| MAX_POLICY_ESTIMATE_IMPACT_ROWS | Maximum number of rows returned when estimating the impact of a policy. Default is 1000
| MAX_PAYLOAD_SIZE_FOR_DEBUG_LOG | Maximum payload size in bytes for full DEBUG serialization. Payloads exceeding this will be truncated in logs. Default is 102400 (100 KB)
| MIN_NON_ZERO_TEMPERATURE | Minimum non-zero temperature value. Default is 0.0001
| MINIMUM_CUSTOM_KEY_LENGTH | Minimum length for user supplied key values on /key/generate and /key/regenerate. Default is 16
| MINIMUM_PROMPT_CACHE_TOKEN_COUNT | Minimum token count for caching a prompt. Default is 1024
| MISTRAL_API_BASE | Base URL for Mistral API. Default is https://api.mistral.ai
| MISTRAL_API_KEY | API key for Mistral API
| MICROSOFT_AUTHORIZATION_ENDPOINT | Custom authorization endpoint URL for Microsoft SSO (overrides default Microsoft OAuth authorization endpoint)
| MICROSOFT_CLIENT_AUTH_METHOD | <SinceVersion v="1.115.0" /> How the proxy authenticates to Microsoft Entra ID when redeeming the Admin UI sign-in code. One of `client_secret`, `projected_token` (reads `AZURE_FEDERATED_TOKEN_FILE`) or `managed_identity` (uses `MICROSOFT_MANAGED_IDENTITY_CLIENT_ID`). Default is `client_secret`
| MICROSOFT_CLIENT_ID | Client ID for Microsoft services
| MICROSOFT_CLIENT_SECRET | Client secret for Microsoft services
| MICROSOFT_GRAPH_ENDPOINT | Microsoft Graph API base URL used when syncing Entra ID group memberships during SSO. Defaults to `https://graph.microsoft.com/v1.0`. Set to `https://graph.microsoft.us/v1.0` for Azure Government Cloud (GCC High)
| MICROSOFT_MANAGED_IDENTITY_CLIENT_ID | <SinceVersion v="1.115.0" /> Client ID of the user-assigned managed identity whose token is the client assertion for Microsoft SSO when `MICROSOFT_CLIENT_AUTH_METHOD` is `managed_identity`
| MICROSOFT_SERVICE_PRINCIPAL_ID | Service Principal ID for Microsoft Enterprise Application. (This is an advanced feature if you want litellm to auto-assign members to Litellm Teams based on their Microsoft Entra ID Groups)
| MICROSOFT_TENANT | Tenant ID for Microsoft Azure
| MICROSOFT_TOKEN_ENDPOINT | Custom token endpoint URL for Microsoft SSO (overrides default Microsoft OAuth token endpoint)
| MICROSOFT_USER_DISPLAY_NAME_ATTRIBUTE | Field name for user display name in Microsoft SSO response. Default is `displayName`
| MICROSOFT_USER_EMAIL_ATTRIBUTE | Field name for user email in Microsoft SSO response. Default is `userPrincipalName`
| MICROSOFT_USER_FIRST_NAME_ATTRIBUTE | Field name for user first name in Microsoft SSO response. Default is `givenName`
| MICROSOFT_USER_ID_ATTRIBUTE | Field name for user ID in Microsoft SSO response. Default is `id`
| MICROSOFT_USER_LAST_NAME_ATTRIBUTE | Field name for user last name in Microsoft SSO response. Default is `surname`
| MICROSOFT_USERINFO_ENDPOINT | Custom userinfo endpoint URL for Microsoft SSO (overrides default Microsoft Graph userinfo endpoint)
| MODEL_COST_MAP_MAX_SHRINK_RATIO | Maximum allowed shrinkage ratio when validating a fetched model cost map against the local backup. Rejects the fetched map if it is smaller than this fraction of the backup. Default is 0.5
| MODEL_COST_MAP_MIN_MODEL_COUNT | Minimum number of models a fetched cost map must contain to be considered valid. Default is 50
| MODEL_INFO_CACHE_SIZE | <SinceVersion v="1.117.0" /> Maximum number of models that each in-memory model info lookup cache will hold (pricing and capability data). Increase this if the proxy is serving more models than this value as it will allow things like `/model/info` to reuse earlier lookups. Default is `DEFAULT_MAX_LRU_CACHE_SIZE` when that is set, otherwise 8192.
| MS_TEAMS_WEBHOOK_URL | Incoming webhook URL for Microsoft Teams alerts, used when `ms_teams` is in `general_settings.alerting`. See [MS Teams alerting](./alerting#ms-teams-webhooks)
| NEW_RELIC_APP_NAME | Application name for New Relic AI Monitoring integration |
| NEW_RELIC_LICENSE_KEY | License key for New Relic authentication |
| NO_DOCS | Disables the API reference
| NO_MAX_TOKENS_TPM_RESERVATION_FRACTION | <SinceVersion v="1.109.0" /> Share of a TPM limit reserved for a request that sets no output cap, as a fraction from 0.01 to 1. On a deployment with `otpm`, a request without `max_tokens` reserves the smaller of the model's max output and this share of `otpm`. On the proxy, it also sets the `max_tokens` written into a request without one when its key, team, or project has a TPM limit under 4096. A value outside the range logs a warning and uses the default. Default is 0.25. [Docs](./io_token_rate_limits.md#pre-call-admission)
| NO_OPENAPI | Flag to disable the /openapi.json endpoint
| NO_PROXY | List of addresses to bypass proxy
| NO_SWAGGER | <SinceVersion v="1.112.0" /> Set to `true` to disable Swagger UI unless `SWAGGER_URL` is set.
| NON_LLM_CONNECTION_TIMEOUT | Timeout in seconds for non-LLM service connections. Default is 15
| OAUTH_TOKEN_INFO_ENDPOINT | Endpoint for OAuth token info retrieval
| OPENAI_BASE_URL | Base URL for OpenAI API
| OPENAI_API_BASE | Base URL for OpenAI API. Default is https://api.openai.com/
| OPENAI_API_KEY | API key for OpenAI services
| OPENAI_CHATGPT_API_BASE | Alternative to CHATGPT_API_BASE. Base URL for ChatGPT API
| OPENAI_FILE_SEARCH_COST_PER_1K_CALLS | Cost per 1000 calls for OpenAI file search. Default is 0.0025
| OPENAI_IDENTITY_PROVIDER_ID | Identity provider ID (`idp_...`) for OpenAI workload identity federation. When this, `OPENAI_SERVICE_ACCOUNT_ID`, and `OPENAI_IDENTITY_TOKEN_FILE` are all set and no OpenAI API key is configured, the proxy authenticates `openai/` models by exchanging the OIDC token for a short-lived bearer (RFC 8693). These env vars are the proxy-wide default; the same three values can be set per deployment or per credential as `openai_identity_provider_id`, `openai_service_account_id`, and `openai_identity_token_file`, which take precedence. See [OpenAI workload identity federation](../providers/openai#workload-identity-federation-no-api-key). Requires `openai>=2.32.0`
| OPENAI_IDENTITY_TOKEN_FILE | Path to the OIDC subject token file used for OpenAI workload identity federation, e.g. the Kubernetes projected service account token path
| OPENAI_ORGANIZATION | Organization identifier for OpenAI
| OPENAI_SERVICE_ACCOUNT_ID | OpenAI platform service account ID (`user-...`) that workload identity federation authenticates as. Unrelated to LiteLLM virtual-key service accounts
| OPENAPI_URL | The path to the OpenAPI JSON endpoint. **By default this is "/openapi.json"**
| OPENID_BASE_URL | Base URL for OpenID Connect services
| OPENID_CLIENT_ID | Client ID for OpenID Connect authentication
| OPENID_CLIENT_SECRET | Client secret for OpenID Connect authentication
| OPENMETER_API_ENDPOINT | API endpoint for OpenMeter integration
| OPENMETER_API_KEY | API key for OpenMeter services
| OPENMETER_EVENT_TYPE | Type of events sent to OpenMeter
| OPENMETER_TRUST_REQUEST_USER | If false, ignore the request body `user` and resolve the OpenMeter subject from the authenticated key's user_id. Defaults to true
| ONYX_API_BASE | Base URL for Onyx Security AI Guard service (defaults to https://ai-guard.onyx.security)
| ONYX_API_KEY | API key for Onyx Security AI Guard service
| ONYX_TIMEOUT | Timeout in seconds for Onyx Guard server requests. Default is 10
| OTEL_ENDPOINT | OpenTelemetry endpoint for traces
| OTEL_EXPORTER_OTLP_CERTIFICATE | Path to a CA bundle the OTLP HTTP exporters trust. Set by the OpenTelemetry SDK; when set it takes precedence over `SSL_CERT_FILE` and `ssl_verify` for OTLP exports
| OTEL_EXPORTER_OTLP_ENDPOINT | OpenTelemetry endpoint for traces
| OTEL_ENVIRONMENT_NAME | Environment name for OpenTelemetry
| OTEL_EXPORTER | Exporter type for OpenTelemetry
| OTEL_EXPORTER_OTLP_PROTOCOL | Exporter type for OpenTelemetry
| OTEL_HEADERS | Headers for OpenTelemetry requests
| OTEL_MODEL_ID | Model ID for OpenTelemetry tracing
| OTEL_EXPORTER_OTLP_HEADERS | Headers for OpenTelemetry requests
| OTEL_SERVICE_NAME | Service name identifier for OpenTelemetry
| OTEL_TRACER_NAME | Tracer name for OpenTelemetry tracing
| OTEL_LOGS_EXPORTER | Exporter type for OpenTelemetry logs (e.g., console)
| OTEL_METRIC_EXPORT_INTERVAL | <SinceVersion v="1.114.0" /> How often OpenTelemetry metrics are exported, in milliseconds. Default `5000`. A value that is not a finite number of at least `1000` keeps `5000` and logs a warning. See [OpenTelemetry v2](/docs/observability/opentelemetry_v2#how-often-metrics-are-exported).
| OTEL_IGNORE_CONTEXT_PROPAGATION | When true, ignore parent span context propagation (inbound `traceparent` headers and any active span) so every LiteLLM trace is its own root. Default `false`
| OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT | Controls whether prompts and completions are captured in OpenTelemetry traces. Accepts `NO_CONTENT` (default per spec), `SPAN_ONLY`, `EVENT_ONLY`, `SPAN_AND_EVENT`, or the boolean form (`true` maps to `EVENT_ONLY`, `false` to `NO_CONTENT`)
| OTEL_SEMCONV_STABILITY_OPT_IN | Set to `gen_ai_latest_experimental` to emit spans following the latest [OpenTelemetry GenAI semantic conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/). Renames the LLM-call span to `{operation} {model}`, suppresses `raw_gen_ai_request`, adds `gen_ai.provider.name`, and consolidates events. With OTel v2, `http` switches the server span to the current [HTTP attribute names](/docs/observability/opentelemetry_v2#http-attribute-names). Comma-separable per OTEL spec
| USE_OTEL_LITELLM_REQUEST_SPAN | When `true`, the proxy emits a discrete `litellm_request` span per LLM call as a child of the `Received Proxy Server Request` span. Default `false` (changed in v1.81.0); LLM-call attributes are set directly on the proxy root span. See [Why don't I see a `litellm_request` span?](/docs/observability/opentelemetry_integration#why-dont-i-see-a-litellm_request-span)
| DEBUG_OTEL | When `true`, prints OpenTelemetry exporter and span-creation diagnostics to stderr. Useful when traces aren't reaching your backend. Default `false`
| PAGERDUTY_API_KEY | API key for PagerDuty Alerting
| PANW_PRISMA_AIRS_API_KEY | API key for PANW Prisma AIRS service
| PANW_PRISMA_AIRS_API_BASE | Base URL for PANW Prisma AIRS service
| PHOENIX_API_KEY | API key for Arize Phoenix
| PHOENIX_COLLECTOR_ENDPOINT | API endpoint for Arize Phoenix
| PHOENIX_COLLECTOR_HTTP_ENDPOINT | API http endpoint for Arize Phoenix
| PILLAR_API_BASE | Base URL for Pillar API Guardrails
| PILLAR_API_KEY | API key for Pillar API Guardrails
| PILLAR_ON_FLAGGED_ACTION | Action to take when content is flagged ('block' or 'monitor')
| PKCE_STRICT_CACHE_MISS | When set to `true`, the SSO callback will return a 401 error if the PKCE code_verifier is not found in the cache (e.g. due to a cache miss across pods). When `false` (default), it logs a warning and continues without the code_verifier.
| POD_NAME | Pod name for the server, this will be [emitted to `datadog` logs](https://docs.litellm.ai/docs/proxy/logging#datadog) as `POD_NAME` 
| POINTFIVE_API_KEY | API key for the PointFive logging integration. Used to request a presigned upload URL for each batch of logs
| POINTFIVE_API_URL | Base URL of the PointFive ingestion API the integration calls. Default is https://api.pointfive.co/api/v1/ingestion
| POSTHOG_API_KEY | API key for PostHog analytics integration
| POSTHOG_API_URL | Base URL for PostHog API (defaults to https://us.i.posthog.com)
| POSTHOG_MOCK | Enable mock mode for PostHog integration testing. When set to true, intercepts PostHog API calls and returns mock responses without making actual network calls. Default is false
| POSTHOG_MOCK_LATENCY_MS | Mock latency in milliseconds for PostHog API calls when mock mode is enabled. Simulates network round-trip time. Default is 100ms
| PRISMA_AUTH_RECONNECT_LOCK_TIMEOUT_SECONDS | Lock timeout in seconds for Prisma auth reconnection. Default is 0.1
| PRISMA_AUTH_RECONNECT_TIMEOUT_SECONDS | Timeout in seconds for Prisma auth reconnection attempts. Default is 2.0
| PRISMA_HEALTH_WATCHDOG_ENABLED | Enable the Prisma DB health watchdog that monitors and reconnects on connection loss. Default is true
| PRISMA_HEALTH_WATCHDOG_INTERVAL_SECONDS | Interval in seconds for Prisma health watchdog probes. Default is 30
| PRISMA_HEALTH_WATCHDOG_PROBE_TIMEOUT_SECONDS | Timeout in seconds for each Prisma health probe. Default is 5.0
| PRISMA_RECONNECT_COOLDOWN_SECONDS | Cooldown in seconds between Prisma reconnection attempts. Default is 15
| PRISMA_RECONNECT_ESCALATION_THRESHOLD | Number of consecutive reconnect failures before escalating the reconnection strategy. Default is 3
| PRISMA_WATCHDOG_RECONNECT_TIMEOUT_SECONDS | Timeout in seconds for Prisma watchdog-initiated reconnection. Default is 30.0
| PREDIBASE_API_BASE | Base URL for Predibase API
| PRESIDIO_ANALYZER_API_BASE | Base URL for Presidio Analyzer service
| PRESIDIO_ANONYMIZER_API_BASE | Base URL for Presidio Anonymizer service
| PROMETHEUS_BUDGET_METRICS_PER_REQUEST_TIMEOUT | Maximum seconds to spend emitting per-request Prometheus budget metrics before skipping; on timeout the emission is dropped in isolation so a slow Redis/DB lookup cannot cancel the whole success-logging event. Default is 5.0
| PROMETHEUS_BUDGET_METRICS_REFRESH_INTERVAL_MINUTES | Refresh interval in minutes for Prometheus budget metrics. Default is 5
| PROMETHEUS_FALLBACK_STATS_SEND_TIME_HOURS | Fallback time in hours for sending stats to Prometheus. Default is 9
| PROMETHEUS_URL | URL for Prometheus service
| PROMPTLAYER_API_KEY | API key for PromptLayer integration
| PROXY_ADMIN_ID | Admin identifier for proxy server
| PROXY_BASE_URL | Base URL for proxy service. Also used by the MCP OAuth `authorize` endpoint as the proxy's public origin when validating browser-supplied `redirect_uri` values, and to decide whether session/SSO/SAML cookies are marked `Secure` — set this to the exact origin users see in their address bar (e.g. `https://llm.example.com`) when LiteLLM runs behind a TLS-terminating ingress. Full origin only: scheme + host (+ port if non-default), no trailing slash, no path. When set, it takes precedence over `X-Forwarded-*` headers (which only apply when [`use_x_forwarded_for`](#general_settings---reference) is `true` AND the request peer is in [`mcp_trusted_proxy_ranges`](#general_settings---reference)). See [Security best practices — Secure cookies behind a reverse proxy](./security_best_practices#8-configure-secure-cookies-behind-a-tls-terminating-reverse-proxy) and [MCP OAuth — Reverse proxy and ingress configuration](../mcp_oauth#reverse-proxy-and-ingress-configuration).
| PROXY_BATCH_WRITE_AT | Time in seconds to wait before batch writing spend logs to the database. Default is 10
| PROXY_BATCH_POLLING_INTERVAL | Time in seconds to wait before polling a batch, to check if it's completed. Default is 3600s (1 hour)
| PROXY_BATCH_POLLING_ENABLED | Set to `false` to disable the `CheckBatchCost` and `CheckResponsesCost` background polling jobs entirely. Useful for emergency mitigation on installs with large numbers of stale managed objects. Default is `true`
| PROXY_CONFIG_RELOAD_INTERVAL_SECONDS | How often each pod reloads config-in-DB objects (models, credentials, guardrails, etc.) from the database when `store_model_in_db` is enabled, and a config read from a bucket with `LITELLM_CONFIG_BUCKET_NAME`. Lower values speed up cross-pod convergence at the cost of more DB load; applied on proxy startup. Default is 30
| PROXY_DB_LOOKUP_DEADLINE_SECONDS | Seconds a pre-request DB lookup may take, including the wait for a `PROXY_DB_LOOKUP_MAX_CONCURRENCY` gate slot, before the request fails with 503 instead of parking on the lookup. Default is 10, minimum is 0.1
| PROXY_DB_LOOKUP_MAX_CONCURRENCY | Maximum number of key-object DB fallback lookups and spend-counter reseed lookups the proxy sends to the Prisma query engine at once. Extra lookups wait in the proxy instead of queueing inside the engine's HTTP client, whose per-request bookkeeping grows with the number of queued requests and starves the event loop during cache-miss bursts. Default is 25
| PROXY_DB_LOOKUP_STALL_WINDOW_SECONDS | How long after a lookup exceeds `PROXY_DB_LOOKUP_DEADLINE_SECONDS` the `/health/readiness` endpoint reports `"db":"stalled"`. Set to 0 to disable. Default is 30
| MAX_OBJECTS_PER_POLL_CYCLE | Maximum number of managed objects (batches / responses) fetched per polling cycle. Prevents OOM on installs with many stale rows. Default is `50`
| MANAGED_OBJECT_STALENESS_CUTOFF_DAYS | Managed objects older than this many days in a non-terminal state are marked `stale_expired` at the start of each poll cycle and skipped. Default is `7`
| PROXY_BUDGET_RESCHEDULER_MAX_TIME | Maximum time in seconds to wait before checking database for budget resets. Default is 605
| PROXY_BUDGET_RESCHEDULER_MIN_TIME | Minimum time in seconds to wait before checking database for budget resets. Default is 597
| PYTHON_DOTENV_DISABLED | <SinceVersion v="1.83.14" /> Set to `true` or `1` to stop every `.env` load in the LiteLLM process (LiteLLM's own startup load and its Prisma database client's included). This works if you have python-dotenv 1.2.0 or later (the official Docker images from v1.83.14 onwards), while a pip install will depend on the version of python-dotenv that it resolves. Set it in the process environment, as LiteLLM's startup load runs before it reads `environment_variables` from config.yaml.
| PYTHON_GC_THRESHOLD | GC thresholds ('gen0,gen1,gen2', e.g. '1000,50,50'); defaults to Python’s values.
| PROXY_LOGOUT_URL | URL for logging out of the proxy service
| QDRANT_API_BASE | Base URL for Qdrant API
| QDRANT_API_KEY | API key for Qdrant service
| QDRANT_SCALAR_QUANTILE | Scalar quantile for Qdrant operations. Default is 0.99
| QDRANT_URL | Connection URL for Qdrant database
| QDRANT_VECTOR_SIZE | Vector size for Qdrant operations. Default is 1536
| REDIS_CONNECTION_POOL_TIMEOUT | Timeout in seconds for Redis connection pool. Default is 5
| REDIS_CIRCUIT_BREAKER_ENABLED | When false, the Redis circuit breaker is disabled and never opens. Default is true
| REDIS_CIRCUIT_BREAKER_FAILURE_THRESHOLD | Number of consecutive failures before the Redis circuit breaker opens. Default is 5
| REDIS_CIRCUIT_BREAKER_RECOVERY_TIMEOUT | Time in seconds before the Redis circuit breaker attempts recovery after opening. Default is 60
| REDIS_CIRCUIT_BREAKER_TIMEOUT_MIN_DURATION | Minimum duration in seconds a streak of timeout-only failures must persist before the Redis circuit breaker opens; hard connectivity failures still open it at the failure threshold. Default is 5.0
| REDIS_CLUSTER_NODES | JSON-formatted list of Redis cluster startup nodes for Redis Cluster mode. Example: `[{"host": "node1", "port": 6379}]`
| REDIS_HOST | Hostname for Redis server
| REDIS_PASSWORD | Password for Redis service
| REDIS_PASSWORD_REFRESH | <SinceVersion v="1.115.0" /> When true, every Redis client re-reads its password from the secret manager for new connections, so a rotated password needs no restart. Applies to a password given as an `os.environ/` reference or read from `REDIS_PASSWORD`. Default is false
| REDIS_PASSWORD_REFRESH_SECONDS | <SinceVersion v="1.115.0" /> Time in seconds a Redis password read by the password refresh is reused before it is read again. Default is 30
| REDIS_PORT | Port number for Redis server
| REDIS_SOCKET_TIMEOUT | Fallback socket timeout in seconds for every Redis client that LiteLLM builds without an explicit `socket_timeout`, covering standalone, `REDIS_URL`, cluster and Sentinel clients, sync and async. `socket_timeout: null` also falls back to it, so set a large number to effectively disable the limit. **The proxy cache client does not read it unless `cache_params.socket_timeout` is `null`**: it passes its own `socket_timeout` (default 5.0 s), so change that with `cache_params.socket_timeout` instead. See [Redis socket_timeout](./caching_redis#redis-socket_timeout). Default is 5
| REDIS_TIMEOUT_LOG_INTERVAL | Seconds between Redis timeout log lines. The first timeout of a streak logs at the normal level, later ones log at DEBUG, and once the interval passes one line reports how many were suppressed. Non-timeout Redis errors are not throttled. Default is 5.0
| REDIS_GCP_SERVICE_ACCOUNT | GCP service account for IAM authentication with Redis. Format: "projects/-/serviceAccounts/name@project.iam.gserviceaccount.com"
| REDIS_GCP_SSL_CA_CERTS | Path to SSL CA certificate file for secure GCP Memorystore Redis connections
| REPEATED_STREAMING_CHUNK_LIMIT | Limit for repeated streaming chunks to detect looping. Default is 100
| REALTIME_CREDENTIAL_RESOLUTION_TIMEOUT_SECONDS | Timeout in seconds for fetching the Vertex AI access token before a realtime session starts. Default is 20.0
| REALTIME_OPEN_RESPONSE_USAGE_WAIT_SECONDS | <SinceVersion v="1.116.0" /> is the amount of time the proxy will wait for the OpenAI or Azure realtime answer's usage to be reported after the client has hung up mid-answer. The proxy will cancel the answer immediately on the client hanging up and then log the session once the provider has reported the answer's usage or the wait time has expired. Those tokens are included in the key's `tpm_limit`. The key's parallel request slot is freed at hang-up so the wait doesn't impact a reconnect. You'll want to raise it if the provider is slow to report the cancel and lower it if you want to close the provider connection sooner. `0` will turn the wait off so that the proxy will close the provider connection without a cancel and log the session without the cut-off answer's usage. The proxy's own [billing connection to a WebRTC call](realtime_webrtc#billing-and-limits) will never wait. Default is 5.0.
| REALTIME_WEBSOCKET_MAX_MESSAGE_SIZE_BYTES | Maximum size in bytes for WebSocket messages in realtime connections. Default is None.
| REPLICATE_MODEL_NAME_WITH_ID_LENGTH | Length of Replicate model names with ID. Default is 64
| REPLICATE_POLLING_DELAY_SECONDS | Delay in seconds for Replicate polling operations. Default is 0.5
| REQUEST_TIMEOUT | Timeout in seconds for requests. Default is 6000
| RESET_BUDGET_JOB_BATCH_SIZE | Maximum rows the budget reset job reads and commits per transaction. Default is 500
| RESET_BUDGET_JOB_MAX_CHUNKS_PER_RUN | Maximum batches each budget reset phase processes per run; leftovers wait for the next run. Default is 100
| RESPONSES_SESSION_LOOKUP_MAX_ATTEMPTS | How many times `/v1/responses` looks up the session behind a `previous_response_id` before giving up, so a follow-up sent right after the previous turn does not beat that turn's spend log to the database. Default is 3
| RESPONSES_SESSION_LOOKUP_RETRY_INTERVAL | Seconds to wait between those session lookup attempts. Default is 0.2
| ROOT_REDIRECT_URL | URL to redirect root path (/) to when DOCS_URL is set to something other than "/" (DOCS_URL is "/" by default)
| ROUTER_MAX_FALLBACKS | Maximum number of fallbacks for router. Default is 5
| RUBRIK_API_KEY | Bearer token for authenticating with the Rubrik webhook service
| RUBRIK_BATCH_SIZE | Number of log entries to buffer before flushing to Rubrik. Default is 512
| RUBRIK_SAMPLING_RATE | Fraction of requests to log to Rubrik (0.0 to 1.0). Default is 1.0
| RUBRIK_WEBHOOK_URL | Base URL of the Rubrik webhook service for tool blocking and batch logging
| RUNWAYML_DEFAULT_API_VERSION | Default API version for RunwayML service. Default is "2024-11-06"
| RUNWAYML_POLLING_TIMEOUT | Timeout in seconds for RunwayML image generation polling. Default is 600 (10 minutes)
| S3_VECTORS_DEFAULT_DIMENSION | Default vector dimension for S3 Vectors RAG ingestion. Default is 1024
| S3_VECTORS_DEFAULT_DISTANCE_METRIC | Default distance metric for S3 Vectors RAG ingestion. Options: "cosine", "euclidean". Default is "cosine"
| SECRET_MANAGER_REFRESH_INTERVAL | Refresh interval in seconds for secret manager. Default is 86400 (24 hours)
| SEMANTIC_CACHE_EMBEDDING_TIMEOUT_SECONDS | Deadline in seconds for the embedding call a semantic cache makes before each request. Exceeding it skips the cache instead of holding the request. Default is 5.0
| SERVER_ROOT_PATH | Root path for the server application
| SEND_USER_API_KEY_ALIAS | Flag to send user API key alias to Zscaler AI Guard. Default is False
| SEND_USER_API_KEY_TEAM_ID | Flag to send user API key team ID to Zscaler AI Guard. Default is False
| SEND_USER_API_KEY_USER_ID | Flag to send user API key user ID to Zscaler AI Guard. Default is False
| SET_VERBOSE | [DEPRECATED] Use `LITELLM_LOG` instead with values "INFO", "DEBUG", or "ERROR". See [debugging docs](./debugging)
| SINGLE_DEPLOYMENT_TRAFFIC_FAILURE_THRESHOLD | Minimum number of requests to consider "reasonable traffic" for single-deployment cooldown logic. Default is 1000
| SLACK_DAILY_REPORT_FREQUENCY | Frequency of daily Slack reports (e.g., daily, weekly)
| SLACK_WEBHOOK_URL | Webhook URL for Slack integration
| SMTP_HOST | Hostname for the SMTP server
| SMTP_PASSWORD | Password for SMTP authentication (do not set if SMTP does not require auth)
| SMTP_PORT | Port number for SMTP server
| SMTP_SENDER_EMAIL | Email address used as the sender in SMTP transactions
| SMTP_SENDER_LOGO | Logo used in emails sent via SMTP
| SMTP_TIMEOUT | Timeout in seconds for SMTP connections and operations (default: 30)
| SMTP_TLS | Flag to enable or disable TLS for SMTP connections
| SMTP_USE_SSL | Set to "True" to force implicit SSL (SMTP_SSL) on any port. Not needed for port 465, which uses implicit SSL automatically; other ports use STARTTLS by default (see SMTP_TLS)
| SMTP_USERNAME | Username for SMTP authentication (do not set if SMTP does not require auth)
| SENDGRID_API_KEY | API key for SendGrid email service
| RESEND_API_KEY | API key for Resend email service
| SENDGRID_SENDER_EMAIL | Email address used as the sender in SendGrid email transactions 
| SPEND_LOGS_URL | URL for retrieving spend logs
| SPEND_LOG_CLEANUP_BATCH_SIZE | Number of logs deleted per batch during cleanup. Default is 1000
| SPEND_LOG_SIZE_CHECK_INTERVAL | Default for `maximum_spend_logs_size_check_interval`, how often the spend-log size rule runs when `maximum_spend_logs_size` is set. Default is `1d`. See [spend log deletion](spend_logs_deletion)
| SPEND_LOG_SIZE_CLEANUP_RECHECK_BATCHES | Batches a size-triggered run deletes between two progress checks. Default is 10
| STALE_OBJECT_CLEANUP_BATCH_SIZE | Max number of stale managed objects updated per cleanup cycle. Default is 1000
| SSL_CERTIFICATE | Path to the SSL certificate file
| SSL_ECDH_CURVE | ECDH curve for SSL/TLS key exchange (e.g., 'X25519' to disable PQC).
| SSL_SECURITY_LEVEL | [BETA] Security level for SSL/TLS connections. E.g. `DEFAULT@SECLEVEL=1`
| SSL_VERIFY | Flag to enable or disable SSL certificate verification
| SSL_CERT_FILE | Path to the SSL certificate file for custom CA bundle
| SUPABASE_KEY | API key for Supabase service
| SUPABASE_URL | Base URL for Supabase instance
| STORE_MODEL_IN_DB | If true, enables storing model + credential information in the DB. 
| STORE_PROMPTS_IN_SPEND_LOGS | Flag to persist the request and response payloads of each call on its SpendLogs row, so prompts and completions are visible in the logs UI. Environment equivalent of `general_settings.store_prompts_in_spend_logs`; either source enabling it is enough. **Default is False**
| SWAGGER_URL | <SinceVersion v="1.112.0" /> Path to Swagger UI. Defaults to `/swagger`, or `/swagger/ui` if Scalar or the OpenAPI schema already uses `/swagger`.
| SYSTEM_MESSAGE_TOKEN_COUNT | Token count for system messages. Default is 4
| TEST_EMAIL_ADDRESS | Email address used for testing purposes
| TOGETHER_AI_4_B | Size parameter for Together AI 4B model. Default is 4
| TOGETHER_AI_8_B | Size parameter for Together AI 8B model. Default is 8
| TOGETHER_AI_21_B | Size parameter for Together AI 21B model. Default is 21
| TOGETHER_AI_41_B | Size parameter for Together AI 41B model. Default is 41
| TOGETHER_AI_80_B | Size parameter for Together AI 80B model. Default is 80
| TOGETHER_AI_110_B | Size parameter for Together AI 110B model. Default is 110
| TOGETHER_AI_EMBEDDING_150_M | Size parameter for Together AI 150M embedding model. Default is 150
| TOGETHER_AI_EMBEDDING_350_M | Size parameter for Together AI 350M embedding model. Default is 350
| TOKEN_COUNTER_MAX_CONCURRENT_COUNTS | Local token counts each worker process runs at the same time before the rest queue. Default is 4
| TOKEN_COUNTER_MAX_EXACT_CHARS | Characters per string above which the local token counter tokenizes 16 evenly spaced samples that together total that many characters and scales the count by the string's length. Default is 4000000
| TOOL_CHOICE_OBJECT_TOKEN_COUNT | Token count for tool choice objects. Default is 4
| TOOL_POLICY_CACHE_TTL_SECONDS | TTL in seconds for caching tool policy guardrail results. Default is 60
| UI_LOGO_PATH | Path to the logo image used in the UI
| UI_LOGO_PATH_DARK | Path to the logo image used in the UI in dark mode. Falls back to UI_LOGO_PATH when unset
| UI_PASSWORD | Password for the built-in Admin UI login. If unset, the master key is accepted as the password. This is a shared cleartext admin credential meant for bootstrapping only; create per-user admin accounts and set `general_settings.disable_env_credential_login: true` to turn this login path off. [Disable environment credential login](./ui#5-create-your-own-admin-account-and-disable-environment-credential-login)
| UI_USERNAME | Username for the built-in Admin UI login. Default `admin`. Ignored when `disable_env_credential_login` is enabled
| UPSTREAM_LANGFUSE_DEBUG | Deprecated and ignored: upstream Langfuse forwarding was removed when the `langfuse` callback moved to Langfuse SDK v4. Setting `UPSTREAM_LANGFUSE_SECRET_KEY` logs a startup warning
| UPSTREAM_LANGFUSE_HOST | Deprecated and ignored: upstream Langfuse forwarding was removed when the `langfuse` callback moved to Langfuse SDK v4. Setting `UPSTREAM_LANGFUSE_SECRET_KEY` logs a startup warning
| UPSTREAM_LANGFUSE_PUBLIC_KEY | Deprecated and ignored: upstream Langfuse forwarding was removed when the `langfuse` callback moved to Langfuse SDK v4. Setting `UPSTREAM_LANGFUSE_SECRET_KEY` logs a startup warning
| UPSTREAM_LANGFUSE_RELEASE | Deprecated and ignored: upstream Langfuse forwarding was removed when the `langfuse` callback moved to Langfuse SDK v4. Setting `UPSTREAM_LANGFUSE_SECRET_KEY` logs a startup warning
| UPSTREAM_LANGFUSE_SECRET_KEY | Deprecated and ignored: upstream Langfuse forwarding was removed when the `langfuse` callback moved to Langfuse SDK v4. Setting `UPSTREAM_LANGFUSE_SECRET_KEY` logs a startup warning
| USAGE_TOP_API_KEYS_LIMIT | Max number of API keys (ranked by spend) listed in the Admin Usage aggregated activity response. Totals and the model, provider, MCP and endpoint rollups always cover every key. **Default is 100**
| USE_AWS_KMS | Flag to enable AWS Key Management Service for encryption
| USE_DDPROFILER | Flag to start the Datadog continuous profiler when the proxy boots. Independent of `USE_DDTRACE`. **Default is False**
| USE_DDTRACE | Flag to enable Datadog tracing. Runs `ddtrace.patch_all()` at proxy startup and swaps LiteLLM's internal no-op tracer for the real ddtrace tracer, so LiteLLM's own spans are emitted too. **Default is False**
| USE_LITELLM_PROXY | Flag to route every `litellm` SDK completion call through a LiteLLM proxy by default, which lets model names stay in their original provider format such as `gemini/gemini-3.5-flash`. Environment equivalent of `litellm.use_litellm_proxy = True`. **Default is False**
| USE_V2_MIGRATION_RESOLVER | Flag selecting which resolver applies database migrations at startup. The v2 resolver skips the diff-and-force recovery that caused schema thrashing when two LiteLLM versions ran migrations against the same database during a rolling deploy. Set to `false` to fall back to the legacy v1 resolver. **Default is True**
| USE_PRISMA_MIGRATE | Removed in [PR #13555](https://github.com/BerriAI/litellm/pull/13555); `prisma migrate deploy` is now the default. Setting this has no effect and it is safe to remove.
| VANTAGE_API_KEY | API key for Vantage cost-import integration
| VANTAGE_BASE_URL | Base URL for Vantage API. Default is `https://api.vantage.sh`
| VANTAGE_EXPORT_FREQUENCY | Export frequency for Vantage — `hourly` (default), `daily`, or `interval`
| VANTAGE_EXPORT_INTERVAL_SECONDS | Interval in seconds when VANTAGE_EXPORT_FREQUENCY is `interval`
| VANTAGE_INTEGRATION_TOKEN | Vantage integration token for the cost-import endpoint
| WANDB_API_KEY | API key for Weights & Biases (W&B) logging integration
| WANDB_HOST | Host URL for Weights & Biases (W&B) service
| WANDB_PROJECT_ID | Project ID for Weights & Biases (W&B) logging integration
| WEBHOOK_URL | URL for receiving webhooks from external services
| SPEND_LOG_RUN_LOOPS | Constant for setting how many runs of 1000 batch deletes should spend_log_cleanup task run
| SPEND_LOG_CLEANUP_BATCH_SIZE | Number of logs deleted per batch during cleanup. Default is 1000
| SPEND_LOG_SIZE_CHECK_INTERVAL | Default for `maximum_spend_logs_size_check_interval`, how often the spend-log size rule runs when `maximum_spend_logs_size` is set. Default is `1d`. See [spend log deletion](spend_logs_deletion)
| SPEND_LOG_SIZE_CLEANUP_RECHECK_BATCHES | Batches a size-triggered run deletes between two progress checks. Default is 10
| SPEND_LOG_PARTITION_INTERVAL | Granularity of LiteLLM_SpendLogs partitions when the table is partitioned: day, week, or month. Default is day
| SPEND_LOG_PARTITION_PRECREATE_AHEAD | Number of future spend-log partitions to pre-create on each cleanup run. Default is 7
| SPEND_LOG_QUEUE_POLL_INTERVAL | Polling interval in seconds for spend log queue. Default is 2.0
| SPEND_LOG_QUEUE_SIZE_THRESHOLD | Threshold for spend log queue size before processing. Default is 100
| SPEND_LOG_WRITE_BATCH_MAX_BYTES | Max serialized payload, in bytes, of a single spend-log write statement sent to the database. Also bounds each `LiteLLM_SpendLogToolIndex` and `LiteLLM_SpendLogGuardrailIndex` write statement, which fan out to one row per tool or guardrail per request. Bounds the Prisma query engine's resident memory, which is a high-water mark set by the largest statement it executes. Lower it if pods store prompts and responses and you need a tighter memory floor. Default is 2000000
| SPEND_LOG_WRITE_BATCH_MAX_ROWS | Max rows in a single spend-log, tool index, or guardrail index write statement, applied alongside `SPEND_LOG_WRITE_BATCH_MAX_BYTES` so whichever budget binds first splits the statement. The query engine costs memory per row as well as per byte, so this is the budget that binds when `store_prompts_in_spend_logs` is off and rows are small. Raise it to trade memory for fewer round trips. Default is 100
| SPEND_ROLLUP_LOCK_TIMEOUT_MS | Longest time, in milliseconds, a daily spend rollup transaction (`LiteLLM_DailyUserSpend`, `LiteLLM_DailyToolSpend`, `LiteLLM_DailyModelUsage`, per-entity spend increments) may wait for a row another pod is updating before Postgres cancels the statement (`lock_timeout`, SQLSTATE 55P03). A cancelled statement never applied, so the writer requeues its rows for the next flush and the pooled connection is released instead of staying pinned behind the holder. Lower it when a fleet shares a few hot rollup rows and pods report `too many clients already`; raise it if flush logs show lock timeouts on a healthy database. Default is 5000
| SPEND_LOG_QUEUE_MAX_BYTES | Memory budget, in bytes, for spend logs waiting in memory to be written. When the database is unreachable the failed batch is requeued instead of dropped, so the queue grows for as long as the outage lasts; past this budget the oldest logs are dropped and an error is logged. Raise it to keep more spend through a longer outage, lower it on memory-constrained pods, especially when prompts and responses are stored in spend logs. Default is 64000000
| SPEND_LOG_CLEANUP_MAX_CONSECUTIVE_BATCH_FAILURES | Number of consecutive batch failures tolerated before the spend log cleanup run aborts. Default is 3
| SPEND_LOG_CLEANUP_BATCH_FAILURE_BACKOFF_SECONDS | Backoff in seconds between failed spend log cleanup batches. Default is 0.5
| SPEND_LOG_CLEANUP_RUN_BUDGET_SECONDS | Wall-clock budget in seconds for a whole spend log cleanup run, shared across every table it cleans. The run stops when the budget is spent and resumes from the same cutoff on the next tick. Sets the default for `general_settings.maximum_spend_logs_cleanup_run_budget`, which overrides it when set. Default is 300
| SPEND_LOG_CLEANUP_BATCH_TIMEOUT_SECONDS | Postgres `statement_timeout` and `lock_timeout` in seconds applied to every statement a spend log cleanup run issues, so no single statement holds a lock while user traffic queues behind it. Sets the default for `general_settings.maximum_spend_logs_cleanup_batch_timeout`, which overrides it when set. Default is 30
| SPEND_LOG_CLEANUP_REMAINING_COUNT_CAP | Upper bound on the probe that counts how many expired rows are still waiting, so reporting the backlog cannot itself become a full scan of a large table. Counts saturate at this value. Default is 100000
| SPEND_COUNTER_RESEED_LOCKS_MAX_SIZE | Max size of the per-counter LRU lock dict used to coalesce concurrent spend-counter reseeds from the DB on the enforcement path. Default is 10000.
| COROUTINE_CHECKER_MAX_SIZE_IN_MEMORY | Maximum size for CoroutineChecker in-memory cache. Default is 1000
| DEFAULT_SHARED_HEALTH_CHECK_TTL | Time-to-live in seconds for cached health check results in shared health check mode. Default is 300 (5 minutes)
| DEFAULT_SHARED_HEALTH_CHECK_LOCK_TTL | Time-to-live in seconds for health check lock in shared health check mode. Default is 60 (1 minute)
| ZSCALER_AI_GUARD_API_KEY | API key for Zscaler AI Guard service
| ZSCALER_AI_GUARD_POLICY_ID | Policy ID for Zscaler AI Guard guardrails
| ZSCALER_AI_GUARD_URL | Base URL for Zscaler AI Guard API. Default is https://api.us1.zseclipse.net/v1/detection/execute-policy
