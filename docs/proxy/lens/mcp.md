---
title: "Lens MCP server"
description: "Connect an MCP client to Lens to inspect agent traces and, with administrator access, read findings, trace signals, and reports."
slug: "/proxy/lens/mcp"
---

# Lens MCP server

{/* keep-version-note: The MCP endpoint ships with the Lens server, independent of a LiteLLM release. */}

The read-only [Lens MCP server](https://modelcontextprotocol.io) is built into Lens. Use it to inspect agent runs, steps, errors, and recorded spend. Proxy admins and read-only admin viewers can also inspect findings, trace signals, and reports when using an admin credential.

## Standard MCP setup

Open **Connectors > Set up Lens MCP**. Choose your client or **Other**, name the connection, and select an expiry. After creating it, copy the URL from **Standard MCP setup**. Configure the client with Streamable HTTP and an `Authorization: Bearer <credential>` header.

| Deployment | URL | Credential |
| --- | --- | --- |
| Lens through LiteLLM | `https://gateway.example.com/lens/mcp/<connection-id>` | Use your LiteLLM key, or create a key with Lens read access for the same user. |
| Standalone Lens | `https://lens.example.com/lens/mcp/<connection-id>` | Use the dedicated Lens MCP token shown once during creation. Save it in a secret store. |

Use the exact URL shown in Setup. A tracing key can send traces but cannot read them. Viewer roles cannot create a named connection themselves.

## Client-specific setup

Expand **Client-specific setup** for instructions for Codex, Claude Code, or Cursor. Set the credential environment variable shown in Setup before starting your client, then copy the generated configuration. For example, a gateway connection in Codex uses:

```sh
codex mcp add lens --url 'https://gateway.example.com/lens/mcp/<connection-id>' \
  --bearer-token-env-var LITELLM_API_KEY
```

Try the starter prompt in Setup. **Connected** appears after Lens records a successful tool call in the selected time window. If the call succeeds but finds no traces, send a trace or widen the filters. Turn off Demo data to create a real connection.

## Check access and usage

**Access** lists connection owners, scope, expiry, and revocation. **Usage** records tool names, errors, and last use, without storing arguments, results, prompts, or credentials.

A dedicated standalone MCP token can read all workspace traces through its named endpoint. It does not grant access to findings, signals, reports, or other Lens APIs. Gateway connections enforce the caller's current LiteLLM user, team, and role permissions. A key belonging to a different user cannot use a named connection. Revoking the connection does not revoke the LiteLLM key or its other permissions.

The direct `/lens/mcp` endpoint also accepts LiteLLM keys through a connected gateway and the standalone Lens administrator credential on Lens itself. Use that direct endpoint when you do not need a named connection. On standalone deployments, keep the administrator credential private; it also grants administrator access outside MCP. See the [Lens access reference](./api.md#access).

## Use Lens through the LiteLLM MCP Gateway

On LiteLLM versions with the built-in Lens MCP integration, a connected Lens instance appears as the `lens` server without manual registration. Set your MCP client's Streamable HTTP URL to `https://gateway.example.com/mcp` and send your own LiteLLM key as the bearer credential. Keys and teams need the same MCP server grants they use for other servers. For a regular user, assign the key to that user with `user_id`, even when the team supplies the server grant. LiteLLM forwards requests to Lens with the authenticated caller's identity, and Lens applies that caller's trace scope and administrator role. No shared MCP credential or named Lens connection is needed.

If you already registered a server named `lens`, LiteLLM leaves that registration in place. To use the built-in server, rename the existing entry and restart the gateway.

On older LiteLLM versions, you can use the direct `/lens/mcp` endpoint or manually register a [remote Streamable HTTP server](/docs/mcp). For manual registration, the upstream request needs a credential Lens accepts at that URL. You can register a separate named Lens URL per user and use that user's credential. Do not configure a shared administrator credential for those entries; Lens evaluates the credential it receives.

## Tools

Use `tools/list` to see what your Lens version and credential support. If your Lens version provides only the five trace tools, they still work through the built-in gateway. Upgrade Lens to add the analysis tools for administrators.

| Tool | What it returns | Required access |
| --- | --- | --- |
| `list_agents` | Agents that sent traces, with run and failure counts. | Trace read |
| `list_traces` | Recent traces with status, model, tokens, cost, and input preview. Filter by `agent` or `hours` (default 24); page with `cursor`. | Trace read |
| `get_trace` | A run's summary, agents, and spans. Page with `cursor` and `page_size`. | Trace read |
| `get_trace_conversation` | Earlier user and agent turns in a run's session, oldest first. | Trace read |
| `get_span` | A span's full input, output, and attributes for the given `trace_id` and `span_id`. | Trace read |
| `list_findings` | Finding summaries with IDs, titles, priorities, and statuses. Optionally filter by `investigation_id`. | Admin read |
| `get_finding` | A finding with evidence, given its `investigation_id` and `finding_id`. | Admin read |
| `get_trace_signals` | Stored signal flags and classification status for a `trace_id`. Pass the `trace_ref` from `list_traces` when present to read the classification for that run. This tool does not run signal evaluation. | Admin read |
| `list_reports` | Saved Lens report summaries, newest first. | Admin read |
| `get_report` | A saved report and its available results and citations, given its `report_id`. | Admin read |

**Trace read** is scoped to the traces the credential can read. Pass `trace_ref` whenever the trace list supplies it so the follow-up tool reads the same run. The `spend` field is in USD when the LiteLLM gateway priced the calls.

**Admin read** requires a proxy admin, a read-only admin viewer, or a standalone administrator using the direct endpoint. Trace access alone does not grant access to findings, signals, or reports, even if they reference a readable trace. Lens only advertises analysis tools to eligible credentials and rejects unauthorized calls.

The endpoint accepts JSON-RPC POSTs, including batches of up to 16 requests. It keeps no MCP session and does not offer OAuth or a server event stream. A GET to the MCP URL returns HTTP 405. The tools cannot change findings, trigger evaluations, or generate reports.
