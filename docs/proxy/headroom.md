import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Prompt Compression (Headroom)

Headroom is the context optimization layer for LLM applications. It compresses tool outputs, database results, file reads, and RAG payloads before they reach the model, so you get the same answers at a fraction of the tokens.

This is available on both `/v1/chat/completions` and `/v1/messages` (Anthropic format).

## Demo

<iframe width="840" height="500" src="https://www.loom.com/embed/6cb57484c5444c9aa0585db1a1b17bb5" frameBorder="0" allowFullScreen></iframe>

## Architecture

Headroom runs as a sidecar service alongside LiteLLM. Client traffic continues to hit the LiteLLM gateway as usual; LiteLLM calls Headroom in-process during the `pre_call` step to rewrite the messages, then forwards the compressed payload to the upstream LLM. The client and the upstream LLM provider do not talk to Headroom directly.

![Client to LiteLLM to LLM, with Headroom attached to LiteLLM as a sidecar](/img/headroom_architecture.png)

## Requirements

<SinceVersion v="1.92.0" />

You need a reachable Headroom proxy. See [Deploy Headroom](#deploy-headroom) below for a one-file Dockerfile.

For testing ahead of the stable cut, use the [v1.92.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.92.0-dev.1) dev release.

## Quick Start

### 1. Define the guardrail in your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: https://your-headroom-service
#     api_key: os.environ/HEADROOM_API_KEY  [OPTIONAL]
#     default_on: true [OPTIONAL]
```

Only `pre_call` is meaningful; the guardrail is a no-op on responses.

Add `default_on: true` if you want every request through the proxy to be compressed. Leave it off if you want compression to be opt-in (recommended when rolling out to a subset of users or workloads).

### 2. Start the LiteLLM gateway

```shell
litellm --config config.yaml
```

### 3. Send a request

<Tabs>
<TabItem label="OpenAI format" value="openai">

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "{{anthropic}}",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Summarize the prior conversation..."}
    ],
    "guardrails": ["headroom-compression"]
  }'
```

</TabItem>
<TabItem label="Anthropic format" value="anthropic">

```shell
curl -i http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "{{anthropic}}",
    "max_tokens": 1024,
    "messages": [
      {"role": "user", "content": "Summarize the prior conversation..."}
    ],
    "litellm_metadata": {"guardrails": ["headroom-compression"]}
  }'
```

</TabItem>
</Tabs>

The messages are sent to the headroom service at `{api_base}/v1/compress` with the JSON body `{"messages": [...], "model": "<model>"}`. The returned `messages` list replaces the request payload before the LLM call. With [`gateway_turn: true`](#keep-the-prompt-cache-warm-gateway-turn) the guardrail sends the whole provider request instead and forwards the request Headroom returns.

## Enabling compression per key

When `default_on` is not set, compression runs only for requests that opt in. The typical admin pattern is to attach the guardrail to a virtual key so the developer using the key gets compression automatically, without changing their client code.

Create a key with Headroom attached:

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
        "guardrails": ["headroom-compression"]
      }'
```

Every request made with the returned key will run through `headroom-compression` before reaching the LLM. To attach to an existing key, use `/key/update` with the same `guardrails` field.

## Enabling compression per request

Clients can opt in on a single call without admin involvement.

<Tabs>
<TabItem label="OpenAI format" value="openai-perreq">

Pass a `guardrails` array in the request body:

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-..." \
  -d '{
    "model": "{{anthropic}}",
    "messages": [...],
    "guardrails": ["headroom-compression"]
  }'
```

</TabItem>
<TabItem label="Anthropic format" value="anthropic-perreq">

`/v1/messages` does not have a top-level `guardrails` field, so opt in via `litellm_metadata`:

```shell
curl -i http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-..." \
  -d '{
    "model": "{{anthropic}}",
    "max_tokens": 1024,
    "messages": [...],
    "litellm_metadata": {"guardrails": ["headroom-compression"]}
  }'
```

</TabItem>
</Tabs>

The response includes an `x-litellm-applied-guardrails: headroom-compression` header so the caller can confirm compression actually ran.

### `x-headroom-bypass` only ever switches compression off

LiteLLM decides whether `headroom-compression` runs on a given request before the guardrail's own code ever sees a header: that decision comes from `default_on` in `config.yaml`, whether the guardrail is attached to the caller's key or team, or the per-request `guardrails` / `litellm_metadata.guardrails` opt-in shown above. Only after that decision comes back "run it" does the guardrail check `x-headroom-bypass`, and the only value it treats as a bypass is the literal string `true`, matched case-insensitively. Any other value, including `false`, an empty header, or no header at all, has no effect and leaves the guardrail running as already scheduled.

Concretely: with `default_on: false` and no `headroom-compression` attached to the caller's key, sending `x-headroom-bypass: false` does not turn compression on for that request, and there is no per-request header that does. Skipping compression per request works (`x-headroom-bypass: true`, as in the Claude Code section above); enabling it per request without admin involvement requires the `guardrails` / `litellm_metadata.guardrails` field, not a header.

## Keep the prompt cache warm (gateway turn)

<SinceVersion v="1.116.0" />

By default the guardrail sends Headroom only the messages it may compress, and Headroom compresses each request on its own. In a long agent session that can cost more than it saves. The provider's prompt cache matches a request byte for byte from the start, so when an earlier turn comes back from Headroom in a different form than it did last time, the cached prefix no longer matches and the provider bills it again at the full input rate.

`gateway_turn: true` sends Headroom the whole provider request, meaning the messages, system prompt, tools and tool choice, together with the caller's session id. Headroom remembers what it returned for each earlier turn of that session and returns those turns unchanged, compressing only what is new, so the prefix the provider cached on the previous turn still matches. LiteLLM then forwards the request Headroom returns. Use it for long, tool-heavy sessions such as Claude Code or Codex sent through LiteLLM. For one-off prompts and short chats, the default per-message compression is the better fit.

```yaml showLineNumbers title="config.yaml"
guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: http://headroom:8787
      api_key: os.environ/HEADROOM_API_KEY
      gateway_turn: true
      compression_mode: lossless   # or lossy_inline
```

The gateway turn needs headroom-ai 0.44.0 or later. An older Headroom answers it with an HTTP 4xx, and LiteLLM logs a warning and falls back to per-message compression, trying the gateway turn again after 5 minutes.

`compression_mode` decides how much Headroom may change:

| `compression_mode` | What Headroom changes | Trade-off |
| ------------------ | --------------------- | --------- |
| `lossless` (default) | Tool definitions only. It removes annotations such as examples, titles and deprecation flags. Messages and tool output are forwarded as sent. | Never changes what the model reads, so it never changes answers. Saves little on its own; the gain is that prompt caching keeps working. |
| `lossy_inline` | Also summarizes large tool output, such as long logs, search results and JSON arrays, in place. | Saves far more tokens, but the summary can drop a detail the model needed, and on this path the model cannot fetch the original back. |

In either mode, Headroom also shortens tool descriptions when `HEADROOM_TOOL_DESC_MAX_CHARS` is set on the Headroom container, and any turn hooks installed on Headroom run on the request. LiteLLM applies only these fields from Headroom's answer: `messages` (or `input` on `/v1/responses`), `system`, `instructions`, `tools` and `tool_choice`, plus any `anthropic-beta` value Headroom adds. Every other field goes to the provider as the client sent it.

LiteLLM reads the session id from the client's own session header. Claude Code and Codex send one already. Other clients can send `x-litellm-session-id`. Without one, the gateway turn still runs, but Headroom has no session to replay, so it compresses each request on its own.

A few behaviors to know before turning it on:

- **The first request of a session can miss the cache.** Headroom rewrites the tool definitions, so the first request cannot reuse a prompt cache written by requests sent without the gateway turn. Very short sessions can cost more as a result.
- **A slow Headroom delays requests.** Every request with tools or history calls Headroom first, so a hung Headroom delays each one by `timeout` (60 seconds by default). After a timeout, an error or a 4xx other than 413, the guardrail uses per-message compression for the next 5 minutes before trying the gateway turn again. A failed call follows `unreachable_fallback` as usual.
- **Several Headroom replicas.** With `lossy_inline`, each session must reach the same replica, because the replica holds what it returned on earlier turns. LiteLLM sends an `x-headroom-affinity` header on every call; route on it with your load balancer's header-hash or sticky-session setting.
- **When LiteLLM uses per-message compression instead.** Requests that LiteLLM cannot tie to a key, user, team or organization, requests whose tools carry an `authorization` or `headers` field, and guardrails set to `skip_system_message_in_guardrail`, `skip_tool_message_in_guardrail` or `scan_only_tool_results` never take the gateway turn, since Headroom would see data the guardrail was told to leave alone.
- **No retrieval on this path.** The gateway turn does not add the `headroom_retrieve` tool, so `ccr_retrieval` has no effect on it.

### Pair it with prompt caching

The gateway turn keeps the prefix stable. The provider only caches it if the request asks for caching. If your client already marks its prompts with `cache_control`, nothing more is needed. For clients that do not, LiteLLM can add the markers with [`cache_control_injection_points`](../tutorials/prompt_caching), or for Claude models with `enable_anthropic_prompt_caching`. LiteLLM adds them after Headroom has run, so they do not affect what Headroom compresses.

Both are opt-in, and the gateway turn does not turn them on. A cache write costs more than a plain input token (1.25x for Anthropic's 5 minute cache), so a one-off prompt that is never sent again pays the write premium without a later cache read to make up for it. Enable them for deployments that serve long sessions, where each write is read back on the next turn.

## Compression behind an auto router

A request an [auto router](./auto_routing.md) serves makes two calls, one to classify the request and one to the model it routes to. By default both see the same compressed text. From v1.101.0 the router can name a compression guardrail per hop, or `none` for either, with `auto_router_routing_compression` and `auto_router_model_compression`. Setting either field puts the router in charge of compression for its own requests and suppresses the guardrails above for them, whether they were attached to a key, a team, or the request body. See [Compression](./auto_routing.md#compression).

## Claude Code usage

This is the most common rollout: a platform admin wants to cut input token spend for a team that drives heavy traffic through Claude Code without asking each developer to change their setup.

The flow has three steps.

**Admin: register Headroom in `config.yaml`.** Define `headroom-compression` as shown in the Quick Start, with `gateway_turn: true` so the prompt cache stays warm across a session (see [Keep the prompt cache warm](#keep-the-prompt-cache-warm-gateway-turn)). Leave `default_on` off so only opted-in keys get compression.

```yaml showLineNumbers title="config.yaml"
guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: http://headroom:8787
      api_key: os.environ/HEADROOM_API_KEY
      gateway_turn: true
```

**Admin: issue a per-developer key with Headroom attached.** Each developer gets a virtual key that has the guardrail bound to it.

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{
        "key_alias": "claude-code-alice",
        "guardrails": ["headroom-compression"],
        "models": ["{{anthropic}}"],
        "metadata": {"team": "claude-code-rollout"}
      }'
```

**Developer: point Claude Code at the proxy.** No code change is needed; Claude Code reads `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` from the environment.

```shell
export ANTHROPIC_BASE_URL="https://your-litellm-proxy.example.com"
export ANTHROPIC_AUTH_TOKEN="sk-the-key-the-admin-issued"

claude
```

From here, every `/v1/messages` request Claude Code makes is compressed by Headroom before being dispatched to Anthropic. The developer sees no behavioral change other than lower token usage on their spend log. To verify compression ran, the admin can inspect `guardrail_information` on the corresponding spend log row, or check the response headers for `x-litellm-applied-guardrails: headroom-compression`.

To confirm the gateway turn ran, rather than per-message compression, look at `transforms_applied` in that `guardrail_information`: a gateway turn that trimmed the tool definitions lists `tool_schema_compaction`, which per-message compression never does. From the second request of a session on, the provider's cache-read tokens on the spend log should cover most of the prompt. If the LiteLLM logs show `answered the gateway turn with HTTP`, the Headroom service is older than 0.44.0.

If a developer wants to skip compression for one request (for example, to compare an uncompressed baseline), they can set the `x-headroom-bypass: true` header on that call.


## Validate Headroom ran

In the Admin UI, open any request in **Logs**, scroll to the **Guardrails & Policy Compliance** panel, and you will see `headroom-compression` listed under **Request Lifecycle** as a `pre-call` step with its latency, plus an entry under **Evaluation Details**. 

![Headroom guardrail in the LiteLLM Logs UI](/img/headroom_logs.png)

## Deploy Headroom

Headroom is open source ([headroom-ai](https://github.com/headroomlabs-ai/headroom) on PyPI, Apache-2.0). Here is the dockerfile for deploying the headroom proxy

```Dockerfile
FROM python:{{python_version}}-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential \
    && pip install --no-cache-dir "headroom-ai[proxy]==0.46.0" \
    && apt-get purge -y build-essential \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

EXPOSE 8787
ENV HEADROOM_TELEMETRY=off
ENV HEADROOM_COMPRESS_ALLOW_REMOTE=1
CMD ["headroom", "proxy", "--host", "0.0.0.0", "--port", "8787"]
```

Run it with an inbound token, and give LiteLLM the same value as the guardrail's `api_key`:

```shell
docker build -t headroom-proxy .
export HEADROOM_API_KEY="$(openssl rand -hex 32)"
docker run -d --name headroom -p 8787:8787 -e HEADROOM_PROXY_TOKEN="$HEADROOM_API_KEY" headroom-proxy
```

Headroom refuses to listen on `0.0.0.0` without `HEADROOM_PROXY_TOKEN`, and every caller that is not on loopback must then send it as a bearer token, which LiteLLM does from `api_key`. By default Headroom also answers `/v1/compress` only to loopback callers, so a LiteLLM in another container or on another host gets a 404 until `HEADROOM_COMPRESS_ALLOW_REMOTE=1` is set. The gateway turn needs headroom-ai 0.44.0 or later.

Headroom serves `/v1/retrieve`, which `ccr_retrieval` uses to fetch original content, to loopback callers only. When Headroom runs as a separate container or service, set `ccr_retrieval: false` so per-message compression does not leave markers the model cannot resolve. Keep it on only when LiteLLM reaches Headroom on `localhost`, for example as a sidecar in the same pod.

### Why `requests_compressed` can be 0

Headroom protects two message types by default, set on the Headroom container itself, not in LiteLLM's `config.yaml`:

- `user`/`system` messages, unless `ENV HEADROOM_COMPRESS_USER_MESSAGES=1` is set. Most Claude Code traffic is `user` role, so a default deployment compresses none of it.
- Messages with an Anthropic `cache_control` marker, always. Compressing them would break prompt-cache byte matching. No override exists.

With `gateway_turn: true` and `compression_mode: lossless`, Headroom forwards messages and tool output as sent and trims only tool definitions, so `tokens_saved` stays small and is often 0 on requests without tools. That is expected. In that mode the saving comes from cache reads on the provider bill, which the compression stats do not count.

## Configuration reference

| Param        | Type   | Description                                                                                          |
| ------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| `guardrail`  | str    | Must be `headroom`.                                                                                  |
| `mode`       | str    | Use `pre_call`. The guardrail is a no-op on responses.                                                |
| `api_base`   | str    | Base URL of the headroom service. Falls back to the `HEADROOM_API_BASE` env var. Required.            |
| `api_key`    | str    | Bearer token for the headroom service. Falls back to `HEADROOM_API_KEY`. Optional.                    |
| `model`      | str    | Model name forwarded to `/v1/compress`. Defaults to the request's `model` field.                      |
| `default_on` | bool   | Run the guardrail on every request without needing to opt in per call. Defaults to `false`.           |
| `unreachable_fallback` | str | `fail_closed` (default) rejects the request when Headroom is unreachable or errors. `fail_open` logs a critical error and forwards the request uncompressed. |
| `timeout` | float | Seconds to wait for one call to Headroom. Defaults to `60`. |
| `ccr_retrieval` | bool | Per-message compression only. Adds the `headroom_retrieve` tool so the model can fetch original content Headroom compressed, served through `/v1/retrieve` on loopback. Defaults to `true`. Set `false` when Headroom is not on `localhost`. Has no effect on the gateway turn. |
| `gateway_turn` | bool | Send Headroom the whole provider request and forward the one it returns, keeping the prompt cache warm within a session. Needs headroom-ai 0.44.0 or later. Defaults to `false`. See [Keep the prompt cache warm](#keep-the-prompt-cache-warm-gateway-turn). |
| `compression_mode` | str | Gateway turn only. `lossless` (default) trims tool definitions and leaves messages and tool output as sent. `lossy_inline` also summarizes tool output, with no way to get the original back. |

## Environment variables

| Variable             | Description                                                          |
| -------------------- | -------------------------------------------------------------------- |
| `HEADROOM_API_BASE`  | Fallback for `api_base` when not set in the guardrail config.        |
| `HEADROOM_API_KEY`   | Fallback for `api_key` when not set in the guardrail config.         |

## How compression savings are calculated

The Cost Optimization page in the Admin UI shows a **Compression savings** tile with a dollar amount and the number of tokens compressed. Both come from the per-request stats Headroom returns.

Each time compression succeeds, the `/v1/compress` response reports `tokens_before` and `tokens_after`, counted by Headroom's own tokenizer over the messages it was sent. LiteLLM stores those stats in the request's `guardrail_information` on the spend log, together with `tokens_saved`, which is `tokens_before - tokens_after` when the Headroom service does not send it. When the spend log is rolled into the daily spend tables, `tokens_saved` is written as the request's `compression_saved_tokens`, and `compression_savings_spend` is `tokens_saved` multiplied by the `input_cost_per_token` of the model the request was sent to. That rate is the deployment's configured input price when `model_list` sets one, otherwise LiteLLM's built-in price for the model. The tile sums both columns over the selected date range.

The dollar figure is an estimate of what the removed tokens would have cost at the plain input rate, so prompt caching discounts and service tiers are not applied. Requests where compression failed or was skipped contribute nothing, and a model with no known price contributes its tokens but zero dollars.

With `gateway_turn: true`, `tokens_before` and `tokens_after` cover the whole request Headroom was sent, including the system prompt and tool definitions, so `tokens_saved` includes the tokens trimmed from tool definitions. The tile does not count the gateway turn's main effect, a prompt cache that stays warm across the session. Compare cache-read tokens on the spend logs before and after turning it on to see that.
