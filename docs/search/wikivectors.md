---
title: "WikiVectors Search API with LiteLLM: Python and Gateway"
sidebar_label: "WikiVectors Search"
description: "Add WikiVectors Wikipedia search to LiteLLM: call search() in the Python SDK or /v1/search on the AI Gateway, with neural reranking, freshness filters, and CC BY-SA revision citations."
---
# WikiVectors Search

<SinceVersion v="1.116.0" />

[WikiVectors](https://wikivectors.com) is an English Wikipedia search API for AI apps and agents, returning ranked passages with exact Wikipedia URLs, revision permalinks (`oldid`), and CC BY-SA 4.0 attribution updated within the hour. It is exposed via `search()` / `asearch()` in the Python SDK and via `/v1/search` on the LiteLLM AI Gateway.

**Get API Key:** [https://wikivectors.com/account](https://wikivectors.com/account) (1,000 free calls per month, no credit card required)

LiteLLM sends `POST https://wikivectors.com/v1/search`. Set `WIKIVECTORS_KEY` (or `WIKIVECTORS_API_KEY` as a fallback) or pass `api_key`. The key is sent in the `Authorization: Bearer <key>` header. See the [WikiVectors Search Docs](https://wikivectors.com/docs/search) and [OpenAPI spec](https://wikivectors.com/openapi.json).

The default host is `https://wikivectors.com`. You can override it with `api_base` on the SDK call or proxy search tool, or via `WIKIVECTORS_API_BASE`. `/v1/search` is appended once (a base ending in `/v1` or `/v1/search` goes to the same route). When specifying a custom caller `api_base`, pass `api_key` explicitly; environment keys (`WIKIVECTORS_KEY` / `WIKIVECTORS_API_KEY`) are not sent to untrusted hosts.

## LiteLLM Python SDK

```python showLineNumbers title="WikiVectors Search"
import os
from litellm import search

os.environ["WIKIVECTORS_KEY"] = "wv_live_..."

response = search(
    query="what causes the northern lights",
    search_provider="wikivectors",
    max_results=5,
)
```

```python showLineNumbers title="Async WikiVectors Search"
import os
from litellm import asearch

os.environ["WIKIVECTORS_KEY"] = "wv_live_..."

response = await asearch(
    query="Ada Lovelace",
    search_provider="wikivectors",
    max_results=3,
    one_per_page=True,
)
```

## LiteLLM AI Gateway

### 1. Setup config.yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

search_tools:
  - search_tool_name: wikivectors-search
    litellm_params:
      search_provider: wikivectors
      api_key: os.environ/WIKIVECTORS_KEY
```

### 2. Start the proxy

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. Test the search endpoint

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/wikivectors-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "what causes the northern lights",
    "max_results": 5
  }'
```

## Parameters

| LiteLLM parameter | WikiVectors request |
| --- | --- |
| `query` | `query`. A list of queries is joined with spaces |
| `max_results` | `limit` (1–20, default 5). A native `limit` on the same call overrides `max_results` |
| `country` | WikiVectors indexes English Wikipedia only and has no country filter, so passing `country` returns 400 unless [`drop_params`](/docs/completion/drop_params) is enabled |
| `search_domain_filter` | WikiVectors has no domain filter, so passing `search_domain_filter` returns 400 unless [`drop_params`](/docs/completion/drop_params) is enabled |
| `max_tokens_per_page` | WikiVectors returns pre-chunked passages and has no `max_tokens_per_page` parameter, so passing it returns 400 unless [`drop_params`](/docs/completion/drop_params) is enabled |

Provider-native parameters (`limit`, `min_match`, `max_age_days`, `rerank`, `one_per_page`) pass through directly:

```python showLineNumbers title="WikiVectors Search with Native Parameters"
import os
from litellm import search

os.environ["WIKIVECTORS_KEY"] = "wv_live_..."

response = search(
    query="Ada Lovelace",
    search_provider="wikivectors",
    max_results=5,
    min_match=0.65,
    max_age_days=30,
    rerank=True,
    one_per_page=True,
)
```

## Response

WikiVectors returns Wikipedia passages with revision metadata. LiteLLM maps `title`, `url` (falling back to `permalink` if `url` is absent), `text` -> `snippet`, `text_changed_at` (or `revised_at`) -> `date`, and `revised_at` -> `last_updated`, while preserving `permalink`, `revision_id`, `license`, `attribution`, `section`, `page_id`, `passage_id`, `score`, `match`, `exact_title_match`, `description`, `wikidata_id`, `flags`, `mode`, `index_synced_at`, `note`, and `request_id`.

```json title="WikiVectors search response"
{
  "object": "search",
  "request_id": "req_123",
  "mode": "hybrid",
  "index_synced_at": "2026-12-16T15:00:00Z",
  "results": [
    {
      "title": "Northern Lights",
      "url": "https://en.wikipedia.org/wiki/Northern_Lights",
      "snippet": "Northern lights most commonly refers to the aurora borealis, a natural light display in Earth's sky.",
      "date": "2026-12-10T09:15:00Z",
      "last_updated": "2026-12-16T14:00:00Z",
      "permalink": "https://en.wikipedia.org/w/index.php?title=Northern_Lights&oldid=1391368534",
      "revision_id": 1391368534,
      "license": "CC BY-SA 4.0",
      "attribution": "\"Northern Lights\" by Wikipedia contributors, CC BY-SA 4.0",
      "score": 3.46,
      "match": 0.92,
      "exact_title_match": true,
      "wikidata_id": "Q40609"
    }
  ]
}
```

## Cost

LiteLLM prices each WikiVectors search from the [model cost map](/docs/proxy/model_cost_map). See [WikiVectors pricing](https://wikivectors.com/#pricing) ($1 per 1,000 searches; 1,000 free calls per month).

| Cost map entry | Price per search |
| --- | --- |
| `wikivectors/search` | `$0.001` |

To bill your own rate on a proxy search tool, set `input_cost_per_query` per [Custom Per-Query Pricing](/docs/search#custom-per-query-pricing).
