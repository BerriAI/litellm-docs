import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Timeouts

The timeout set in the router is for the duration of the call and that is also passed down to the completion() call level. 

### Global Timeouts

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

model_list = [{...}]

router = Router(model_list=model_list, 
                timeout=30) # raise timeout error if call takes > 30s 

print(response)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
router_settings:
    timeout: 30 # sets a 30s timeout for the entire call
```

**Start Proxy** 

```shell
$ litellm --config /path/to/config.yaml
```

</TabItem>
</Tabs>

`litellm_settings.request_timeout` (or the `REQUEST_TIMEOUT` env var) is the proxy wide default if neither a router nor a deployment timeout is specified. It applies to the native `/v1/responses` and `/v1/messages` streams as well where it caps each wait for the next chunk. A stalled upstream will therefore result in the stream being ended with an error rather than just hanging. See [request timeouts on pass-through routes](./pass_through#request-timeouts) for the full precedence.

### Custom Timeouts & Stream Timeouts (Per Model)

[Try it in the router playground](/router-playground#case=per-model-timeout): a timeout for one slow deployment, before and after.

For each model, you can set `timeout` and `stream_timeout` under `litellm_params`:

- **`timeout`** → maximum time for the *complete response*.  
  Use this to cap long running completions.

- **`stream_timeout`** is the maximum time to wait for each chunk of a streaming response (the first chunk being included). To cap the time to the first model output see [Time to First Output on Streams](#time-to-first-output-on-streams).  
  Use this to abort 'hanging' providers (e.g. Bedrock slow start) and retry with another model.

Some requests simply can't be streamed by the provider (e.g. a `json_schema` response format on a Bedrock model that doesn't have native structured output). LiteLLM will then make a single non-streaming call and send the response back in chunks once it's complete (so no chunks are returned until the full response has been written). These requests use the longer of the `timeout` and `stream_timeout` so a short `stream_timeout` (which is for use when a stream has stalled) will not terminate a slow structured response.

Same rules apply if you call `litellm.completion()`, `litellm.acompletion()` or `litellm.aresponses()` directly via the SDK without going through a Router. Pass `stream_timeout` next to `timeout` and you have a live stream bounded by `stream_timeout`, a call that is not streamed by `timeout` and a faked stream by the longer of the two. The earlier versions of the SDK would ignore `stream_timeout` on direct SDK calls so a short value you set there will now cut off a live stream which takes longer than it to send a chunk.

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 
import asyncio

model_list = [{
    "model_name": "{{openai_small}}",
    "litellm_params": {
        "model": "azure/chatgpt-v-2",
        "api_key": os.getenv("AZURE_API_KEY"),
        "api_version": os.getenv("AZURE_API_VERSION"),
        "api_base": os.getenv("AZURE_API_BASE"),
        "timeout": 300, # sets a 5 minute timeout
        "stream_timeout": 30, # sets a 30s timeout for streaming calls
    }
}]

# init router
router = Router(model_list=model_list, routing_strategy="least-busy")
async def router_acompletion():
    response = await router.acompletion(
        model="{{openai_small}}", 
        messages=[{"role": "user", "content": "Hey, how's it going?"}]
    )
    print(response)
    return response

asyncio.run(router_acompletion())
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-eu
      api_base: https://my-endpoint-europe-berri-992.openai.azure.com/
      api_key: <your-key>
      timeout: 0.1                      # timeout in (seconds)
      stream_timeout: 0.01              # timeout for stream requests (seconds)
      max_retries: 5
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/gpt-turbo-small-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: 
      timeout: 0.1                      # timeout in (seconds)
      stream_timeout: 0.01              # timeout for stream requests (seconds)
      max_retries: 5

```


**Start Proxy**

```shell
$ litellm --config /path/to/config.yaml
```


</TabItem>
</Tabs>

:::note

A create that times out waiting for the provider's answer is not resent in any case (regardless of what LiteLLM's `num_retries` or `max_retries` says) as the provider may already have it. That applies to file uploads and batch creates <SinceVersion v="1.113.0" /> and to video and container creates <SinceVersion v="1.116.0" /> (first in `v1.116.0-rc.1`). A connect timeout is still retried as the request never actually got to the provider. Your own client can of course still re-send the create if its timeout is shorter than the proxy's. See [Creates that time out are sent once](./reliability.md#creates-that-time-out-are-sent-once).

