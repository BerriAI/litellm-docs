import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Memory Management

Store user preferences and feedback so your LLM remembers them across sessions. Scoped per user and team, with built-in access control.

## Search memories by content (beta)

Save a fact once and find it in a later session without knowing its key. By default, a user saves personal facts and an authenticated agent saves its own facts. You can also share a fact with a team or organization.

Use a gateway build that includes [LiteLLM #60050](https://github.com/BerriAI/litellm/pull/60050). Apply the [memory migration](https://github.com/BerriAI/litellm/pull/59860) before you enable the beta. The migration adds columns and indexes to the existing PostgreSQL memory table. Existing key-value entries stay separate and keep their current API.

### Enable memory content search

Add this setting to `config.yaml` and restart the gateway workers. PostgreSQL handles keyword search without an embedding model or an AWS account.

```yaml
litellm_settings:
  beta_memory_features_enabled: true
```

Use a virtual key tied to a gateway user, or a JWT that your gateway maps to that user. Set `LITELLM_PROXY_API_BASE` to the gateway root URL and `LITELLM_API_KEY` to the credential.

```shell
curl -fsS "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content":"We release the mobile app on Fridays."}'

curl -fsSG "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  --data-urlencode 'query=mobile release'
```

Look for the saved text in `memories[0].value`. Use the returned `key` with `GET`, `PUT` or `DELETE` on `/v1/memory/{key}`. To edit the text, send `{"content":"We release on Mondays."}` with `PUT`. Use `query` to search saved text. The existing `search` parameter still matches key prefixes and exact memory IDs, even with the flag off.

To share a fact, call `GET /v1/memory?query=` and pick a destination from `spaces`. Include its `scope` (`team` or `org`) and `scope_id` in the POST body. Search checks current memberships. Only the author or a scope admin can edit or delete a shared fact.

### Use MCP

The gateway exposes four tools. Include `"litellm_tool_target":"litellm_memory"` in each call. Use the `id` from a search result in `entries` to edit or delete a fact.

| Tool | Arguments |
| --- | --- |
| `save_knowledge` | `content`, optionally `scope` and `scope_id` |
| `search_knowledge` | `query`, optionally `scope` and `scope_id` |
| `update_knowledge` | `id` and `content` |
| `delete_knowledge` | `id` |

### Give an agent its own memory

Register the agent and grant access to the users or teams who can manage its notes. Everyone with access to the same agent can read, edit and delete those notes across teams. Save team-only information with `"scope":"team"`.

With a user JWT, LiteLLM checks grants on the user and the active team. The JWT doesn't need an agent claim. With a user-bound virtual key, LiteLLM checks explicit agent grants on the key and its teams. Permission to invoke agents by default doesn't grant access to their notes.

Call `GET /v1/memory?scope=agent` and choose an agent from `spaces`. Replace `<agent_id>` with its `scope_id` in both requests.

```shell
curl -fsS "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"scope":"agent","scope_id":"<agent_id>","content":"Run the release checklist on Fridays."}'

curl -fsSG "$LITELLM_PROXY_API_BASE/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  --data-urlencode 'scope=agent' \
  --data-urlencode 'scope_id=<agent_id>' \
  --data-urlencode 'query=release'
```

Use the same `scope` and `scope_id` with `save_knowledge` and `search_knowledge`. A user's general search excludes agent notes.

When you [authenticate as an agent](./jwt_auth_reference.md#bind-jwts-to-registered-agents), you can omit the scope to save notes for that agent. Searches also include shared facts from the active team and its organization if you belong to both. They exclude personal notes.

[Managed agents](./agent_identity/overview.md) still require their bound identity. Grant the agent access to the `litellm_memory` MCP server. Delegated calls also require the user's MCP grant.

### Check the gateway version

Open **Memory** as an admin. Older builds only show the key-value table (top). With the beta enabled, **Memory settings** appears above the table (bottom).

![Memory page before and after enabling memory content search](/img/memory-settings-upgrade.png)

### Add semantic search (optional)

Replace `memory-embeddings` with the name of an embedding model on your gateway. This configuration stores embeddings in PostgreSQL.

```yaml
litellm_settings:
  beta_memory_features_enabled: true
  memory_embedding_model: memory-embeddings
```

Restart the gateway. Open **Memory → Memory settings** as an admin to check the model and storage backend.

![Memory settings with semantic search and PostgreSQL vector storage](/img/memory-settings-beta.png)

LiteLLM embeds each new or edited fact once. A search embeds only the query and combines keyword and vector rankings. If embeddings are unavailable, keyword search still works. Enabling embeddings or switching indexes does not backfill existing facts. Save an edit to index a fact again.

Memory embedding calls can still incur charges after the caller reaches their key budget. Leave `memory_embedding_model` unset to use keyword search without embedding costs.

### Store vectors in Amazon S3 Vectors (optional)

By default PostgreSQL stores the vectors too. To move vector search to AWS, choose a supported AWS region and use the same region for the gateway and AWS CLI. Create a dedicated **vector bucket** and a cosine index. Replace the example bucket name and set the dimension to match your embedding model.

```shell
export BUCKET="example-memory-vectors"
export DIMENSIONS=1536
aws s3vectors create-vector-bucket --vector-bucket-name "$BUCKET"
aws s3vectors create-index --vector-bucket-name "$BUCKET" --index-name facts \
  --data-type float32 --dimension "$DIMENSIONS" --distance-metric cosine
```

Grant the gateway role `s3vectors:PutVectors`, `s3vectors:QueryVectors`, `s3vectors:GetVectors` and `s3vectors:DeleteVectors` on the index. Keep the `space` metadata field filterable. Set `memory_s3_vector_index` to `bucket:index` using your vector bucket and index names. Use the same gateway model name as above and restart the workers.

```yaml
litellm_settings:
  beta_memory_features_enabled: true
  memory_embedding_model: memory-embeddings
  memory_s3_vector_index: "example-memory-vectors:facts"
```

Save a new fact. With `s3vectors:ListVectors` permission, confirm the index contains a vector.

```shell
aws s3vectors list-vectors --vector-bucket-name "$BUCKET" --index-name facts --query 'length(vectors)'
```

PostgreSQL still stores the text, checks permissions and runs keyword search. If the index is unavailable during a write, the fact remains searchable by keyword.

## Key-value memory

<SinceVersion v="1.83.10" />

**Requires:** PostgreSQL connected. No config changes needed.

### Create

<Tabs>
<TabItem value="curl" label="curl">

```shell
curl -X POST "http://localhost:4000/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "user:preferences",
    "value": "Prefers concise responses. Timezone: PST.",
    "metadata": {"version": 1}
  }'
```

</TabItem>
<TabItem value="python" label="Python">

```python
import httpx

client = httpx.Client(
    base_url="http://localhost:4000",
    headers={"Authorization": "Bearer sk-<your-litellm-api-key>"},
)

client.post("/v1/memory", json={
    "key": "user:preferences",
    "value": "Prefers concise responses. Timezone: PST.",
    "metadata": {"version": 1},
})
```

</TabItem>
</Tabs>

### Read

```shell
curl "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

### Update

```shell
curl -X PUT "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"value": "Prefers concise responses. Timezone: EST."}'
```

### List

```shell
# All entries
curl "http://localhost:4000/v1/memory" \
  -H "Authorization: Bearer $LITELLM_API_KEY"

# By prefix
curl "http://localhost:4000/v1/memory?key_prefix=user:" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

### Delete

```shell
curl -X DELETE "http://localhost:4000/v1/memory/user:preferences" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

## Access Control

Scoping is automatic based on the API key.

| Role | Reads | Writes |
|------|-------|--------|
| User | Own + team entries | Own entries only |
| Team admin | Own + team entries | Own + team entries |
| Proxy admin | All | All |

## Key Naming

Keys are globally unique. Use prefixes to namespace and query:

```
user:preferences           → per-user settings
team:playbook:onboarding   → shared team resources
agent:memory:scratchpad    → agent working memory
```

## Example: Per-user memory in a Slack bot

Partition memory by Slack workspace and user so each person's preferences are isolated.

**Key format:** `slack:{team_id}:{user_id}`

```python
import httpx

LITELLM_BASE = "http://localhost:4000"
LITELLM_KEY = "sk-<your-litellm-api-key>"

def memory_key(team_id: str, user_id: str) -> str:
    return f"slack:{team_id}:{user_id}"

async def get_preferences(team_id: str, user_id: str) -> str:
    """Read saved preferences. Returns "" if none exist."""
    key = memory_key(team_id, user_id)
    async with httpx.AsyncClient() as client:
        r = await client.get(
            f"{LITELLM_BASE}/v1/memory/{key}",
            headers={"Authorization": f"Bearer {LITELLM_KEY}"},
        )
    if r.status_code == 404:
        return ""
    return r.json().get("value", "")

async def save_preference(team_id: str, user_id: str, note: str):
    """Append a preference. PUT upserts — creates or updates."""
    key = memory_key(team_id, user_id)
    existing = await get_preferences(team_id, user_id)

    # Store as bullet list
    bullets = [b for b in existing.split("\n") if b.strip()]
    bullets.append(f"- {note}")
    
    async with httpx.AsyncClient() as client:
        await client.put(
            f"{LITELLM_BASE}/v1/memory/{key}",
            headers={"Authorization": f"Bearer {LITELLM_KEY}"},
            json={"value": "\n".join(bullets)},
        )
```

**Inject into your system prompt each turn:**

```python
prefs = await get_preferences(team_id, user_id)

messages = [
    {"role": "system", "content": f"""You are a helpful assistant.

SAVED USER PREFERENCES:
{prefs}

Follow these unless the current message contradicts them."""},
    {"role": "user", "content": user_message},
]
```

**Query all preferences for a workspace:**

```shell
curl "http://localhost:4000/v1/memory?key_prefix=slack:T024BE7LD:" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

## Metadata

Attach any JSON to an entry:

```json
{
  "key": "agent:findings",
  "value": "Q1 API usage up 15%...",
  "metadata": {"tags": ["research"], "confidence": 0.92}
}
```

## API Reference

Full request/response schemas, parameters, and error codes: [/memory endpoint reference](/docs/memory_management).
