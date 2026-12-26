# Shared Health Check State Across Pods

This feature enables coordination of health checks across multiple LiteLLM proxy pods to avoid duplicate health checks and reduce costs.

## Overview

When running multiple LiteLLM proxy pods (e.g., in Kubernetes), each pod typically runs its own independent health checks on every model. This can result in:

- **Duplicate health checks** across pods
- **Increased costs** for expensive models (e.g., Gemini 3.1 Pro)
- **Redundant monitoring/logging noise**
- **Inefficient resource usage**

Shared health checks are on by default once `background_health_checks: true` is set. Pods coordinate through Redis when the [coordination Redis](./coordination_redis) is configured, and through the proxy's Postgres database when it is not. With neither, every pod runs its own checks as before. Set `use_shared_health_check: false` to go back to independent checks on every pod.

The shared health check state feature solves this by:

- **Coordinating health checks** across pods using Redis, or Postgres when Redis is absent
- **Caching results** with configurable TTL
- **Using distributed locks** to ensure only one pod runs health checks at a time
- **Allowing other pods** to read cached results instead of running redundant checks

## How It Works

### 1. Lock Acquisition
When a pod needs to run health checks:
- It attempts to acquire a Redis lock
- If successful, it runs the health checks
- If failed, it waits briefly and checks for cached results

### 2. Result Caching
After running health checks:
- Results are cached in Redis with a configurable TTL
- Other pods can read these cached results
- Cache includes timestamp and pod ID for tracking

### 3. Coordination Through Postgres
Without Redis, pods coordinate through the database:
- One pod claims each `health_check_interval` and runs the health checks
- It saves the healthy and unhealthy results to the database
- The other pods read those results instead of calling the provider
- A pod still checks any deployment of its own that the saved results do not cover

### 4. Fallback Behavior
If Redis is unavailable, the cache is expired, or the saved results cannot be read from Postgres:
- Pods fall back to running health checks locally
- System continues to function normally

## Configuration

### Shared Health Check

`use_shared_health_check` defaults to `true`, so this config shares health checks with or without the `coordination_redis` block:

```yaml
general_settings:
  # Enable background health checks (required)
  background_health_checks: true
  
  # Health check interval (seconds)
  health_check_interval: 300  # 5 minutes

  # Optional. Without it, pods coordinate through the Postgres database
  coordination_redis:
    host: your-redis-host
    port: 6379
    password: your-redis-password
```

Shared health checks run on the proxy's [coordination Redis](./coordination_redis), which is configured independently of the LLM response cache.

### Environment Variables

The feature is turned off only via `general_settings.use_shared_health_check: false` in the config file; there is no environment variable for it. The cache and lock TTLs can be tuned with environment variables:

```bash
# Health check TTL (seconds)
export DEFAULT_SHARED_HEALTH_CHECK_TTL=300

# Lock TTL (seconds)
export DEFAULT_SHARED_HEALTH_CHECK_LOCK_TTL=60
```

## Requirements

- **Redis or Postgres**: One of them is required for shared state coordination. See [Coordination Redis](./coordination_redis)
- **Background Health Checks**: Must be enabled (`background_health_checks: true`)
- **Multiple Pods**: Most beneficial with 2+ proxy instances

## Cooldowns With `enable_health_check_routing`

When `enable_health_check_routing` is on, a failed health check counts toward `allowed_fails` (or the matching `allowed_fails_policy` limit), and the deployment cools down once the limit is passed. With independent checks every worker of every pod adds one failure per interval. With shared checks there is one real probe per interval, so it counts as one failure. This has two effects.

A single failed probe no longer cools down a healthy deployment, because one blip is counted once and not once per worker.

A provider that keeps failing its health checks cools down later. It takes more failed intervals than `allowed_fails` to start a cooldown from health checks alone. In one test with 4 workers, a shared router Redis, a 30 second interval, and `allowed_fails: 3`, the cooldown started after about 90 seconds, where independent checks took about 2 seconds. Failed user requests still count toward the limit, so a provider that fails real traffic cools down as fast as before.

Two setups can stop health checks from starting a cooldown at all. The failure count expires after `cooldown_time`, so when `cooldown_time` is shorter than `health_check_interval` the count resets before the next check. Keep `cooldown_time` well above `health_check_interval` so that failures from several intervals add up. Pods that share one Postgres database but each have their own router Redis also keep separate counts, and only the pod that ran the check counts the failure. Point every pod at the same router Redis, or use independent checks.

If you rely on health checks to take a failing provider out of rotation quickly, set `use_shared_health_check: false`. Every pod then probes every deployment each interval, which costs more on paid models such as image generation.

## API Endpoints

### Check Shared Health Check Status

```bash
GET /health/shared-status
```

