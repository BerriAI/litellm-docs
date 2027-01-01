---
description: Enable LiteLLM Artifacts on your gateway, check key permissions, and choose Postgres, S3, or Azure Blob Storage for pages.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Configure Artifacts

<SinceVersion v="1.115.0" />

## Enable Artifacts

Artifacts are off by default. Connect your gateway to Postgres and log into the dashboard as a proxy admin. Go to **Artifacts** and select **Enable Artifacts**. You can [publish a private page](../mcp_artifacts.md#publish-a-page) immediately.

To manage activation on the `config.yaml`, simply add this setting to your existing `general_settings` and then restart the gateway.

```yaml
general_settings:
  artifacts_enabled: true
```

An explicit `true` or `false` takes priority over the dashboard. If Artifacts are disabled then publishing and access to stored pages is halted. Re-enabling Artifacts reinstates access.

When `config.yaml` turns Artifacts off, non-admin keys no longer see the built-in `artifacts` server in `GET /v1/mcp/server`, its detail and health routes, or their saved MCP credentials. `GET /mcp-rest/tools/list` and the public `GET /v1/mcp/registry.json` will also omit it for all callers. Proxy admins will still see the server in the management listings so they can set permissions prior to enabling Artifacts. Turning Artifacts off only in the dashboard or leaving it unset will not hide the server.

If your gateway is behind a reverse proxy then set `PROXY_BASE_URL` to the external gateway URL that the readers will be using (including any path prefix). Otherwise LiteLLM will build the links from the request URL.

## Which keys can use artifacts

Use a key that belongs to an existing gateway user. Any valid key for that user can be used to manage the user's pages across teams. The team of the key determines which team a new artifact will be in.

The primary `/mcp` endpoint exposes the built-in `artifacts` server subject to [MCP permissions](../mcp_grant_access.md). If you're restricting the connection to a set of servers, a toolset or an OAuth resource then you'll need to include `artifacts` in the scope. A key with `no-mcp-servers` will not be able to use the tools.

Admin keys also act as their owner when they're publishing, sharing or deleting via MCP. To manage other people's pages you'll need to use the [dashboard](./sharing.md#who-can-open-a-page).

## Storage

Postgres stores both the metadata and the page contents by default. You can skip this section entirely unless you want to move the page contents into object storage. Keep Postgres connected for the ownership and access checks. Readers will open the gateway link so the bucket or container can be kept private.

Add the appropriate settings under `general_settings` in `config.yaml` and then restart the gateway.

<Tabs>
<TabItem value="s3" label="S3 and S3-compatible">

Replace the example bucket and region. If you're using an S3 compatible service you'll also need to set `s3_endpoint_url` to its endpoint.

```yaml
general_settings:
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: example-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts
```

The gateway uses the AWS SDK credential chain. Grant `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on the prefix. If you're using bucket versioning then add a lifecycle rule to expire the non-current versions of any pages that are replaced or deleted.

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml
general_settings:
  artifact_settings:
    storage_backend: azure_storage
```

Set the gateway account, container and credentials using the same environment variables as the [Azure Blob Storage callback](../proxy/logging.md#azure-blob-storage).

</TabItem>
</Tabs>

Publish a test page, open it up and look for a new object in your storage. The existing Postgres pages will move to the bucket when you republish them. If you're planning on switching buckets or backends you'll need to plan to republish the pages that are currently stored in the old bucket as they can end up being unreadable after the switch.

## Settings reference

These fields go directly under `general_settings.artifact_settings`. Invalid configuration will result in Artifacts being disabled and an error being logged.

| Setting | Default | Purpose |
|---|---|---|
| `storage_backend` | `litellm_db` | Store content in Postgres, `s3`, or `azure_storage`. |
| `s3_bucket_name`, `s3_region_name` | Unset | Both required for S3. |
| `s3_path` | `artifacts` | Object key prefix. |
| `s3_endpoint_url` | Unset | Custom S3 endpoint. |
| `allow_public_links` | `false` | Allow owners to choose **Public link**. Turning this off suspends existing public links. |
| `max_artifacts_per_user` | `200` | Maximum pages per owner. Updates do not consume another slot. |
| `allowed_link_domains`, `allowed_image_domains`, `allowed_data_origins` | Off unless set in the dashboard | Control [external content](./viewer.md). Each explicit list overrides its dashboard setting. |

Pages can contain up to 3 MiB of UTF-8 content. Titles can contain up to 200 characters. To restrict audiences [set sharing limits](./sharing-limits.md).

## Guardrails and logs

[Pre-call and during-call MCP guardrails](../mcp_guardrail.md) can block or rewrite content (including the assembled document from a file upload). Post-call guardrails will inspect the results. Spend logs will record the MCP tool and the document size with the contents redacted. There are key, team and user rate limits on tool calls.

If you're restricting `allowed_routes` then readers need `/artifact/list` and `/artifact/{artifact_id}`. If you're enabling public links then you'll want to apply edge rate limits to `/public/artifact`. Visitors will use that path without a key.

## Cleanup

Deleting a team leaves pages with their owners and ends team access. Deleting a user will remove their pages and their invitations from Postgres. LiteLLM will remove the previous object when you replace or delete a page. Objects can remain in existence after a user has been deleted or in the case of a failed cleanup. You should compare the objects under the prefix with `LiteLLM_ArtifactTable.storage_url` prior to removing any unused objects.

## Troubleshooting

| What you see | What to check |
|---|---|
| The tools are present but Publishing states Artifacts are disabled | Check the dashboard switch and any explicit `artifacts_enabled` value. Just having the tools listed doesn't prove they're actually enabled. |
| No artifact tools | Check the database connectivity, the key's user, the server scope and the tool grants. Reconnect the MCP client. |
| Only `litellm_publish_files` is missing | Check [shared Redis and both publish permissions](./files.md#gateway-setup). |
| A reader cannot open a link | Sign in with the invited account and check the visibility, current membership and sharing limits. The gateway returns the same 404 for missing and inaccessible pages. |
