---
keywords: [connect clients to gateway, gateway client setup]
title: Client Setup
sidebar_label: Overview
---

import Image from '@theme/IdealImage';

# Connect a client to LiteLLM

These guides presume you've got a running [LiteLLM gateway](../docker_quick_start.md). Each client will authenticate via a virtual key or a sign-in token (depending on the client) and each page in this section deals with the setup of that particular client.

**LLM routing** has the client's model traffic routed through LiteLLM. The client's normal interface is maintained, all the traffic just passes through the gateway so you end up with a single API surface for 100+ models plus spend tracking, budgets and guardrails. Just set the gateway base URL and a `model_name` in your config and then use the credential that is supported by that client.

**MCP** connects the client to LiteLLM's [MCP gateway](../../mcp.md) so that it can call the tools you've exposed there. The client makes a call to LiteLLM via an MCP endpoint and authenticates using a virtual key. LiteLLM then fans out to the upstream MCP servers that you've registered and applies the access control, cost tracking and guardrails as it goes.

## Choose a harness

Expand your harness under **Client Setup** in the sidebar, select the client and then **SSO** or **Virtual keys**.

| Harness | Client | SSO | Virtual keys |
|---|---|---|---|
| Claude | Desktop & Cowork | [SSO](../../tutorials/claude_desktop_cowork.md) | [Virtual keys](./claude_desktop.md) |
| Claude | Code | [SSO](../../tutorials/claude_code_gateway.md) | [Virtual keys](./claude_code.md) |
| Codex | Desktop | [SSO](./codex_chatgpt_desktop_sso.md) | [Virtual keys](./codex_chatgpt_desktop.md) |
| Codex | CLI | [SSO](./codex_cli_sso.md) | [Virtual keys](./codex_cli.md) |
| Antigravity | CLI | [Google subscription](../../integrations/antigravity_subscription.md) or [pay-as-you-go gateway](../../integrations/antigravity_gateway.md) | [Virtual keys](../../integrations/antigravity_gateway.md#use-a-virtual-key) |
| Hermes | CLI | [SSO](./hermes_sso.md) | [Virtual keys](./hermes.md) |

The **Desktop & Cowork** guides use a single shared gateway config (Code sessions and Chat when enabled). See [Claude's official deployment overview](https://claude.com/docs/third-party/claude-desktop/overview). The other harness dropdowns all point to their individual setup guides: [Cursor](../../tutorials/cursor_integration.md), [Gemini CLI](../../tutorials/litellm_gemini_cli.md), [GitHub Copilot](../../tutorials/github_copilot_integration.md), [OpenClaw](../../tutorials/openclaw_integration.md), [OpenCode](../../tutorials/opencode_integration.md) and [Qwen Code](../../tutorials/litellm_qwen_code_cli.md).

## What each client supports

| Client | Surface | LLM routing | MCP |
|---|---|---|---|
| [Claude Code](./claude_code.md) | CLI | Yes | Yes |
| [Claude Desktop & Cowork](./claude_desktop.md) | GUI | Yes | Yes |
| [Codex (CLI)](./codex_cli.md) | CLI | Yes, through `/v1/responses` | Yes |
| [Codex (ChatGPT Desktop)](./codex_chatgpt_desktop.md) | GUI | Yes, through `/v1/responses` | Yes |
| [Hermes](./hermes.md) | CLI | Yes, through `/v1/chat/completions` | Not covered here |
| Regular ChatGPT chats (ChatGPT Desktop) | GUI | No, they stay on your ChatGPT workspace | Not covered here |

## Two credentials, two hops

A request through LiteLLM is authenticated twice. The client authenticates to LiteLLM with a virtual key or a sign in token (which of course identifies the user and team and determines which models, budgets and guardrails are in play). LiteLLM then makes the call to the provider with the credentials in its own `model_list`. Developers never have the OpenAI or Anthropic keys and their own personal Claude or ChatGPT subscriptions are not used.

To bill a user's own subscription you need to opt in to [Claude subscription routing](../../tutorials/claude_code_max_subscription.md) for Claude Ultra and the other plans that include Claude Code. Subscription routing and [BYOK](../../tutorials/claude_code_byok.md) will forward the user's Anthropic credential upstream. [ChatGPT subscription provider](../../providers/chatgpt.md) will route the models through a ChatGPT login on the proxy.

## Choose how users sign in

| Client | Static key | Sign-in, no manually issued long-lived key | License | One-command setup |
|---|---|---|---|---|
| Claude Code | Virtual key in `ANTHROPIC_AUTH_TOKEN` | [Claude apps gateway sign-in, Lite CLI sign-in, or Claude subscription](../../tutorials/claude_code_gateway.md) | SSO via an IdP: 5 users free, Enterprise beyond | `lite configure claude` |
| Claude Desktop & Cowork | Gateway API key | [Interactive OIDC](../../tutorials/claude_desktop_cowork.md) | Enterprise (JWT auth) | None |
| Codex CLI | Virtual key via `env_key` | [`lite auth print-token` as the provider `auth` command](./codex_cli_sso.md) | `lite login` via an IdP: free for up to 5 SSO users, Enterprise for beyond | `lite configure codex` |
| Codex in ChatGPT Desktop | Virtual key via `env_key` and `~/.codex/.env` | [Same `auth` command](./codex_chatgpt_desktop_sso.md) (the app reads the same `config.toml`) | `lite login` via an IdP: free up to 5 SSO users, Enterprise beyond | Same as Codex CLI |
| Hermes CLI | Virtual key via `key_env` | [`lite auth print-token` as `key_cmd`](./hermes_sso.md) | `lite login` via an IdP: free for up to 5 SSO users, Enterprise beyond | None |

Each sign in flow uses a short-lived token bound to the user's LiteLLM identity and team. That removes the need for the long-lived virtual key that an admin would otherwise have to issue, hand out and rotate.

For large rollouts every sign in path requires an Enterprise license. SSO via an identity provider is free for up to 5 users and JWT auth is Enterprise at any size. An unlicensed proxy will reject JWT auth with `403 JWT Auth is an enterprise only feature`. See [Enterprise](../../enterprise.md).

[`lite configure`](../../auto_router/user_setup.md) writes the credential into the client's config file. For Codex it ends up in `config.toml` as a plain text `Authorization: Bearer` header under `http_headers` with no `env_key`. So if you don't want long lived keys sitting on the disk then use the sign-in options above.

## Feature tradeoffs

| Client | Protocol to LiteLLM | Best fit | Main limitations |
|---|---|---|---|
| Claude Code | Anthropic Messages, `/v1/messages` | Claude models on Anthropic, Bedrock, Vertex AI or Azure Foundry | Other providers are translated and per-provider feature support is in [compatibility matrix](../../claude_code_compatibility.md). Claude Code runs gateway sessions with server side WebSearch off and a 5 minute prompt cache TTL ([known limits](../../tutorials/claude_code_gateway_reference.md#known-limits)). A model allowlist must include the name of the model that Claude Code is sending. |
| Claude Desktop & Cowork | Anthropic Messages, `/v1/messages` with models from `/v1/models` | Claude models | A model's `model_name` must contain `claude` or `anthropic` in order to appear in the picker. Non-Claude models require `drop_params: true` and Claude for Teams or Enterprise organizations must allowlist the gateway model names ([Claude's model configuration](https://claude.com/docs/third-party/claude-desktop/configuration)). |
| Regular ChatGPT chats | Not routed | n/a | They stay on your ChatGPT workspace so LiteLLM doesn't track or govern them |
| Codex (CLI and desktop) | OpenAI Responses, `/v1/responses` | OpenAI models which use the Responses API natively | A custom `model_name` requires a [model catalog entry](./codex_cli.md#model-metadata-for-custom-aliases). If you don't have one then Codex will fall back to using the generic model metadata. In our testing shell tool calls and the subsequent turns worked on both the OpenAI route and the translated Anthropic route and Codex web search worked on the Anthropic route. There is no Codex compatibility matrix at this stage so you'll want to check the other features on your route prior to rollout. |

## The values you will reuse everywhere

Create a virtual key via the Admin UI under **Virtual Keys -> + Create New Key** or `POST /key/generate`.

<Image img={require('../../../img/client_setup/claude_desktop_05_create_virtual_key.jpeg')} />

| Value | Where it comes from | Example |
|---|---|---|
| Gateway base URL | Where your proxy listens | `http://localhost:4000` |
| Virtual key | Admin UI: **Virtual Keys -> + Create New Key**, or `POST /key/generate` | `sk-<your-virtual-key>` |
| Model name | A `model_name` under `model_list` in your config | `{{anthropic}}` |
| MCP endpoint | `<base URL>/mcp` for every server the key can see, or `<base URL>/<server_name>/mcp` for one | `http://localhost:4000/my_mcp_server/mcp` |
| MCP auth header | Your virtual key as a bearer token, in `Authorization` or `x-litellm-api-key` | `Authorization: Bearer sk-<your-virtual-key>` |

LiteLLM will accept the virtual key on the MCP endpoint in either `Authorization: Bearer <key>` or `x-litellm-api-key: Bearer <key>`. When you're setting up a bearer token, use your virtual key (the client will send it in `Authorization`). When setting up custom headers, go for `x-litellm-api-key` if you can (that leaves `Authorization` free for an upstream server's own OAuth token). See [MCP configuration reference](../../mcp_config_reference.md) for endpoint and header selection.

:::info MCP prerequisites

Your Gateway Administrator must [register the MCP server](../../mcp.md#adding-your-mcp) and [grant your key or team access](../../mcp_control.md) prior to you connecting a client.

:::