:::

### Per Service Tier Timeouts

A deployment can give requests that are asking for a specific `service_tier` their own timeout. OpenAI's `flex` tier is slower than the default tier so a `timeout` sized for standard traffic will cut flex requests off too early. Set `timeout_by_service_tier` and `stream_timeout_by_service_tier` under `litellm_params`, keyed by tier name:

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/gpt-5.1
      api_key: os.environ/OPENAI_API_KEY
      timeout: 610
      stream_timeout: 610
      timeout_by_service_tier:
        flex: 900
      stream_timeout_by_service_tier:
        flex: 900
```

A request with `"service_tier": "flex"` in its body will now wait up to 900 seconds on `/v1/chat/completions`, `/v1/responses` and all the other routes that will accept `service_tier`. A request without `service_tier` (or with a tier that has no entry in the map) will still have the deployment's `timeout` and `stream_timeout` so adding the maps makes no difference to existing traffic.

Per attempt LiteLLM will pick the first value that is set: the timeout sent with the request (the `timeout` parameter or the `x-litellm-timeout` header), then `timeout_by_service_tier` for the request's tier, then the deployment's `timeout`, then the router and global defaults as described above. Streaming requests go through the same order with `stream_timeout_by_service_tier` and `stream_timeout`; a tier that is only present in `timeout_by_service_tier` will use the deployment's `stream_timeout` for its streams. Values must be numbers of seconds (the proxy will not even start if anything else is provided). Tier names are not validated against the provider so a misspelled key will simply not match.

### Time to First Output on Streams

<SinceVersion v="1.114.0" />

`stream_timeout` caps the wait for each piece of a stream so a provider that's sending keepalive pings or empty events keeps it from firing even if no answer comes. A model that's reasoning with its reasoning hidden can keep a stream open this way for minutes and the fallback will never get invoked. Set `stream_ttft_timeout` on a deployment to cap the time to its first model output instead:

```yaml
model_list:
  - model_name: claude-thinker
    litellm_params:
      model: anthropic/claude-sonnet-5-5
      api_key: os.environ/ANTHROPIC_API_KEY
      stream_ttft_timeout: 10 # seconds until the first text, tool call or visible thinking
  - model_name: claude-quick
    litellm_params:
      model: anthropic/claude-haiku-5-5
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - claude-thinker: ["claude-quick"]
```

```shell
curl -N http://localhost:4000/v1/messages \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "claude-thinker", "max_tokens": 32000, "stream": true, "messages": [{"role": "user", "content": "Plan a three-day trip to Rome"}]}'
```

If `claude-thinker` sends no text, no tool call and no visible thinking within 10 seconds then LiteLLM will simply abort that attempt and stream the response from `claude-quick`.

The timer kicks off with the attempt and so also includes LiteLLM's own setup time (e.g. fetching a Vertex or Bedrock credential), plus the time the provider takes to return its response headers. It stops at the first model output (so it won't cut a long answer off mid-stream). A tool call that the provider runs itself (e.g. Anthropic web search) is considered output and so a slow search will not trip it. Pings, keepalives, empty opening chunks, empty `/v1/responses` item announcements and any hidden reasoning items are not counted as output. A miss results in a `litellm.Timeout` (408) which goes through the normal retries and fallbacks and each retry will start its own timer. With `num_retries: 2` a deployment that is stalled can therefore take up to 3x the deadline before the fallback is triggered. A deployment that LiteLLM streams by making one normal call and then replaying the response (e.g. one with `fake_stream: true`) will not send any output until the entire response is ready and so its deadline will cover the full answer. The setting applies to async streams via the Router and the proxy on `/v1/chat/completions`, `/v1/messages` and `/v1/responses` and LiteLLM will never send that to the provider.

A request can send its own `"stream_ttft_timeout": <seconds>` in the body. The only thing that will replace the deployment's value is a positive number. If the deployment value is not a positive number of seconds (e.g. `"10s"`) then its streams will be left without a deadline and LiteLLM will log a warning once about that. On the proxy a miss of the deployment's own value counts towards that deployment's cooldown (like a miss of its `timeout`) whereas a miss of a value that the request set will not. Every miss also triggers the proxy's failure logging for that attempt so it will show up in your logging callbacks and in Prometheus as `litellm_deployment_failure_responses`.

### Keepalive Pings for Idle Streaming Connections

`timeout` and `stream_timeout` cap how long a request is allowed to run. There's another issue in that load balancers and reverse proxies in front of the proxy will often close connections that appear to be idle even when the client is in fact still waiting for a response. Streaming requests to models which have very long silent gaps before the first token (e.g. extended or adaptive thinking models) or otherwise slow providers can quite easily hit these idle connection timeouts before any content has even been returned.

Put `keepalive_seconds` under a deployment's `litellm_params` to keep the connection alive during those gaps. If a stream goes silent for longer than `keepalive_seconds` the proxy will send down an SSE comment frame (`: ping`) over the connection, repeating every `keepalive_seconds` until the stream actually comes back. Comment frames are part of the SSE spec and clients and intermediate proxies are expected to just ignore them so they don't in any way affect the content your application sees. They do affect the way a failure is presented. Once a ping has been sent out the response has already started with a 200 status so an error that occurs at that point will be an SSE frame rather than an HTTP error status. See [Streaming errors](/docs/proxy/error_reference#streaming-errors) for the frames each route sends.

```yaml
model_list:
  - model_name: claude-opus
    litellm_params:
      model: anthropic/{{anthropic_large}}
      api_key: os.environ/ANTHROPIC_API_KEY
      keepalive_seconds: 15
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true
  }'
