---
title: Thordata SERP API
description: Use Thordata SERP API for Google web search with the LiteLLM Python SDK or AI Gateway.
---

# Thordata SERP API

Thordata SERP API returns organic Google web search results. Get an API token
from the Thordata dashboard and set the `THORDATA_SERP_API_KEY` environment
variable. See the [Thordata SERP API quickstart](https://doc.thordata.com/doc/scraping/serp-api/quick-start-guide).

## Python SDK

```python
from litellm import search

response = search(
    query="Python documentation",
    search_provider="thordata",
    country="US",
    max_results=3,
)

for result in response.results:
    print(result.title, result.url, result.snippet)
```

## AI Gateway

Add a search tool to your Gateway configuration:

```yaml
search_tools:
  - search_tool_name: thordata-search
    litellm_params:
      search_provider: thordata
      api_key: os.environ/THORDATA_SERP_API_KEY
```

Start the Gateway with `litellm --config config.yaml` and send a request:

```bash
curl http://localhost:4000/v1/search/thordata-search \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query":"Python documentation","country":"US","max_results":3}'
```

`LITELLM_API_KEY` is your Gateway key.

## Search parameters

`country` sets the Google region. `search_domain_filter` adds Google `site:`
clauses to the query. The integration returns up to 10 organic results from one
Google results page, and Google may return fewer.
