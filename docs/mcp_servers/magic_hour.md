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

The gateway serves each server at `http://localhost:4000/{server_name}/mcp`, so `magic_hour_mcp` is reachable at `http://localhost:4000/magic_hour_mcp/mcp`.

<Tabs>
<TabItem value="cursor" label="Claude Desktop / Cursor">

```json title="Claude Desktop / Cursor" showLineNumbers
{
  "mcpServers": {
    "magic-hour": {
      "url": "http://localhost:4000/magic_hour_mcp/mcp",
      "headers": {
        "x-litellm-api-key": "Bearer sk-<your-litellm-api-key>"
      }
    }
  }
}
```

</TabItem>
<TabItem value="claude-code" label="Claude Code">

```bash showLineNumbers
claude mcp add --transport http magic-hour http://localhost:4000/magic_hour_mcp/mcp \
  --header "x-litellm-api-key: Bearer $LITELLM_API_KEY"
```

</TabItem>
</Tabs>

After connecting, call `get_account_info` to verify that the upstream Magic Hour API key is valid and check available credits before launching a generation job.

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

LiteLLM prefixes tool names with the server name, so `get_account_info` is exposed to models as `magic_hour_mcp-get_account_info`; see [Tool naming](../mcp_rest_api.md#tool-naming).

### Restricting spend and permissions

Media generation consumes Magic Hour credits. Grant the server only to approved keys or teams with `object_permission`, cap call volume with `mcp_rpm_limit` (see [MCP Permission Management](../mcp_control.md)), or restrict the server to read-only inspection tools via `allowed_tools` when an agent only needs status checks.

***

## Companion LiteLLM custom provider package

If you also want to call Magic Hour image generation directly from the LiteLLM Python SDK or an OpenAI-compatible LiteLLM Proxy route (outside MCP), Magic Hour maintains an open-source custom provider package on PyPI: [magichourhq/magic-hour-litellm](https://github.com/magichourhq/magic-hour-litellm) (`pip install magic-hour-litellm`). See [Custom API Server](../providers/custom_llm_server.md) for how LiteLLM loads custom providers.