```

`keepalive_seconds` is operator only by default. A client's request level `keepalive_seconds` has no effect unless the deployment also sets `allow_client_keepalive_override: true` as otherwise allowing any client to enable heartbeats at will would allow it to keep an idle looking stream alive past the load balancer's timeout indefinitely and thus tie up a `max_parallel_requests` slot for longer than it should.

```yaml
model_list:
  - model_name: claude-opus
    litellm_params:
      model: anthropic/{{anthropic_large}}
      api_key: os.environ/ANTHROPIC_API_KEY
      keepalive_seconds: 15
      allow_client_keepalive_override: true
```

With override allowed, a request can change the deployment's default, including disabling it with an explicit `0`:

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true,
    "keepalive_seconds": 1
  }'
```

If `allow_client_keepalive_override` isn't set then that very same request body is silently ignored and the deployment's own configured value is used instead. A deployment level `keepalive_seconds: 0` is a hard disable which takes precedence over everything including a grant of override permission (it cannot be re-enabled by a request regardless of what). The effective value is clamped to the range 1-300 seconds.

`keepalive_seconds` can also be set with an `x-litellm-keepalive-seconds` header rather than a request body field for clients that can set custom headers more easily than extra body fields:

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'x-litellm-keepalive-seconds: 1' \
  -d '{
    "model": "claude-opus",
    "messages": [{"role": "user", "content": "Think step by step about..."}],
    "stream": true
  }'
```

The header goes through the same `allow_client_keepalive_override` gate as the body field so has no impact on a deployment that hasn't opted in to either.

#### A proxy-wide default

`keepalive_seconds` is per deployment. To apply one interval to every deployment and to every pass through route, set `sse_keepalive_ping_interval_seconds` under `litellm_settings`:

```yaml
litellm_settings:
  sse_keepalive_ping_interval_seconds: 15
