import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Prompt Compression (Headroom)

Headroom is the context optimization layer for LLM applications. It compresses tool outputs, database results, file reads, and RAG payloads before they reach the model, so requests use a fraction of the tokens. It can leave items out of a large tool output, which can change an answer.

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
      api_key: os.environ/HEADROOM_API_KEY  # the HEADROOM_PROXY_TOKEN Headroom was started with
      ccr_retrieval: false  # leave on only when LiteLLM reaches Headroom over loopback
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

The messages are sent to the headroom service at `{api_base}/v1/compress` with the JSON body `{"messages": [...], "model": "<model>"}`. The returned `messages` list replaces the request payload before the LLM call. With [`gateway_turn: true`](#keep-the-prompt-cache-warm-gateway-turn) the guardrail instead sends the messages, system prompt, tools and tool choice in one call and applies what Headroom returns.

## What triggers compression

Headroom only compresses large machine-generated payloads carried in the conversation: JSON API responses, database dumps, and the large file reads or RAG chunks that come back as `tool`-role messages. Short chat prompts pass straight through, which is why a 20-token question saves nothing; compression only engages once a single message is on the order of a thousand tokens or more. `user`/`system` messages (unless `HEADROOM_COMPRESS_USER_MESSAGES=1` is set on the Headroom container) and `cache_control`-marked messages are never compressed, see [Why `requests_compressed` can be 0](#why-requests_compressed-can-be-0).

To confirm compression is firing, run [`headroom_compression_check.sh`](/scripts/headroom_compression_check.sh) against any Headroom endpoint. It calls `/v1/compress` (the same call the guardrail makes) with a tiny prompt and a large `tool` result, and prints `tokens_before`, `tokens_after`, `tokens_saved`, and `transforms_applied`; the tiny prompt reports `router:noop` with zero savings while the large payload compresses.

```shell
HEADROOM_URL=http://localhost:8787 bash headroom_compression_check.sh
```

On a live request, the same numbers land in `guardrail_information` on the spend log row and in the **Guardrails & Policy Compliance** panel of the Logs UI. A `router:noop` value there means the payload was too small or fully protected.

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

The response includes an `x-litellm-applied-guardrails: headroom-compression` header whenever the guardrail is attached, even on requests that skip Headroom, so check `guardrail_information` on the spend log row to confirm compression ran.

### `x-headroom-bypass` only ever switches compression off

LiteLLM decides whether `headroom-compression` runs on a given request before the guardrail's own code ever sees a header: that decision comes from `default_on` in `config.yaml`, whether the guardrail is attached to the caller's key or team, or the per-request `guardrails` / `litellm_metadata.guardrails` opt-in shown above. Only after that decision comes back "run it" does the guardrail check `x-headroom-bypass`, and the only value it treats as a bypass is the literal string `true`, matched case-insensitively. Any other value, including `false`, an empty header, or no header at all, has no effect and leaves the guardrail running as already scheduled.

Concretely: with `default_on: false` and no `headroom-compression` attached to the caller's key, sending `x-headroom-bypass: false` does not turn compression on for that request, and there is no per-request header that does. Skipping compression per request works (`x-headroom-bypass: true`, as in the Claude Code section above); enabling it per request without admin involvement requires the `guardrails` / `litellm_metadata.guardrails` field, not a header.

## Keep the prompt cache warm (gateway turn)

<SinceVersion v="1.116.0" />

For testing ahead of the stable cut, use the [v1.116.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.116.0-dev.1) dev release.

By default the guardrail sends Headroom only the messages it may compress, and Headroom compresses each request on its own. In a long agent session that can cost more than it saves. The provider's prompt cache matches a request byte for byte from the start, so when an earlier turn comes back from Headroom in a different form than it did last time, the cached prefix no longer matches and the provider bills it again at the full input rate.

`gateway_turn: true` sends Headroom the request's messages, system prompt, tools and tool choice in one call, together with a session id LiteLLM derives from the caller's session. Headroom remembers what it returned for each earlier turn of that session and returns those turns unchanged, compressing only what is new, so the prefix the provider cached on the previous turn still matches. LiteLLM then forwards the request Headroom returns. Use it for long, tool-heavy sessions such as Claude Code or Codex sent through LiteLLM. For one-off prompts and short chats, the default per-message compression is the better fit.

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
      ccr_retrieval: false
```

The gateway turn needs headroom-ai 0.44.0 or later. A LiteLLM older than the version at the top of this section accepts `gateway_turn: true` without an error and ignores it. `ccr_retrieval: false` keeps requests that fall back to per-message compression from getting markers the model cannot resolve, as [Deploy Headroom](#deploy-headroom) explains. When Headroom rejects the gateway turn, as an older Headroom does, LiteLLM logs a warning naming the HTTP status Headroom sent and uses per-message compression for the next 5 minutes before trying the gateway turn again.

Send a request with tools and a session header:

```shell
curl -i http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -H "x-litellm-session-id: incident-42" \
  -d '{
    "model": "{{openai_small}}",
    "reasoning_effort": "none",
    "guardrails": ["headroom-compression"],
    "messages": [{"role": "user", "content": "Did the api service log any errors? Use the tool."}],
    "tools": [{"type": "function", "function": {
      "name": "read_logs",
      "description": "Read the service logs.",
      "parameters": {"type": "object", "title": "ReadLogsArgs",
        "properties": {"service": {"type": "string", "title": "Service", "examples": ["api"]}},
        "required": ["service"]}}}]
  }'
```

The response carries `x-litellm-applied-guardrails: headroom-compression`, and the provider receives `read_logs` without its `title` and `examples` fields. Send the next turn with the same `x-litellm-session-id`, and once the session's prompt is long enough for the provider to cache, `usage.prompt_tokens_details.cached_tokens` covers the earlier turns.

`compression_mode` decides how much Headroom may change:

| `compression_mode` | What Headroom changes | Trade-off |
| ------------------ | --------------------- | --------- |
| `lossless` (default) | Mostly tool definitions. It removes annotations such as examples, titles and deprecation flags, and collapses the whitespace in descriptions. Tool output keeps the same information but can change form. Headroom strips terminal color codes, replaces a long run of one identical line with a repeat count, groups grep matches under file or directory headings, drops `index` lines from diffs and groups long file listings by directory. | Apart from the hashes and file modes in diff `index` lines and the schema problem below, the model gets the same information, so answers should not change. It saves little on chat and more on grep, diff and repetitive tool output, and the main gain is that prompt caching keeps working. Set `HEADROOM_LOSSLESS_COMPACTION=0` on the Headroom container to leave tool output as it is. |
| `lossy_inline` | Also shortens large tool output in place, for example by writing a big JSON array in a more compact form or dropping items from it, and by dropping log lines it judges less important. How much it saves depends on the content. | Saves far more tokens, but can drop a detail the model needed and so change an answer, and on this path the model cannot fetch the original back. Pick it when token cost matters more than exact tool output. |

headroom-ai 0.46.0 also removes keys such as `title`, `example` and `deprecated` where they are data rather than annotations, since it drops them everywhere except directly under `properties`. Objects inside a tool's `enum`, `const` and `default` values lose them, so a model that follows the schema can send a value the tool rejects. Entries with those names under `$defs`, `definitions`, `patternProperties`, `dependentSchemas`, `dependentRequired` or `dependencies` go too, so a dependency rule for a property with one of those names disappears, as does every `$id`, which breaks any `$ref` that points to them ([headroom#5340](https://github.com/headroomlabs-ai/headroom/pull/5340) tracks the fix). Rename such keys and entries if your tools use them.

In either mode, Headroom also shortens tool descriptions when `HEADROOM_TOOL_DESC_MAX_CHARS` is set on the Headroom container, and any turn hooks installed on Headroom run on the request. LiteLLM applies only these fields from Headroom's answer: `messages` (or `input` on `/v1/responses`), `system`, `instructions`, `tools` and `tool_choice`, plus any `anthropic-beta` value Headroom adds. Every other field goes to the provider as the client sent it.

LiteLLM reads the session id from the client's own session header. Claude Code and Codex send one already. Other clients can send `x-litellm-session-id`. Without one, the gateway turn still runs, but Headroom has no session to replay, so it compresses each request on its own.

A few behaviors to know before turning it on:

- **The first request of a session can miss the cache.** Headroom rewrites the tool definitions, so the first request cannot reuse a prompt cache written by requests sent without the gateway turn. Very short sessions can cost more as a result.
- **A slow Headroom delays requests.** Every request with tools or history calls Headroom first, so a hung Headroom delays requests by up to `timeout` (60 seconds by default), or twice that when Headroom first answers with a 503, such as for a busy session, and LiteLLM asks once more. After a timeout, an error or a 4xx other than 413, that LiteLLM worker uses per-message compression for the next 5 minutes before trying the gateway turn again. Each worker and each guardrail keeps its own pause. The pause only helps requests that per-message compression would not send to Headroom, such as a single user message with tools. Requests with earlier turns still call Headroom during the pause, so a hung Headroom keeps delaying them by up to `timeout`, and with `fail_closed` they then fail with a 502. Per-message compression can return earlier turns in a different form than the gateway turn did, so a long session on that worker misses the prompt cache once when the pause starts and once when it ends.
- **A failed gateway turn.** When the call fails or times out, the request follows `unreachable_fallback` if it has messages that per-message compression would send to Headroom, so `fail_closed` rejects it with a 502. Otherwise it goes to the provider uncompressed. When Headroom answers `compression_timeout` twice in a row, the request also goes on uncompressed, whatever `unreachable_fallback` says.
- **Several Headroom replicas.** In either mode, only the replica that served a session's last turn holds what it returned on earlier turns, so another replica can compress those turns differently and break the cache. Route each session to the same replica, or set `HEADROOM_COMPRESS_SESSION_STORE=redis://...` on every replica so any of them can serve the next turn. LiteLLM sends an `x-headroom-affinity` header on every call that has a session id and that it can tie to a key, user, team, organization or agent. Route on it with your load balancer's header-hash or sticky-session setting.
- **When LiteLLM uses per-message compression instead.** Requests that LiteLLM cannot tie to a key, user, team, organization or agent never take the gateway turn. Requests whose tools carry an `authorization` or `headers` field, and requests to a guardrail with `skip_system_message_in_guardrail`, `skip_tool_message_in_guardrail` or `scan_only_tool_results` turned on, including through the `litellm_settings` defaults of the first two, stay on per-message compression too, since Headroom would otherwise see data the guardrail was told to leave alone.
- **Native Gemini and Bedrock Converse are not compressed.** Requests in Gemini's native `generateContent` format and requests sent through Bedrock Converse pass-through get no Headroom compression at all, with or without the gateway turn, even though the response still lists `headroom-compression` in `x-litellm-applied-guardrails`. Call the same model through `/v1/chat/completions` to have it compressed.
- **No retrieval on this path.** The gateway turn does not add the `headroom_retrieve` tool, so `ccr_retrieval` has no effect on it.

### Pair it with prompt caching

The gateway turn keeps the prefix stable. OpenAI caches a long prompt on its own, but Claude models cache only when the request asks for it with `cache_control`. If your client already marks its prompts with `cache_control`, nothing more is needed. For clients that do not, LiteLLM can add the markers with [`cache_control_injection_points`](../tutorials/prompt_caching), or for Claude models with `enable_anthropic_prompt_caching`. LiteLLM adds them after Headroom has run, so they do not affect what Headroom compresses.

Both are opt-in, and the gateway turn does not turn them on. A cache write costs more than a plain input token (1.25x for Anthropic's 5 minute cache), so a one-off prompt that is never sent again pays the write premium without a later cache read to make up for it. Enable them for deployments that serve long sessions, where each write is read back on the next turn. The provider caches a prefix against the upstream credentials that sent it, not per end user, so turning them on makes every caller's prompts cacheable on that shared account, as [`enable_anthropic_prompt_caching`](./config_settings.md) notes.

## Compression behind an auto router

A request an [auto router](./auto_routing.md) serves makes two calls, one to classify the request and one to the model it routes to. By default both see the same compressed text. From v1.101.0 the router can name a compression guardrail per hop, or `none` for either, with `auto_router_routing_compression` and `auto_router_model_compression`. Setting either field puts the router in charge of compression for its own requests and suppresses the guardrails above for them, whether they were attached to a key, a team, or the request body. See [Compression](./auto_routing.md#compression).

## Claude Code usage

This is the most common rollout: a platform admin wants to cut input token spend for a team that drives heavy traffic through Claude Code without asking each developer to change their setup.

The flow has three steps.

**Admin: register Headroom in `config.yaml`.** Define `headroom-compression` as shown in the Quick Start, with `gateway_turn: true` <SinceVersion v="1.116.0" /> so the prompt cache stays warm across a session, which an older LiteLLM ignores (see [Keep the prompt cache warm](#keep-the-prompt-cache-warm-gateway-turn)). Leave `default_on` off so only opted-in keys get compression.

```yaml showLineNumbers title="config.yaml"
guardrails:
  - guardrail_name: headroom-compression
    litellm_params:
      guardrail: headroom
      mode: pre_call
      api_base: http://headroom:8787
      api_key: os.environ/HEADROOM_API_KEY
      gateway_turn: true
      ccr_retrieval: false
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

claude --model {{anthropic}}
```

From here, the guardrail runs on Claude Code's `/v1/messages` requests before they go to Anthropic. Requests with no tools and no earlier turns, such as Claude Code's short background calls, skip Headroom. Developers keep their usual Claude Code setup, though the behaviors listed under [Keep the prompt cache warm](#keep-the-prompt-cache-warm-gateway-turn), such as delays while Headroom is slow, still apply to them. To verify compression ran, the admin can inspect `guardrail_information` on the corresponding spend log row. It has no Headroom entry for a request that skipped Headroom. A request that went on uncompressed after a timeout shows `guardrail_failed_to_respond` when LiteLLM stopped waiting, or `success` with no token counts when Headroom reported that its own compression timed out. The `x-litellm-applied-guardrails: headroom-compression` response header does not tell them apart, since LiteLLM sets it on skipped requests too.

To confirm the gateway turn ran, rather than per-message compression, set `store_prompts_in_spend_logs: true` under `general_settings`, since without it the spend log keeps only the token counts from Headroom's answer. That setting stores the prompt and response of every request in the spend logs, so turn it off again once you have checked. With `spend_logs_prompt_storage: latest_turn`, or on a key or team that opts out of prompt storage, the spend log still keeps only the token counts. With it set, `transforms_applied` in `guardrail_information` lists `tool_schema_compaction` when a gateway turn trimmed the tool definitions, which per-message compression never does. High cache-read tokens from a session's second turn on show that the cache stayed warm, but per-message compression can show them too, so they do not tell you which one ran.

If the LiteLLM logs show `answered the gateway turn with HTTP`, the gateway turn is not running. The status in that line says why. A 200 or 400 usually means Headroom is older than 0.44.0, and requests still get per-message compression. A 401 means `api_key` does not match `HEADROOM_PROXY_TOKEN`, and a 404 means Headroom was started without `HEADROOM_COMPRESS_ALLOW_REMOTE=1`. In those two cases per-message compression fails too, so with the default `unreachable_fallback: fail_closed`, requests that have earlier turns to compress get a 502 until the setting is fixed.

If a developer wants to skip compression for one request, they can set the `x-headroom-bypass: true` header on that call.


## Validate Headroom ran

In the Admin UI, open a request that went through Headroom in **Logs**, scroll to the **Guardrails & Policy Compliance** panel, and you will see `headroom-compression` listed under **Request Lifecycle** as a `pre-call` step with its latency, plus an entry under **Evaluation Details**. 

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
docker network create litellm
docker run -d --name headroom --network litellm -p 127.0.0.1:8787:8787 -e HEADROOM_PROXY_TOKEN="$HEADROOM_API_KEY" headroom-proxy
```

Run LiteLLM on the same `litellm` network so `http://headroom:8787` resolves. Docker's default network does not resolve container names. `-p 127.0.0.1:8787:8787` only lets you reach Headroom from the host itself, since LiteLLM reaches it over the network.

Headroom refuses to listen on `0.0.0.0` without `HEADROOM_PROXY_TOKEN`, and every caller that is not on loopback must then send it as a bearer token, which LiteLLM does from `api_key`. By default Headroom also answers `/v1/compress` only to callers on its own machine, over loopback or through a port published on the host's `localhost`, so a LiteLLM in another container or on another host gets a 404 until `HEADROOM_COMPRESS_ALLOW_REMOTE=1` is set. The gateway turn needs headroom-ai 0.44.0 or later.

Headroom serves `/v1/retrieve`, which `ccr_retrieval` uses to fetch original content, to loopback callers only. When Headroom runs as a separate container or service, set `ccr_retrieval: false` so per-message compression does not leave markers the model cannot resolve. Keep it on only when LiteLLM reaches Headroom over loopback, for example in the same container or pod as a sidecar, or with both running directly on the same host. A container port published on the host's `localhost` does not count, since Headroom does not see those calls as loopback.

### Why `requests_compressed` can be 0

Headroom protects two message types by default, set on the Headroom container itself, not in LiteLLM's `config.yaml`:

- `user`/`system` messages, unless `ENV HEADROOM_COMPRESS_USER_MESSAGES=1` is set. Most Claude Code traffic is `user` role, so a default deployment compresses none of it.
- Messages with an Anthropic `cache_control` marker, always. Compressing them would break prompt-cache byte matching. No override exists.

With `gateway_turn: true` and `compression_mode: lossless`, Headroom mostly trims tool definitions and rewrites some tool output into a shorter form with the same information. So `tokens_saved` is usually small, is often 0 on requests without tools, and grows with grep, diff, file listing and repetitive tool output. That is expected. In that mode the saving comes from cache reads on the provider bill, which the compression stats do not count.

## Configuration reference

| Param        | Type   | Description                                                                                          |
| ------------ | ------ | ---------------------------------------------------------------------------------------------------- |
| `guardrail`  | str    | Must be `headroom`.                                                                                  |
| `mode`       | str    | Use `pre_call`. The guardrail is a no-op on responses.                                                |
| `api_base`   | str    | Base URL of the headroom service. Falls back to the `HEADROOM_API_BASE` env var. Required.            |
| `api_key`    | str    | Bearer token for the headroom service. Falls back to `HEADROOM_API_KEY`. Required when Headroom was started with `HEADROOM_PROXY_TOKEN`, which it needs to listen on anything but loopback. |
| `model`      | str    | Model name forwarded to `/v1/compress`. Defaults to the request's `model` field.                      |
| `default_on` | bool   | Run the guardrail on every request without needing to opt in per call. Defaults to `false`.           |
| `unreachable_fallback` | str | `fail_closed` (default) rejects the request when Headroom is unreachable or errors. `fail_open` logs a critical error and forwards the request uncompressed. |
| `timeout` | float | <SinceVersion v="1.101.0" /> Seconds to wait for one call to Headroom. Defaults to `60`. |
| `ccr_retrieval` | bool | <SinceVersion v="1.102.0" /> Per-message compression only. Adds the `headroom_retrieve` tool so the model can fetch original content Headroom compressed, served through `/v1/retrieve` on loopback. Defaults to `true`. Set `false` unless LiteLLM reaches Headroom over loopback. Has no effect on the gateway turn. |
| `gateway_turn` | bool | <SinceVersion v="1.116.0" /> Send Headroom the request's messages, system prompt, tools and tool choice in one call and apply what it returns, keeping the prompt cache warm within a session. Needs headroom-ai 0.44.0 or later. Defaults to `false`. See [Keep the prompt cache warm](#keep-the-prompt-cache-warm-gateway-turn). |
| `compression_mode` | str | <SinceVersion v="1.116.0" /> Gateway turn only. `lossless` (default) trims tool definitions and rewrites some tool output into a shorter form with nearly the same information. `lossy_inline` also shortens large tool output in place, with no way to get the original back. |

## Environment variables

| Variable             | Description                                                          |
| -------------------- | -------------------------------------------------------------------- |
| `HEADROOM_API_BASE`  | Fallback for `api_base` when not set in the guardrail config.        |
| `HEADROOM_API_KEY`   | Fallback for `api_key` when not set in the guardrail config.         |

## How compression savings are calculated

The Cost Optimization page in the Admin UI shows a **Compression savings** tile with a dollar amount and the number of tokens compressed. Both come from the per-request stats Headroom returns.

Each time compression succeeds, the `/v1/compress` response reports `tokens_before` and `tokens_after`, counted by Headroom's own tokenizer over the messages it was sent. LiteLLM stores those stats in the request's `guardrail_information` on the spend log, together with `tokens_saved`, which is `tokens_before - tokens_after` when the Headroom service does not send it. When the spend log is rolled into the daily spend tables, `tokens_saved` is written as the request's `compression_saved_tokens`, and `compression_savings_spend` is `tokens_saved` multiplied by the `input_cost_per_token` of the model the request was sent to. That rate is the deployment's configured input price when `model_list` sets one, otherwise LiteLLM's built-in price for the model. The tile sums both columns over the selected date range.

The dollar figure is an estimate of what the removed tokens would have cost at the plain input rate, so prompt caching discounts and service tiers are not applied. Requests where compression failed or was skipped contribute nothing, and a model with no known price contributes its tokens but zero dollars.

With `gateway_turn: true`, `tokens_before` and `tokens_after` also count the tool definitions whenever Headroom trimmed them, so `tokens_saved` includes the tokens trimmed from tool definitions. The tile does not count the gateway turn's main effect, a prompt cache that stays warm across the session. Compare cache-read tokens on the spend logs before and after turning it on to see that.
