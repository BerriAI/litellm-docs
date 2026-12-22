---
title: "TinyFish Search API with LiteLLM for AI Agents"
sidebar_label: "TinyFish Search"
description: "Add TinyFish web search to LiteLLM: call search() in the Python SDK or /v1/search on the AI Gateway, with domain, date and news filters."
---
# TinyFish Search

<SinceVersion v="1.90.0" />

[TinyFish](https://tinyfish.ai) Search is a web search API for AI agents. Use `search_provider="tinyfish"` in the Python SDK or on the AI Gateway; LiteLLM calls `GET https://api.search.tinyfish.ai` and returns ranked results with titles, URLs and snippets.

**Get API Key:** [agent.tinyfish.ai/api-keys](https://agent.tinyfish.ai/api-keys)

Set `TINYFISH_API_KEY` in the process environment or pass `api_key` explicitly. The provider sends it in the `X-API-Key` header. See the [TinyFish Search reference](https://docs.tinyfish.ai/tinysearch/reference) for rate limits and billing. LiteLLM's cost map lists TinyFish at $0 per query; to track spend, set `input_cost_per_query` to your own rate on the search tool.

## Python SDK

```python showLineNumbers title="TinyFish Search"
import os
from litellm import search

os.environ["TINYFISH_API_KEY"] = "..."

response = search(
    query="latest AI developments",
    search_provider="tinyfish",
    max_results=5,
)

for result in response.results:
    print(f"{result.title}: {result.url}")
```

`asearch` takes the same arguments for async code.

## LiteLLM AI Gateway

### 1. Setup config.yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

search_tools:
  - search_tool_name: tinyfish-search
    litellm_params:
      search_provider: tinyfish
      api_key: os.environ/TINYFISH_API_KEY
```

### 2. Start the proxy

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. Test the search endpoint

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/tinyfish-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "latest AI developments",
    "max_results": 5
  }'
```

Search calls follow the gateway's [search tool access rules](./index.md#restrict-search-tool-access). To route [web-search interception](../integrations/websearch_interception.md) to TinyFish, set `search_tool_name: tinyfish-search` in `websearch_interception_params`.

## Parameters

| LiteLLM parameter | TinyFish request |
| --- | --- |
| `query` | `query`; a list of queries is joined with spaces |
| `country` | `location` |
| `search_domain_filter` | `site:` operators added to the query, joined with `OR` |
| `max_results` | Applied to the response by LiteLLM, from 1 to 10; TinyFish returns one page of about 10 results <SinceVersion v="1.92.0" /> |
| `max_tokens_per_page` | Not forwarded |

Other keyword arguments go to TinyFish unchanged, so native filters work as they do on the [Search endpoint](https://docs.tinyfish.ai/tinysearch/api/search):

```python showLineNumbers title="TinyFish Search with native filters"
response = search(
    query="EU AI Act enforcement",
    search_provider="tinyfish",
    language="en",
    domain_type="news",                    # "web" (default), "news" or "research_paper"
    recency_minutes=1440,                  # results from the last 24 hours
    exclude_domains="pinterest.com,quora.com",
    page=1,                                # pages start at 0
)
```

TinyFish also takes `include_domains`, `after_date` and `before_date` in `YYYY-MM-DD` format, `pub_year_min` and `pub_year_max` for `research_paper` searches, and `purpose`, a short note on why the agent is searching. Pass `include_domains` and `exclude_domains` as one comma-separated string, which is the format TinyFish expects; LiteLLM would send a Python list as a JSON array instead. `recency_minutes` cannot be combined with `after_date` or `before_date`.

Each result keeps the extra fields TinyFish returns, such as `position` and `site_name`, as attributes on the result object, and warnings that TinyFish returns in `parameter_warnings` are logged <SinceVersion v="1.92.0" />. TinyFish response headers such as `x-request-id` are kept in `response._hidden_params["headers"]` <SinceVersion v="1.99.0" />.

The default API base is `https://api.search.tinyfish.ai`. To use a different base, set `TINYFISH_API_BASE`, or pass `api_base` together with an explicit `api_key`; a custom `api_base` with the key taken from the environment is rejected <SinceVersion v="1.91.0" />.

To run TinyFish web agent automations through the gateway, see the [TinyFish Agent pass-through](../pass_through/tinyfish.md).
