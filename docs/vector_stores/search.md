import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /vector_stores/search - Search Vector Store

Search a vector store for relevant chunks based on a query and file attributes filter. This is useful for retrieval-augmented generation (RAG) use cases.

## Overview

| Feature | Supported | Notes |
|---------|-----------|-------|
| Cost Tracking | ✅ | Tracked per search operation |
| Logging | ✅ | Works across all integrations |
| End-user Tracking | ✅ | |
| Support LLM Providers | **OpenAI, Azure OpenAI, Bedrock, Vertex RAG Engine, Azure AI, Milvus, Valkey, Amazon OpenSearch, Gemini** | Full vector stores API support across providers |

For **retrieve, list, update, and delete** over HTTP (including `custom_llm_provider` / `model` routing), see [Create vector store](./create.md#vector-store-management-and-routing-on-the-proxy).

## Usage

### LiteLLM Python SDK

<Tabs>
<TabItem value="basic" label="Basic Usage">

#### Non-streaming example
```python showLineNumbers title="Search Vector Store - Basic"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?"
)
print(response)
```

#### Synchronous example
```python showLineNumbers title="Search Vector Store - Sync"
import litellm

response = litellm.vector_stores.search(
    vector_store_id="vs_abc123",
    query="What is the capital of France?"
)
print(response)
```

</TabItem>

<TabItem value="advanced" label="Advanced Configuration">

#### With filters and ranking options
```python showLineNumbers title="Search Vector Store - Advanced"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    filters={
        "file_ids": ["file-abc123", "file-def456"]
    },
    max_num_results=5,
    ranking_options={
        "score_threshold": 0.7
    },
    rewrite_query=True
)
print(response)
```

</TabItem>

<TabItem value="multiple-queries" label="Multiple Queries">

#### Searching with multiple queries
```python showLineNumbers title="Search Vector Store - Multiple Queries"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query=[
        "What is the capital of France?",
        "What is the population of Paris?"
    ],
    max_num_results=10
)
print(response)
```

</TabItem>

<TabItem value="openai-provider" label="OpenAI Provider">

#### Using OpenAI provider explicitly
```python showLineNumbers title="Search Vector Store - OpenAI Provider"
import litellm
import os

# Set API key
os.environ["OPENAI_API_KEY"] = "your-openai-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    custom_llm_provider="openai"
)
print(response)
```

</TabItem>

<TabItem value="azure-ai-provider" label="Azure AI Provider">

#### Using Azure AI Search
```python showLineNumbers title="Search Vector Store - Azure AI Provider"
import litellm
import os

# Set credentials
os.environ["AZURE_SEARCH_API_KEY"] = "your-search-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="my-vector-index",
    query="What is the capital of France?",
    custom_llm_provider="azure_ai",
    azure_search_service_name="your-search-service",
    litellm_embedding_model="azure/text-embedding-3-large",
    litellm_embedding_config={
        "api_base": "your-embedding-endpoint",
        "api_key": "your-embedding-api-key",
    },
    api_key=os.getenv("AZURE_SEARCH_API_KEY"),
)
print(response)
```

[See full Azure AI vector store documentation](../providers/azure_ai_vector_stores.md)

</TabItem>

<TabItem value="milvus-provider" label="Milvus Provider">

#### Using Milvus
```python showLineNumbers title="Search Vector Store - Milvus Provider"
import litellm
import os

# Set credentials
os.environ["MILVUS_API_KEY"] = "your-milvus-api-key"
os.environ["MILVUS_API_BASE"] = "https://your-milvus-instance.milvus.io"

response = await litellm.vector_stores.asearch(
    vector_store_id="my-collection-name",
    query="What is the capital of France?",
    custom_llm_provider="milvus",
    litellm_embedding_model="azure/text-embedding-3-large",
    litellm_embedding_config={
        "api_base": "your-embedding-endpoint",
        "api_key": "your-embedding-api-key",
    },
    milvus_text_field="book_intro",
    api_key=os.getenv("MILVUS_API_KEY"),
)
print(response)
```

[See full Milvus vector store documentation](../providers/milvus_vector_stores.md)

</TabItem>

<TabItem value="mongodb-provider" label="MongoDB Provider (BETA)">

#### Using MongoDB (BETA)

Search an existing MongoDB Vector Search index on Atlas or a self-managed deployment. Install `litellm[mongodb]`, then set `MONGODB_CONNECTION_STRING` and your embedding provider's credentials. Replace the placeholders with your index, collection fields, and the model used to embed your documents.

```python showLineNumbers title="Search Vector Store - MongoDB Provider (BETA)"
import os

import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="<index-name>",  # Exact MongoDB Vector Search index name
    query="<question-about-your-documents>",
    custom_llm_provider="mongodb",
    mongodb_connection_string=os.environ["MONGODB_CONNECTION_STRING"],
    mongodb_database="<database-name>",
    mongodb_collection="<collection-name>",
    mongodb_text_field="<text-field>",
    mongodb_embedding_field="<vector-field>",
    litellm_embedding_model="<provider>/<embedding-model>",
    max_num_results=3,
)
print(response)
```

The embedding model must match the one used for the stored vectors. This BETA integration supports search only; index creation, ingestion, filters, ranking options, and query rewriting are not supported.

[MongoDB setup and reference](../providers/mongodb_vector_stores.md) · [Sample-document example](../tutorials/mongodb_vector_search.md)

</TabItem>

<TabItem value="valkey-provider" label="Valkey Provider">

#### Using Valkey
```python showLineNumbers title="Search Vector Store - Valkey Provider"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="my-search-index",  # name of the FT index in Valkey
    query="What is the capital of France?",
    custom_llm_provider="valkey",
    valkey_host="my-valkey.example.com",
    valkey_port=6379,
    litellm_embedding_model="openai/text-embedding-3-small",
    max_num_results=3,
)
print(response)
```

[See full Valkey vector store documentation](../providers/valkey_vector_stores.md)

</TabItem>

<TabItem value="opensearch-provider" label="Amazon OpenSearch Provider">

#### Using Amazon OpenSearch
```python showLineNumbers title="Search Vector Store - Amazon OpenSearch Provider"
import litellm

response = await litellm.vector_stores.asearch(
    vector_store_id="support-docs",  # name of the k-NN index in OpenSearch
    query="What is the capital of France?",
    custom_llm_provider="opensearch",
    api_base="https://abc123.us-east-1.aoss.amazonaws.com",
    litellm_embedding_model="openai/text-embedding-3-small",
    max_num_results=3,
)
print(response)
```

LiteLLM signs the request with AWS SigV4, using `aws_*` params or the default AWS credential chain.

[See full Amazon OpenSearch vector store documentation](../providers/opensearch_vector_stores.md)

</TabItem>

<TabItem value="gemini-provider" label="Gemini Provider">

#### Using Gemini File Search
```python showLineNumbers title="Search Vector Store - Gemini Provider"
import litellm
import os

# Set credentials
os.environ["GEMINI_API_KEY"] = "your-gemini-api-key"

response = await litellm.vector_stores.asearch(
    vector_store_id="fileSearchStores/your-store-id",
    query="What is the capital of France?",
    custom_llm_provider="gemini",
    max_num_results=5
)
print(response)
```

**With Metadata Filter:**
```python showLineNumbers title="Search with Metadata Filter"
response = await litellm.vector_stores.asearch(
    vector_store_id="fileSearchStores/your-store-id",
    query="What is LiteLLM?",
    custom_llm_provider="gemini",
    filters={"author": "John Doe", "category": "documentation"},
    max_num_results=5
)
print(response)
```

[See full Gemini File Search documentation](../providers/gemini_file_search.md)

</TabItem>
</Tabs>

### LiteLLM Proxy Server

<Tabs>
<TabItem value="proxy-setup" label="Setup & Usage">

1. Setup config.yaml

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  # Vector store settings can be added here if needed
```

2. Start proxy 

```bash
litellm --config /path/to/config.yaml
```

3. Test it with OpenAI SDK!

```python showLineNumbers title="OpenAI SDK via LiteLLM Proxy"
from openai import OpenAI

# Point OpenAI SDK to LiteLLM proxy
client = OpenAI(
    base_url="http://0.0.0.0:4000",
    api_key="sk-<your-litellm-api-key>",  # Your LiteLLM API key
)

search_results = client.beta.vector_stores.search(
    vector_store_id="vs_abc123",
    query="What is the capital of France?",
    max_num_results=5
)
print(search_results)
```

</TabItem>

<TabItem value="curl-proxy" label="curl">

```bash showLineNumbers title="Search Vector Store via curl"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/vs_abc123/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "What is the capital of France?",
  "filters": {
    "file_ids": ["file-abc123", "file-def456"]
  },
  "max_num_results": 5,
  "ranking_options": {
    "score_threshold": 0.7
  },
  "rewrite_query": true
}'
```

</TabItem>

<TabItem value="vertex-search-proxy" label="Vertex AI Search">

Register the data store or search app as a [managed vector store](./managed_vector_stores.md) with provider `vertex_ai/search_api`. Native Discovery Engine search fields go in `extra_body`.

Searches to Google use HTTP/2 by default <SinceVersion v="1.109.0" />. To keep them on HTTP/1.1, set `http2: false` under `litellm_settings`. See [Vertex AI Search vector stores](../proxy/server_tuning.md#vertex-ai-search-vector-stores).

A data store that uses layout-based chunking returns whole-document snippets by default. Ask for chunk results so each hit carries the matching passage:

```bash showLineNumbers title="Search a chunked data store"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/my-datastore_1234567890/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "annual pass refund window",
  "max_num_results": 5,
  "extra_body": {
    "contentSearchSpec": {"searchResultMode": "CHUNKS"}
  }
}'
```

Each result's `content[0].text` is the chunk text, `file_id` and `filename` are the source document's URI and title, and `attributes` carry `document_id`, `chunk_id`, `pageSpan`, and the document's `structData` when the store provides them.

An Enterprise-tier search app can return extractive segments or answers instead. They take precedence over snippets in `content[0].text` (segments first, then answers):

```bash showLineNumbers title="Search with extractive content"
curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/my-search-app/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
  "query": "how does billing work",
  "extra_body": {
    "contentSearchSpec": {
      "extractiveContentSpec": {"maxExtractiveSegmentCount": 1, "maxExtractiveAnswerCount": 1}
    }
  }
}'
```

A structured data store returns each record under `attributes.structData`.

</TabItem>
</Tabs>

## Search by image

<SinceVersion v="1.111.0" />

Send `query_image` in lieu of `query` to search a store with an image. Only Bedrock Knowledge Bases support this. On the 1.108.x LTS line it's in `v1.108.7` and later patches. AWS's [multimodal knowledge base guide](https://docs.aws.amazon.com/bedrock/latest/userguide/kb-multimodal-test-and-query.html) supports image queries only on Amazon Nova Multimodal Embeddings, and a knowledge base on a text-only embedding model will answer 400.

`query_image` is a base64 image with three fields.

| Field | Value |
|-------|-------|
| `type` | `"base64"` |
| `media_type` | `"image/jpeg"`, `"image/png"`, `"image/gif"`, or `"image/webp"`, matching the image bytes, since LiteLLM sends it to Bedrock as the image format |
| `data` | The base64-encoded image (no `data:image/...;base64,` prefix). Bedrock takes an image of at most 5 MiB (5,242,880 bytes prior to encoding). |

Leave `query` out or send it as an empty string. A request with text in `query` and a `query_image` will return 400 as Bedrock searches with either a text or an image. It will never search with both.

<Tabs>
<TabItem value="image-curl" label="curl">

Register the knowledge base in `config.yaml`.

```yaml
vector_store_registry:
  - vector_store_name: product-photos
    litellm_params:
      vector_store_id: YOUR_KNOWLEDGE_BASE_ID
      custom_llm_provider: bedrock
      aws_region_name: us-east-1
