---
title: Cache Controls
description: Control what the LiteLLM proxy caches and for how long, per request, per virtual key, and proxy-wide.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SinceVersion from '@site/src/components/SinceVersion';

# Cache Controls

Once caching is on it applies to every supported call type. This page covers narrowing that: per
request with a `cache` object in the body, per virtual key with key metadata, and proxy-wide with
`cache_params`.

## Dynamic Cache Controls

| Parameter   | Type             | Description                                                                                                        |
| ----------- | ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| `ttl`       | _Optional(int)_  | Will cache the response for the user-defined amount of time (in seconds)                                           |
| `s-maxage`  | _Optional(int)_  | Will only accept cached responses that are within user-defined range (in seconds)                                  |
| `no-cache`  | _Optional(bool)_ | If true it will skip the cache lookup and fetch a fresh response. The response will still be written to the cache. |
| `no-store`  | _Optional(bool)_ | When true, the response is not written to the cache                                                                |
| `namespace` | _Optional(str)_  | Will cache the response under a user-defined namespace                                                             |

Each cache parameter can be controlled on a per-request basis. Here are examples for each parameter:

### `ttl`

Set how long (in seconds) to cache a response.

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "ttl": 300  # Cache response for 5 minutes
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"ttl": 300},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `s-maxage`

Only accept cached responses that are within the specified age (in seconds).

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "s-maxage": 600  # Only use cache if less than 10 minutes old
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"s-maxage": 600},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `no-cache`

Skip the cache lookup and get a fresh response. The fresh response will still be written to the cache, so set `no-store` as well to ensure the request doesn't get into the cache at all.

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "no-cache": True  # Skip cache check, get fresh response
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"no-cache": true},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `no-store`

Will not store the response in cache.

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "no-store": True  # Don't cache this response
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"no-store": true},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `namespace`

Store the response under a specific cache namespace.

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_body={
        "cache": {
            "namespace": "my-custom-namespace"  # Store in custom namespace
        }
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"namespace": "my-custom-namespace"},
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

### `Cache-Control` request header

Clients that cannot add a `cache` field to the body can send the standard HTTP `Cache-Control` request header instead. <SinceVersion v="1.112.0" /> The proxy reads `no-cache` and `no-store` from it and applies them like the body controls above.

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    api_key="your-api-key",
    base_url="http://0.0.0.0:4000"
)

chat_completion = client.chat.completions.create(
    messages=[{"role": "user", "content": "Hello"}],
    model="{{openai_small}}",
    extra_headers={"Cache-Control": "no-cache"}  # Skip the cached response for this request
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Cache-Control: no-cache" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Hello"}
    ]
  }'
```

</TabItem>
</Tabs>

Only `no-cache` and `no-store` are read from the header, and all the other directives (`max-age`, `s-maxage` etc.) are simply ignored. A value in the body's `cache` field takes precedence over the header. If a virtual key has `allowed_cache_controls` set then a header directive which is not in that list is ignored rather than rejected. Cache controls in a key's metadata (as described below) take precedence over the header in the same way as they do over the body. For a key with `cache` metadata the header is only honored if the body also sends `"use-cache": true`. So a client which can set only the header has that header ignored on such a key.

Some HTTP clients (Postman for example) will send `Cache-Control: no-cache` on every request by default, so they'll never get a cached response unless their key is configured to ignore the header as described above.

## Per-key cache controls

Set the `cache` field in a virtual key's metadata and the proxy will apply that to every request
made via that key, so no changes are required on the client side. That's the normal way of keeping
one class of traffic out of the cache and leaving caching on everywhere else. To do that you'd need
to set both `no-cache` and `no-store`. `no-cache` alone just skips the cache read and the key's
responses are still written to the cache.

```shell
curl http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "metadata": {"cache": {"no-cache": true, "no-store": true}}
  }'
