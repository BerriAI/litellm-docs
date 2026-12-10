---
slug: self-hosting-chatgpt-2026
title: "You should be self-hosting ChatGPT in 2026"
date: 2026-12-09
authors: [alex]
description: "Self-host ChatGPT on a Mac mini or your own servers with LiteLLM Chat: open models and private chat history on hardware you control."
tags: [chat, self-hosted, local-models, announcement]
image: ./hero.png
image_alt: "LiteLLM Chat illustration: the headline You should be self-hosting ChatGPT in 2026 beside a chat window running the local gpt-oss 20b model."
hide_table_of_contents: true
---

import {AgentPrompt} from '@site/src/components/Conversion';

Right now, someone at your company is pasting a customer contract into ChatGPT. Someone else is asking Claude to clean up next quarter's pricing. Every one of those messages leaves your network, lands on a server you don't run, and stays there for as long as a policy you didn't write says it can.

In 2026 that's a choice, and for most teams the wrong one. You should be self-hosting your company's ChatGPT, and **LiteLLM Chat** is the way to do it: a ChatGPT-style app that runs open models on hardware you control and keeps every conversation in a database you own. It's part of open source LiteLLM, MIT licensed and free, with no enterprise license or seat count, so you can run it on the gateway you may already have. Building your own front end? The gateway speaks the Vercel AI SDK's chat protocol, so your `useChat` components work against it.

LiteLLM Chat is on LiteLLM main today and ships in the upcoming v1.115.0 release. It's off by default: an admin turns on **Use the new Chat** under Settings > UI in the dashboard.

{/* truncate */}

## What's new in LiteLLM Chat

LiteLLM's dashboard has had a chat page for a while, but it was a playground: history lived in one browser tab and disappeared with it. The new Chat is built for a team to use every day.

Conversations are now saved on the gateway. Each one keeps its full history in your Postgres, survives a page refresh or a gateway restart, and follows the person to any browser where they sign in. The sidebar lists their conversations so they can pick one back up, rename it or delete it.

The interface is new too. Chat opens as its own full-screen workspace, separate from the admin dashboard, with a picker that groups the models and [A2A agents](/docs/a2a) each person is allowed to use. A model conversation can switch models between turns, so one thread can start on a local model and finish on a frontier one.

![LiteLLM Chat with saved conversations in the sidebar. The open conversation summarizes a contract on gpt-oss-20b, then drafts a reply after a switch to claude-opus-5-5.](./chat-conversation.png)

*LiteLLM Chat running on a local gateway. The conversation is sample data.*

The old chat page is still there at `/ui/chat` for anyone who wants it, and deployments that don't turn on the new Chat see no change.

## Your chat history is a liability you don't hold

Think about what a year of a team's chat history contains. Customer names. Contract terms. Draft board decks. Bugs in production. The half-formed idea someone will turn into next year's roadmap. It is probably the most candid record of how your company thinks, and today it sits in accounts your people opened with a work email and a credit card.

ChatGPT and Claude are excellent products. What matters is where the data lives and who sets the rules. Retention, training defaults and terms of service are decided by the vendor, on the vendor's schedule. On consumer plans, both [OpenAI](https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance) and [Anthropic](https://www.anthropic.com/news/updates-to-our-consumer-terms) can train on conversations unless the user turns that setting off. Your security team usually can't see which plan each person is on, let alone what they pasted.

Self-hosting flips the default. With local models, conversations stay on hardware you run. Switch to a frontier model and that conversation, including its earlier turns, goes to that provider, because you chose to send it.

## Why 2026 is the year

Three things changed.

The models caught up for everyday work. Open-weight models now handle the drafting, summarizing, rewriting and question-answering that make up most of what people do in a chat window. Even OpenAI ships open weights now; `gpt-oss` runs on a desktop.

The hardware got boring. A Mac mini with Apple Silicon shares its memory between CPU and GPU, so a machine that fits under a desk can serve a capable model to a team. When you outgrow it, the same setup moves to a GPU server or your own cloud account without changing anything your users see.

The setup got easy, mostly because you no longer do it yourself. Your coding agent does. More on that below.

## Local by default, frontier by choice

Here's the honest objection: some work still wants a frontier model. Fine. Self-hosting doesn't mean giving that up.

LiteLLM started as a gateway to 100+ model providers, and that is what makes its chat different. Local models are the default. Add OpenAI, Anthropic or anyone else with your own API key and those models appear in the same picker. People can switch models between turns in the same conversation, and the gateway checks every switch against what that person is allowed to use.

![The LiteLLM Chat model picker open on a new conversation, listing gpt-oss-20b, qwen3-30b, claude-opus-5-5 and gpt-5.6-sol.](./chat-model-picker.png) Sensitive work stays on the box. Work that needs the biggest model goes out through one controlled, logged door instead of a hundred browser tabs.

## Keep your Vercel stack. Swap the backend.

