---
title: "Corveil Conversation Logging for LiteLLM AI Gateway"
sidebar_label: "Corveil"
description: "Send each conversation that passes through the LiteLLM AI Gateway to Corveil, grouped by session, with token counts and cost as LiteLLM computed them."
---
# Corveil

<SinceVersion v="1.117.0" />

LiteLLM can send the conversations your proxy handles to [Corveil](https://corveil.com). The callback groups requests into conversations by LiteLLM's session id, and once a conversation has been quiet for a while it uploads the transcript. Corveil turns each one into an agent session in your workspace. Requests still go straight to your providers, and the callback only reads a copy of each log after the response is sent.

## Overview

| Property | Details |
|----------|---------|
| Callback name | `corveil` |
| Destination | Corveil, over HTTPS with a Corveil API key |
| Data format | gzip-compressed NDJSON, one line per turn, with a usage record first |
| Upload trigger | a conversation that has been quiet for `CORVEIL_SESSION_IDLE_SECONDS`, and anything still buffered when the proxy stops normally |
| Authentication | Corveil API key |

## Prerequisites

You need a Corveil account. Sign in at [corveil.io](https://corveil.io) and create an API key under People & Access, then API Keys. Conversations are credited to the key's owner unless you map people to their own keys (see below). Both kinds of Corveil key work: a gateway-only key, which is the default, and a full-access key. LiteLLM only needs the key to upload conversations, so a gateway-only key is enough.

Message logging must be on for the traffic you want to send. With `turn_off_message_logging` set, the callback skips those requests, since there is no transcript to send.

Requests must name a session, or they are not sent (see [How conversations are grouped](#how-conversations-are-grouped)). Claude Code does this on its own. Other clients send an `x-litellm-session-id` header or the `litellm_session_id` parameter.

## Setup

### Proxy config

```yaml
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  callbacks: ["corveil"]
```

```bash
export CORVEIL_API_KEY="sk-citadel-..."
litellm --config /path/to/config.yaml
```

### Setup on the UI

You can enable the callback from the admin UI instead of `config.yaml`. Your deployment must have PostgreSQL connected and `general_settings.store_model_in_db: true` (or `STORE_MODEL_IN_DB=True`) enabled, because the proxy loads settings saved through the UI only when that is on. Open `Settings`, then `Logging & Alerts`, add `Corveil`, and paste your API key. Leave the URL field blank to use `https://corveil.io`. Press **Test** to have the proxy ask Corveil whether it accepts the key; the [health endpoint](#verification) returns the answer in full. A key or URL changed here is used from the next upload on, without a restart. See the [admin UI docs](https://docs.litellm.ai/docs/proxy/ui) for how to reach these screens.

### Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CORVEIL_API_KEY` | Yes, unless every person is in `CORVEIL_KEYS_BY_EMAIL` | | Corveil API key. Conversations are credited to its owner. Without it, only conversations from people listed in `CORVEIL_KEYS_BY_EMAIL` are sent |
| `CORVEIL_URL` | No | `https://corveil.io` | Corveil endpoint |
| `CORVEIL_KEYS_BY_EMAIL` | No | | JSON object of email to Corveil key, such as `{"alice@example.com": "sk-citadel-..."}`. A conversation made with a LiteLLM virtual key whose user email is listed is sent with that person's own key. Emails match in any case |
| `CORVEIL_SESSION_IDLE_SECONDS` | No | `900` | Seconds a conversation must be quiet before it is sent |
| `CORVEIL_MIN_USER_TURNS` | No | `2` | Conversations with fewer messages in the `user` role are not sent. Tool results that a client sends as `user` messages, as Claude Code does, count too. When a session continues after it was sent, only the messages in its new part count (see [below](#a-session-that-continues-after-it-was-sent)) |
| `CORVEIL_TEAMS` | No | | Comma-separated LiteLLM team ids or aliases. When set, only their traffic is sent |
| `CORVEIL_MAX_TOOL_RESULT_CHARS` | No | `2000` | Longer tool output is cut when each request is recorded |
| `CORVEIL_MAX_UPLOAD_BYTES` | No | `8000000` | Gzipped size the callback aims to keep each conversation under. Past it, the oldest middle turns are dropped and the upload is marked as truncated. The opening turn and the last few turns are always kept, so an upload can still be larger than this when those turns alone are |
| `CORVEIL_MAX_BUFFERED_BYTES` | No | `100000000` | Memory the waiting conversations may use in total. Past it, requests are not recorded until uploads make room, and the proxy logs one warning |
| `CORVEIL_DRY_RUN` | No | | `1` logs what would be sent and sends nothing. No key is needed |

## How conversations are grouped

Each request lands in the conversation named by the session id the caller gave: Claude Code's own session id, the `litellm_session_id` parameter, or an `x-litellm-session-id` header. Session ids are scoped to the virtual key that sent them, so two keys that send the same id get separate conversations, and nobody can add requests to someone else's. A request that names no session is not sent, since LiteLLM would otherwise give it an id of its own and every request would become a conversation of one. The same goes for a session id the proxy generated itself under `general_settings.missing_session_id: generate`. The proxy logs one warning the first time it sees such a request. A client that replays the whole history on each turn, as chat clients do, and a client that sends only the new message both produce the same transcript. Each user turn is stamped when its request reached the proxy and each answer when the request that produced it finished.

Only successful requests are recorded, so a request that failed does not appear in the transcript. Only `user` and `assistant` messages are kept. System prompts are left out, and so are tool results sent as separate `tool` messages (the OpenAI format). Tool results that a client sends inside a `user` message (the Anthropic format, which Claude Code uses) are kept, cut to `CORVEIL_MAX_TOOL_RESULT_CHARS`.

The first line of each upload is the conversation's usage: prompt, completion and total tokens, the models it used and the number of requests, summed from what LiteLLM computed for each request. The cost is the sum of the costs LiteLLM knew. A request on a model LiteLLM has no price for adds tokens but no cost, so an unknown price never shows up as a free call, and a conversation with no known cost carries none.

Conversations are held in memory until they are sent. Images, video, audio and files, including links to them, are replaced with a placeholder, and long tool output is cut, as each request is recorded, so the buffer holds what will be uploaded rather than every request as sent. Its total size is capped by `CORVEIL_MAX_BUFFERED_BYTES`, and the number of conversations it holds at 5000.

### A session that continues after it was sent

A conversation is uploaded once it has been quiet for `CORVEIL_SESSION_IDLE_SECONDS`. If the same session sends more requests after that, for example after a long break, the callback starts a new part for it and uploads that part once it goes quiet too. Every part has an id of its own, made from the key, the session id and a random suffix, so Corveil keeps all of them.

- The session appears in Corveil as one agent session per part.
- Tokens, cost and request counts are never repeated. Each part carries only those of its own requests, so the parts add up to the whole session.
- Turns can be repeated. A client that resends its history with every request, as Claude Code and chat clients do, repeats the earlier turns in the next part's transcript. A client that sends only its new message does not.
- `CORVEIL_MIN_USER_TURNS` applies to each part. With a client that sends only its new message, a part with fewer user messages than that is not sent. Set it to `1` to send those too.

A request that arrives while the session's earlier part is being uploaded, or is waiting to be retried, starts the next part in the same way. That part is sent however short it is.

To keep a session in one part, set `CORVEIL_SESSION_IDLE_SECONDS` longer than the breaks you expect. Conversations then stay in memory longer and reach Corveil later.

### More than one worker or proxy instance

Each worker process buffers its own conversations. If requests from one session reach two workers, or two proxy instances behind a load balancer, each uploads the requests it handled as a part of its own. Nothing is overwritten and the usage still adds up, but the session appears in Corveil as several agent sessions, and `CORVEIL_MIN_USER_TURNS` applies to each. To keep sessions whole, run one worker per proxy instance, and with more than one instance, route all of a session's requests to the same instance, for example by routing each virtual key to one instance.

## Delivery

An upload that Corveil accepts, has already received, or refuses outright (a bad key, or an upload over Corveil's size limit, for example) is not retried. A server error or a network failure is retried with backoff, up to five attempts. Every attempt sends the same turns under the same id, so when an upload arrived but its answer was lost, Corveil answers the retry as already received and stores nothing twice. When the proxy stops normally, conversations that are still buffered are sent before it exits, in one attempt each with a 10-second timeout. A proxy that is killed outright, such as a container stopped past its grace period, loses the conversations it still holds.

## Verification

To check the key, call the health endpoint as a proxy admin. It asks Corveil whether it accepts `CORVEIL_API_KEY`, by listing models with it, and sends no conversation. A key that is wrong, revoked or expired is reported as unhealthy:

```bash
curl -s 'http://0.0.0.0:4000/health/services?service=corveil' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{"status": "healthy", "message": "Corveil is healthy"}
```

Keys in `CORVEIL_KEYS_BY_EMAIL` are never checked. When they are the only keys configured, the endpoint checks that Corveil can be reached and says so:

```json
{"status": "healthy", "message": "Corveil at https://corveil.io is reachable. Only per-email keys are configured (CORVEIL_KEYS_BY_EMAIL), and they are not checked"}
```

To see what would be sent without sending it, start the proxy in dry-run mode with a short idle period:

```bash
export CORVEIL_DRY_RUN=1
export CORVEIL_SESSION_IDLE_SECONDS=60
export LITELLM_LOG=INFO
litellm --config /path/to/config.yaml
```

Then hold a conversation of two user turns in one session. With a client other than Claude Code, name the session with the `x-litellm-session-id` header and resend the history on the second turn:

```bash
curl -s http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -H "x-litellm-session-id: corveil-check-1" \
  -d '{"model": "{{anthropic}}", "messages": [{"role": "user", "content": "Say hello."}]}'

curl -s http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -H "x-litellm-session-id: corveil-check-1" \
  -d '{"model": "{{anthropic}}", "messages": [{"role": "user", "content": "Say hello."}, {"role": "assistant", "content": "Hello!"}, {"role": "user", "content": "Now say goodbye."}]}'
```

Within 75 seconds of the last request (60 seconds of quiet, then the next check; the callback checks for quiet conversations every quarter of the idle period, at least every 5 and at most every 60 seconds), the proxy logs a line like this, and nothing leaves your network:

```log
corveil: dry run, would send conversation 7f3c...-9b1e04d27a6c (LiteLLM user alice@example.com): 4 turns, 48210 tokens, cost $0.3127 as LiteLLM reports it, 8312 bytes gzipped, {...}
```

A request without a session id logs `corveil: requests that name no session are not sent to Corveil` instead, and a conversation with fewer than `CORVEIL_MIN_USER_TURNS` user messages logs nothing.

Remove `CORVEIL_DRY_RUN` to start sending. Each upload logs `corveil: sent conversation <id> (<n> turns)`, where `<id>` is a hash of the key and the session id followed by a random suffix, such as `34e5a03ef917f06a406fe6bd53eb0e80-9b1e04d27a6c`. Parts of one session share the hash and differ in the suffix. The conversation appears in Corveil as an agent session named after the person who made it.

## Related links

- [Corveil](https://corveil.com)
- [Proxy logging guide](https://docs.litellm.ai/docs/proxy/logging)
