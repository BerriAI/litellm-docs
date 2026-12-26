import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# MCP Tool Search

Swap the entire MCP catalog for a fixed set of virtual tools (`mcp_tool_search`, `mcp_tool_call`, `agent_search`, `skill_search`) so that a key with access to hundreds of tools will only ever expose four on `tools/list`. The LLM will search by keyword by default (or by meaning once an embedding model is in place (see [Ranking](#ranking))), get back the ranked results and then invoke the tool by name. For clients that absolutely must never have the full tool schema available to them upfront, [`/mcp/proxy`](#schema-discovery-endpoint-mcpproxy) provides a separate 3 tool surface which searches, fetches one schema and calls by opaque ID. `agent_search` does the same for the [A2A agent registry](./a2a.md#search-the-registry) and `skill_search` for the [LiteLLM-hosted skill registry](./skills.md#semantic-search-over-litellm-hosted-skills), both of which are ranked by embeddings rather than keywords.

:::info[Related Documentation]
- [MCP Overview](./mcp.md)
- [MCP Permission Management](./mcp_control.md) for the underlying `object_permission` model
- [MCP Semantic Filter](./mcp_semantic_filter.md) for the embeddings-based alternative applied at the `/v1/responses` layer
:::

## Quick start

Generate a key with `mcp_tool_search_enabled: true` under `object_permission`, pair that with `mcp_servers` (or `mcp_access_groups`) so that the search has something to search through and then discover and call.

```bash title="1. Create a key with tool search enabled" showLineNumbers
curl -X POST http://localhost:4000/key/generate \
  -H "Authorization: Bearer $ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "object_permission": {
      "mcp_tool_search_enabled": true,
      "mcp_servers": ["github", "slack"]
    }
  }'
```

```console title="2. tools/list returns only the virtual tools" showLineNumbers
$ curl -s http://localhost:4000/mcp-rest/tools/list \
    -H "Authorization: Bearer $KEY" | jq '[.tools[].name]'
["mcp_tool_search", "mcp_tool_call", "agent_search", "skill_search"]
```

```console title="3. Search discovers the real tools" showLineNumbers
$ curl -s -X POST http://localhost:4000/mcp-rest/tools/call \
    -H "Authorization: Bearer $KEY" \
    -H "Content-Type: application/json" \
    -d '{"name":"mcp_tool_search","arguments":{"query":"add numbers"}}' \
  | jq -r '.content[0].text | fromjson | [.[].name]'
["math-add", "math-multiply"]
```

```console title="4. Call a discovered tool" showLineNumbers
$ curl -s -X POST http://localhost:4000/mcp-rest/tools/call \
    -H "Authorization: Bearer $KEY" \
    -H "Content-Type: application/json" \
    -d '{"name":"mcp_tool_call","arguments":{"tool_name":"math-add","arguments":{"a":3,"b":4}}}' \
  | jq '{result: .content[0].text, isError}'
{
  "result": "7",
  "isError": false
}
```

The same key works over the streamable-http protocol endpoint (`/mcp/`) for real MCP clients:

```python title="MCP Python SDK against /mcp/" showLineNumbers
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

async with streamablehttp_client(
    "http://localhost:4000/mcp/",
    headers={"Authorization": f"Bearer {KEY}"},
) as (read, write, _):
    async with ClientSession(read, write) as session:
        await session.initialize()

        tools = await session.list_tools()
        print([t.name for t in tools.tools])
        # ['mcp_tool_search', 'mcp_tool_call', 'agent_search', 'skill_search']

        found = await session.call_tool("mcp_tool_search", {"query": "add numbers"})
        print(found.content[0].text)

        result = await session.call_tool(
            "mcp_tool_call",
            {"tool_name": "math-add", "arguments": {"a": 3, "b": 4}},
        )
        print(result.content[0].text)  # "7"
```

Keys without the flag simply get the existing behavior (unchanged). `tools/list` returns the full catalog and the two virtual tool names are rejected with a `forbidden` error.

:::note[SSO users without a key]

The flag is read from whoever signs in so it's not restricted to keys. A client that connects to `/mcp/` without a key header and signs in via SSO will be admitted as its LiteLLM user and will therefore only see the virtual tools when that user's `object_permission` has `mcp_tool_search_enabled: true`. There's no toggle for this in the Admin UI at the moment so it has to be set via `/user/update`:

```bash
curl -X POST http://localhost:4000/user/update \
  -H "Authorization: Bearer $ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<user id>", "object_permission": {"mcp_tool_search_enabled": true}}'
```

[`/mcp/proxy`](#schema-discovery-endpoint-mcpproxy) is independent of the flag and uses the same SSO sign-in.

:::

## Enable as a default for every new key

If you want every new key to be opted into tool search without every caller having to remember the flag then put it under `litellm_settings.default_key_generate_params.object_permission` in `config.yaml`. Any `/key/generate` request that omits the field will have the default merged in; a request that sets a partial `object_permission` (e.g. just `mcp_servers`) will retain its explicit fields and only pick up the ones it's left unset.

```yaml title="config.yaml" showLineNumbers
litellm_settings:
  default_key_generate_params:
    object_permission:
      mcp_tool_search_enabled: true
      mcp_servers: ["github", "slack"]
```

The default is merged **after** the caller scope validation runs so it will never take an ordinary non-admin personal key request and turn it into a 403. Team scoped fields (`mcp_servers` etc) are still checked against the caller's own team when the caller sets them explicitly. The admin configured default is only applied to the persisted key, not to the request being validated.

## How it works

When `mcp_tool_search_enabled: true` is set on a key's `object_permission` both the streamable-http endpoint (`/mcp/`) and the REST surface (`/mcp-rest/tools/list`) return precisely four tools no matter how many MCP servers the key can reach:

- `mcp_tool_search(query, top_k=5)` returns the ranked list of actual tools that match the query.
- `mcp_tool_call(tool_name, arguments)` runs one of the tools that the LLM found via search.
- `agent_search(query, top_k=5)` returns the A2A agents the key can reach, ranked by semantic similarity to the task described in `query`. It requires `litellm_settings.agent_search_embedding_model`; see [Search the registry](./a2a.md#search-the-registry).
- `skill_search(query, top_k=5)` returns the LiteLLM-hosted skills (`custom_llm_provider=litellm_proxy`) the key can reach, ranked by semantic similarity. Requires `litellm_settings.skill_search_embedding_model`; see [Semantic Search over LiteLLM-Hosted Skills](./skills.md#semantic-search-over-litellm-hosted-skills).

Both handlers go down the same filtered catalog and dispatch path as the normal `/tools/call` route. The search will only ever surface tools that the key is already allowed to see and the calls still go through `_get_allowed_mcp_servers` and `execute_mcp_tool`.

### Ranking

<SinceVersion v="1.115.0" /> To override the proxy-wide ranking for a virtual key or team, set `object_permission.mcp_tool_search_ranking` to `keyword` or `embedding`. For embedding ranking, set `object_permission.mcp_tool_search_embedding_model` to a model the key can use. LiteLLM resolves each override from the key first, then the team, then the proxy-wide settings. If embedding ranking is selected without an available model, the search returns an error instead of falling back to keywords.

`mcp_tool_search` ranks the caller's reachable tools in one of two modes (selected by `litellm_settings.mcp_tool_search.embedding_model`). Both modes search the text `name + "\n" + description` of each tool.

**Keyword (default, `embedding_model` unset).**: no embeddings, no extra dependency. The proxy lowercases the query, splits it on whitespace and scores each tool on how many query tokens appear as a substring of its lowercased name and description. A tool containing both `add` and `numbers` scores 2, one containing just `add` scores 1 and those scoring 0 are dropped. The rest are sorted by score (ties kept in catalog order) and the first `top_k` are returned. A query has to have a token in common with the tool text so `"exchange"` will find a tool described as "Get the latest foreign exchange rates" but `"FX"` will not.

**Semantic (`embedding_model` set).**: Point `embedding_model` at a `model_name` from your `model_list` and the proxy ranks by meaning rather than by keyword. It embeds the query and the name and description of each reachable tool, scores each tool by cosine similarity to the query, drops any tools below `similarity_threshold` and returns the best `top_k` with a `score` field on each result. The tool vectors are cached in memory per embedding model (up to 5000 vectors per process, LRU evicted) so subsequent searches over an unchanged catalog will only incur the cost of the query embedding. The embedding call goes through the same rate limit, budget and guardrail pre-call hooks as `/embeddings`, is billed to the calling key and will show up in the spend logs as any other embedding request. If the embedding call fails then the search will return an error result (`isError: true`, text starting `embedding the search query failed`) rather than fall back to keyword ranking.

**Reranking (`rerank_model` set).**: Point `rerank_model` at a rerank model in your `model_list` and the proxy will re-order the shortlist either way (in both modes) prior to it cutting it to `top_k`. The rerank model will see the best 50 base candidates (or all the tools the search returns when `top_k` is larger) so it can promote a tool that would have just been below the cut. In keyword mode the base candidates will include those tools that score 0 for the query (in catalog order) so a query that matches no tools will return the rerank model's top tools rather than an empty list. The tools that do match the query will fill those 50 places first and the rest will follow in catalog order. So on a large catalog a tool that scores 0 for the query may never actually get to the rerank model. Set `embedding_model` too on large catalogs. Core tools are never sent to the rerank model. On a successful rerank each result's `score` will be the rerank score. On a failed rerank or if there are fewer than 2 candidates the results will retain the base mode order and score (no score in keyword mode).

The rerank call is charged to the calling key and goes through exactly the same model access checks, rate limits, budgets, guardrails and key/team logging callbacks as a direct `/rerank` call. It therefore appears in spend logs and counts against the key's limits. Each key or team that searches needs access to the rerank model, otherwise their searches will keep the base order. A rerank call that is cut off at the 10 second limit may still be billed by the provider, the proxy will simply log it as a failed request with no cost. If the call fails for any reason whatsoever (rate limit, guardrail block, key that can't use the model, or more than 10 seconds spent on the access checks, guardrails and provider call together) the search still succeeds and keeps the base order. A `rerank_model` that is not on the proxy (or that the proxy knows is not a rerank model) will result in a `warning` being returned in the settings save response. With a proxy that has a `*` wildcard model, a `default_deployment` or `pass_through_all_models`, every name is considered to be on the proxy and a provider wildcard such as `openai/*` will cover all names it matches so a misspelled name can be saved with no warning. A misspelled name in `config.yaml` also gets no warning. Each search then logs `mcp_tool_search kept the base order: <reason>` on the proxy.

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: text-embedding-3-small
    litellm_params:
      model: openai/text-embedding-3-small
      api_key: os.environ/OPENAI_API_KEY
  - model_name: voyage-rerank
    litellm_params:
      model: voyage/rerank-3
      api_key: os.environ/VOYAGE_API_KEY

litellm_settings:
  mcp_tool_search:
    embedding_model: text-embedding-3-small  # unset = keyword ranking
    rerank_model: voyage-rerank  # unset = no reranking
    top_k: 5
    similarity_threshold: 0.2
    core_tools:
      - treasury-get_rates
```

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `embedding_model` | string | `null` | A `model_name` from `model_list` used to rank tools on the basis of meaning. Unset will keep the keyword ranking. Setting it on a proxy with no `model_list` will cause every search to return an error. |
| `rerank_model` | string | `null` | A rerank `model_name` from `model_list` which re-orders the shortlist prior to `top_k` applying. Unset means no reranking. A failed rerank call maintains the base order. Setting it on a proxy with no `model_list` will cause every search to return an error. |
| `top_k` | integer, 1 to 100 | `5` | The maximum number of ranked tools that will be returned by one search. The `top_k` argument on the `mcp_tool_search` call can restrict this but not expand it (the smaller of the two wins). Core tools are not counted against it. |
| `similarity_threshold` | float, 0.0 to 1.0 | `0.0` | Lowest cosine similarity a tool needs to appear in semantic results. The default `0.0` will only drop tools with a negative similarity. Ignored in keyword mode. |
| `core_tools` | list of strings | `[]` | Tool names (in the `server-tool` form that `tools/list` shows) returned first on every search without a score. |

`core_tools` is the hybrid mode. The listed tools come first on every search and the rest of the available tools are ranked after them, either semantically or by keyword as per `embedding_model`. A core tool which the caller's key/team/server permissions do not allow access to is simply omitted from the list (so including a tool in this list doesn't in any way grant access to it). An empty query returns just the core tools (which is an empty list if `core_tools` is unset).

The embedded text is the full tool name and description so any tool whose text exceeds the embedding model's input limit (8192 tokens for OpenAI `text-embedding-3-*`) is not embeddable. On builds that have [PR #43554](https://github.com/BerriAI/litellm/pull/43554) (v1.107.0-dev.2 and onwards) that tool is simply excluded from the semantic results, the rest of the catalog is still ranked and the proxy will skip re-embedding it for an hour. On earlier builds the presence of a single oversized tool causes all semantic searches to fail with the embedding provider's "input too long" error. The workaround in that case is to hide that tool with `disallowed_tools` on its MCP server or to leave `embedding_model` unset.

An invalid `mcp_tool_search` block (e.g. `top_k: 0`) doesn't stop the proxy from starting. Each search will return the validation error as an error result until the block is corrected.

These settings can also be modified at runtime via the Admin UI under MCP Servers, Tool Search or via `GET /get/mcp_tool_search_settings` and `PATCH /update/mcp_tool_search_settings` (updates are proxy admin only). A `PATCH` will replace the entire `mcp_tool_search` block so you need to send over every setting you wish to retain, commencing with the `values` that `GET /get/mcp_tool_search_settings` will return. A body without a `rerank_model` will turn reranking off. Values set in this way are stored in the database and are picked up by all pods within approximately 10 seconds, no restart required.

The Admin UI page has no `rerank_model` field. If `config.yaml` has an `mcp_tool_search` block (as in the example above) then the config file owns the entire block and you add `rerank_model` in there as the pod that answers the `PATCH` or the page save will then return 400. The pod that answers a refused `PATCH` is still going to use its body (including the settings it omitted) until that pod restarts so you should never send a `PATCH` whilst the config file owns the block. Otherwise set it with the `PATCH` below. A page save will keep the existing `rerank_model`. During a rolling upgrade a page save or `PATCH` that a pod older than v1.114.0 answers will drop the `rerank_model` with no warning.

```bash showLineNumbers
curl -X PATCH http://localhost:4000/update/mcp_tool_search_settings \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "embedding_model": "text-embedding-3-small",
    "rerank_model": "voyage-rerank",
    "top_k": 5,
    "similarity_threshold": 0.2,
    "core_tools": ["treasury-get_rates"]
  }'
```

If the proxy can tell that a saved `rerank_model` won't work then the response will have a `warning` next to the success message and the setting will still be saved.

## Schema discovery endpoint (`/mcp/proxy`)

`/mcp/proxy` is a separate streamable-http MCP endpoint for clients that wish to discover tools and fetch schemas individually rather than have the full catalog loaded. It's distinct from the virtual tools mentioned above in that it doesn't rely on `mcp_tool_search_enabled`. Any key that can reach the MCP servers can connect and `tools/list` will always return exactly three meta-tools.

| Tool | Arguments | Returns |
|------|-----------|---------|
| `search_tools` | `query` | Up to 5 matching tools as `{tool_id, name, description}` plus `score` in semantic mode or following a successful rerank. No input schemas. |
| `get_tool_schema` | `tool_id` | The tool's `tool_id`, `name`, `description`, `inputSchema` and `outputSchema` when the upstream server declares one. |
| `call_tool` | `tool_id`, `arguments` | The upstream tool result, after `arguments` is validated against the tool's `inputSchema`. |

`search_tools` uses the same ranking and the same `litellm_settings.mcp_tool_search` block as `mcp_tool_search` (including `embedding_model`, `rerank_model`, `similarity_threshold` and `core_tools`). It always asks for 5 results so the effective limit is the lesser of 5 and `top_k`. A `tool_id` is an opaque 32 character hash of the owning MCP server and tool name. It is stable for a given server and tool and will only resolve for keys that can reach that tool. An unknown or unauthorized ID will return `Unknown or unauthorized tool_id`. `call_tool` will reject arguments that fail schema validation with an `Invalid arguments: ...` error prior to contacting the upstream server and then dispatches through the same permission checks and `execute_mcp_tool` path as a direct `tools/call`.

The endpoint only serves tools. Prompts and resources are not advertised in `initialize`, their methods return `METHOD_NOT_FOUND` with `Operation unavailable on /mcp/proxy` and any call to a tool other than the three meta-tools will return an error result.

```python title="MCP Python SDK against /mcp/proxy" showLineNumbers
import json

from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

async with streamablehttp_client(
    "http://localhost:4000/mcp/proxy",
    headers={"Authorization": f"Bearer {KEY}"},
) as (read, write, _):
    async with ClientSession(read, write) as session:
        await session.initialize()
        hits = json.loads((await session.call_tool("search_tools", {"query": "add numbers"})).content[0].text)
        schema = await session.call_tool("get_tool_schema", {"tool_id": hits[0]["tool_id"]})
        result = await session.call_tool("call_tool", {"tool_id": hits[0]["tool_id"], "arguments": {"a": 3, "b": 4}})
```

## Prerequisites

Tool search works <SinceVersion v="1.92.0" />. Semantic ranking, `similarity_threshold`, `core_tools` and `/mcp/proxy` work <SinceVersion v="1.102.0" />. Semantic ranking and `similarity_threshold` also require an embedding model in `model_list`. Reranking with `rerank_model` works <SinceVersion v="1.114.0" /> and requires a rerank model in `model_list`. None of it requires an additional Python dependency.

## Access control

Tool search doesn't expand the access surface at all. The `mcp_tool_search` simply walks the same filtered catalog that the standard `tools/list` handler would. A tool that the key can't reach is simply not visible to search. The `mcp_tool_call` resolves the caller's allowed servers, applies the request IP based `filter_server_ids_by_ip` pass and then dispatches through `execute_mcp_tool` which in turn enforces the server allowlist and the caller's `mcp_tool_permissions`. An attempt to route a `mcp_tool_call` to a server outside the key's scope will be rejected by the same guard that protects the direct call and will return a `403`:

```console
$ curl -s -X POST http://localhost:4000/mcp-rest/tools/call \
    -H "Authorization: Bearer $KEY" \
    -H "Content-Type: application/json" \
    -d '{"name":"mcp_tool_call","arguments":{"tool_name":"secret-server-delete_all","arguments":{}}}'
{"detail":"User not allowed to call this tool."}
```

Inspect the flag on any key with `/key/info`:

```bash
curl "http://localhost:4000/key/info?key=$KEY" \
  -H "Authorization: Bearer $ADMIN_KEY" \
  | jq '.info.object_permission | {mcp_tool_search_enabled, mcp_servers}'
```

## When to use tool search vs. semantic filter

Both features are designed to deal with large catalog blowout but operate at different layers. Tool search is an MCP layer opt-in per key. The LLM sees four virtual tools and does the discovery itself over the MCP protocol which is the ideal scenario for agent frameworks that are going end to end via MCP. The [semantic filter](./mcp_semantic_filter.md) sits on top of `/v1/responses` and `/v1/chat/completions` and rewrites the tool list on every request using embeddings. That's the scenario for chat completion callers who never actually go to `/mcp/`. They can co-exist. A key with tool search on will only ever expose the four virtual tools even if semantic filtering is enabled upstream.