```

Supported key-level cache controls: `ttl`, `s-maxage`, `no-cache`, `no-store`. A key can also set
`"use-cache": false` which is not applied to requests but does cause the request's controls and its
`use-cache` to be dropped (as per the description below). On a `default_on` proxy that key's
requests are still cached. A key's own `"use-cache": true` is ignored, so on a `default_off` proxy
each request still has to send it unless a `cache_params` setting turns caching on (as described
below).

If the key also sets `allowed_cache_controls` then put in the list every control that its `cache`
sets (i.e. `no-cache` and `no-store` in this case) or leave the list blank. An empty list also has
the effect of removing the restriction as to which controls a client may send. The proxy currently
checks the key's own controls against that list as well, so if one of them is missing from the list
then all requests on that key will fail with a 403.

When a key sets `cache` the request's own cache controls only count if the request has opted in with
`"use-cache": true`. <SinceVersion v="1.111.0" /> The key's controls are then added on top and win
if both set the same control. A request that doesn't send `"use-cache": true` has its own cache
controls dropped and only the key's apply. The controls in the `Cache-Control` header are subject to
the same rules as the body's `cache` field. A key with `"no-cache": true` or `"use-cache": false`
will drop the request's controls and its `use-cache` as well. So on a
[`default_off`](#set-caching-default-off-opt-in-only) proxy the key's requests will never be cached
(apart from the `cache_params` case described below). If the key also sets `allowed_cache_controls`
then the request's controls only count if every one of them (including `use-cache`) is in that list.
Otherwise they are dropped with no error and the request is answered as if it had sent no `cache`
field.

A `cache_params` setting with `"enabled": true` in the metadata of the key (or its user or its team)
will enable caching without `use-cache` even on a `default_off` proxy. <SinceVersion v="1.113.0" />
This is the metadata `cache_params` that is saved by the Response cache setting on a key/user/team
page in the Admin UI, separate to the proxy-wide `cache_params` under `litellm_settings`. For a key
it would look like this:

```json
{"metadata": {"cache_params": {"enabled": true}}}
```

On such a proxy with an exact cache a key with
`no-cache` or `"use-cache": false` will still remain out. With a semantic cache the setting takes
precedence over the key's `"use-cache": false`, and a key with only `no-cache` will still write its
responses. On a `default_on` proxy the setting has no effect on those keys. A key with both
`no-cache` and `no-store` will remain out in all cases.

<SinceVersion v="1.113.0" /> The request's `namespace` is always dropped on a key with `cache`
metadata.

## Per-model cache controls

Set `cache` under a model's `litellm_params` and the proxy applies it to every request routed to that deployment, so clients need no changes. It takes the same controls as the request body: `ttl`, `s-maxage`, `no-cache`, `no-store`. A model with no `cache` setting uses the proxy-wide cache settings.

```yaml
model_list:
  - model_name: cached-long
    litellm_params:
      model: openai/gpt-4o
      cache: {ttl: 3600}          # cache for 1 hour
  - model_name: cached-short
    litellm_params:
      model: openai/gpt-4o-mini
      cache: {ttl: 60}            # cache for 1 minute
  - model_name: uncached
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      cache: {no-cache: true, no-store: true}   # never read from or write to the cache
      allowed_response_cache_overrides: []   # clients cannot change this
  - model_name: default
    litellm_params:
      model: openai/gpt-4o        # no cache setting, uses litellm_settings

litellm_settings:
  cache: true
