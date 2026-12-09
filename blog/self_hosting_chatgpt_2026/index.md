---
slug: self-hosting-chatgpt-2026
title: "You should be self-hosting ChatGPT in 2026"
date: 2026-12-15
authors: [alex]
description: "Self-host ChatGPT on a Mac mini or your own servers with LiteLLM Chat. Open models, private chat history, nothing leaves your network unless you say so."
tags: [chat, self-hosted, local-models, announcement]
hide_table_of_contents: true
---

import {AgentPrompt} from '@site/src/components/Conversion';

Right now, someone at your company is pasting a customer contract into ChatGPT. Someone else is asking Claude to clean up next quarter's pricing. Every one of those messages leaves your network, lands on a server you don't run, and stays there for as long as a policy you didn't write says it can.

In 2023 that was the price of good AI. In 2026 it's a choice, and for most teams it's the wrong one. You should be self-hosting your company's ChatGPT: a ChatGPT-style chat app, running open models, on hardware you control.

**LiteLLM Chat** is that app. It ships inside the open source LiteLLM gateway, and it puts every prompt, reply and conversation in a database you own. If you'd rather build your own, the gateway speaks the Vercel AI SDK's chat protocol, so your existing `useChat` front end can run on it unchanged.

Available in the upcoming [LiteLLM 1.115.0 release](https://github.com/BerriAI/litellm/releases). Upgrade to v1.115.0 or later to use these features.

{/* truncate */}

## Your chat history is a liability you don't hold

Think about what a year of a team's chat history contains. Customer names. Contract terms. Draft board decks. Bugs in production. The half-formed idea someone will turn into next year's roadmap. It is probably the most candid record of how your company thinks, and today it sits in accounts your people opened with a work email and a credit card.

ChatGPT and Claude are excellent products, and OpenAI and Anthropic take security seriously. What matters is where the data lives and who sets the rules. Retention, training defaults and terms of service are decided by the vendor, on the vendor's schedule. On consumer plans, both have trained on user conversations unless the user opted out. Your security team usually can't see which plan each person is on, let alone what they pasted.

Self-hosting flips the default. The conversation never leaves your network unless someone deliberately sends it out.

## Why 2026 is the year

Three things changed.

The models caught up for everyday work. Open-weight models now handle the drafting, summarizing, rewriting and question-answering that make up most of what people do in a chat window. Even OpenAI ships open weights now; `gpt-oss` runs on a desktop.

The hardware got boring. A Mac mini with Apple Silicon shares its memory between CPU and GPU, so a machine that fits under a desk can serve a capable model to a team. When you outgrow it, the same setup moves to a GPU server or your own cloud account without changing anything your users see.

The setup got easy, mostly because you no longer do it yourself. Your coding agent does. More on that below.

## Local by default, frontier by choice

Here's the honest objection: some work still wants a frontier model. Fine. Self-hosting doesn't mean giving that up.

LiteLLM started as a gateway to 100+ model providers, and that is what makes its chat different. Local models are the default. Add OpenAI, Anthropic or anyone else with your own API key and those models appear in the same picker. People can switch models between turns in the same conversation, and the gateway checks every switch against what that person is allowed to use. Sensitive work stays on the box. Work that needs the biggest model goes out through one controlled, logged door instead of a hundred browser tabs.

## Keep your Vercel stack. Swap the backend.

Most teams building a chat product today reach for the Vercel AI SDK: `useChat` on the front end, AI Elements for the components, and a route handler that calls a model provider with a key from the environment. The front end is great. The backend is where the trouble starts, because it is where your provider keys, your users' conversations and your model choices end up living on someone else's terms.

You can keep the front end and replace the backend with LiteLLM. The gateway serves the AI SDK UI message stream at `/v1/litellm-chat/vercel-ai/chat`, so `useChat` talks to it directly. Create a conversation, then point the transport at the gateway:

```ts
const res = await fetch(`${GATEWAY}/v1/litellm-chat/conversations`, {
  method: "POST",
  headers: { Authorization: `Bearer ${userKey}`, "Content-Type": "application/json" },
  body: JSON.stringify({ default_model: "local-gpt-oss" }),
});
const { id } = await res.json();
```

```tsx
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

const { messages, sendMessage } = useChat({
  id,
  transport: new DefaultChatTransport({
    api: `${GATEWAY}/v1/litellm-chat/vercel-ai/chat`,
    headers: { Authorization: `Bearer ${userKey}` },
  }),
});

sendMessage({ text: "Summarize this contract" }, { body: { model: "local-gpt-oss" } });
```

That's the whole migration. Your components, streaming UI and React code stay the same. What changes is everything behind them. Provider keys stay in the gateway and never reach your app or its hosting environment. Each user gets their own LiteLLM virtual key, scoped to the models they're allowed to use and capped by a budget. Conversations persist in your Postgres, so `GET /v1/litellm-chat/conversations` gives you history and reload without writing a storage layer. Every turn lands in LiteLLM's spend logs. And the model behind `local-gpt-oss` can be a Mac mini on your desk, a GPU server in your VPC or a frontier model, swapped in config without touching the front end.

This is how we built LiteLLM Chat itself: the page in the dashboard is a `useChat` app on these same endpoints. If your backend is Python, the same pieces ship in the open source SDK as `litellm.chat`, with storage you can swap and a FastAPI router that mounts the same `useChat`-compatible routes in your own app:

```python
from fastapi import FastAPI
from litellm.chat import Chat
from litellm.chat.adapters.vercel_ai import create_chat_router
from litellm.chat.stores import SQLiteChatStore

ALLOWED_MODELS = {"ollama_chat/gpt-oss:20b"}

async def allow_model(user_id: str, model: str) -> None:
    if model not in ALLOWED_MODELS:
        raise PermissionError(model)

# current_user_id is your app's FastAPI auth dependency; it returns the signed-in user's id.
chat = Chat(default_model="ollama_chat/gpt-oss:20b", store=SQLiteChatStore("chats.db"))
app = FastAPI()
app.include_router(
    create_chat_router(chat=chat, principal=current_user_id, authorize_model=allow_model),
    prefix="/api/chat",
)
```

## What about Open WebUI and LibreChat?

They're good projects, and plenty of LiteLLM users already run one of them in front of our gateway. LibreChat even documents LiteLLM as an endpoint. That setup works, but it means two systems: one for chat with its own users and permissions, and one for models with another set.

LiteLLM Chat removes the second system. The keys, teams, budgets and model access you already manage in LiteLLM are the ones chat uses. Every model turn shows up in the same spend logs as every other app in the company. MCP tools in chat obey the same per-key permissions. When a team needs more than a model, people can start a conversation with an [A2A agent](/docs/a2a) from the gateway's agent registry, which brings its own tools and credentials.

Licensing matters for a company rollout too. LiteLLM Chat is MIT, like the rest of open source LiteLLM, including its branding. Open WebUI's license requires keeping its branding in deployments with more than 50 users unless you buy an enterprise license.

## Let your agent set it up

The fastest way to stand this up is to hand it to the agent you already use. Paste this into Claude Code, Codex, Cursor or OpenClaw on the machine that will host it:

<AgentPrompt
  id="chat-self-host"
  title="Self-host LiteLLM Chat on this machine"
  text={`Help me self-host LiteLLM Chat on this machine with a local model. First read https://docs.litellm.ai/docs/proxy/docker_quick_start.md and https://docs.litellm.ai/docs/providers/ollama.md.
1. Check that Docker and Ollama are installed and running. If Ollama is missing, tell me how to install it and stop.
2. Ask me which open model to use, suggesting one that fits this machine's memory, then run ollama pull for it.
3. Run the LiteLLM quickstart: curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.sh | sh
4. Add LITELLM_OFFLINE_MODE=true to the .env file the quickstart created and restart with litellm-gateway restart. Never print the keys in that file.
5. Add the model with POST /model/new using the master key from .env: model ollama_chat/<model>, api_base http://host.docker.internal:11434.
6. Verify that POST /v1/chat/completions returns a reply from the local model.
7. Tell me to open http://localhost:4000/ui, sign in, and choose Chat in the switcher at the top.`}
/>

Under the hood it's one install command for the gateway, Postgres and the admin UI, plus one model:

```bash
curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.sh | sh
```

The quickstart listens on the machine itself by default. To open it to your team, put it behind TLS on your network; the [Chat setup guide](/docs/proxy/deploy/chat) covers that and the rest. `LITELLM_OFFLINE_MODE=true` turns off the few requests LiteLLM makes on its own, such as fetching model prices, and [Outbound Requests and Offline Mode](/docs/proxy/outbound_requests) lists each one for your auditor. Already running OpenClaw on a Mac mini? [Point it at the same gateway](/docs/tutorials/openclaw_integration) and your agent and your chat share one set of local models.

For more setup prompts, skills and docs formatted for agents, see [Agent resources](/docs/agent_resources).

## Own the chat

Conversations live in your own Postgres, under the backups and retention rules you already run. History follows each person across devices, and every read and write is checked against the conversation's owner, whether they use the built-in Chat page or a front end you wrote.

A chat window is easy to build. Owning everything people type into it used to be hard. In 2026 it takes an afternoon, so you should.

If you agree, [star LiteLLM on GitHub](https://github.com/BerriAI/litellm), and tell us what you build on it.
