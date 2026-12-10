import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts

<SinceVersion v="1.115.0" />

LiteLLM Artifacts lets an agent publish a self-contained HTML page (a report, a dashboard, a diagram, a prototype) to the gateway and get back a link that it can update in place and share. Any client connected to the gateway's MCP endpoint gets three tools for it: `litellm_publish_artifact`, `litellm_list_artifacts`, and `litellm_delete_artifact`. Pages are private to their owner until the owner shares them, and every view is checked against the gateway's own users and teams.

Claude Code turns its built-in artifacts off whenever a session uses a gateway credential instead of a claude.ai login, so teams that route Claude Code through LiteLLM lose that feature. Artifacts on the gateway gives it back, and because the tools are plain MCP tools they work the same from Cursor, Codex, or a custom agent, with any model.

:::info[Related Documentation]
- [MCP Overview](./mcp.md)
- [Use Claude Code with MCPs](./tutorials/claude_mcp.md)
- [MCP Guardrails](./mcp_guardrail.md)
:::

## Quick start

Artifacts need a gateway with a database and the dashboard. Turn them on with one line of config, then connect a client.

```yaml title="1. config.yaml" showLineNumbers
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  artifacts_enabled: true
```

Restart the proxy. Pages are stored in the gateway's Postgres database by default. When `artifacts_enabled` is false or omitted, the gateway hides the tools and the artifact routes return 404.

Open **Artifacts** or **MCP Servers** in the dashboard and select **Connect Artifacts MCP**. Copy the server URL. This connection exposes the publish, list, and delete tools. If you already use the gateway’s main `/mcp` connection, your agent can use Artifacts there too

In the shell that starts your client, export the copied URL as `LITELLM_MCP_URL` and a user-owned LiteLLM virtual key as `LITELLM_API_KEY`. On gateways without the dashboard button, use the gateway’s main `/mcp` URL

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash title="2. Connect the client" showLineNumbers
claude mcp add --transport http artifacts "$LITELLM_MCP_URL" \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash title="2. Connect the client" showLineNumbers
codex mcp add artifacts --url "$LITELLM_MCP_URL" \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

This example uses Claude Code’s environment-variable syntax. For another client, use its documented syntax for a secret in an HTTP header.

```json title="2. Connect the client" showLineNumbers
{
  "mcpServers": {
    "artifacts": {
      "type": "http",
      "url": "${LITELLM_MCP_URL}",
      "headers": { "x-litellm-api-key": "Bearer ${LITELLM_API_KEY}" }
    }
  }
}
```

</TabItem>
</Tabs>

