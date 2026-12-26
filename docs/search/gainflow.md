---
title: "Gainflow Search API with LiteLLM: Python and Gateway"
sidebar_label: "Gainflow Search"
description: "Add Gainflow web search to LiteLLM: call search() in the Python SDK or /v1/search on the AI Gateway, with domain, freshness and category filters."
---
# Gainflow Search

<SinceVersion v="1.117.0" />

[Gainflow](https://gainflow.ai) is a web search and scrape API. It's exposed via a single `search()` call in the Python SDK and via the `/v1/search` endpoint on the AI Gateway.

**Get API Key:** [https://app.gainflow.ai/api-keys](https://app.gainflow.ai/api-keys) (1,000 free credits a month)

LiteLLM sends `POST https://api.gainflow.ai/v1/search` with the key as a bearer token. Set `GAINFLOW_API_KEY` or pass `api_key`. See the [Gainflow Search API](https://docs.gainflow.ai/features/search).

A caller selected `api_base` needs an explicit `api_key`. The key in `GAINFLOW_API_KEY` is not sent to that host.

## LiteLLM Python SDK

```python showLineNumbers title="Gainflow Search"
import os
from litellm import search

os.environ["GAINFLOW_API_KEY"] = "..."

response = search(
    query="python asyncio tutorial",
    search_provider="gainflow",
    max_results=5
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
  - search_tool_name: gainflow-search
    litellm_params:
      search_provider: gainflow
      api_key: os.environ/GAINFLOW_API_KEY
```

### 2. Start the proxy

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. Test the search endpoint

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/gainflow-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "python asyncio tutorial",
    "max_results": 5
  }'
```

## Parameters

| LiteLLM parameter | Gainflow request |
| --- | --- |
| `query` | `query`. A list of queries is joined with spaces |
| `max_results` | `limit` (1 to 20) |
| `search_domain_filter` | `include_domains` (up to 20) |
| `country` | `country`, upper-cased |
| `max_tokens_per_page` | `max_snippet_chars` at 4 chars a token, held within Gainflow's 100 to 4,000. A value that isn't an integer returns 400 |

`freshness` (`day`, `week`, `month`, `year`), `category` (`news`, `research`, `developer`, `pdf`), `language`, `exclude_domains`, `include_domains`, `max_age_sec` and `scrape_options` pass through as written, and a native key replaces the mapped key of the same name. Gainflow refuses a field it doesn't know with a 400.

```python showLineNumbers title="Gainflow Search with Provider-specific Parameters"
from litellm import search

response = search(
    query="python release notes",
    search_provider="gainflow",
    max_results=5,
    country="US",
    freshness="month",
    category="developer",
    exclude_domains=["spam.test"],
)
```

## Response

`title`, `url` and `snippet` are copied as returned and `published_at` becomes `date` (null when Gainflow has none). `position`, `domain` and `scrape` (when `scrape_options` is set) stay on each result, and `request_id` stays on the response. `last_updated` is null.

## Cost

LiteLLM prices each Gainflow search from the [model cost map](/docs/proxy/model_cost_map) at `gainflow/search`. A search is 2 Gainflow credits, and the entry uses the Starter plan rate of $19 for 15,000 credits, which is $0.002533 a search. Larger plans cost less per credit. Each page read through `scrape_options` costs 1 more credit, which the entry does not include.

To bill your own rate set `input_cost_per_query` on the search tool as per [Custom Per-Query Pricing](/docs/search#custom-per-query-pricing).
