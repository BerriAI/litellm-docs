---
title: Vercel AI SDK (TypeScript)
description: Use the Vercel AI SDK with LiteLLM to switch between OpenAI, Anthropic, Gemini, DeepSeek, and local Ollama models in TypeScript and Next.js with one OpenAI-compatible provider.
keywords: [vercel ai sdk, typescript, nextjs, ai-sdk, openai-compatible, litellm, streaming, tool calling, structured outputs]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Vercel AI SDK with LiteLLM

{/* keep-version-note */}

Route [Vercel AI SDK](https://ai-sdk.dev) calls in TypeScript and Next.js through LiteLLM so one provider configuration gives your app access to OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter, and local Ollama models. Start locally with zero config using `litellm --local`, then swap `LITELLM_BASE_URL` and `LITELLM_API_KEY` to point the exact same code at a hosted LiteLLM Gateway with virtual keys, budgets, fallbacks, and spend tracking.

If you want a working Next.js App Router template with streaming chat, tool calling, and a live model switcher, clone [BerriAI/litellm-vercel-ai-sdk-starter](https://github.com/BerriAI/litellm-vercel-ai-sdk-starter).

## What you can build with it

| Use case | Why route through LiteLLM | How it works |
|---|---|---|
| **Swap providers without reinstalling SDKs** | Keep one `@ai-sdk/openai-compatible` client instead of juggling `@ai-sdk/openai`, `@ai-sdk/anthropic`, and `@ai-sdk/google`. | Change the model string (`openai/{{openai_small}}`, `anthropic/{{anthropic}}`, `ollama/qwen2.5-coder:7b`). |
| **Zero-config local dev to production gateway** | Develop against `litellm --local` with your own env keys or Ollama, then deploy against a shared LiteLLM Gateway with no code changes. | Override `LITELLM_BASE_URL` and `LITELLM_API_KEY` per environment. |
| **Server-side fallbacks, budgets, and guardrails** | Keep provider API keys off the client and enforce rate limits, retries, and spend caps centrally in LiteLLM. | Issue scoped virtual keys from LiteLLM and pass request metadata via headers. |

## 1. Install dependencies

```bash
npm install ai @ai-sdk/openai-compatible zod
```

For Next.js client hooks (`useChat`), also install `@ai-sdk/react`:

```bash
npm install @ai-sdk/react
```

## 2. Start LiteLLM

<Tabs>
<TabItem value="local" label="Local (zero config)" default>

Export one or more provider keys (or run Ollama locally) and start LiteLLM in [local mode](../proxy/local_quick_start):

```bash
export OPENAI_API_KEY="sk-your-key"
export LITELLM_MASTER_KEY="sk-your-key"
export LITELLM_API_KEY="$LITELLM_MASTER_KEY"
uvx 'litellm[proxy]' --local
```

</TabItem>
<TabItem value="gateway" label="Existing LiteLLM Gateway">

Point your app at your existing LiteLLM Gateway URL (with `/v1`) and a virtual key:

```bash
export LITELLM_BASE_URL="https://gateway.example.com/v1"
export LITELLM_API_KEY="sk-your-key"
```

</TabItem>
</Tabs>

## 3. Create the LiteLLM provider

Configure `createOpenAICompatible` once and reuse it across your server routes and scripts. Enable `supportsStructuredOutputs: true` so `Output.object` sends JSON Schema (`response_format: { type: "json_schema" }`) to models that support structured outputs.

```ts title="src/lib/litellm.ts"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export const litellm = createOpenAICompatible({
  name: "litellm",
  baseURL: (
    process.env.LITELLM_BASE_URL || "http://127.0.0.1:4000/v1"
  ).replace(/\/+$/, ""),
  apiKey: process.env.LITELLM_API_KEY || "sk-your-key",
  includeUsage: true,
  supportsStructuredOutputs: true,
});
```

## 4. Generate text, stream, call tools, and return structured JSON

<Tabs>
<TabItem value="generate" label="generateText & streamText" default>

```ts
import { generateText, streamText } from "ai";
import { litellm } from "./lib/litellm";

const { text } = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "Explain what an AI gateway does in one sentence.",
});

const stream = streamText({
  // Swap to "anthropic/{{anthropic}}" or "ollama/qwen2.5-coder:7b" when those providers are configured
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "List three reasons to route LLM traffic through one gateway.",
});

for await (const chunk of stream.textStream) {
  process.stdout.write(chunk);
}
```

</TabItem>
<TabItem value="tools" label="Tool calling">

```ts
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { litellm } from "./lib/litellm";

const result = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  prompt: "What is the current UTC time?",
  stopWhen: stepCountIs(3),
  tools: {
    getCurrentTime: tool({
      description: "Return the current UTC ISO timestamp.",
      inputSchema: z.object({}),
      execute: async () => ({ utc: new Date().toISOString() }),
    }),
  },
});

console.log(result.text);
```

</TabItem>
<TabItem value="structured" label="Structured output">

```ts
import { Output, generateText } from "ai";
import { z } from "zod";
import { litellm } from "./lib/litellm";

const { output } = await generateText({
  model: litellm.chatModel("openai/{{openai_small}}"),
  output: Output.object({
    schema: z.object({
      provider: z.string(),
      model: z.string(),
      summary: z.string(),
    }),
  }),
  prompt: "Describe openai/{{openai_small}} as structured JSON.",
});

console.log(output);
```

</TabItem>
</Tabs>

## 5. Next.js App Router streaming chat (`useChat`)

Expose a streaming route handler on the server so your LiteLLM key stays server-side. Authenticate requests with your app's session or auth middleware and restrict `model` to an allowlist before deploying publicly so unauthenticated callers cannot consume your gateway quota:

```ts title="src/app/api/chat/route.ts"
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { litellm } from "@/lib/litellm";

const ALLOWED_MODELS = new Set([
  "openai/{{openai_small}}",
  "anthropic/{{anthropic}}",
]);

export async function POST(req: Request) {
  // Replace with your app's real auth check (NextAuth, Clerk, session cookie, etc.)
  const sessionHeader = req.headers.get("x-app-session");
  if (!sessionHeader) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { messages, model } = (await req.json()) as {
    messages: UIMessage[];
    model?: string;
  };

  const selectedModel = model || "openai/{{openai_small}}";
  if (!ALLOWED_MODELS.has(selectedModel)) {
    return new Response("Model not allowed", { status: 400 });
  }

  const result = streamText({
    model: litellm.chatModel(selectedModel),
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
```

On the client, connect `useChat` with `DefaultChatTransport` and send the selected model in the request body:

```tsx title="src/app/page.tsx"
"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [model, setModel] = useState("openai/{{openai_small}}");

  const { messages, sendMessage } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      // Replace with your app's real auth header or session cookie
      headers: { "x-app-session": "local-dev" },
    }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!input.trim()) return;
        sendMessage({ text: input }, { body: { model } });
        setInput("");
      }}
    >
      <input value={model} onChange={(e) => setModel(e.target.value)} />
      <input value={input} onChange={(e) => setInput(e.target.value)} />
      <button type="submit">Send</button>
      {messages.map((m) => (
        <div key={m.id}>
          {m.parts.map((p, i) => (p.type === "text" ? <p key={i}>{p.text}</p> : null))}
        </div>
      ))}
    </form>
  );
}
```

## Passing LiteLLM tags and metadata

Pass LiteLLM gateway headers through `createOpenAICompatible` (or per request via `headers` on `generateText` / `streamText`) to tag spend logs, attribute usage to end users, or enable caching:

```ts
const litellm = createOpenAICompatible({
  name: "litellm",
  baseURL: process.env.LITELLM_BASE_URL || "http://127.0.0.1:4000/v1",
  apiKey: process.env.LITELLM_API_KEY || "sk-your-key",
  headers: {
    "x-litellm-tags": "team:frontend,app:nextjs-starter",
  },
  includeUsage: true,
  supportsStructuredOutputs: true,
});
```

## Next steps

- Clone the full runnable Next.js + CLI template at [BerriAI/litellm-vercel-ai-sdk-starter](https://github.com/BerriAI/litellm-vercel-ai-sdk-starter).
- Send OpenTelemetry agent traces from Vercel AI SDK to [LiteLLM Lens](../proxy/lens/imported/integrations/vercel-ai-sdk-js.md).
- See [Local Quickstart](../proxy/local_quick_start) for all auto-discovered providers and Ollama setup.
