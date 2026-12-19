import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Magic Hour MCP server

> Connect Magic Hour's hosted remote MCP server through the LiteLLM MCP Gateway for AI image and video generation, editing, audio/music creation, uploads, and project retrieval.

[Magic Hour](https://magichour.ai) hosts and manages the server centrally over Streamable HTTP, so there is nothing to deploy or run yourself. LiteLLM adds centralized auth, access control by key and team, cost tracking per tool call, and one audit trail across every MCP server you expose.

## When should you use this server

- Give an agent AI image generation, image editing, and video creation workflows (image-to-video, text-to-video, video-to-video, face swap, lip sync, talking photos, auto subtitles) behind one gateway
- Check account status and estimate or verify credit availability before creating paid media renders
- Upload source assets, wait for asynchronous renders to complete, and retrieve finished download URLs by project ID

## Key features

- Hosted by Magic Hour over Streamable HTTP at `https://mcp.magichour.ai/`, with no local server process required
- Built from the canonical Magic Hour OpenAPI specification ([magichourhq/magic-hour-mcp](https://github.com/magichourhq/magic-hour-mcp)) and listed in the Official MCP Registry as `io.github.magichourhq/magic-hour`
- Supports safe asynchronous workflows: check `get_account_info` first, inspect workflow guidance with `get_workflow_guide`, and poll or resume existing projects without duplicate paid submissions

## Authentication

- **Method:** Bearer token API key (`Authorization: Bearer <MAGIC_HOUR_API_KEY>`). Create an API key in the [Magic Hour developer dashboard](https://magichour.ai/developer?tab=api-keys).
- Keep the key in an environment variable (`MAGIC_HOUR_API_KEY`) referenced via `os.environ/MAGIC_HOUR_API_KEY`. Every caller through that server entry shares the configured Magic Hour account and credit balance, so pair it with LiteLLM key/team permissions and rate limits.

## Endpoint

**Remote MCP server:**

```
https://mcp.magichour.ai/
```

***

## Connect via LiteLLM MCP Gateway

### Step 1: Register the server in LiteLLM

<Tabs>
<TabItem value="ui" label="LiteLLM UI">

Navigate to **MCP Servers**, click **+ Add New MCP Server**, and set:

| Field | Value |
|---|---|
| **Server Name** | `magic_hour_mcp` |
| **Transport** | HTTP |
| **Server URL** | `https://mcp.magichour.ai/` |
| **Authentication** | Bearer Token |
| **Auth Value** | Your Magic Hour API key (or `os.environ/MAGIC_HOUR_API_KEY`) |

Click **Create MCP Server**, then open the server's **MCP Tools** tab to confirm the connection and inspect the live tool list.

</TabItem>
<TabItem value="config" label="config.yaml">

```yaml title="config.yaml" showLineNumbers
mcp_servers:
  magic_hour_mcp:
    url: "https://mcp.magichour.ai/"
    transport: "http"
    description: "Magic Hour AI image, video, and audio generation and editing"
    auth_type: bearer_token
    auth_value: os.environ/MAGIC_HOUR_API_KEY
```

Storing MCP servers in the database also requires `store_model_in_db: true`, covered in [Prerequisites](../mcp.md#prerequisites).

</TabItem>
</Tabs>

### Step 2: Connect from an agent

The following examples assume the client and LiteLLM run on the same machine. LiteLLM serves this entry at `http://localhost:4000/magic_hour_mcp/mcp`. For a remote client, use the HTTPS URL of your gateway. A [Claude Desktop remote connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) connects from Anthropic's servers and cannot reach your laptop's loopback address.

Set `LITELLM_VIRTUAL_KEY` in the client process's environment to a LiteLLM key with access to this server. Keep `MAGIC_HOUR_API_KEY` on the gateway. Merge the entry into your client's existing `mcpServers` object if you already have one.

<Tabs>
<TabItem value="cursor" label="Cursor">

[Cursor](https://cursor.com/docs/context/mcp) expands environment variables in HTTP headers using the `${env:NAME}` syntax.

```json title=".cursor/mcp.json" showLineNumbers
{
  "mcpServers": {
    "magic-hour": {
      "url": "http://localhost:4000/magic_hour_mcp/mcp",
      "headers": {
        "x-litellm-api-key": "Bearer ${env:LITELLM_VIRTUAL_KEY}"
      }
    }
  }
}
```

</TabItem>
<TabItem value="claude-code" label="Claude Code">

[Claude Code](https://code.claude.com/docs/en/mcp#environment-variable-expansion-in-mcp-json) reads this file from the project root. Review the server configuration before enabling it.

```json title=".mcp.json" showLineNumbers
{
  "mcpServers": {
    "magic-hour": {
      "type": "http",
      "url": "http://localhost:4000/magic_hour_mcp/mcp",
      "headers": {
        "x-litellm-api-key": "Bearer ${LITELLM_VIRTUAL_KEY}"
      }
    }
  }
}
```

</TabItem>
</Tabs>

### Step 3: Verify access without creating media

Open the client's tool list and call `get_account_info`. Listing the tools is public at Magic Hour. A successful account lookup checks the upstream key. If you only need to recover images, restrict the entry to `allowed_tools: ["get_account_info", "wait_for_image_project"]` in the [server configuration](../mcp_control.md).

For an existing image, call `wait_for_image_project` with the original `id` and `timeout_seconds` set to 30. If the wait times out, check the same ID again. For a new image, use `estimate_image` with `tool` set to `ai-image-generator` and the intended model, resolution, and image count. Get approval for the credit cost before calling `generate_image`. Save the returned ID before waiting.

***

## Tools provided

:::info
Magic Hour publishes its tool definitions at runtime through `tools/list`, so names and fields can evolve with the API. The **MCP Tools** tab in the LiteLLM UI is the source of truth for the live tools exposed to your workspace. See the [Magic Hour MCP setup guide](https://docs.magichour.ai/integration/model-context-protocol) and [Magic Hour MCP overview](https://magichour.ai/mcp) for upstream detail.
:::

| Area | Capabilities |
|---|---|
| Account & guidance | Verify API access and credits (`get_account_info`), fetch ordered workflow steps (`get_workflow_guide`) |
| Images | Text-to-image generation, image editing, upscaling, background removal, and project status retrieval |
| Videos | Image-to-video, text-to-video, video-to-video, face swap, lip sync, animation, talking photos, auto subtitles |
| Audio & music | Audio/music generation and existing audio project retrieval |
| Files & completion | Signed asset uploads, async completion polling, and finished media downloads |

Use the names shown by your gateway. In the global tool list, the default name for `get_account_info` is `magic_hour_mcp-get_account_info`. A custom separator or short prefix changes it. See [Tool naming](../mcp_rest_api.md#tool-naming).

### Restricting spend and permissions

Media generation consumes Magic Hour credits. Grant the server only to approved keys or teams with `object_permission`, cap call volume with `mcp_rpm_limit` (see [MCP Permission Management](../mcp_control.md)), or restrict the server to read-only inspection tools via `allowed_tools` when an agent only needs status checks.

***

## Companion LiteLLM custom provider package

For image generation through the Python SDK or an OpenAI-compatible proxy, use the separate [Magic Hour custom provider](https://github.com/magichourhq/magic-hour-litellm). Its [setup guide](https://docs.magichour.ai/integration/litellm) covers the [PyPI package](https://pypi.org/project/magic-hour-litellm/), credit estimates, and recovery by project ID. See [Custom API Server](../providers/custom_llm_server.md) for how LiteLLM loads custom providers.