```

A deployment's own `keepalive_seconds` still wins in that deployment and a deployment level `0` still hard disables. The global value only applies where nothing more specific does.

One caveat before the upstream has got back to us (as no deployment has actually served the request yet): a per-deployment value is only used if every deployment behind that model name has the same value. If they differ then the global value is used until the serving deployment is known, at which point its own value will take over for the remainder of the stream.

#### Silence before the upstream answers at all

Some providers will hold off on sending their response headers until the very first token so in those cases the model's entire thinking time will pass before the proxy has anything to send back. `sse_keepalive_ping_interval_seconds` covers that window as well: if the upstream call hasn't come back in one interval the proxy will open the SSE response and start sending out `: ping` comments, then once the real response comes in it will just replay that over the same connection.

Two things follow from opening the response that early and both are the reasons why this remains off until you've set an interval:

- The status line is committed prior to the outcome being known. A request which fails after the first ping will arrive as an SSE error frame under a `200` rather than as an HTTP error status. Your callbacks' error transformation logic will still be applied to that frame.
- LiteLLM's `x-litellm-*` response headers are not known yet, so they are absent on a stream that pinged


### Upstream Connection Keep-Alive Timeout

`AIOHTTP_KEEPALIVE_TIMEOUT` (default `15` seconds) is how long LiteLLM will keep idle pooled TCP connections open to upstream LLM providers across the whole proxy. If one provider or self-hosted gateway is closing its idle connections more aggressively than the others then lowering the global variable will penalize all the others with an excess of TCP and TLS handshakes, whereas raising it can cause stale connection errors against the more aggressive upstream.

<SinceVersion v="1.115.0" /> Set `keepalive_timeout` under a deployment's `litellm_params` to override the upstream idle keep-alive timeout for that deployment only. Deployments that don't have `keepalive_timeout` will continue to use `AIOHTTP_KEEPALIVE_TIMEOUT`. This setting governs outbound connection pooling to the upstream provider and is distinct from `keepalive_seconds` which sends the downstream SSE `: ping` comments to the clients during silent streaming gaps.

```yaml
model_list:
  - model_name: self-hosted-vllm
    litellm_params:
      model: hosted_vllm/meta-llama/Llama-3.3-70B-Instruct
      api_base: http://vllm-gateway.internal:8000/v1
      api_key: os.environ/VLLM_API_KEY
      keepalive_timeout: 5
  - model_name: openai-default
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

`keepalive_timeout` accepts any non-negative number of seconds (e.g. `5` or `0` to disable idle connection reuse for that deployment). It's operator only; request level `keepalive_timeout` values sent by API callers are stripped and ignored. On the proxy LiteLLM maintains separate shared `aiohttp` connection pools per effective timeout and also propagates `keepalive_expiry` to native `httpx` clients (including the OpenAI and Azure async clients) when `DISABLE_AIOHTTP_TRANSPORT=True` or `http2` is enabled.

You can also set or clear `keepalive_timeout` in the Admin UI under **Models + Endpoints**, select the model, click **Edit Settings** and update **Keep-Alive Timeout (seconds)**. Clearing the field will remove the override and the deployment will fall back to `AIOHTTP_KEEPALIVE_TIMEOUT`.

### Setting Dynamic Timeouts - Per Request

LiteLLM supports setting a `timeout` per request 

**Example Usage**
<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import Router 

model_list = [{...}]
router = Router(model_list=model_list)

response = router.completion(
    model="{{openai_small}}", 
    messages=[{"role": "user", "content": "what color is red"}],
    timeout=1
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

<Tabs>
<TabItem value="Curl" label="Curl Request">

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
     --header 'Content-Type: application/json' \
     --data-raw '{
        "model": "{{openai_small}}",
        "messages": [
            {"role": "user", "content": "what color is red"}
        ],
        "timeout": 1
     }'
```
</TabItem>
<TabItem value="openai" label="OpenAI v1.0.0+">

```python
import openai


client = openai.OpenAI(
    api_key="anything",
    base_url="http://0.0.0.0:4000"
)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[
        {"role": "user", "content": "what color is red"}
    ],
    extra_body={"timeout": 1} # KEY CHANGE
)

