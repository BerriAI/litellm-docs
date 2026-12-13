---
description: Publish a local report with its screenshots, a Markdown document, or a single image as a private LiteLLM artifact.
---

# Publish local files

<SinceVersion v="1.115.0" />

Use `litellm_publish_files` when you already have a report on disk. Your [connected agent](../mcp_artifacts.md#connect-your-client) needs permission to read the files you select and send an HTTP POST to your gateway. The gateway needs [shared Redis](#gateway-setup).

## Publish a report with screenshots

Suppose `report.html` uses `images/chart.png` as the source of an image. Open the report’s folder in your coding agent and try this prompt.

```text
Use litellm_publish_files to publish
report.html and images/chart.png
as one private LiteLLM artifact.
Call it "Weekly report" and give
me the link.
```

Open the link and check that the chart appears. LiteLLM embeds the image in the page, so readers can see it without access to your folder. Ask the agent to update the same artifact to keep the link and its audience.

You can also publish a single UTF-8 Markdown (`.md`) or HTML (`.html`, `.htm`) file, or one PNG, JPEG, or WebP image. Only HTML can include additional files. Include exactly the images referenced by local `img src` paths. Keep styles and scripts inline.

## Gateway setup

Skip this step if the gateway already uses shared Redis for coordination. Otherwise, have a proxy admin set `REDIS_URL` through the gateway's secret manager, add this block to `config.yaml` on every replica, and restart the gateway.

```yaml
general_settings:
  coordination_redis:
    url: os.environ/REDIS_URL
```

Refresh the client's tool list. If the gateway restricts tools, allow both `litellm_publish_files` and `litellm_publish_artifact`. For a document your agent writes directly, [publish the content inline](../mcp_artifacts.md#tools) without Redis.

## Custom MCP clients

Complete the upload within five minutes. Use the same user key for both MCP calls and include `"litellm_tool_target": "litellm_artifacts"` in each.

1. Call `litellm_publish_files` with a `files` array. For each file, send its relative `name`, byte `size`, and lowercase hexadecimal `sha256`. Put the HTML file first, followed by its images. Optionally pass `title` and, for an update, `artifact_id` alongside `files`.
2. Resolve the returned `upload_path` against the gateway origin (scheme, host, and port). It includes any gateway path prefix. POST `multipart/form-data` to that same gateway with one `files` part per file in the declared order. Send no credentials and do not follow redirects.
3. After HTTP 200, call `litellm_publish_files` again with only `litellm_tool_target` and the returned `upload_id`. This call publishes the page and returns its link.

Each user can reserve up to 12 uploads per five minutes. An upload can contain up to 32 files. Both the combined input and the finished page must fit in 3 MiB. Embedding images increases their size, so compress them if the finished page is too large.
