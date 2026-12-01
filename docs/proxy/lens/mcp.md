---
title: "Lens MCP server"
description: "Connect a coding agent to the read-only Lens MCP endpoint to list traces, open a run with its steps and cost, and read its turns."
slug: "/proxy/lens/mcp"
---

# Lens MCP server

{/* keep-version-note: The MCP endpoint ships with the Lens server, independent of a LiteLLM release. */}

Lens serves a read-only [MCP](https://modelcontextprotocol.io) endpoint at `/lens/mcp`, so a coding agent can look up its own runs: list traces, open one with its steps and cost, and read its turns. It is part of the Lens server, so there is nothing to install and it always matches your Lens version.

## Connect your coding agent

Open **Connectors > Set up Lens MCP**. Choose the client app, name the connection, and select an expiry. Viewer roles need an administrator to create the connection

Standalone Lens shows a dedicated read-only token once. Save it in your secret store. Through a connected gateway, use a LiteLLM key belonging to your signed-in user. A tracing key cannot read traces

Set the environment variable shown in **Setup**, then copy the generated client configuration. For example, a standalone Codex connection uses:

```sh
export LENS_MCP_TOKEN='<your saved MCP token>'
codex mcp add lens --url 'https://lens.example.com/lens/mcp/<connection-id>' \
  --bearer-token-env-var LENS_MCP_TOKEN
```

Replace the address and connection ID with those shown in Setup. The token environment variable must be available when your coding agent starts

Copy the starter prompt into your coding agent. **Connected** appears after Lens records a successful tool call in the selected time window. An empty result can still be a successful connection: send a trace or widen the agent and time filters

![The Lens MCP introduction with its three setup steps and a link to the setup guide](/img/lens/connectors-demo.png)

*Demo mode explains the setup. Turn off Demo data to create a real connection*

## Check access and usage

**Access** lists connection owners, scope, expiry, and revocation. **Usage** shows tool calls, errors, and last use within the selected time window. It records metadata, not tool arguments, results, prompts, or credentials

A standalone token can read all traces and is restricted to MCP. Gateway connections enforce the current caller’s user and team permissions. A different user’s key cannot use your named connection

Revoking a named gateway connection does not revoke the underlying LiteLLM key or its other access. Manage that key in LiteLLM if you need to remove it entirely

## Existing clients

The original `/lens/mcp` endpoint continues to accept the standalone admin token and gateway keys. Prefer the named connections in Setup for expiry, revocation, and separate usage history. See the [access reference](./api.md#access) for authentication details

## Tools

| Tool | What it returns |
| --- | --- |
| `list_agents` | The agents that sent traces, with run and failure counts |
| `list_traces` | Recent traces, newest first, with input preview, status, models, token counts, and cost. Filter with `agent`, widen the window with `hours` (24 by default), and page with `cursor` |
| `get_trace` | One trace: its summary with total cost, its agents, and its spans in order. Page with `cursor` and `page_size` |
| `get_trace_conversation` | The earlier turns of the session a trace belongs to: each previous user input with the agent's answer, oldest first. The trace's own input and output are in `get_trace` and `get_span` |
| `get_span` | One span with its full input, output, and attributes. Its cost is on the span in `get_trace` |

Cost is the `spend` field in USD. It is filled when the calls went through a LiteLLM gateway, which is where the price is known.

Every tool is read only. The endpoint answers each request, or each batch of up to 16 requests, with one JSON response. It keeps no session between requests and does not open an event stream, so `GET /lens/mcp` returns `405`.