print(response)
```
</TabItem>
</Tabs>

</TabItem>
</Tabs>


### Total Timeout - Per Request

<SinceVersion v="1.110.0" />

This section is about the proxy. In the Python SDK `Router.acompletion` doesn't apply `total_timeout` and just passes it on to the provider, which can then reject it.

`timeout` limits one call to a provider so retries, retry backoffs, guardrails and moderation checks can easily end up being far more than that. `total_timeout` limits the entire request instead: you can either put it in the request body or set the `x-litellm-total-timeout` header if you can't change the body. The header takes precedence if both are present and in that case the body value is ignored (even if it's invalid). The value is a number of seconds (or a string containing a number of seconds) and must be positive and finite. Any other value (including `0`, `null` or `"ten"`) will result in a `400`.

It applies to non-streaming `/v1/chat/completions`, `/v1/messages` and `/v1/responses` requests and to the proxy's other paths for them (such as `/chat/completions`, `/openai/deployments/{model}/chat/completions`, `/responses`, `/openai/v1/responses`, `/cursor/chat/completions`). The OpenAI pass-through at `/openai/v1/chat/completions` is not included in this and will pass the field on to OpenAI. A request without the field is exactly as it was before and the field makes no difference to `timeout`, `stream_timeout` or the deployment's own timeouts (which as ever will cap each individual provider call within the total).

The budget starts when the request is authenticated and ends when the response is ready to be sent. It covers the pre-call hooks, all the retries and fallbacks that occur, the waits between retries, the moderation checks that happen during the call and the post-call hooks. Authentication, reading the request body and sending the response to the client are outside of the budget. A pre-call hook which exceeds the budget is simply truncated like any other step. The only exception to this is the default rate limit check which will finish the quota reservation it started so that the reservation can be released, and the `408` comes straight after it.

When the budget runs out, the proxy cancels the upstream call and answers `408`:

```json
{"error": {"message": "the request did not finish within its total_timeout of 2.0s", "type": "timeout", "param": "total_timeout", "code": "408"}}
```

On `/v1/messages` the `408` and `400` refusals come back in Anthropic's error shape. A provider call which outlasts its own `timeout` will also answer `408` on both routes, so you can tell the two apart by the message which names `total_timeout`:

```json
{"type": "error", "error": {"type": "api_error", "message": "the request did not finish within its total_timeout of 2.0s"}}
```

A retry which would have to wait past the budget doesn't wait. Take `"total_timeout": 10`, `num_retries: 2` and a model group with one deployment whose upstream answers `503` with `retry-after: 6`. The proxy makes the first retry at 6s, sees that a second 6s wait would finish after 10s and just returns that last `503` immediately rather than waiting out the budget for a `408`. The proxy will wait out a `retry-after` before it falls back too, so when that wait can't fit, the group's fallbacks are also skipped (with `num_retries: 1` too). A group with `num_retries: 0` falls back immediately.

After a timeout the proxy can take a few seconds to hand back the rate limit reservations and in-flight counts for the call that was cancelled, log the failure and then run any failure hooks. The `408` can therefore arrive slightly after the budget. That cleanup time is not counted against the budget. How LiteLLM bills a timed out request in its spend tracking will vary depending on where it stopped. If it stopped prior to the provider being called (e.g. in a slow pre-call hook) it will be billed nothing. If it stopped while the provider was still answering it will be billed at the estimated cost of the prompt. If it stopped after the provider had answered (i.e. while a moderation check or post-call hook was still in progress) it will be billed what the provider reported for that answer. The provider's own bill for a cancelled call may be different from what LiteLLM records.

Streaming and background requests are unbounded. A body `total_timeout` on a `"stream": true` request or a `"background": true` Responses request will return a `400`. Most other endpoints don't apply it. It will be rejected with a `400` (`/v1/embeddings`) on some endpoints, dropped (`/v1/moderations`) on others and sent on to the provider, which may reject it (`/v1/images/generations` and the provider pass-through routes). So only send it to the three endpoints listed above. The header is ignored on those requests regardless of its value so a client that sets `x-litellm-total-timeout` on every call via its default headers will still get its streaming requests through unbounded.

<Tabs>
<TabItem value="body" label="Request body">

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "what color is red"}],
    "total_timeout": 10
  }'
```

</TabItem>
<TabItem value="header" label="Header">

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-total-timeout: 10" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "what color is red"}]
  }'
```

</TabItem>
<TabItem value="openai" label="OpenAI v1.0.0+">

```python
import openai

client = openai.OpenAI(api_key="anything", base_url="http://0.0.0.0:4000", max_retries=0)

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "what color is red"}],
    extra_body={"total_timeout": 10},
)
```

</TabItem>
</Tabs>

The OpenAI and Anthropic SDKs by default retry a `408` twice and each of those retries is a new request with its own budget and its own bill. Set `max_retries=0` to keep the caller's entire wait in the budget. That also disables the SDK's retries of `429` and `5xx` answers so you should only set it on the calls that have a budget with `client.with_options(max_retries=0)` when you want other calls to keep theirs, or on the client as the example does.


## Testing timeout handling 

To test if your retry/fallback logic can handle timeouts, you can set `mock_timeout=True` for testing. 

This is currently only supported on `/chat/completions` and `/completions` endpoints. Please [let us know](https://github.com/BerriAI/litellm/issues) if you need this for other endpoints. 

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/chat/completions' \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    --data-raw '{
        "model": "gemini/{{gemini_flash}}",
        "messages": [
        {"role": "user", "content": "hi my email is bob@example.com"}
        ],
        "mock_timeout": true # KEY CHANGE
    }'
```
