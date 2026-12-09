---
title: Chat v2
description: Deploy the LiteLLM dashboard chat with persistent Gateway conversations, model switching, and support for registered A2A agents.
---

# Chat v2

Chat v2 is a reference UI for persistent conversations with Gateway models and registered Agent-to-Agent (A2A) agents. It ships in the LiteLLM dashboard. The existing **Chat** page stays separate and keeps its browser-local history.

## Deploy and use Chat v2

Run the [LiteLLM Gateway](./cloud/overview.md) with PostgreSQL and the Gateway database migrations applied. Configure at least one model or [register an A2A agent](../../a2a.md). Open `/ui`, sign in, and select **Chat v2** in the dashboard sidebar. Users can only select backends their Gateway credentials permit.

Choose a model or agent before the first message. In a model chat, you can switch models between turns. An A2A conversation stays bound to its original agent, which supplies its own tools and tool authentication. If the agent becomes unavailable or your access is revoked, you can still read the existing transcript but cannot send another message.

## How it works

The dashboard sends chat requests to the Gateway. The Gateway streams replies from a configured model or A2A agent and stores conversations in PostgreSQL, so refreshing the browser or restarting the Gateway does not discard history. Chat history is stored separately from spend logs. Model turns use the Gateway's inference pipeline for authorization, guardrails, and spend tracking.

To build your own UI, use the Gateway's `/v1/litellm-chat/conversations` endpoints for conversation history and `/v1/litellm-chat/vercel-ai/chat` for the [Vercel AI SDK UI message stream](https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol). The same Gateway authentication applies to both.

Include `model` in every model-backed turn, even when you use the conversation's saved default. The Gateway returns HTTP 422 if you omit it. For A2A turns, omit `model`; the Gateway uses the agent bound to the conversation.
