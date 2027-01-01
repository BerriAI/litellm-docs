---
description: Enable LiteLLM Artifacts on your gateway, check key permissions, and choose Postgres, S3, or Azure Blob Storage for pages.
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Configure Artifacts

<SinceVersion v="1.115.0" />

## Enable Artifacts

Artifacts are off by default. Connect your gateway to Postgres and sign in to the dashboard as a proxy admin. Open **Artifacts** and select **Enable Artifacts**. You can [publish a private page](../mcp_artifacts.md#publish-a-page) immediately.

To manage activation in `config.yaml`, add this setting to your existing `general_settings` and restart the gateway.

```yaml
general_settings:
  artifacts_enabled: true
```

An explicit `true` or `false` takes precedence over the dashboard. Disabling Artifacts stops publishing and access to stored pages. Re-enabling it restores access.

When `config.yaml` turns Artifacts off, non-admin keys no longer see the built-in `artifacts` server in `GET /v1/mcp/server`, its detail and health routes, or their saved MCP credentials. `GET /mcp-rest/tools/list` and the public `GET /v1/mcp/registry.json` leave it out for every caller. Proxy admins still see the server in management listings so they can set permissions before enabling Artifacts. Turning Artifacts off only in the dashboard, or leaving the setting unset, does not hide the server.

If your gateway sits behind a reverse proxy, set `PROXY_BASE_URL` to the external gateway URL readers use, including any path prefix. Otherwise LiteLLM builds links from the request URL.

## Which keys can use artifacts

Use a key that belongs to an existing gateway user. Any eligible key for that user can manage the user's pages across teams. The key's team determines which team a new artifact belongs to.

The main `/mcp` endpoint exposes the built-in `artifacts` server subject to [MCP permissions](../mcp_grant_access.md). If you restrict the connection to specific servers, a toolset, or an OAuth resource, include `artifacts` in its scope. A key with `no-mcp-servers` cannot use the tools.

Admin keys also act as their owner when publishing, sharing, or deleting through MCP. To manage other users' pages, use the [dashboard](./sharing.md#who-can-open-a-page).

## Storage

Postgres stores both metadata and page contents by default. Skip this section unless you want to move page contents to object storage. Keep Postgres connected for ownership and access checks. Readers open the gateway link, so the bucket or container can stay private.

Add the relevant settings under `general_settings` in `config.yaml` and restart the gateway.

<Tabs>
<TabItem value="s3" label="S3 and S3-compatible">

Replace the example bucket and region. For an S3-compatible service, also set `s3_endpoint_url` to its endpoint.

```yaml
general_settings:
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: example-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts
```

The gateway uses the AWS SDK credential chain. Grant `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the prefix. If you use bucket versioning, add a lifecycle rule to expire noncurrent versions of replaced or deleted pages.

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml
general_settings:
  artifact_settings:
    storage_backend: azure_storage
```

Set the gateway's account, container, and credentials using the same environment variables as the [Azure Blob Storage callback](../proxy/logging.md#azure-blob-storage).

</TabItem>
</Tabs>

Publish a test page, open it, and check for a new object in your storage. Existing Postgres pages move to the bucket when you republish them. Before switching buckets or backends, plan to republish pages stored in the old bucket. They can become unreadable after the switch.

## Settings reference

These fields go directly under `general_settings.artifact_settings`. Invalid configuration leaves Artifacts disabled and logs an error.

| Setting | Default | Purpose |
|---|---|---|
| `storage_backend` | `litellm_db` | Store content in Postgres, `s3`, or `azure_storage`. |
| `s3_bucket_name`, `s3_region_name` | Unset | Both required for S3. |
| `s3_path` | `artifacts` | Object key prefix. |
| `s3_endpoint_url` | Unset | Custom S3 endpoint. |
| `allow_public_links` | `false` | Allow owners to choose **Public link**. Turning this off suspends existing public links. |
| `max_artifacts_per_user` | `200` | Maximum pages per owner. Updates do not consume another slot. |
| `allowed_link_domains`, `allowed_image_domains`, `allowed_data_origins` | Off unless set in the dashboard | Control [external content](./viewer.md). Each explicit list overrides its dashboard setting. |

Pages can contain up to 3 MiB of UTF-8 content. Titles can contain up to 200 characters. To limit audiences, [set sharing limits](./sharing-limits.md).

## Guardrails and logs

[Pre-call and during-call MCP guardrails](../mcp_guardrail.md) can block or rewrite content, including the assembled document from a file upload. Post-call guardrails inspect results. Spend logs record the MCP tool and document size with the contents redacted. Key, team, and user rate limits apply to tool calls.

If you restrict `allowed_routes`, readers need `/artifact/list` and `/artifact/{artifact_id}`. Apply edge rate limits to `/public/artifact` if you enable public links. Visitors use that route without a key.

## Cleanup

Deleting a team leaves pages with their owners and ends team access. Deleting a user removes their pages and invitations from Postgres. LiteLLM removes the previous object when you replace or delete a page. Objects can remain after user deletion or a failed cleanup. Compare objects under the prefix with `LiteLLM_ArtifactTable.storage_url` before removing unused objects.

## Troubleshooting

| What you see | What to check |
|---|---|
| The tools appear but publishing says Artifacts are disabled | Check the dashboard switch and any explicit `artifacts_enabled` value. Listing tools alone does not verify activation. |
| No artifact tools | Check database connectivity, the key's user, server scope, and tool grants. Reconnect the MCP client. |
| Only `litellm_publish_files` is missing | Check [shared Redis and both publish permissions](./files.md#gateway-setup). |
| A reader cannot open a link | Sign in with the invited account and check visibility, current membership, and sharing limits. The gateway returns the same 404 for missing and inaccessible pages. |
