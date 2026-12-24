# Azure Passthrough

Pass-through endpoints for `/azure`

## Overview

| Feature | Supported | Notes |
|-------|-------|-------|
| Cost Tracking | ✅ | v1 API paths only: `/v1/chat/completions`, `/v1/embeddings`, `/v1/images/generations`, `/v1/images/edits`, `/v1/responses`. Deployments-style paths (`/openai/deployments/...`) are logged without cost |
| Logging | ✅ | Works across all integrations |
| Streaming | ✅ | Fully supported |

### When to use this?

- For most use cases, you should use the [native LiteLLM Azure OpenAI Integration](/docs/providers/azure) (`/chat/completions`, `/embeddings`, `/completions`, `/images`, etc.)
- Use this passthrough to call newer or less common Azure OpenAI endpoints that LiteLLM doesn't fully support yet, such as `/vector_stores`
- Azure OpenAI retired the Assistants API, and LiteLLM removed its own `/assistants` and `/threads` routes. Use the [Responses API](/docs/response_api) or [Azure AI Foundry Agents](/docs/providers/azure_ai_agents) instead

Simply replace your Azure endpoint (e.g. `https://<your-resource-name>.openai.azure.com`) with `LITELLM_PROXY_BASE_URL/azure`

## Usage Examples

### Vector Stores API

#### Create Azure OpenAI Client

Make sure you do the following:
- Point `azure_endpoint` to your `LITELLM_PROXY_BASE_URL/azure`
- Use your `LITELLM_API_KEY` as the `api_key`

```python
import openai

client = openai.AzureOpenAI(
    azure_endpoint="http://0.0.0.0:4000/azure",  # <your-proxy-url>/azure
    api_key="sk-anything",  # <your-proxy-api-key>
    api_version="2024-05-01-preview"  # required Azure API version
)
```

#### Create a Vector Store

```python
vector_store = client.vector_stores.create(name="Support FAQ")
```

#### List Vector Stores

```python
vector_stores = client.vector_stores.list()
```

#### Delete the Vector Store

```python
client.vector_stores.delete(vector_store.id)
```
