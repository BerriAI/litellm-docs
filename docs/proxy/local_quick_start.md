---
title: Local Quickstart (Coding Agents)
description: Run LiteLLM locally with zero config, no Docker, and no database, then connect Claude Code, Codex, OpenCode, or Copilot CLI to any provider or Ollama model.
keywords: [litellm local, local proxy, coding agents, claude code, codex, opencode, ollama, zero config, without docker, without database]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Local Quickstart (No Docker or Database)

<SinceVersion v="1.117.0" />

Use any coding agent with any model you already have access to, in one command, with no `config.yaml`, no Docker, and no Postgres. `litellm --local` scans your shell for provider API keys and locally pulled Ollama models, translates `/v1/messages`, `/v1/responses`, and `/v1/chat/completions` on `127.0.0.1:4000`, and pairs with `lite <agent> --local` so you can switch models interactively without hand-editing agent config files.

## What you can do with it

| Use case | Why it helps | Try it |
|---|---|---|
| **Run Claude Code on OpenAI, Gemini, DeepSeek, or OpenRouter** | Keep the Claude Code workflow while routing requests through any API key you already pay for. | `lite claude --local --model openai/{{openai_small}}` |
| **Run Codex CLI on Anthropic Claude** | Use Codex against Claude models via automatic `/v1/responses` protocol translation. | `lite codex --local --model anthropic/{{anthropic}}` |
| **Code locally with Ollama** | Point Claude Code, Codex, OpenCode, or Copilot CLI at models you already pulled in Ollama for private, zero-cost runs. | `lite opencode --local --model ollama/qwen2.5-coder:7b` |
| **Switch models per session without editing configs** | Export multiple provider keys and pick any `(agent, model)` pair from an interactive terminal menu; your existing agent settings are restored on exit. | `lite claude --local` |

## 1. Start the local proxy

Export one or more provider API keys (or have Ollama running locally) and start the proxy with `--local`:

<Tabs>
<TabItem value="uvx" label="Run with uvx" default>

```bash
export OPENAI_API_KEY="sk-your-key"
uvx 'litellm[proxy]' --local
```

</TabItem>
<TabItem value="uv-tool" label="Install with uv">

```bash
uv tool install 'litellm[proxy]'
export OPENAI_API_KEY="sk-your-key"
litellm --local
```

</TabItem>
</Tabs>

At startup, `litellm --local` scans your environment for provider keys and probes Ollama at `http://127.0.0.1:11434/api/tags` (override with `OLLAMA_API_BASE`). It generates an ephemeral `0600` config referencing `os.environ/<KEY>` so raw provider keys are never written to disk, clears inherited `DATABASE_URL` and remote config variables to stay DB-free, and prints the discovered routes plus ready-to-use client commands.

Pass `--port <port>` to use a port other than `4000`, or `--config <path>` to load an explicit YAML file while keeping `--local` loopback defaults.

### Auto-discovered providers

Each detected provider is exposed as a wildcard route (`<provider>/*`) alongside concrete `ollama/<model>` routes for locally pulled Ollama models. No models are aliased silently, so every `(agent, model)` pairing is explicit.

| Provider | Environment variable | Route exposed |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | `anthropic/*` |
| OpenAI | `OPENAI_API_KEY` | `openai/*` |
| Google Gemini | `GEMINI_API_KEY` or `GOOGLE_API_KEY` | `gemini/*` |
| OpenRouter | `OPENROUTER_API_KEY` | `openrouter/*` |
| DeepSeek | `DEEPSEEK_API_KEY` | `deepseek/*` |
| Groq | `GROQ_API_KEY` | `groq/*` |
| xAI | `XAI_API_KEY` | `xai/*` |
| Mistral | `MISTRAL_API_KEY` | `mistral/*` |
| Together AI | `TOGETHERAI_API_KEY` | `together_ai/*` |
| Fireworks AI | `FIREWORKS_AI_KEY` | `fireworks_ai/*` |
| Perplexity | `PERPLEXITYAI_API_KEY` | `perplexity/*` |
| Ollama (local) | Running at `127.0.0.1:11434` (or `OLLAMA_API_BASE`) | `ollama/<model>` |

## 2. Connect a coding agent

LiteLLM translates wire formats across providers on the same local port (`/v1/messages` for Claude Code, `/v1/responses` for Codex, `/v1/chat/completions` for OpenCode and Copilot CLI), so any detected provider key or Ollama model works with any supported coding agent.

<Tabs>
<TabItem value="lite" label="lite CLI (recommended)" default>

Launch any supported coding agent against your local proxy with `--local`:

```bash
# Interactive model picker in a terminal
lite claude --local
lite codex --local
lite opencode --local
lite copilot --local

# Or pin a model directly for scriptable runs
lite claude --local --model openai/{{openai_small}}
lite codex --local --model anthropic/{{anthropic}}
lite opencode --local --model ollama/qwen2.5-coder:7b
```

To wire Claude Code's settings file temporarily across multiple terminals and restore your original settings on `Ctrl+C`, run `lite up --local` (optionally with `--model <provider/model>`).

If `litellm --local` is already running on `127.0.0.1:4000`, `lite` verifies the local rendezvous token and attaches to it. If no proxy is running on that port and `litellm[proxy]` is installed in the same Python environment, `lite` starts a local proxy automatically and stops it when the agent exits. If you installed only the thin `litellm[cli]` package, `lite` prints the exact `uvx 'litellm[proxy]' --local` command to run in another terminal. Use `--local-port <port>` if your local proxy runs on a port other than `4000`.

</TabItem>
<TabItem value="env" label="Environment variables">

If you prefer to launch a coding agent directly without `lite`, point it at `http://127.0.0.1:4000` with your `LITELLM_MASTER_KEY` (or the per-run token printed at startup):

```bash
# Claude Code routed to OpenAI via /v1/messages
export ANTHROPIC_BASE_URL="http://127.0.0.1:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
export ANTHROPIC_MODEL="openai/{{openai_small}}"
claude
```

```bash
# OpenAI-compatible clients via /v1
export OPENAI_BASE_URL="http://127.0.0.1:4000/v1"
export OPENAI_API_KEY="$LITELLM_MASTER_KEY"
```

If a client requests a model name that is not configured on your local proxy (for example a native Claude model id when only `OPENAI_API_KEY` is exported), the proxy returns an error listing the routes available on your local instance and the `--model` command to use one.

</TabItem>
</Tabs>

## Loopback auth and security

`litellm --local` binds to `127.0.0.1` by default instead of `0.0.0.0`. When `LITELLM_MASTER_KEY` is unset, it mints an ephemeral per-run bearer token and writes it to `~/.litellm/local-proxy-<port>.json` with `0600` permissions (override the state directory with `LITELLM_LOCAL_STATE_DIR`). `lite --local` verifies ownership and permissions on that rendezvous file before attaching.

If you explicitly bind a non-loopback address such as `--host 0.0.0.0`, `litellm --local` refuses to start unless `LITELLM_MASTER_KEY` is set.

## When to move to the full gateway

Local mode is built for single-developer coding-agent and local app workflows with zero disk state. If you are building a TypeScript or Next.js app against your local proxy, see [Vercel AI SDK (TypeScript)](../tutorials/vercel_ai_sdk). When you need virtual keys, team budgets, persistent spend logs, SSO, or the Admin UI, switch to [Quickstart (Docker)](./docker_quick_start) or [Quickstart (litellm CLI)](./quick_start).