```

The setting is per deployment. When several deployments share one `model_name`, repeat it on each of them.

A model that sets `allowed_response_cache_overrides` also decides caching for its fallbacks. When a request for that model is served by a fallback model with no `allowed_response_cache_overrides` of its own, the requested model's `cache` controls apply over the fallback's, and the fallback keeps any control the requested model does not set. When the fallback has its own `allowed_response_cache_overrides`, the stricter value of each control holds: `no-cache` or `no-store` set on either model stays on, and the shorter lifetime wins. A request control is honored only if both models allow it. A model without `allowed_response_cache_overrides` leaves each fallback on the fallback's own settings.

A virtual key's own `cache` controls still apply on a model with `allowed_response_cache_overrides` provided they are at least as strict as the model's: a key's `no-cache` or `no-store` will still apply on a model whose list doesn't include those controls, and a key's `ttl` or `s-maxage` will apply where the model has set the same control to an equal or longer lifetime. Any key control which would relax the model's rule is simply ignored and is named in the response header as with any other.

### Choose which controls a client may override

The model's `cache` and the request's `cache` are merged one control at a time. The model's value is the default for each control, and by default a request overrides the controls it sends and leaves the others in place. A request that sends `"cache": {"ttl": 600}` to the `uncached` model above would change the `ttl` only; `no-cache` and `no-store` stay set.

Add `allowed_response_cache_overrides` under the same `litellm_params` to list the controls a request may set on that model. A request control outside the list is ignored and the model's value is used.

| `allowed_response_cache_overrides` | What a client can change on this model |
|---|---|
| not set | Any control it sends |
| `[]` | Nothing, the model's `cache` is locked |
| `["ttl"]` | Only the `ttl` |
| `["no-cache", "no-store"]` | It can opt out of the cache, but cannot change the `ttl` |

An ignored control is not dropped silently. The response carries an `x-litellm-ignored-cache-controls` header that names every ignored control, and the request still succeeds.

```shell
curl -i http://localhost:4000/v1/chat/completions   -H "Authorization: Bearer $LITELLM_API_KEY"   -H "Content-Type: application/json"   -d '{
    "model": "uncached",
    "messages": [{"role": "user", "content": "Hello"}],
    "cache": {"ttl": 600, "no-store": false}
  }'

# HTTP/1.1 200 OK
# x-litellm-ignored-cache-controls: ttl,no-store
```

This is different to `allowed_cache_controls` on a virtual key which will reject a control outside its list with a 403 (with the exception of a key that has `cache` metadata on it where it will simply drop the request's controls as per [per-key cache controls](#per-key-cache-controls)). It is also nothing to do with a provider's prompt caching (e.g. Anthropic's `cache_control` on a message block) which this setting has no bearing on.

### Order of precedence

Proxy-wide settings in `litellm_settings` determine whether caching is on at all and provide the default `ttl`. A model's `cache` will override those defaults for that model's deployment. The request controls come next and are resolved in this order: the virtual key's metadata, then the body's `cache`, then the `Cache-Control` header. On a key with `cache` metadata the body and header controls only apply if the request is sending `"use-cache": true` (as [per-key cache controls](#per-key-cache-controls) explains). The result will override the model's value for each control the model permits, so a model's `allowed_response_cache_overrides` will also apply to controls which come from the virtual key. Caching will not be turned on by either a request or a key setting if the proxy has no cache configured at all. On a `default_off` proxy a `cache_params` setting can turn caching on (as [per-key cache controls](#per-key-cache-controls) describes).

## Set caching default off (opt in only)

1. **Set `mode: default_off` for caching**

```yaml
model_list:
  - model_name: fake-openai-endpoint
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

# default off mode
litellm_settings:
  set_verbose: True
  cache: True
  cache_params:
    mode: default_off # Key change cache is default_off
```

2. **Opting in to cache when cache is default off**

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
import os
from openai import OpenAI

client = OpenAI(api_key="<litellm-api-key>", base_url="http://0.0.0.0:4000")

chat_completion = client.chat.completions.create(
    messages=[
        {
            "role": "user",
            "content": "Say this is a test",
        }
    ],
    model="{{openai_small}}",
    extra_body = {        # OpenAI python accepts extra args in extra_body
        "cache": {"use-cache": True}
    }
)
```

</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "cache": {"use-cache": true},
    "messages": [
      {"role": "user", "content": "Say this is a test"}
    ]
  }'
```

</TabItem>

</Tabs>

## Control Call Types Caching is on for - (`/chat/completion`, `/embeddings`, etc.)

By default, caching is on for all call types. You can control which call types caching is on for by
setting `supported_call_types` in `cache_params`

**Cache will only be on for the call types specified in `supported_call_types`**

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    supported_call_types:
      ["acompletion", "atext_completion", "aembedding", "atranscription", "aresponses"]
      # /chat/completions, /completions, /embeddings, /audio/transcriptions, /v1/responses
```

