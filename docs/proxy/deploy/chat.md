---
title: Chat
description: Deploy the LiteLLM dashboard chat with persistent Gateway conversations, model switching, and support for registered A2A agents.
---

# Chat

<SinceVersion v="1.115.0" />

Use Chat when you want conversations with Gateway models or registered Agent-to-Agent (A2A) agents to survive a browser refresh or Gateway restart.

It ships in the LiteLLM dashboard. The previous chat remains available at `/ui/chat` and keeps its browser-local history.

## Deploy and use Chat

Run the [LiteLLM Gateway](./cloud/overview.md) with PostgreSQL and the Gateway database migrations applied. Configure a model the user can access or [register an A2A agent](../../a2a.md). For A2A, grant non-admin users access to the agent. If a key is restricted to specific routes, allow both the Chat routes it needs and the agent's `/a2a/{agent_id}/message/stream` route.

Chat is off by default. A proxy admin turns it on with **Use the new Chat** under Settings > UI in the Admin UI, or through the API:

```bash
curl -X PATCH 'http://localhost:4000/update/ui_settings' \
  -H 'Authorization: Bearer <your-master-key>' \
  -H 'Content-Type: application/json' \
  -d '{"enable_new_chat_ui": true}'
```

While `enable_new_chat_ui` is off, the `/v1/litellm-chat` endpoints return 404 and **Chat** in the workspace selector opens the previous chat. With it on, and `enable_chat_ui` on (the default), sign in at `/ui` and select **Chat** in the workspace selector to open `/ui/conversations`.

Choose a model or agent before the first message. In a model chat, you can switch models between turns. An A2A conversation stays bound to its original agent, which supplies its own tools and tool authentication. If the agent becomes unavailable or your access is revoked, you can still read the existing transcript but cannot send another message.

## How it works

The Gateway streams replies from a configured model or A2A agent and stores them in PostgreSQL. `LiteLLM_ChatUIConversation` stores ownership, titles, backend bindings, and turn state. `LiteLLM_ChatUIMessage` stores ordered messages, so a new turn appends rows rather than rewriting the transcript. Lists read only conversation metadata. A browser refresh or Gateway restart preserves history.

Chat does not reconstruct conversations from spend logs. Spend logs can omit or truncate content, expire under retention rules, and do not track chat titles or A2A context. Model turns still use the Gateway's inference pipeline for authorization, guardrails, and spend tracking. The conversation ID links model spend records through `session_id`.

## Send a turn from your own client

Use the Gateway's `/v1/litellm-chat/conversations` endpoints to manage conversations and load history. To send a turn, pass the conversation `id` to `POST /v1/litellm-chat/vercel-ai/chat`. The reply uses the [Vercel AI SDK UI message stream](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol).

Set `LITELLM_BASE_URL` to the Gateway URL without a trailing slash, `LITELLM_API_KEY` to your Gateway key, and `LITELLM_MODEL` to a deployed model you can call. This example uses `curl` and `jq` to create a model conversation and stream its first reply:

```bash
chat_url="$LITELLM_BASE_URL/v1/litellm-chat"
conversation=$(curl --fail-with-body --silent --show-error "$chat_url/conversations" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  --data "$(jq -n --arg model "$LITELLM_MODEL" '{default_model: $model}')")
conversation_id=$(jq -er '.id' <<< "$conversation")

curl --fail-with-body --no-buffer --silent --show-error "$chat_url/vercel-ai/chat" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  --data "$(jq -n --arg id "$conversation_id" --arg model "$LITELLM_MODEL" \
    '{id: $id, model: $model, message: {id: "turn-1", role: "user", parts: [{type: "text", text: "Hello"}]}}')"
```

On success, the first call returns HTTP 201 with the conversation ID, and the second streams `data:` events that end with `data: [DONE]`.

Include `model` in every model-backed turn, even when you use the conversation's saved default. The Gateway returns HTTP 422 if you omit it. To create an A2A conversation, send `a2a_agent_id` instead of `default_model`. Omit `model` on turns to use the bound agent.

Send a new text user message with a unique message ID on each turn. The Gateway uses its stored history rather than replaying a transcript from the client. It rejects regeneration requests with HTTP 422.