Most teams building a chat product today reach for the Vercel AI SDK: `useChat` on the front end, AI Elements for the components, and a route handler that calls a model provider with a key from the environment. The front end is great. The backend is where the trouble starts, because it is where your provider keys, your users' conversations and your model choices end up living on someone else's terms.

You can keep the front end and replace the backend with LiteLLM. With the new Chat turned on (`enable_new_chat_ui`), the gateway serves the AI SDK UI message stream at `/v1/litellm-chat/vercel-ai/chat`, so `useChat` talks to it directly. Create a conversation, then point the transport at the gateway:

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

// Call this from your submit handler, not during render.
const summarize = () =>
  sendMessage({ text: "Summarize this contract" }, { body: { model: "local-gpt-oss" } });
```

Your components, streaming UI and React code stay the same. The changes are small: create a conversation first, pass its `id` to `useChat`, and send `model` with each turn. Everything behind them is what changes. Provider keys stay in the gateway and never reach your app or its hosting environment. Each user gets their own LiteLLM virtual key, scoped to the models they're allowed to use and capped by a budget. Conversations persist in your Postgres without a storage layer of your own: `GET /v1/litellm-chat/conversations` lists a user's chats, and `GET /v1/litellm-chat/conversations/{id}` returns one chat's messages to pass to `useChat` on reload. Every turn lands in LiteLLM's spend logs. And the model behind `local-gpt-oss` can be a Mac mini on your desk, a GPU server in your VPC or a frontier model, swapped in config without touching the front end.

This is how we built LiteLLM Chat itself: the page in the dashboard is a `useChat` app on these same endpoints. If your backend is Python, the same pieces ship in the open source SDK as `litellm.chat`, with storage you can swap and a FastAPI router that mounts the same `useChat`-compatible routes in your own app:

```python
from fastapi import FastAPI, HTTPException
from litellm.chat import Chat
from litellm.chat.adapters.vercel_ai import create_chat_router
from litellm.chat.stores import SQLiteChatStore

ALLOWED_MODELS = {"ollama_chat/gpt-oss:20b"}

async def allow_model(user_id: str, model: str) -> None:
    if model not in ALLOWED_MODELS:
        raise HTTPException(status_code=403, detail=f"model {model} not allowed")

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

Licensing matters for a company rollout too. LiteLLM Chat is MIT licensed like the rest of open source LiteLLM, with no conditions tied to user counts. [Open WebUI's license](https://docs.openwebui.com/license/) allows changing its branding only for deployments with 50 or fewer users in any 30-day window, unless you have an enterprise license.

## Let your agent set it up

The fastest way to stand this up is to hand it to the agent you already use. Paste this into Claude Code, Codex, Cursor or OpenClaw on the machine that will host it:

<AgentPrompt
  id="chat-self-host"
  title="Self-host LiteLLM Chat on this machine"
  text={`Help me self-host LiteLLM Chat on this machine with a local model. First read https://docs.litellm.ai/docs/proxy/docker_quick_start.md and https://docs.litellm.ai/docs/providers/ollama.md.
1. Check that Docker and Ollama are installed and running. If Ollama is missing, tell me how to install it and stop.
2. Ask me which open model to use, suggesting one that fits this machine's memory, then run ollama pull for it.
3. Run the LiteLLM quickstart: curl -fsSL https://raw.githubusercontent.com/BerriAI/litellm/main/litellm/scripts/quickstart.sh | sh
4. In the docker-compose.quickstart.yml the quickstart created, add LITELLM_OFFLINE_MODE: "true" under the litellm service's environment, then recreate the service with docker compose -f docker-compose.quickstart.yml up -d. Tell me that litellm-gateway update downloads a fresh compose file, so this edit needs to be repeated after updates. Never print the keys in .env.
5. If this machine runs native Docker Engine on Linux rather than Docker Desktop, host.docker.internal doesn't resolve inside containers and Ollama listens only on 127.0.0.1. In that case, also add extra_hosts: ["host.docker.internal:host-gateway"] to the litellm service in the same compose file, set OLLAMA_HOST in Ollama's systemd service to the docker0 bridge address with port 11434 (never 0.0.0.0), restart Ollama, and recreate the litellm service. Confirm from inside the litellm container that http://host.docker.internal:11434 answers before going on. Then tell me the bridge address you chose and that later ollama commands on the host need OLLAMA_HOST set to it, for example OLLAMA_HOST=172.17.0.1:11434 ollama pull <model>.
6. Add the model with POST /model/new using the master key from .env: model ollama_chat/<model>, api_base http://host.docker.internal:11434.
7. Verify that POST /v1/chat/completions returns a reply from the local model.
8. Turn on the new Chat with PATCH /update/ui_settings, using the master key, with the body {"enable_new_chat_ui": true}.
9. Tell me to open http://localhost:4000/ui, sign in, and choose Chat in the switcher at the top.`}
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
