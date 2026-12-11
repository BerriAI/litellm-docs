import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Artifacts

<SinceVersion v="1.115.0" />

LiteLLM Artifacts lets an agent publish a Markdown document or a self-contained HTML page to the gateway and get back a link that it can update in place and share. Any client connected to the gateway's MCP endpoint gets five tools for it: `litellm_publish_artifact`, `litellm_list_artifacts`, `litellm_share_artifact`, `litellm_find_artifacts`, and `litellm_delete_artifact`. Pages are private to their owner until the owner shares them, and every view is checked against the gateway's own users and teams.

Claude Code turns its built-in artifacts off whenever a session uses a gateway credential instead of a claude.ai login, so teams that route Claude Code through LiteLLM lose that feature. Artifacts on the gateway gives it back, and because the tools are plain MCP tools they work the same from Cursor, Codex, or a custom agent, with any model.

:::info[Related Documentation]
- [MCP Overview](./mcp.md)
- [Use Claude Code with MCPs](./tutorials/claude_mcp.md)
- [MCP Guardrails](./mcp_guardrail.md)
:::

## Quick start

Artifacts are on by default on any gateway with a database and the dashboard. Pages are stored in the gateway's Postgres database by default, so you only need to connect a client. To turn artifacts off, set `artifacts_enabled: false` under `general_settings` in `config.yaml` and restart the proxy; the gateway then hides the tools and the artifact routes return 404.

Export a user-owned LiteLLM virtual key as `LITELLM_API_KEY` in the shell that starts your client.

<Tabs>
<TabItem value="claude-code" label="Claude Code">

```bash title="1. Connect the client" showLineNumbers
claude mcp add --transport http litellm https://<your-gateway>/mcp \
  --header 'x-litellm-api-key: Bearer ${LITELLM_API_KEY}'
```

</TabItem>
<TabItem value="codex" label="Codex">

```bash title="1. Connect the client" showLineNumbers
codex mcp add litellm --url https://<your-gateway>/mcp \
  --bearer-token-env-var LITELLM_API_KEY
```

</TabItem>
<TabItem value="json" label="mcp.json">

This example uses Claude Code’s environment-variable syntax. For another client, use its documented syntax for a secret in an HTTP header.

```json title="1. Connect the client" showLineNumbers
{
  "mcpServers": {
    "litellm": {
      "type": "http",
      "url": "https://<your-gateway>/mcp",
      "headers": { "x-litellm-api-key": "Bearer ${LITELLM_API_KEY}" }
    }
  }
}
```

</TabItem>
</Tabs>

