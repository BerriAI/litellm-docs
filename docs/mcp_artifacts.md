import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts

<SinceVersion v="1.114.0" />

LiteLLM Artifacts lets an agent publish a self-contained HTML page (a report, a dashboard, a diagram, a prototype) to the gateway and get back a link that it can update in place and share. Any client connected to the gateway's MCP endpoint gets three tools for it: `publish_artifact`, `list_artifacts`, and `delete_artifact`. Pages are private to their owner until the owner shares them, and every view is checked against the gateway's own users and teams.

Claude Code turns its built-in artifacts off whenever a session uses a gateway credential instead of a claude.ai login, so teams that route Claude Code through LiteLLM lose that feature. Artifacts on the gateway gives it back, and because the tools are plain MCP tools they work the same from Cursor, Codex, or a custom agent, with any model.

:::info[Related Documentation]
- [MCP Overview](./mcp.md)
- [Use Claude Code with MCPs](./tutorials/claude_mcp.md)
- [MCP Guardrails](./mcp_guardrail.md)
:::

## Quick start

Artifacts need a gateway with a database. Turn them on with one line of config, then connect a client.

```yaml title="1. config.yaml" showLineNumbers
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  artifact_settings: {}
```

Restart the proxy. An empty `artifact_settings` stores pages in the gateway's Postgres database, which needs no other setup. Without the key, the tools are not listed and the artifact routes return 404.

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash title="2. Connect the client" showLineNumbers
claude mcp add --transport http litellm https://<your-gateway>/mcp \
  --header "x-litellm-api-key: Bearer $LITELLM_API_KEY"
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash title="2. Connect the client" showLineNumbers
codex mcp add litellm --url https://<your-gateway>/mcp \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

```json title="2. Connect the client" showLineNumbers
{
  "mcpServers": {
    "litellm": {
      "type": "http",
      "url": "https://<your-gateway>/mcp",
      "headers": { "x-litellm-api-key": "Bearer <your LiteLLM key>" }
    }
  }
}
```

</TabItem>
</Tabs>