Open `/mcp` in Codex to inspect the connection and its tools. In a custom MCP client, call `tools/list` on the connection to see the tools available to your key. [Which keys can use artifacts](#which-keys-can-use-artifacts)

```text title="3. Ask for an artifact"
> make an artifact of last quarter's revenue numbers

● artifacts - litellm_publish_artifact (MCP)
  Published: https://<your-gateway>/ui/artifact?id=3f6f0c1e-...
```

The link opens the page in the gateway's dashboard. A viewer with no dashboard session is asked to sign in first and is then returned to the page. Asking the agent to change the page republishes it under the same link.

<Image
  img={require('../img/mcp_artifacts_page.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

The **Artifacts** tab of the dashboard lists every page a user owns or was given access to, with a title search and Open, Copy link, Share, and Delete on each row.

<Image
  img={require('../img/mcp_artifacts_tab.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

## Tools

`litellm_publish_artifact` stores a page and returns its link. `html` and `title` are required. `artifact_id` replaces the page of an artifact the caller owns and keeps its link. `visibility` and `share_with` set who can open it, and leaving them out on an update leaves the current sharing alone.

`litellm_list_artifacts` returns the pages the caller published, newest first, 100 at a time, with `has_more` and an `offset` argument for the next page. Pages that other people shared with the caller are on the dashboard's Artifacts tab and are left out here, so text written by someone else does not enter the agent's context.

`litellm_delete_artifact` deletes a page the caller owns. Its link stops working.

Clients that call a tool directly must also pass `"litellm_tool_target": "litellm_artifacts"` in its arguments. MCP clients see this required field in the tool schema.

A page is one HTML document with its CSS and JavaScript inline, up to 3 MB. It cannot load scripts, styles, fonts, or images from other sites, call a backend, or link out to another site. The tool description tells the model this, so agents write pages that fit.

## Who can open a page

| Visibility | Who can open it |
|---|---|
| `private` (default) | The owner, and the people the owner invited. |
| `team` | Members of the team of the key that published it. |
| `everyone` | Every signed-in user of the gateway. The dashboard calls this "Everyone on this gateway". |
| `public` | Anyone with the link, without signing in. Only when the admin sets `allow_public_links: true`. |

Invites work at any visibility. In the dashboard, the Share dialog has a people picker that searches gateway users by email or user ID. From an agent, `share_with` takes gateway user IDs and replaces the current list. An invite is tied to the account that was picked, so someone who later changes their profile email to an invited address gains nothing.

<Image
  img={require('../img/mcp_artifacts_share.png')}
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

Only the owner or a proxy admin can update, share, or delete an artifact. The view-only admin role cannot change anything from the dashboard, its own pages included, and manages those through the tools. A request for an artifact that does not exist and one the viewer may not open get the same 404, so neither answer says whether an ID exists. The dashboard list uses the same checks as opening a page.

A page belongs to the team of the key that first published it, and `team` shares it with that team. A page published with a key that has no team cannot be shared with a team, so invite people or republish it with a team key.

On a gateway where `scope_user_search_to_org` is on, organizations are kept apart. There, sharing with every signed-in user is not offered, a page that was shared that way earlier opens only for its owner, the people invited to it, and proxy admins, and users can only invite people who share an organization with them. Invites made before the setting was turned on keep working, since each one names an account the owner picked. Turning the setting off makes the pages shared with everyone open again.

Turning `allow_public_links` off closes every public link the same way. The pages stay, and they open again for visitors when the setting is turned back on.

Sharing applies to the artifact, not to one version of its page. The owner can keep updating a page after it is shared.

## Which keys can use artifacts

The artifact tools are listed for any key that belongs to a gateway user, unless the key has opted out of MCP servers (`no-mcp-servers`) or the credential is an OAuth token scoped to named MCP servers. Keys with no user, such as service account keys, do not get the tools. The tools are available through the built-in Artifacts connection and the main `/mcp` endpoint. A connection that asks for particular servers, through a server path, a toolset path, or the `x-mcp-servers` header, gets those servers' tools only.

A key is its user. Every key of a user publishes as that user and can list, update, and delete all of that user's artifacts, whatever team the key belongs to. The key's team only decides which team a newly published page belongs to. This is the same rule the rest of the gateway follows, where a key calls models and spends budget as its user. It also means that whoever holds a key issued for a user, such as a team admin who created it, can reach that user's artifacts with it.

A proxy admin's key acts on the admin's own artifacts through the tools, like anyone else's, so an agent running with an admin key cannot replace or delete other people's pages. Seeing and managing every user's artifacts is done from the dashboard.

## How pages are shown

A page is model-written HTML, so the gateway never serves it to a browser as a document of its own. The link opens a page of the dashboard, which fetches the artifact as JSON after checking access, shows a notice that names the user who published it and warns the viewer not to enter passwords or API keys, and puts the artifact inside two nested sandboxed frames with a strict content policy.

Inside those frames a page cannot act as the viewer. It runs with an opaque origin, so it cannot read the viewer's gateway cookies or storage, cannot call gateway APIs with the viewer's session, and cannot read or navigate the dashboard page around it. It also cannot load scripts, styles, images, or fonts from other sites, send requests with `fetch` or WebSockets, submit forms, or open popups.

The sandbox does not promise that a page can never make the browser contact another site. Chrome still lets a sandboxed page start a WebRTC connectivity check and follow a `<link rel="prerender">` hint, and either can carry a small amount of data to a server the page names. Treat an artifact like any other content a model wrote and someone shared: read it, and do not type secrets into it.

Links are built from `PROXY_BASE_URL` when it is set, and otherwise from the address the client used to reach the gateway. Set `PROXY_BASE_URL` when the gateway sits behind a proxy that terminates TLS.

If you restrict keys with `allowed_routes`, the dashboard needs `/artifact/list` and `/artifact/{artifact_id}`. Visitors of public links reach `/public/artifact`, which answers only for public pages while `allow_public_links` is on.

## Storage

Pages are stored in Postgres by default. For heavier use, point artifacts at a bucket. The database then keeps one small row per artifact and the HTML lives in the bucket. The bucket stays private: viewers only ever reach a page through the gateway, which checks access before it reads the object.

<Tabs>
<TabItem value="s3" label="S3 and S3-compatible">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifacts_enabled: true
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: my-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts            # optional key prefix, defaults to "artifacts"
    # s3_endpoint_url: https://<account>.r2.cloudflarestorage.com   # MinIO, R2, and other S3-compatible stores
```

The gateway uses the AWS SDK, so credentials come from its usual chain: environment variables, a profile, IRSA, or the instance role. The gateway needs `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the prefix.

If the bucket has versioning turned on, add a lifecycle rule that expires noncurrent versions under the prefix. Without one, every page that was replaced or deleted stays in the bucket as an old version.

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifacts_enabled: true
  artifact_settings:
    storage_backend: azure_storage
```

The account, container, and credentials are read from the same `AZURE_STORAGE_*` environment variables as the [Azure Blob Storage logging callback](./proxy/logging.md#azure-blob-storage).

</TabItem>
</Tabs>

Pages already stored in Postgres stay readable after a switch to a bucket, and move to the bucket the next time they are republished. A switch away from a bucket, or to a different bucket, leaves the pages stored there unreadable until you switch back or they are republished.

The gateway deletes an object when its page is replaced or deleted. When that delete fails, it logs a warning and leaves the object. Deleting a user removes their artifacts from the database and leaves the objects of those pages in the bucket. To clean up, compare the objects under the prefix with the `storage_url` column of `LiteLLM_ArtifactTable`.

## Limits

A page can be up to 3 MB, a title 200 characters, and an artifact can have 100 invited users. Each user can keep up to 200 artifacts, which `max_artifacts_per_user` changes. Updating an existing artifact does not count against the limit, and publishes sent at the same moment are counted one at a time, so a burst cannot pass it.

## Guardrails, logs, and rate limits

Artifact tool calls go through the same pipeline as calls to an upstream MCP tool. `pre_mcp_call` and `during_mcp_call` guardrails see the page before it is stored and can block or rewrite it, and `post_mcp_call` guardrails see the tool result. Each call writes a spend log entry with the model `MCP: litellm_publish_artifact`, `MCP: litellm_list_artifacts`, or `MCP: litellm_delete_artifact`, and a call the gateway refused is logged as a failure. The log keeps the size of the page, not the HTML. Key, team, and user rate limits apply as they do to any other tool call.

Opening a public link is not counted against any key, since the visitor has none. Put the gateway's usual edge rate limiting in front of `/public/artifact` if you turn public links on.

## Settings reference

Set `general_settings.artifacts_enabled: true` to turn artifacts on. Use the optional `general_settings.artifact_settings` mapping to override the defaults below.

| Setting | Type | Default | Description |
|---|---|---|---|
| `storage_backend` | string | `litellm_db` | Where pages are stored: `litellm_db`, `s3`, or `azure_storage`. |
| `s3_bucket_name` | string | none | Bucket for `s3`. Required with `s3`. |
| `s3_region_name` | string | none | Region for `s3`. Required with `s3`. |
| `s3_endpoint_url` | string | none | Endpoint of an S3-compatible store. |
| `s3_path` | string | `artifacts` | Key prefix inside the bucket. |
| `allow_public_links` | boolean | `false` | Whether a page can be opened by anyone with its link. |
| `max_artifacts_per_user` | integer | `200` | How many artifacts one user can keep. |

Settings that do not validate leave artifacts off, with an error in the proxy log, so a typo never half-enables the feature.

## When users and teams are deleted

Deleting a user deletes the artifacts they own and the invites made out to them. The database does this through foreign keys, in the same statement that deletes the user, so a user created later under the same ID starts with nothing. Deleting a team leaves its artifacts with their owners. A page that was shared with that team no longer opens for its former members, and its owner can share it again another way.

## Troubleshooting

**The tools are not listed.** Check that `artifacts_enabled` is true and the proxy was restarted, that the key belongs to a user, that the key has not opted out of MCP servers, and that the client uses the URL from **Connect Artifacts MCP** or the main gateway `/mcp` URL. If the main connection fails while listing upstream servers, try the dedicated Artifacts connection

**"Artifacts need a key that belongs to a gateway user."** The key names a user ID that has no user on the gateway. Create the user, or use a key of an existing user.

**The link opens the sign-in page.** A page that is not public needs a dashboard session. Sign in and the dashboard returns to the page.

**"This artifact cannot be opened" for someone it was shared with.** The viewer may not open the page. Check the page's visibility and invite list in the Share dialog, and for `team` pages that the viewer is in the team of the key that published it.

**The page shows a blank space where a link or an image should be.** The page tried to load or open something on another site. Pages have to carry everything inline.
