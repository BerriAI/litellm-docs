---
title: "Corveil Conversation Logging for LiteLLM AI Gateway"
sidebar_label: "Corveil"
description: "Send each conversation that passes through the LiteLLM AI Gateway to Corveil, grouped by session, with token counts and cost as LiteLLM computed them."
---
# Corveil

LiteLLM can send the conversations your proxy handles to [Corveil](https://corveil.com). The callback groups requests into conversations by LiteLLM's session id, and once a conversation has been quiet for a while it uploads the whole transcript once. Corveil turns each one into an agent session in your workspace. Requests still go straight to your providers, and the callback only reads a copy of each log after the response is sent.

## Overview

| Property | Details |
|----------|---------|
| Callback name | `corveil` |
| Destination | Corveil, over HTTPS with a Corveil API key |
| Data format | gzip-compressed NDJSON, one line per turn, with a usage record first |
| Upload trigger | a conversation that has been quiet for `CORVEIL_SESSION_IDLE_SECONDS`, and anything still buffered at shutdown |
| Authentication | Corveil API key |

## Prerequisites

You need a Corveil account. Sign in at [corveil.io](https://corveil.io) and create an API key under People & Access, then API Keys. Conversations are credited to the key's owner unless you map people to their own keys (see below).

Message logging must be on for the traffic you want to send. With `turn_off_message_logging` set, the callback skips those requests, since there is no transcript to send.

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

You can enable the callback from the admin UI instead of `config.yaml`. Your deployment must have PostgreSQL connected and `general_settings.store_model_in_db: true` (or `STORE_MODEL_IN_DB=True`) enabled, because the proxy loads settings saved through the UI only when that is on. Open `Settings`, then `Logging & Alerts`, add `Corveil`, and paste your API key. Leave the URL field blank to use `https://corveil.io`. Press **Test** to have the proxy ask Corveil whether it accepts the key. A key or URL changed here is used from the next upload on, without a restart. See the [admin UI docs](https://docs.litellm.ai/docs/proxy/ui) for how to reach these screens.

### Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `CORVEIL_API_KEY` | Yes | | Corveil API key. Conversations are credited to its owner |
| `CORVEIL_URL` | No | `https://corveil.io` | Corveil endpoint |
| `CORVEIL_KEYS_BY_EMAIL` | No | | JSON object of email to Corveil key, such as `{"alice@acme.com": "sk-citadel-..."}`. A conversation made with a LiteLLM virtual key whose user email is listed is sent with that person's own key |
| `CORVEIL_SESSION_IDLE_SECONDS` | No | `900` | Seconds a conversation must be quiet before it is sent |
| `CORVEIL_MIN_USER_TURNS` | No | `2` | Shorter conversations are not sent |
| `CORVEIL_TEAMS` | No | | Comma-separated LiteLLM team ids or aliases. When set, only their traffic is sent |
| `CORVEIL_MAX_TOOL_RESULT_CHARS` | No | `2000` | Longer tool output is cut when each request is recorded |
| `CORVEIL_MAX_UPLOAD_BYTES` | No | `8000000` | Gzipped size limit per conversation. The oldest middle turns are dropped past it, and the upload is marked as truncated |
| `CORVEIL_MAX_BUFFERED_BYTES` | No | `100000000` | Memory the waiting conversations may use in total. Past it, requests are not recorded until uploads make room, and the proxy logs one warning |
| `CORVEIL_DRY_RUN` | No | | `1` logs what would be sent and sends nothing. No key is needed |

## How conversations are grouped

Each request lands in the conversation named by the session id the caller gave: Claude Code's own session id, the `litellm_session_id` parameter, or an `x-litellm-session-id` header. Session ids are scoped to the virtual key that sent them, so two keys that send the same id get separate conversations, and nobody can add requests to someone else's. A request that names no session is not sent, since LiteLLM would otherwise give it an id of its own and every request would become a conversation of one. The proxy logs one warning the first time it sees such a request. A client that replays the whole history on each turn, as chat clients do, and a client that sends only the new message both produce the same transcript. Each user turn is stamped when its request reached the proxy and each answer when the request that produced it finished. System prompts are left out.

The first line of each upload is the conversation's usage: prompt, completion and total tokens, the models it used and the number of requests, summed from what LiteLLM computed for each request. The cost is the sum of the costs LiteLLM knew. A request on a model LiteLLM has no price for adds tokens but no cost, so an unknown price never shows up as a free call, and a conversation with no known cost carries none.

Conversations are held in memory until they are sent. Images, files and audio are replaced with a placeholder, and long tool output is cut, as each request is recorded, so the buffer holds what will be uploaded rather than every request as sent. Its total size is capped by `CORVEIL_MAX_BUFFERED_BYTES`, and the number of conversations it holds at 5000. Run one worker per proxy instance, or a conversation whose requests land on different workers is split into separate uploads.

## Delivery

An upload that Corveil accepts, has already received, or refuses outright (a bad key, for example) is not retried. A server error or a network failure is retried with backoff, up to five attempts. When the proxy stops, conversations that are still buffered are sent before it exits.

## Verification

To check the key, call the health endpoint as a proxy admin. It asks Corveil whether it accepts `CORVEIL_API_KEY` and sends no conversation:

```bash
curl -s 'http://0.0.0.0:4000/health/services?service=corveil' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{"status": "healthy", "message": "Corveil is healthy"}
```

To see what would be sent, set `CORVEIL_DRY_RUN=1` and `CORVEIL_SESSION_IDLE_SECONDS=60`, run the proxy with `LITELLM_LOG=INFO`, and hold a short conversation. A minute after it goes quiet the proxy logs a line like this, and nothing leaves your network:

```log
corveil: dry run, would send conversation 7f3c... (LiteLLM user alice@acme.com): 4 turns, 48210 tokens, cost $0.3127 as LiteLLM reports it, 8312 bytes gzipped, {...}
```

Remove `CORVEIL_DRY_RUN` to start sending. Each upload logs `corveil: sent conversation <id> (<n> turns)`, where `<id>` is a hash of the key and the session id, and the conversation appears in Corveil as an agent session named after the person who made it.

## Related links

- [Corveil](https://corveil.com)
- [Proxy logging guide](https://docs.litellm.ai/docs/proxy/logging)