Users who already have the gateway added as an MCP server get the tools with no change. The key has to belong to a user, see [Which keys can use artifacts](#which-keys-can-use-artifacts).

```text title="2. Ask for an artifact"
> make an artifact of last quarter's revenue numbers

● litellm - litellm_publish_artifact (MCP)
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

`litellm_publish_artifact` stores a page and returns its link. Pass a `title` and the full file contents in exactly one of `markdown` or `html`. Choose Markdown for reports, guides, and notes. Choose HTML for a custom layout or an interactive dashboard. `artifact_id` replaces the page of an artifact the caller owns and keeps its link. `visibility` and `share_with` set who can open it, and leaving them out on an update leaves the current sharing alone.

For example, send these arguments to publish a Markdown report. Open the returned URL, use **Outline** to jump to a section, or select text and choose **Link to selection** to share a passage. Passage links use the artifact's existing permissions. If the source changes, an earlier passage link opens the document and tells the reader it changed.

```json
{
  "litellm_tool_target": "litellm_artifacts",
  "title": "Rollout notes",
  "markdown": "# Rollout notes\n\n## Next step\n\nReview the canary after the next traffic peak."
}
```

`litellm_list_artifacts` returns the pages the caller published, newest first, 100 at a time, with `has_more` and an `offset` argument for the next page. Pages that other people shared with the caller are left out here. `litellm_find_artifacts` returns those.

`litellm_share_artifact` changes who can open a page the caller owns without sending the page again, and the link stays the same. `artifact_id` is required. `visibility` sets the audience, and `add_users` and `remove_users` change the invited people one at a time and leave everyone else as they are, so "also share this with Alex" keeps the people invited before. Each person is named by their exact email address or user ID, up to 10 names per call. A name that is only part of one, such as a first name, changes nothing. The answer lists the people it could be, even when there is only one, so the agent asks which person was meant and never shares a page on a guess. Names are looked up among the people the caller is allowed to invite: every user of the gateway, or, on a gateway that keeps organizations apart, the people who share an organization with the caller. Two calls that add different people at the same moment both take effect.

`litellm_find_artifacts` returns the pages other people shared with the caller, newest first, 100 at a time. It is for a recipient who has no link or ID, for example "Mike shared an artifact with me, what's the link?" in a new session. `title` narrows the results by words from the title, `owner` by part of the owner's email address or user ID, and `offset` takes the `next_offset` of the result before. Each result has the page's title, its owner's user ID and email, when it last changed, and the dashboard link. The search returns exactly the pages the caller sees on the dashboard's Artifacts tab apart from their own, so a page that is public by link only is never found, and naming a title or an owner cannot reveal a page that was not shared with the caller. Titles are written by the people who published the pages, so this tool brings text written by someone else into the agent's context. The tool description tells the agent to treat titles as untrusted text, and a `post_mcp_call` guardrail can inspect the result.

`litellm_delete_artifact` deletes a page the caller owns. Its link stops working.

Clients that call a tool directly must also pass `"litellm_tool_target": "litellm_artifacts"` in its arguments. MCP clients see this required field in the tool schema.

Either format accepts up to 3 MiB of UTF-8 text. An HTML page includes its CSS and JavaScript inline. It cannot load scripts, styles, fonts, or images from other sites, call a backend, or link out to another site. The tool description tells the model this, so agents write pages that fit.

## Who can open a page

| Visibility | Who can open it |
|---|---|
| `private` (default) | The owner, and the people the owner invited. |
| `team` | Members of the team of the key that published it. |
| `org` | Signed-in members of the page's organization who have the link. The page's organization is the one its team belongs to, or else the only organization its owner is a member of. |
| `everyone` | Every signed-in user of the gateway. The dashboard calls this "Everyone on this gateway". |
| `public` | Anyone with the link, without signing in. Only when the admin sets `allow_public_links: true`. |

Invites work at any visibility. In the dashboard, the Share dialog has a people picker that searches gateway users by email or user ID. From an agent, `litellm_share_artifact` adds or removes people by exact email address or user ID, and `share_with` on `litellm_publish_artifact` takes gateway user IDs and replaces the current list. An invite is tied to the account that was picked, so someone who later changes their profile email to an invited address gains nothing.

<Image
  img={require('../img/mcp_artifacts_share.png')}
  style={{width: '80%', display: 'block', margin: '2rem auto'}}
/>

Only the owner or a proxy admin can update, share, or delete an artifact. The view-only admin role cannot change anything from the dashboard, its own pages included, and manages those through the tools. A request for an artifact that does not exist and one the viewer may not open get the same 404, so neither answer says whether an ID exists. The dashboard list uses the same checks as opening a page.

A page belongs to the team of the key that first published it, and `team` shares it with that team. A page published with a key that has no team cannot be shared with a team, so invite people or republish it with a team key.

On a gateway where `scope_user_search_to_org` is on, organizations are kept apart. There, sharing with every signed-in user is not offered, a page that was shared that way earlier opens only for its owner, the people invited to it, and proxy admins, and users can only invite people who share an organization with them. Invites made before the setting was turned on keep working, since each one names an account the owner picked. Turning the setting off makes the pages shared with everyone open again.

Turning `allow_public_links` off closes every public link the same way. The pages stay, and they open again for visitors when the setting is turned back on.

Sharing applies to the artifact, not to one version of its page. The owner can keep updating a page after it is shared.

A page shared with its organization is reached by its link, like a public one, so it is not listed on the Artifacts tab of the organization's members. Membership is checked each time the page is opened, so someone who leaves the organization loses access at once. The page's organization is worked out each time too. If an admin moves the page's team to another organization, or its owner's only membership when it has no team, the page then opens for that organization's members who have the link, and no longer for the old one's. A page whose team is in no organization, published by an owner who is in none or in several, cannot be shared this way.

## Sharing limits

A proxy admin can limit how widely pages may be shared. There is one limit for the whole gateway, and exceptions for a single organization, team, user, or artifact. Each limit names the widest audience allowed.

| `max_audience` | What a page may be shared with |
|---|---|
| `none` | Nobody. Only the owner and proxy admins open it. |
| `users` | Invited people. |
| `team` | Invited people and the page's team. |
| `org` | The above and the page's organization. |
| `everyone` | The above and every signed-in user of the gateway. |
| `public` | The above and anyone with the link. Public links also need `allow_public_links: true`. |

For a page, the limit that applies is the first one set among the artifact itself, its owner, the team of the key that published it, that team's organization, and the gateway. An exception can widen or narrow what its scope would inherit, so a gateway limited to invited people can let one team share with its organization, and a gateway with no limit can turn sharing off for one user. A team's limit covers the pages published with that team's keys. With no limit set anywhere, sharing works as described above.

```bash
# Limit the whole gateway to invited people
curl -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/gateway" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "users"}'

# Let one team share with its organization. The level is organization, team, user, or artifact
curl -X PUT "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"max_audience": "org"}'

# See the limit on one artifact and where it comes from, or pass user_id and team_id for a page not published yet
curl "$LITELLM_BASE_URL/artifact/sharing_limit/effective?artifact_id=$ARTIFACT_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"

# Remove the team's exception, so it inherits again
curl -X DELETE "$LITELLM_BASE_URL/artifact/sharing_limit/team/$TEAM_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

`GET /artifact/sharing_limit/list` returns every limit that is set. All of these routes are for proxy admins only.

A share wider than the limit is refused when it is asked for, from the dashboard, the API, or an agent's `litellm_publish_artifact` or `litellm_share_artifact` call, and the answer says where the limit is set. A share made before the limit is not rewritten. It stops opening the page and stops listing it, on the Artifacts tab and in `litellm_find_artifacts`. The owner and proxy admins keep access, and the share works again when the limit is lifted. An owner can still update such a page or narrow its audience, since sending back the audience and invites a page already has is always accepted. The Share dialog offers only the audiences the limit allows, and under a limit of `none` it offers only the people already invited, who can still be removed.

The limits are saved as one settings row, and at most 500 can be set. A limit can only be set for an organization, team, user, or artifact that exists. If that is deleted later, its limit stays until a proxy admin removes it with `DELETE`, so a user created again under the same ID picks the old limit up.

## Which keys can use artifacts

The artifact tools are listed for any key that belongs to a gateway user, unless the key has opted out of MCP servers (`no-mcp-servers`) or the credential is an OAuth token scoped to named MCP servers. Keys with no user, such as service account keys, do not get the tools. The tools are on the gateway's main `/mcp` endpoint. A connection that asks for particular servers, through a server path, a toolset path, or the `x-mcp-servers` header, gets those servers' tools only.

A key is its user. Every key of a user publishes as that user and can list, update, and delete all of that user's artifacts, whatever team the key belongs to. The key's team only decides which team a newly published page belongs to. This is the same rule the rest of the gateway follows, where a key calls models and spends budget as its user. It also means that whoever holds a key issued for a user, such as a team admin who created it, can reach that user's artifacts with it.

A proxy admin's key acts on the admin's own artifacts through the tools, like anyone else's, so an agent running with an admin key cannot replace, share, or delete other people's pages, and its search finds only what was shared with the admin. Seeing and managing every user's artifacts is done from the dashboard.

## How pages are shown

Markdown opens in the dashboard reader. It displays tables, lists, and code blocks, and it treats embedded HTML as text. External images display their alternative text.

For a model-written HTML page, the gateway never serves it to a browser as a document of its own. The link opens a page of the dashboard, which fetches the artifact as JSON after checking access, shows a notice that names the user who published it and warns the viewer not to enter passwords or API keys, and puts the artifact inside two nested sandboxed frames with a strict content policy.

Inside those frames a page cannot act as the viewer. It runs with an opaque origin, so it cannot read the viewer's gateway cookies or storage, cannot call gateway APIs with the viewer's session, and cannot read or navigate the dashboard page around it. It also cannot load scripts, styles, images, or fonts from other sites, send requests with `fetch` or WebSockets, submit forms, or open popups.

The sandbox does not promise that a page can never make the browser contact another site. Chrome still lets a sandboxed page start a WebRTC connectivity check and follow a `<link rel="prerender">` hint, and either can carry a small amount of data to a server the page names. Treat an artifact like any other content a model wrote and someone shared: read it, and do not type secrets into it.

Links are built from `PROXY_BASE_URL` when it is set, and otherwise from the address the client used to reach the gateway. Set `PROXY_BASE_URL` when the gateway sits behind a proxy that terminates TLS.

If you restrict keys with `allowed_routes`, the dashboard needs `/artifact/list` and `/artifact/{artifact_id}`. Visitors of public links reach `/public/artifact`, which answers only for public pages while `allow_public_links` is on.

## Storage

Pages are stored in Postgres by default. For heavier use, point artifacts at a bucket. The database then keeps one small row per artifact and the document contents live in the bucket. The bucket stays private: viewers only ever reach a page through the gateway, which checks access before it reads the object.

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

The gateway uses the AWS SDK, so credentials come from its usual chain: environment variables, a profile, IRSA, or the instance role. The gateway needs `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the prefix.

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

Pages already stored in Postgres stay readable after a switch to a bucket, and move to the bucket the next time they are republished. A switch away from a bucket, or to a different bucket, leaves the pages stored there unreadable until you switch back or they are republished.

The gateway deletes an object when its page is replaced or deleted. When that delete fails, it logs a warning and leaves the object. Deleting a user removes their artifacts from the database and leaves the objects of those pages in the bucket. To clean up, compare the objects under the prefix with the `storage_url` column of `LiteLLM_ArtifactTable`.

## Limits

A page can be up to 3 MB, a title 200 characters, and an artifact can have 100 invited users. Each user can keep up to 200 artifacts, which `max_artifacts_per_user` changes. Updating an existing artifact does not count against the limit, and publishes sent at the same moment are counted one at a time, so a burst cannot pass it.

## Guardrails, logs, and rate limits

Artifact tool calls go through the same pipeline as calls to an upstream MCP tool. `pre_mcp_call` and `during_mcp_call` guardrails see the page before it is stored and can block or rewrite it, and `post_mcp_call` guardrails see the tool result. Each call writes a spend log entry with the model `MCP: ` followed by the tool's name, such as `MCP: litellm_publish_artifact`, and a call the gateway refused is logged as a failure. The log records the document size and redacts the contents for both formats. Key, team, and user rate limits apply as they do to any other tool call.

Opening a public link is not counted against any key, since the visitor has none. Put the gateway's usual edge rate limiting in front of `/public/artifact` if you turn public links on.

## Settings reference

Artifacts are enabled by default when the gateway has a database. Set `general_settings.artifacts_enabled: false` to disable them. Use the optional `general_settings.artifact_settings` mapping to override the defaults below.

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

Deleting a user deletes the artifacts they own and the invites made out to them. The database does this through foreign keys, in the same statement that deletes the user, so a user created later under the same ID starts with no artifacts and no invites. A [sharing limit](#sharing-limits) set for that user is not deleted with them. Deleting a team leaves its artifacts with their owners. A page that was shared with that team no longer opens for its former members, and its owner can share it again another way.

## Troubleshooting

**The tools are not listed.** Check that `artifacts_enabled` is not set to false, that the gateway has a connected database, that the key belongs to a user, that the key has not opted out of MCP servers, and that the client connects to `/mcp` and not to one server's or toolset's path. A tool listing that fails because every MCP server granted to the key is unreachable does not list the artifact tools either.

**"Artifacts need a key that belongs to a gateway user."** The key names a user ID that has no user on the gateway. Create the user, or use a key of an existing user.

**The link opens the sign-in page.** A page that is not public needs a dashboard session. Sign in and the dashboard returns to the page.

**"This artifact cannot be opened" for someone it was shared with.** The viewer may not open the page. Check the page's visibility and invite list in the Share dialog, and for `team` pages that the viewer is in the team of the key that published it.

**The page shows a blank space where a link or an image should be.** The page tried to load or open something on another site. Pages have to carry everything inline.
