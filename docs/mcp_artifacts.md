---
description: Publish a private Markdown report or interactive HTML page from your MCP client, open it in LiteLLM, and update it without changing the link.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts

<SinceVersion v="1.115.0" />

Ask your agent to publish a report, a guide, or an interactive dashboard on your LiteLLM gateway. You get a private link you can share and update in place.

## Quick start

Artifacts are off by default. On a gateway with Postgres and the dashboard, a proxy admin can open **Artifacts** and select **Enable Artifacts**. Admins can also [enable Artifacts in `config.yaml`](./artifacts/setup.md#enable-artifacts).

If your agent already connects to the gateway's `/mcp` endpoint with your personal LiteLLM key, [publish a page](#publish-a-page).

### Connect your client

Use a [virtual key](./proxy/virtual_keys.md) that belongs to your gateway user. Set `LITELLM_API_KEY` in the environment that launches your client. Set `LITELLM_BASE_URL` to your gateway URL, including any path prefix and without a trailing slash.

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash
claude mcp add --transport http litellm "$LITELLM_BASE_URL/mcp" \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash
codex mcp add litellm --url "$LITELLM_BASE_URL/mcp" \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

This example uses Claude Code's environment variable syntax. For other clients, use the client's secret reference syntax.

```json
{
  "mcpServers": {
    "litellm": {
      "type": "http",
      "url": "${LITELLM_BASE_URL}/mcp",
      "headers": { "x-litellm-api-key": "Bearer ${LITELLM_API_KEY}" }
    }
  }
}
```

</TabItem>
</Tabs>

### Publish a page

Start a session with the gateway connected. Try this prompt with sample data.

```text
Publish a private LiteLLM artifact
called "Support inbox". Chart the
daily tickets from Monday to Friday.

This week: 12, 19, 28, 21, 16
Last week: 14, 23, 11, 17, 9

Use HTML. Add a button to switch
weeks and show each week's total.
Give me the link.
```

Open the link and sign in to the dashboard. Select **Last week** and check that the total changes to 74 tickets. To keep the same link, ask your agent to update the **Support inbox** artifact with the next week's numbers.

![The Support inbox report with Last week selected and 74 tickets](/img/blog/litellm-artifacts/support-inbox.webp)

## Publish from a custom client {#tools}

Call `litellm_publish_artifact` with a title, a format (`markdown` or `html`), and the complete document in `content`. Include `"litellm_tool_target": "litellm_artifacts"` in every artifact tool call.

```json
{
  "litellm_tool_target": "litellm_artifacts",
  "title": "Rollout notes",
  "format": "markdown",
  "content": "# Rollout notes\n\n## Next step\n\nReview the canary after the next traffic peak."
}
```

The result includes `url` and `artifact_id`. To update the page, send the same `artifact_id` with the new title, format, and full content. Omit `visibility` and `share_with` to keep the current audience.

In Markdown, use **Outline** to jump to a heading. Select text and choose **Link to selection** to share a passage with someone who can open the document. If the document changes, the link opens it and tells the reader it changed.

[Publish local files](./artifacts/files.md) with `litellm_publish_files`, or [find and share artifacts](./artifacts/sharing.md) from the dashboard or your agent. To delete a page you own, call `litellm_delete_artifact` with its `artifact_id`. Its link stops working.

## Storage

LiteLLM stores pages in Postgres by default. Proxy admins can [set up S3 or Azure Blob Storage](./artifacts/setup.md#storage), [set sharing limits](./artifacts/sharing-limits.md), or [allow external links, images, and live data](./artifacts/viewer.md).

If publishing fails, check [key permissions and gateway settings](./artifacts/setup.md#troubleshooting).