Returns information about the shared health check coordination:

```json
{
  "shared_health_check_enabled": true,
  "status": {
    "pod_id": "pod_1703123456789",
    "redis_available": true,
    "lock_ttl": 60,
    "cache_ttl": 300,
    "lock_owner": "pod_1703123456788",
    "lock_in_progress": true,
    "cache_available": true,
    "cache_age_seconds": 45.2,
    "last_checked_by": "pod_1703123456788"
  }
}
```

## Monitoring

### Health Check Status

Monitor the shared health check status to ensure proper coordination:

```bash
curl -H "Authorization: Bearer your-api-key" \
  http://your-proxy-host/health/shared-status
```

### Logs

Look for these log messages:

```
INFO: Initialized shared health check manager
INFO: Pod pod_123 acquired health check lock
INFO: Pod pod_123 released health check lock
INFO: Cached health check results for 5 healthy and 0 unhealthy endpoints
DEBUG: Using cached health check results
```

## Troubleshooting

### Common Issues

#### 1. Shared Health Check Not Working

**Symptoms**: Each pod still runs independent health checks

**Solutions**:
- Verify Redis or the Postgres database is configured and accessible
- Check that `use_shared_health_check: false` is not set
- Ensure `background_health_checks: true` is enabled
- Check Redis connectivity in logs

#### 2. Redis Connection Issues

**Symptoms**: Health checks fall back to local execution

**Solutions**:
- Verify Redis host, port, and credentials
- Check network connectivity between pods and Redis
- Monitor Redis server logs for errors

#### 3. Lock Not Released

**Symptoms**: One pod holds the lock indefinitely

**Solutions**:
- Lock has automatic TTL (default 60 seconds)
- Check pod logs for lock release messages
- Verify Redis TTL settings

### Debug Mode

Enable debug logging to see detailed coordination:

```yaml
general_settings:
  set_verbose: true
```

## Performance Impact

### Benefits

- **Reduced API calls**: Only one pod runs health checks per interval
- **Lower costs**: Especially significant for expensive models
- **Better resource utilization**: Less redundant work across pods
- **Cleaner monitoring**: Reduced noise in logs and metrics

### Overhead

- **Redis operations**: Minimal overhead for lock/cache operations
- **Network latency**: Small delay for Redis communication
- **Memory usage**: Negligible additional memory usage

## Best Practices

### 1. Redis Configuration

- Use Redis with persistence enabled
- Configure appropriate memory limits
- Set up Redis monitoring and alerts

### 2. TTL Settings

- Set `health_check_interval` to your desired check frequency
- Use default TTL values unless you have specific requirements
- Consider model-specific timeouts for expensive models

### 3. Monitoring

- Monitor shared health check status endpoint
- Set up alerts for Redis connectivity issues
- Track health check costs and frequency

### 4. Scaling

- Feature works with any number of pods
- More pods = better coordination benefits
- Consider Redis cluster for high availability

## Example Configuration

### Complete Example

```yaml
# proxy_config.yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      health_check_timeout: 30  # 30 second timeout for health checks

general_settings:
  # Enable background health checks
  background_health_checks: true
  
  # Enable shared health check coordination
  use_shared_health_check: true
  
  # Health check interval (5 minutes)
  health_check_interval: 300
  
  # Health check details
  health_check_details: true

  # Redis configuration
  coordination_redis:
    host: redis-cluster.example.com
    port: 6379
    password: os.environ/REDIS_PASSWORD
    ssl: true
```

### Kubernetes Example

```yaml
# deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: litellm-proxy
spec:
  replicas: 3  # Multiple pods for coordination
  template:
    spec:
      containers:
      - name: litellm-proxy
        image: docker.litellm.ai/berriai/litellm:latest
        args: ["--config", "/app/proxy_config.yaml"]  # config sets use_shared_health_check: true
        env:
        - name: REDIS_HOST
          value: "redis-service"
        - name: REDIS_PASSWORD
          valueFrom:
            secretKeyRef:
              name: redis-secret
              key: password
```

## Migration

### From Independent Health Checks

1. **Connect Redis or Postgres**: Ensure one of them is configured and accessible
2. **Enable Background Health Checks**: Set `background_health_checks: true`
3. **Deploy**: Update your proxy configuration
4. **Monitor**: Check `/health/shared-status` endpoint

### Rollback

To disable shared health check:

```yaml
general_settings:
  use_shared_health_check: false
  # background_health_checks can remain true for independent checks
```

## Related Features

- [Background Health Checks](./health.md#background-health-checks)
- [Redis Caching](./caching_redis.md)
- [Redis Transaction Buffer](./prod.md#redis-transaction-buffer)
- [Health Check Endpoints](./health.md#other-health-endpoints)
