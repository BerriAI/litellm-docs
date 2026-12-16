---
title: What Needs Redis
description: Features that do not work, or do not work correctly, when the LiteLLM proxy runs without Redis.
---

# What Needs Redis

Use Redis when you've got more than one worker process (whether that's via `--num_workers` or multiple replicas).

Almost everything the proxy enforces (rate limits, budgets, cooldowns, cache hits, config changes) is state. With Redis that state is shared so all the workers see the same counters and the same invalidations. Without it each worker has its own copy in memory so a 100 requests per minute limit across 4 workers actually allows 400 to go through, a revoked key will still be valid on the workers that didn't process the revocation and cache hits only ever make it to the worker that happened to store the response.

The Admin UI will show a banner if no Redis is configured. If you deliberately run a single worker then set `LITELLM_DISABLE_NO_REDIS_WARNING=true` to hide it.

## Configure Redis

See [Set Up Redis](/docs/proxy/caching_redis) for provisioning and connection settings.

```yaml
router_settings:
  redis_host: os.environ/REDIS_HOST
  redis_port: os.environ/REDIS_PORT
  redis_password: os.environ/REDIS_PASSWORD

litellm_settings:
  cache: True
  cache_params:
    type: redis
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
    password: os.environ/REDIS_PASSWORD
```

No Redis in the config and the proxy will still build the Redis that shares the rate limits and the batch token pools across workers from `REDIS_HOST` and `REDIS_PORT` or `REDIS_URL` as long as that Redis answers at startup. Router state and response caching will only use Redis if the config tells it to (as per the above). The `router_settings` block is for router state (cooldowns, usage and latency based routing) and the cache block is for response caching and everything else that is coordinated proxy wide (rate limits, budgets, cache invalidation, the pod lock). Configure both. For cluster and sentinel deployments and for the case where you want to point your coordination at a different Redis to your response cache with `general_settings.coordination_redis`, see [Redis and Valkey](./caching_redis.md).

## What breaks without Redis

| Feature | Without Redis |
| --- | --- |
| Key, team, user and end-user rate limits (tpm, rpm, max parallel requests) | Counted per worker so the effective limit is x'd by the number of workers. |
| [Dynamic rate limits](./dynamic_rate_limit.md) and [rate limit tiers](./rate_limit_tiers.md) | Identical per-worker split; each worker independently re-computes the tier's share of capacity. |
| Key, team and user budgets | Spend is held back and accounted for per worker so concurrent requests on different workers can effectively overrun a hard budget before the database has a chance to catch up. |
| [Provider budget routing](./provider_budget_routing.md) and [tag budgets](./tag_budgets.md) | Per-worker spend windows so a provider or tag can go over its budget by pretty much the number of workers. |
| `usage-based-routing-v2` and `latency-based-routing` | Routing decisions are based solely on the traffic the worker has seen, which leads to skewed load balancing and a degradation of TPM/RPM aware placement. |
| Deployment cooldowns | A deployment which has failed on one worker will have its cooldown in effect only on that worker and will therefore remain in rotation on the others. |
| [Response caching](./caching.md) | Cache entries remain local to the worker that created them so the hit rate comes down by approximately the number of workers. You need Redis for semantic caching. |
| Virtual key and team cache invalidation | Key deletes, budget edits and team membership changes only propagate to other workers when their local cache entry expires. |
| Config changes stored in the database (i.e. models added, deleted or edited in the UI, or settings changes) | Other workers will pick them up on their next periodic reload rather than immediately. |
| [Redis transaction buffer](./prod.md#redis-transaction-buffer) for spend writes | Unavailable. Every worker writes the spend updates directly to the database (which is the failure mode that the buffer is there to prevent at high traffic). |
| Scheduled jobs (budget resets, key rotation, expired session cleanup, database spend flush) | The pod lock which elects a single runner requires Redis, so every worker runs the job and they all contend on the same rows. [Spend log cleanup](./spend_logs_deletion.md#when-the-job-runs) is the only exception in that it coordinates via the `LiteLLM_ScheduledJobRun` table in Postgres and runs once per schedule (with or without Redis). |
| [Shared health checks](./shared_health_check.md) | Every worker runs its own background health checks against every deployment, multiplying provider health traffic. |
| [Request prioritization](../scheduler.md) | The priority queue is per worker so ordering only applies to requests that end up on the same worker. |
| SSO and `litellm login` from the CLI | The login flow can fail if the browser redirect ends up on a different worker to the one that initiated it. |
| [MCP](../mcp_oauth.md) outbound OAuth credentials | Tokens are cached per worker so each worker refreshes independently. A provider that rotates refresh tokens on use can therefore invalidate the others. |
| Background responses and polling | A polled response is readable only on the worker that produced it. |
| [Per-model batch token pools](../batches.md#shared-pool-per-model) | Each worker maintains its own pool so the effective limit is pool x number of workers. A batch whose end another worker serves remains charged until its reservation expires after 8 days. |