```

Then search it with a JPEG. The request body goes in a file as a photo's base64 is far too long to pass on the curl command line.

```bash showLineNumbers title="Search by image via curl"
{
  printf '{"query_image": {"type": "base64", "media_type": "image/jpeg", "data": "'
  base64 < red-circle.jpg | tr -d '\n'
  printf '"}, "max_num_results": 2}'
} > search.json

curl -L -X POST 'http://0.0.0.0:4000/v1/vector_stores/YOUR_KNOWLEDGE_BASE_ID/search' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d @search.json
```

</TabItem>

<TabItem value="image-openai-sdk" label="OpenAI SDK">

The OpenAI SDK requires `query` so send an empty one and pass `query_image` in `extra_body`.

```python showLineNumbers title="Search by image via the OpenAI SDK"
import base64
import os

from openai import OpenAI

client = OpenAI(base_url="http://0.0.0.0:4000/v1", api_key=os.environ["LITELLM_API_KEY"])

with open("red-circle.jpg", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

results = client.vector_stores.search(
    vector_store_id="YOUR_KNOWLEDGE_BASE_ID",
    query="",
    max_num_results=2,
    extra_body={"query_image": {"type": "base64", "media_type": "image/jpeg", "data": image_b64}},
)
for hit in results.data:
    print(hit.score, hit.filename, [item.type for item in hit.content])
```

</TabItem>

<TabItem value="image-sdk" label="LiteLLM Python SDK">

```python showLineNumbers title="Search by image via the LiteLLM SDK"
import base64

import litellm

with open("red-circle.jpg", "rb") as f:
    image_b64 = base64.b64encode(f.read()).decode()

response = litellm.vector_stores.search(
    vector_store_id="YOUR_KNOWLEDGE_BASE_ID",
    custom_llm_provider="bedrock",
    aws_region_name="us-east-1",
    query_image={"type": "base64", "media_type": "image/jpeg", "data": image_b64},
    max_num_results=2,
)
for hit in response["data"]:
    print(hit["score"], hit["filename"], [item["type"] for item in hit["content"]])
```

</TabItem>
</Tabs>

An image search returns each image it matches as an `image` content item, with `search_query` set to the empty string. Text chunks that match come back as `text` items in the same list. The `media_type` of an image hit is the type of the file in the KB (which may be different from the type of image you searched with).

```json title="Response (image data shortened, bucket names and ids replaced)"
{
  "object": "vector_store.search_results.page",
  "search_query": "",
  "data": [
    {
      "score": 0.9898688793182373,
      "content": [
        {
          "type": "image",
          "source": {"type": "base64", "media_type": "image/jpeg", "data": "/9j/4AAQSkZJRgABAQAAAQAB..."}
        }
      ],
      "file_id": "s3://your-bucket/red-circle.jpg",
      "filename": "red-circle.jpg",
      "attributes": {
        "x-amz-bedrock-kb-source-file-mime-type": "image/jpeg",
        "x-amz-bedrock-kb-source-file-modality": "IMAGE",
        "x-amz-bedrock-kb-chunk-id": "<chunk id>",
        "x-amz-bedrock-kb-byte-content-source": "s3://your-media-bucket/aws/bedrock/knowledge_bases/<knowledge base id>/<data source id>/<file id>.png",
        "x-amz-bedrock-kb-data-source-id": "<data source id>"
      }
    },
    {
      "score": 0.7539834380149841,
      "content": [
        {
          "type": "image",
          "source": {"type": "base64", "media_type": "image/jpeg", "data": "/9j/4AAQSkZJRgABAQAAAQAB..."}
        }
      ],
      "file_id": "s3://your-bucket/blue-square.jpg",
      "filename": "blue-square.jpg",
      "attributes": {
        "x-amz-bedrock-kb-source-file-mime-type": "image/jpeg",
        "x-amz-bedrock-kb-source-file-modality": "IMAGE",
        "x-amz-bedrock-kb-chunk-id": "<chunk id>",
        "x-amz-bedrock-kb-byte-content-source": "s3://your-media-bucket/aws/bedrock/knowledge_bases/<knowledge base id>/<data source id>/<file id>.png",
        "x-amz-bedrock-kb-data-source-id": "<data source id>"
      }
    }
  ]
}
```

Each hit's `file_id` and `filename` name its source file <SinceVersion v="1.114.0" />, and on the 1.108.x LTS line from `v1.108.22`. Earlier releases can instead set `filename` to `bedrock-kb-document-<data source id>` and `file_id` to `bedrock-kb-<chunk id>` if a hit's metadata has no `x-amz-bedrock-kb-source-uri`. On those releases the examples above can print the same `filename` for every image.

A text search on that same knowledge base only returns `text`. Bedrock is still doing the image ranking against the text and LiteLLM is dropping the images, so a text search can end up with fewer results than `max_num_results`. LiteLLM only returns `text` and `image` for either search, so the audio, video and table-row hits from a knowledge base are all dropped in the same way.

### Errors and `drop_params`

The rows below are for a Bedrock Knowledge Base (with the exception of the third row). On any other store a request with `query_image` will get the answer from the third row first. [`drop_params`](../completion/drop_params.md) takes two of those errors and turns them into a search that simply omits the unsupported part. Turn it on with `drop_params: true` under `litellm_settings` in the proxy config, `litellm.drop_params = True` in the SDK or `"drop_params": true` on one request.

| Request | Default | With `drop_params` |
|---------|---------|--------------------|
| Text in `query` and a `query_image` | 400 `Send either query or query_image, not both` | The same 400 |
| A raw Bedrock `retrievalQuery` or `retrieval_query`, at the top level or in `extra_body` | 400 `bedrock vector stores do not take retrievalQuery` | LiteLLM drops it and searches with `query` or `query_image` |
| `query_image` on a store that is not a Bedrock Knowledge Base | 400 `<provider> vector stores do not support query_image` | LiteLLM drops the image and runs a text search with `query`. With no `query` it answers 400 |
| A `media_type` outside the four above, or `data` that is not base64 | 400 `Invalid query_image` | The same 400 |
| A `media_type` that does not match the image bytes | Bedrock's 400 `Invalid input or configuration provided` | The same 400 |
| An image over 5 MiB | Bedrock's 400 `Member must have length less than or equal to 5242880` | The same 400 |
| `query_image` on a knowledge base with a text-only embedding model | Bedrock's 400 `Image input is only supported for multimodal embedding models` | The same 400 |
| Neither `query` nor `query_image` | 400 | The same 400 |

A knowledge base registered with [`fallbacks`](#fallbacks) doesn't currently run the `retrievalQuery` check (known gap). LiteLLM simply ignores a raw `retrievalQuery` or `retrieval_query` there and proceeds to search with `query` or `query_image` as though the `retrievalQuery`/`retrieval_query` wasn't present. An `extra_body` key in the JSON body will respond with a 400 `'extra_body' is owned by the vector store registration` there (with or without `drop_params`) so you should send `query_image` at the top level. The OpenAI SDK's `extra_body=` argument still works as the SDK does send those fields at the top level of the request.

LiteLLM does an image search on each store it attempts, so for a store that gets image searches, give it only fallbacks that also take images. A Bedrock backup on a text-only embedding model answers Bedrock's 400 `Image input is only supported for multimodal embedding models` and a backup on another provider answers 400 `<provider> vector stores do not support query_image`.

## Fallbacks

The proxy supports [YAML-configured vector store fallbacks](../completion/knowledgebase.md#define-vector-store-fallbacks) for `POST /v1/vector_stores/{id}/search`, with cooldown and serving-store response headers. The primary and backups must all be registered in config; API/UI-created database stores do not support fallback routing yet.

## Setting Up Vector Stores

To search a store that already exists on a provider, register it with LiteLLM first via `config.yaml`, `POST /vector_store/new`, or the Admin UI; see [Managed Vector Stores](./managed_vector_stores.md). For provider-specific configuration, see the [Vector Store Configuration Guide](../completion/knowledgebase.md):

- Provider-specific configuration (Bedrock, OpenAI, Azure, Vertex AI, PG Vector)
- Python SDK and Proxy setup examples  
- Authentication and credential management

## Using Vector Stores with Chat Completions

Pass `vector_store_ids` in chat completion requests to automatically retrieve relevant context. See [Using Vector Stores with Chat Completions](../completion/knowledgebase.md#2-make-a-request-with-vector_store_ids-parameter) for implementation details.
