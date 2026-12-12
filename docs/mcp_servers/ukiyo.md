---
title: Ukiyo MCP server
description: Connect Ukiyo GPU rental tools to the LiteLLM MCP Gateway through the existing npm package and stdio transport.
---

# Ukiyo MCP server

{/* keep-version-note */}

[Ukiyo](https://u-kiyo.ai/) provides MCP tools to browse GPU availability, check account credit, rent GPUs, retrieve SSH access, and terminate rentals. LiteLLM launches the existing [npm package](https://www.npmjs.com/package/@ukiyocompute/mcp) over stdio. The [server source](https://github.com/ukiyocompute/ukiyo-mcp) is public. Clients reach those tools through the LiteLLM HTTP MCP endpoint.

## Prerequisites

Install Node.js 24 or newer on the proxy host or inside its container. The configuration below pins `@ukiyocompute/mcp@0.2.3` and uses LiteLLM 1.113.1. Supply a scoped Ukiyo account token for account operations; browsing offers does not need one. Follow [Ukiyo's account and MCP guide](https://docs.u-kiyo.ai/connect/mcp) for signup and funding.

Set `LITELLM_ENABLE_MCP_STDIO=true` in the proxy's process environment and restart it. The flag does not take effect when placed under YAML `environment_variables`. See [stdio setup](../mcp.md#add-stdio-mcp-server).

## Add Ukiyo from the catalog

In the Admin UI, open **MCP Servers**, click **+ Add New MCP Server**, and search for **Ukiyo**. Select the Ukiyo card under **Cloud**. The preset fills in the server name, stdio transport, and pinned npm package.

In **Stdio Configuration (JSON)**, replace `<Scoped Ukiyo account token>` with your scoped Ukiyo token. Click **Add MCP Server**, then grant your client key access using [MCP permissions](../mcp_control.md). Only callers you authorize should share a server configured with your account token. For a public availability-only connection, use an empty token and a dedicated OS account with no saved Ukiyo credentials.

The catalog entry requires a LiteLLM release that includes the Ukiyo preset. If the card is absent, use **+ Custom Server** with stdio or the configuration below. The existing stdio integration works with LiteLLM 1.113.1 independently of the preset.

## Configure per-request account credentials

For a gateway serving separate Ukiyo accounts, use LiteLLM's existing header mapping instead of sharing one static account token. Add this entry to the gateway's configuration:

```yaml
mcp_servers:
  ukiyo:
    transport: stdio
    command: npx
    args: ["-y", "@ukiyocompute/mcp@0.2.3"]
    env:
      UKIYO_API_URL: "https://pay.u-kiyo.ai"
      UKIYO_API_TOKEN: "${X-UKIYO-API-TOKEN}"
```

The token value uses LiteLLM's [request-header to stdio environment mapping](../mcp.md#passing-request-headers-to-stdio-env-vars). Supply the Ukiyo header on every account request. Use a dedicated OS account without unrelated saved Ukiyo credentials or wallet configuration. No hosted Ukiyo MCP server is required.

For an existing gateway with database storage, the Admin UI also accepts the equivalent `mcpServers` JSON under MCP Servers > + Add New MCP Server > + Custom Server > Standard Input/Output (stdio). Grant the client key access through the gateway's existing [MCP permissions](../mcp_control.md). Adding a YAML entry alone does not grant every key access.

## Connect and discover tools

Point the client's Streamable HTTP MCP connection at `https://YOUR-LITELLM-HOST/ukiyo/mcp`. For local testing, use `http://127.0.0.1:4000/ukiyo/mcp`. Configure these two headers privately for the per-request setup above. For a catalog server with a static token, the client needs only the LiteLLM key:

```json
{
  "x-litellm-api-key": "Bearer <LiteLLM key with Ukiyo access>",
  "X-UKIYO-API-TOKEN": "<scoped Ukiyo account token>"
}
```

For public browsing, leave the Ukiyo token empty. Keep credentials out of shared configuration and logs. The LiteLLM key authenticates the gateway; the Ukiyo token authorizes account operations.

Initialize the MCP session and list tools using the client's normal MCP flow. Ukiyo exposes 15 tools. LiteLLM prefixes names, so use the tool name returned by discovery. See the [configuration reference](../mcp_config_reference.md) for endpoint and protocol details.

## First tool call

Call the discovered `list_compute_offers` tool with `{}`. Parse the JSON in the returned text content and read its `data` array. Each available offer includes the GPU model and an `hourlyPriceMinor` in USD cents for the instance. Fetch current availability and pricing for each purchase; static examples are not quotes.

With a scoped account token, call `get_account_balance` before spending. After the owner authorizes the model, price ceiling, and order budget, `rent_gpu` creates a rental. Preserve its IDs and idempotency key, then use `get_rental_status` to wait for `ACTIVE`. A provisioning timeout is not a reason to create a second rental.

`get_deployment_credentials` returns private SSH credentials and must not be displayed in shared logs. `terminate_deployment` destroys the instance. Poll the same rental until `TERMINATED`, and wait for `chargeFinal: true` before presenting `chargedMinor` as the final bill. Refer to [Ukiyo's response shapes](https://docs.u-kiyo.ai/essentials/statuses) for the complete lifecycle.

## Prompt an agent

Connect a tool-capable MCP client to the endpoint above, or select Ukiyo in the LiteLLM Playground with a model that supports tool calls. Start with this read-only prompt:

> Use Ukiyo to list currently available single-GPU offers. Show GPU model, VRAM, and hourly USD price. Do not fund an account or rent anything.

Before authorizing a rental, check the account balance and request a fresh quote. State the GPU model, maximum hourly price, and maximum order budget explicitly. Ask the agent to keep the rental and deployment IDs, wait for ACTIVE, terminate the same deployment when finished, and poll until the charge is final. SSH execution requires a client with a local terminal or an SSH tool. The Ukiyo MCP exposes credential retrieval, not an SSH execution tool.

## Verification and limits

Read-only offers checks verify live API connectivity. A local fake-API lifecycle test verifies transport and request forwarding, not delivery of a real GPU or actual settlement. A full live demonstration needs explicit spending approval, a delivered GPU, successful SSH access, termination and a final settled charge.

This integration uses existing rental tools. It does not deploy a model or add an inference provider. Wallet tools require separate local wallet configuration; use an existing funded account for the simple rental flow.

## Troubleshooting

If tools are absent, check the stdio enable flag, Node version and npm connectivity on the proxy host. If an account call fails, verify that the separate Ukiyo header reaches every request and that the scoped account has the required permission and credit. A remote gateway operator must install and enable the subprocess; installing it only on the client machine is insufficient.