Users who already have the gateway added as an MCP server get the tools with no change. The key has to belong to a user, see [Which keys can use artifacts](#which-keys-can-use-artifacts).

```text title="3. Ask for an artifact"
> make an artifact of last quarter's churn numbers

● litellm - publish_artifact (MCP)
  Published: https://<your-gateway>/artifacts/3f6f0c1e-...
```

Opening the link asks the viewer to sign in to the gateway if they have no dashboard session, then shows the page. Asking the agent to change the page republishes it under the same link.

<Image
  img={require('../img/mcp_artifacts_page.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

The **Artifacts** tab of the dashboard lists every page a user owns or was given access to, with search, tag, and visibility filters, a viewer, and a Share dialog.

<Image
  img={require('../img/mcp_artifacts_tab.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>

## Tools

`publish_artifact` stores a page and returns its link. `html` and `title` are required. `description` and `tags` make the page easier to find later. `artifact_id` replaces the page of an artifact the caller owns and keeps its link. `visibility` and `share_with` set who can open it, and leaving them out on an update leaves the current sharing alone.

`list_artifacts` returns pages newest first, 100 at a time, with `has_more` and an `offset` argument for the next page. `search` matches titles and descriptions, `tag` matches one tag, and `scope` picks `mine` (the default), `shared` (pages other people shared with the caller), or `all`. Titles and descriptions are written by whoever published a page, so the default keeps other people's text out of the agent's context unless it asks for it.

`delete_artifact` deletes a page the caller owns. Its link stops working.

A page is one HTML document with its CSS and JavaScript inline, up to 3 MB. It cannot load scripts, styles, fonts, or images from other sites, call a backend, or link out to another site. The tool description tells the model this, so agents write pages that fit.

## Who can open a page

| Visibility | Who can open it |
|---|---|
| `private` (default) | The owner, and the people the owner invited. |
| `team` | Members of the team of the key that published it. |
| `org` | Every signed-in user of the gateway. The dashboard calls this "Everyone on this gateway". |
| `public` | Anyone with the link, without signing in. Only when the admin sets `allow_public_links: true`. |

Invites work at any visibility. In the dashboard, the Share dialog has a people picker that searches gateway users by email or user ID. From an agent, `share_with` takes gateway user IDs. An invite is tied to the account that was picked, so someone who later changes their profile email to an invited address gains nothing.

<Image
  img={require('../img/mcp_artifacts_share.png')}
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

Only the owner or a proxy admin can update, share, or delete an artifact. A user with a view-only role can open what they could already open and changes nothing. A request for an artifact that does not exist and one the viewer may not open get the same 404, and a browser with no session is sent to sign in for every ID, so neither answer says whether an ID exists. The dashboard list and `list_artifacts` use the same checks as opening a page.

On a gateway where `scope_user_search_to_org` is on, organizations are kept apart. There, only a proxy admin can share a page with every signed-in user, whether the page is their own or someone else's. A page that anyone else shared that way stops opening for other users until a proxy admin opens its Share dialog and saves it. Users can only invite people who share an organization with them.

Sharing applies to the artifact, not to one version of its page. The owner can keep updating a page after it is shared, and that includes a page a proxy admin shared with every signed-in user.

## Which keys can use artifacts

The artifact tools are listed for any key that belongs to a user, unless the key has opted out of MCP servers (`no-mcp-servers`) or the credential is an OAuth token scoped to named MCP servers. Keys with no user, such as service account keys, do not get the tools.

An API key stands for its user inside the team it is bound to. A key bound to a team sees, updates, and deletes the artifacts its user published with keys of that same team, and sees that team's `team` pages. A key bound to no team does the same for what its user published with personal keys, and also opens pages shared with the user by name. The reason is that a team's admins can issue and rotate keys for the team's members, so a team key must not reach what the member did anywhere else. A signed-in user on the dashboard always sees everything of theirs.

A key bound to a team works for any current member of that team, whoever issued it. A key bound to no team has to be issued by its own user or by a proxy admin. The master key publishes as the built-in admin user.

A proxy admin's key acts on the admin's own artifacts through the tools, like anyone else's. Seeing and managing every user's artifacts is done from the dashboard.

### Keys that other people issue

These rules keep a key to the pages of its own team. They do not make a key weaker than its user for the rest of the gateway. A key created with the default key type can call `/key/generate` and create a personal key for that same user, and that personal key reaches the user's personal pages. A key limited to AI API routes (`key_type: llm_api`) cannot: it can chat and use the artifact tools, and `/key/generate` answers it with 403. So a team admin who issues or rotates a member's team key, or an organization admin who keeps the key that `/user/new` returned, can reach that member's personal pages in one more step, the same way they can already call models and read spend as that member.

Whoever issues a key picks its type, so key types do not stop an issuer who wants that reach. If the people who issue keys on your gateway should not have it, let only proxy admins create personal keys.

```yaml title="config.yaml" showLineNumbers
litellm_settings:
  key_generation_settings:
    personal_key_generation:
      allowed_user_roles: ["proxy_admin"]
```

With this set, a team key reaches only its team's pages, and nobody but a proxy admin can turn it into a personal key.

## How pages are served

A page is model-written HTML, so the gateway never serves it as the top-level document. The link opens a small page the gateway writes itself, which names the user who published the artifact, warns the viewer not to enter passwords or API keys, and frames the artifact. The frame runs in a sandbox with an opaque origin: it cannot read the viewer's gateway cookies or storage, cannot call gateway APIs as the viewer, cannot load anything from another site, cannot open popups or submit forms, and cannot navigate itself or the tab to another site. That last part is what stops a page from sending out what it shows or what a viewer types into it.

Both page routes honor `allowed_ips`, `allowed_routes`, and `admin_only_routes` the way the rest of the gateway does. If you set `allowed_routes`, add `/artifacts/{artifact_id}`. Listing that same route under `admin_only_routes` keeps artifact pages to proxy admins.

Links are built from `PROXY_BASE_URL` when it is set, and otherwise from the address the client used to reach the gateway. Set `PROXY_BASE_URL` when the gateway sits behind a proxy that terminates TLS.

## Storage

Pages are stored in Postgres by default. For heavier use, point artifacts at a bucket. The database then keeps one small row per artifact and the HTML lives in the bucket. The bucket stays private: viewers only ever reach a page through the gateway, which checks access before it reads the object.

<Tabs>
<TabItem value="s3" label="S3 and S3-compatible">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifact_settings:
    storage_backend: s3
    s3_bucket_name: my-artifacts
    s3_region_name: us-east-1
    s3_path: artifacts            # optional key prefix, defaults to "artifacts"
    # s3_endpoint_url: https://<account>.r2.cloudflarestorage.com   # MinIO, R2, and other S3-compatible stores
```

Credentials come from the usual AWS chain: environment variables, a profile, IRSA, or the instance role. The gateway needs `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the prefix.

If the bucket has versioning turned on, add a lifecycle rule that expires noncurrent versions under the prefix. Without one, every page that was replaced or deleted stays in the bucket as an old version.

</TabItem>
<TabItem value="azure" label="Azure Blob Storage">

```yaml title="config.yaml" showLineNumbers
general_settings:
  artifact_settings:
    storage_backend: azure_storage
```

The account, container, and credentials are read from the same `AZURE_STORAGE_*` environment variables as the [Azure Blob Storage logging callback](./proxy/logging.md#azure-blob-storage).

</TabItem>
</Tabs>

Pages already stored in Postgres stay readable after a switch to a bucket, and move to the bucket the next time they are republished. A switch away from a bucket, or to a different bucket, leaves the pages stored there unreadable until you switch back.

## Limits

A page can be up to 3 MB. Each user can keep up to 200 artifacts per team they publish from (and 200 more with personal keys). Change that with `max_artifacts_per_user`. Updating an existing artifact does not count against the limit. A title can be 200 characters, a description 1,000, and an artifact can carry 20 tags and 100 invited users.

## Guardrails, logs, and rate limits

Artifact tool calls go through the same pipeline as calls to an upstream MCP tool. `pre_mcp_call` and `during_mcp_call` guardrails see the page before it is stored and can block or rewrite it, and `post_mcp_call` guardrails see the tool result. Each call writes a spend log entry with the model `MCP: publish_artifact`, `MCP: list_artifacts`, or `MCP: delete_artifact`. The log keeps the size of the page, not the HTML. Key, team, and user rate limits apply as they do to any other tool call.

## Settings reference

All settings go under `general_settings.artifact_settings`.

| Setting | Type | Default | Description |
|---|---|---|---|
| `storage_backend` | string | `litellm_db` | Where pages are stored: `litellm_db`, `s3`, or `azure_storage`. |
| `s3_bucket_name` | string | none | Bucket for `s3`. Required with `s3`. |
| `s3_region_name` | string | none | Region for `s3`. Required with `s3`. |
| `s3_endpoint_url` | string | none | Endpoint of an S3-compatible store. |
| `s3_path` | string | `artifacts` | Key prefix inside the bucket. |
| `allow_public_links` | boolean | `false` | Whether a page can be opened by anyone with its link. |
| `max_artifacts_per_user` | integer | `200` | How many artifacts one user can keep per team they publish from. |

Settings that do not validate leave artifacts off, with an error in the proxy log, so a typo never half-enables the feature.

## When users and teams are deleted

Deleting a user deletes the artifacts they own and withdraws the invites made out to them, in the same transaction that deletes the user. Deleting a team, or an organization and its teams, hands that team's artifacts back to their owners as private pages. User and team IDs can be reused, and this keeps whoever is given an old ID from inheriting pages.

## Troubleshooting

**The tools are not listed.** Check that `artifact_settings` is set and the proxy was restarted, that the key belongs to a user, and that the key has not opted out of MCP servers.

**"Artifacts need a key that belongs to a gateway user."** The key's user has no user row on the gateway, is not a member of the team the key is bound to, or the key is bound to no team and was issued by someone other than its user or a proxy admin. Have the user create their own key.

**The link opens the sign-in page.** A page that is not public needs a dashboard session. Sign in and the gateway returns to the page.

**The link returns 404 for someone it was shared with.** A 404 means the viewer may not open the page. Check the page's visibility and invite list in the Share dialog, and for `team` pages that the viewer is in the team of the key that published it.

**The page shows a blank frame where a link or an image should be.** The page tried to load or open something on another site. Pages have to carry everything inline.