### Exclude call types from caching

`excluded_call_types` is merged on LiteLLM `main` in [PR #52902](https://github.com/BerriAI/litellm/pull/52902) and is not in a tagged release yet.

`excluded_call_types` removes call types from `supported_call_types`, or from the default list when `supported_call_types` is not set, and leaves every other call type cached as before. List both `embedding` and `aembedding`, since `/embeddings` on the proxy runs as `aembedding` and the SDK `embedding()` call runs as `embedding`.

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    excluded_call_types: ["embedding", "aembedding"]
```

An excluded call type skips cache reads as well as writes, so entries cached before the exclusion are no longer served. The setting does not delete existing entries; their existing expiration and eviction rules still apply. An unset or empty `excluded_call_types` changes nothing, and `supported_call_types: []` or `null` still caches nothing. Embeddings stay cached by default. See [Keep embeddings from evicting rate limits and spend](./caching_redis.md#keep-embeddings-from-evicting-rate-limits-and-spend) for when to use this.

## Set cache for proxy, but not on the actual llm api call

Use this if you just want to enable features like rate limiting, and loadbalancing across multiple
instances.

Set `supported_call_types: []` to disable caching on the actual api call.

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: redis
    supported_call_types: []
```

## Deleting Cache Keys - `/cache/delete`

To delete a cache key, send a request to `/cache/delete` with the `keys` you want to delete

Example

```shell
curl -X POST "http://0.0.0.0:4000/cache/delete" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{"keys": ["586bf3f3c1bf5aecb55bd9996494d3bbc69eb58397163add6d49537762a7548d", "key2"]}'
```

```shell
# {"status":"success"}
```

### Viewing Cache Keys from responses

You can view the cache_key in the response headers, on cache hits the cache key is sent as the
`x-litellm-cache-key` response headers

```shell
curl -i --location 'http://0.0.0.0:4000/chat/completions' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "user": "ishan",
    "messages": [
        {
        "role": "user",
        "content": "what is litellm"
        }
    ],
}'
```

Response from litellm proxy

```text
date: Thu, 04 Apr 2024 17:37:21 GMT
content-type: application/json
x-litellm-cache-key: 586bf3f3c1bf5aecb55bd9996494d3bbc69eb58397163add6d49537762a7548d

{
    "id": "chatcmpl-9ALJTzsBlXR9zTxPvzfFFtFbFtG6T",
    "choices": [
        {
            "finish_reason": "stop",
            "index": 0,
            "message": {
                "content": "I'm sorr.."
                "role": "assistant"
            }
        }
    ],
    "created": 1712252235,
}

```

## Provider-Specific Optional Parameters Caching

By default, LiteLLM only includes standard OpenAI parameters in cache keys. However, some providers (like Vertex AI) use additional parameters that affect the output but aren't included in the standard cache key generation.

### Enable Provider-Specific Parameter Caching

Add this setting to your `config.yaml` to include provider-specific optional parameters in cache keys:

```yaml
litellm_settings:
  cache: True
  cache_params:
    type: "redis"
  enable_caching_on_provider_specific_optional_params: True  # Include provider-specific params in cache keys
```

## Exact Response Cache Partitioning

<SinceVersion v="1.114.0" /> (also backported to `v1.108.32`, `v1.112.8`, and `v1.113.6`) {/* keep-version-note */}

Exact response cache entries are partitioned by caller identity so one virtual key cannot read another caller's cached responses. By default, entries are scoped per virtual key (`exact_cache_scope: "key"`). Because keys no longer share cached responses by default, expect fewer cache hits after upgrading if multiple keys previously hit each other's cached entries. Set `exact_cache_scope: "team"` under `cache_params` (or via the cache settings API) to share cached responses across keys in the same team:

```yaml
litellm_settings:
  cache: true
  cache_params:
    type: "redis"
    exact_cache_scope: "team"  # "key" (default) or "team"
```

When a request has no team under `exact_cache_scope: "team"`, it falls back to per-key partitioning. Unauthenticated callers or callers without a key or user identity do not share a global cache partition.
