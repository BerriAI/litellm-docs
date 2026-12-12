---
title: "Octen Search API with LiteLLM: Python and Gateway"
sidebar_label: "Octen Search"
description: "Add Octen web search to LiteLLM: call search() in the Python SDK or /v1/search on the AI Gateway, with time, language, and domain filters."
---
# Octen Search

<SinceVersion v="1.115.0" />

[Octen](https://octen.ai) is a web search API for AI agents. It's exposed via a single `search()` call in the Python SDK and via the `/v1/search` endpoint on the AI Gateway.

**Get API Key:** [https://octen.ai/platform/api-keys](https://octen.ai/platform/api-keys)

LiteLLM sends `POST https://api.octen.ai/search`, or `POST https://api.octen.ai/search-premier` with `tier="premier"`. Set `OCTEN_API_KEY` or pass `api_key`. The key goes in the `x-api-key` header. See the [Octen Web Search API](https://docs.octen.ai/api-reference/search) and [Web Search Premier API](https://docs.octen.ai/api-reference/search-premier).

The default host is `https://api.octen.ai`. Set `api_base` on the SDK call or the proxy search tool, or set `OCTEN_API_BASE`, to use a different host. The route is appended once, so a base that already ends in `/search` or `/search-premier` takes the route the call selects. LiteLLM sends the key in `OCTEN_API_KEY` only when `api_base` is the default host or the `OCTEN_API_BASE` host, so pass `api_key` with any other `api_base`. When the call omits `api_base`, `OCTEN_API_KEY` goes to the `OCTEN_API_BASE` host.

## LiteLLM Python SDK

```python showLineNumbers title="Octen Search"
import os
from litellm import search

os.environ["OCTEN_API_KEY"] = "..."

response = search(
    query="latest AI developments",
    search_provider="octen",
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
  - search_tool_name: octen-search
    litellm_params:
      search_provider: octen
      api_key: os.environ/OCTEN_API_KEY
```

### 2. Start the proxy

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 3. Test the search endpoint

```bash showLineNumbers title="Test Request"
curl http://0.0.0.0:4000/v1/search/octen-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "latest AI developments",
    "max_results": 5
  }'
```

## Parameters

| LiteLLM parameter | Octen request |
| --- | --- |
| `query` | `query`. A list of queries is joined with spaces and sent as one search |
| `max_results` | `count` (1 to 100) |
| `search_domain_filter` | `include_domains`. A native `include_domains` on the same call is sent in its place |
| `country` | Octen has no country filter, so the call returns 400. With [`drop_params`](/docs/completion/drop_params) on, `country` is dropped |
| `max_tokens_per_page` | `highlight.max_tokens` (100 to 20,000), with `highlight.enable` set to `true`. A native `highlight` keeps the cap unless it sets its own `max_tokens`. Unset, Octen returns highlights of up to 512 tokens |
| `tier` | `"premier"` sends the call to `POST /search-premier` and is not sent in the body. Leave it out or set it to null for Web Search. Any other value returns 400. |

Every other Octen request field passes through, including `exclude_domains`, `include_text`, `exclude_text`, `time_range`, `start_time`, `end_time`, `time_basis`, `language`, `highlight`, `full_content`, `format`, `safesearch`, `include_images`, and `result_type`. A native field overrides the mapped one of the same name, so `count` wins over `max_results`.

```python showLineNumbers title="Octen Search with Provider-specific Parameters"
import os
from litellm import search

os.environ["OCTEN_API_KEY"] = "..."

response = search(
    query="Mars mission news",
    search_provider="octen",
    max_results=5,
    search_domain_filter=["nasa.gov", "esa.int"],
    max_tokens_per_page=300,
    time_range="week",
    language=["en"],
    full_content={"enable": True, "max_tokens": 1000}
)
```

That call sends `count: 5`, `include_domains: ["nasa.gov", "esa.int"]`, and `highlight: {"enable": true, "max_tokens": 300}` alongside the native fields.

## Web Search Premier

[Web Search Premier](https://docs.octen.ai/api-reference/search-premier) runs the same search with deeper retrieval and reranking, for a specific fact or a page that is hard to find. It takes the same parameters and returns the same response as Web Search. Set `tier="premier"`:

```python showLineNumbers title="Octen Web Search Premier"
response = search(
    query="Kafka default retention period for topics",
    search_provider="octen",
    tier="premier",
    max_results=5
)
```

On the AI Gateway, add `tier: premier` to a search tool:

```yaml showLineNumbers title="config.yaml"
search_tools:
  - search_tool_name: octen-premier
    litellm_params:
      search_provider: octen
      tier: premier
      api_key: os.environ/OCTEN_API_KEY
```

A request to this tool stays on Premier when it leaves `tier` out or sets it to null, so keep a separate tool without `tier` for Web Search.

## Response

`snippet` is the result's `highlight`, or its `full_content` when the highlight is missing or empty, and an empty string when Octen returns neither. `time_published` is copied to `date` and `time_last_crawled` to `last_updated`, and either is null when Octen has no value for the page. `full_content` stays on the result when Octen returns page text. The other result fields, such as `authors` and `favicon`, and the response's `request_id` and `meta` are kept. `title`, `url`, `snippet`, `date`, `last_updated`, `object`, and `results` keep their mapped values if the payload also contains those keys.

```json title="Octen search response"
{
  "object": "search",
  "request_id": "req-1",
  "meta": {"usage": {"num_search_queries": 1, "full_content_extra_count": 0}, "result_type": "standard"},
  "results": [
    {
      "title": "Release notes",
      "url": "https://example.com/notes",
      "snippet": "Version 2 adds search.",
      "date": "2026-12-01T00:00:00Z",
      "last_updated": "2026-12-07T15:14:19Z",
      "authors": "Example",
      "favicon": "https://example.com/favicon.ico"
    }
  ]
}
```

Octen errors keep their HTTP status, and the error message carries Octen's response body. An invalid key returns 401, and Octen rejects a `count` above 100 with a 400. A successful HTTP response with a nonzero `code`, without `data`, or with a body LiteLLM cannot parse returns 502.

## Cost

LiteLLM prices each Octen search from the [model cost map](/docs/proxy/model_cost_map). [Octen lists](https://docs.octen.ai/overview/pricing) Web Search at $1 per 1k calls and Web Search Premier at $3.75 per 1k calls, so each search is $0.001, or $0.00375 with `tier="premier"`. A list of queries is one search. Octen bills full content at $0.5 per 1k results, and on pay as you go the first 10 results of each search are free. On a Search Plan, Web Search calls are included and full content has no free results. The cost map does not model full content or Search Plans.

To bill your own rate, set `input_cost_per_query` on the search tool as per [Custom Per-Query Pricing](/docs/search#custom-per-query-pricing).
