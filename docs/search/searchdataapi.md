---
title: "SearchData API with LiteLLM: Setup"
sidebar_label: "SearchData API"
description: "Connect SearchData API to LiteLLM: call search() in the Python SDK or /v1/search on the AI Gateway for real-time Google SERP JSON results."
---
# SearchData API

**Get API Key:** [https://searchdataapi.com](https://searchdataapi.com)

[SearchData API](https://searchdataapi.com) provides real-time Google Web SERP JSON results (`GET https://api.searchdataapi.com/v1/search`) designed for AI agents, RAG pipelines, and SEO monitoring. See the [SearchData API Documentation](https://searchdataapi.com/docs) for full endpoint details.

- **Pricing:** `$0.75` per 1,000 queries on the `$9` never-expiring pay-as-you-go pack, scaling down to `$0.50` per 1,000 queries on higher-volume plans ([https://searchdataapi.com/pricing](https://searchdataapi.com/pricing)).

## LiteLLM Python SDK

```python showLineNumbers title="SearchData API Search"
import os
import litellm

os.environ["SEARCHDATAAPI_API_KEY"] = "sr_live_your_api_key"

response = litellm.search(
    query="litellm search providers",
    search_provider="searchdataapi",
    max_results=5,
    country="us",
    lang="en",
)

for result in response.results:
    print(f"{result.title}: {result.url}")
    print(f"Snippet: {result.snippet}\n")
```

### Async Usage

```python showLineNumbers title="SearchData API Async Search"
import asyncio
import litellm

async def main() -> None:
    response = await litellm.asearch(
        query="open source vector databases",
        search_provider="searchdataapi",
        max_results=10,
        country="us",
    )
    for result in response.results:
        print(result.title, result.url)

asyncio.run(main())
```

## LiteLLM AI Gateway

### 1. Setup `config.yaml`

```yaml showLineNumbers title="config.yaml"
search_tools:
  - search_tool_name: searchdataapi-search
    litellm_params:
      search_provider: searchdataapi
      api_key: os.environ/SEARCHDATAAPI_API_KEY
```

### 2. Start the proxy

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. Test the search endpoint

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/searchdataapi-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "litellm search providers",
    "max_results": 5,
    "country": "us",
    "lang": "en"
  }'
```

## Supported Parameters

### Unified Spec Parameters

| LiteLLM Parameter | Mapped SearchData API Query Parameter | Notes |
|---|---|---|
| `query` | `q` | String or list of strings (joined with spaces). |
| `max_results` | `limit` | Integer clamped to `1..100` (default `10`). |
| `country` | `country` | Two-letter ISO country code (lowercased, e.g., `us`, `gb`, `de`). Alias: `gl`. |
| `search_domain_filter` | Appended `site:` clauses in `q` | List of domains combined with `OR`. |

### Provider-Specific Parameters

| Parameter | Type | Description |
|---|---|---|
| `lang` | `str` | Two-letter ISO 639-1 language code (e.g., `en`, `de`, `fr`). Alias: `hl`. |
| `offset` | `int` | Non-negative pagination offset (e.g., `10`, `20`). |
| `safe` | `str` | SafeSearch filter (`"off"` or `"active"`). |
| `fresh` | `bool` | Set `True` to bypass response cache on paid accounts. |
| `cursor` | `str` | Pagination cursor returned by a previous page. |
