---
title: "Azure Document Intelligence OCR with LiteLLM"
sidebar_label: "Azure Document Intelligence OCR"
description: "Extract text from PDFs and images with Azure Document Intelligence via LiteLLM. Call litellm.ocr() in the SDK or /ocr on the AI Gateway, and track cost."
---

# Azure Document Intelligence OCR

## Overview

| Property | Details |
|-------|-------|
| Description | Azure Document Intelligence (formerly Form Recognizer) provides advanced document analysis capabilities including text extraction, layout analysis, and structure recognition |
| Provider Route on LiteLLM | `azure_ai/doc-intelligence/` |
| Supported Operations | `/ocr` |
| Link to Provider Doc | [Azure Document Intelligence ↗](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/)

Extract text and analyze document structure using Azure Document Intelligence's powerful prebuilt models.

## Quick Start

### **LiteLLM SDK**

```python showLineNumbers title="SDK Usage"
import litellm
import os

# Set environment variables
os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

# OCR with PDF URL
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)

# Access extracted text
for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
```

### **LiteLLM PROXY**

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-doc-intel
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**Start Proxy**
```bash
litellm --config proxy_config.yaml
```

**Call OCR via Proxy**
```bash showLineNumbers title="cURL Request"
curl -X POST http://localhost:4000/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-api-key" \
  -d '{
    "model": "azure-doc-intel",
    "document": {
      "type": "document_url",
      "document_url": "https://arxiv.org/pdf/2201.04234"
    }
  }'
```

## How It Works

Azure Document Intelligence uses an asynchronous API pattern. LiteLLM AI Gateway handles the request/response transformation and polling automatically.

### Complete Flow Diagram

```mermaid
sequenceDiagram
    participant Client
    box rgb(200, 220, 255) LiteLLM AI Gateway
        participant LiteLLM
    end
    participant Azure as Azure Document Intelligence

    Client->>LiteLLM: POST /ocr (Mistral format)
    Note over LiteLLM: Transform to Azure format
    
    LiteLLM->>Azure: POST :analyze
    Azure-->>LiteLLM: 202 Accepted + polling URL
    
    Note over LiteLLM: Automatic Polling
    loop Every 2-10 seconds
        LiteLLM->>Azure: GET polling URL
        Azure-->>LiteLLM: Status: running
    end
    
    LiteLLM->>Azure: GET polling URL
    Azure-->>LiteLLM: Status: succeeded + results
    
    Note over LiteLLM: Transform to Mistral format
    LiteLLM-->>Client: OCR Response (Mistral format)
```

### What LiteLLM Does For You

When you call `litellm.ocr()` via SDK or `/ocr` via Proxy:

1. **Request Transformation**: Converts Mistral OCR format → Azure Document Intelligence format
2. **Submits Document**: Sends transformed request to Azure DI API
3. **Handles 202 Response**: Captures the `Operation-Location` URL from response headers
4. **Automatic Polling**: 
   - Polls the operation URL at intervals specified by `retry-after` header (default: 2 seconds)
   - Continues until status is `succeeded` or `failed`
   - Respects Azure's rate limiting via `retry-after` headers
5. **Response Transformation**: Converts Azure DI format → Mistral OCR format
6. **Returns Result**: Sends unified Mistral format response to client

**Polling Configuration:**
- Default timeout: 120 seconds
- Configurable via `AZURE_OPERATION_POLLING_TIMEOUT` environment variable
- Uses sync (`time.sleep()`) or async (`await asyncio.sleep()`) based on call type

:::info
**Typical processing time**: 2-10 seconds depending on document size and complexity
:::

## Supported Models

Azure Document Intelligence offers several prebuilt models optimized for different use cases:

### prebuilt-layout (Recommended)

Best for general document OCR with structure preservation.

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Layout Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy Config">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-layout
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**Usage:**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-layout", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**Features:**
- Text extraction, with Markdown output when you ask for it (see [Markdown Output](#markdown-output))
- Table detection and extraction
- Document structure analysis
- Paragraph and section recognition

**Pricing:** $10 per 1,000 pages

### prebuilt-read

Optimized for reading text from documents - fastest and most cost-effective.

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Read Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-read",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy Config">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-read
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-read
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**Usage:**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-read", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**Features:**
- Fast text extraction
- Optimized for reading-heavy documents
- Basic structure recognition

**Pricing:** $1.50 per 1,000 pages

### prebuilt-document

General-purpose document analysis with key-value pairs.

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Document Model - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-document",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

</TabItem>
<TabItem value="proxy" label="Proxy Config">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-document
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-document
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

**Usage:**
```bash
curl -X POST http://localhost:4000/ocr \
  -H "Authorization: Bearer your-api-key" \
  -d '{"model": "azure-document", "document": {"type": "document_url", "document_url": "https://example.com/doc.pdf"}}'
```

</TabItem>
</Tabs>

**Pricing:** $10 per 1,000 pages

## Document Types

Azure Document Intelligence supports various document formats.

### PDF Documents

```python showLineNumbers title="PDF OCR"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    }
)
```

### Image Documents

```python showLineNumbers title="Image OCR"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "image_url",
        "image_url": "https://example.com/image.png"
    }
)
```

**Supported image formats:** JPEG, PNG, BMP, TIFF

### Base64 Encoded Documents

```python showLineNumbers title="Base64 PDF"
import base64

# Read and encode PDF
with open("document.pdf", "rb") as f:
    pdf_base64 = base64.b64encode(f.read()).decode()

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": f"data:application/pdf;base64,{pdf_base64}"
    }
)
```

## Response Format

```python showLineNumbers title="Response Structure"
# Response has the following structure
response.pages          # List of pages with extracted text
response.model          # Model used
response.object         # "ocr"
response.usage_info     # Token usage information

# Access page content
for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
    
    # Page dimensions (in pixels)
    if page.dimensions:
        print(f"Width: {page.dimensions.width}px")
        print(f"Height: {page.dimensions.height}px")
```

## Markdown Output

<SinceVersion v="1.109.0" />

Set `outputContentFormat` to get Azure's Markdown output instead of plain text. It takes `text` or `markdown`, and the value is case-insensitive. The snake_case spelling `output_content_format` works the same way. If you leave it out, the response is the same text output as before.

Markdown comes from Azure's `prebuilt-layout` model. Azure ignores the setting on other models and returns text.

In the default LiteLLM response format, `content` is Azure's Markdown, and each `pages[].markdown` is that page's slice of `content`. Joining the pages in order gives you `content` back.

When you ask for Markdown in the default format, the response also carries `"stringIndexType": "unicodeCodePoint"`, unless you pick another unit with [`stringIndexType`](#azure-options-in-extra_body). This means the span offsets in `tables` and `keyValuePairs` count Unicode code points, which is what Python string indexing uses, instead of Azure's default text elements.

With `"req_format": "native"`, the proxy returns Azure's raw analyze body. Its `analyzeResult.contentFormat` reads `markdown`, and its offsets keep Azure's default unit unless you set `stringIndexType`.

Any other value returns a 400 error with `invalid OCR outputContentFormat, expected text or markdown`. With `drop_params` set in the request, on the deployment's `litellm_params`, or as `litellm.drop_params = True`, the value is dropped instead and you get text output.

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Markdown Output - SDK"
import litellm
import os

os.environ["AZURE_DOCUMENT_INTELLIGENCE_API_KEY"] = "your-api-key"
os.environ["AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT"] = "https://your-resource.cognitiveservices.azure.com"

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://example.com/document.pdf"
    },
    outputContentFormat="markdown",
)

print(response.content)

for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
```

</TabItem>
<TabItem value="proxy" label="Proxy">

```yaml showLineNumbers title="proxy_config.yaml"
model_list:
  - model_name: azure-layout
    litellm_params:
      model: azure_ai/doc-intelligence/prebuilt-layout
      api_key: os.environ/AZURE_DOCUMENT_INTELLIGENCE_API_KEY
      api_base: os.environ/AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT
    model_info:
      mode: ocr
```

```bash showLineNumbers title="cURL Request"
curl -X POST http://localhost:4000/v1/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-api-key" \
  -d '{
    "model": "azure-layout",
    "document": {
      "type": "document_url",
      "document_url": "https://example.com/document.pdf"
    },
    "outputContentFormat": "markdown"
  }'
```

</TabItem>
</Tabs>

## Azure Options in `extra_body`

<SinceVersion v="1.112.0" /> (first in `v1.112.0-rc.1`, and in `v1.108.19` on the 1.108.x LTS line)

LiteLLM sends the options below, except `output`, to Azure on the query of its `:analyze` call. You can set each one at the top level of the request or inside `extra_body` under Azure's own name, and when both set the same option, the `extra_body` value wins. LiteLLM still checks the top-level value in that case, so an invalid top-level value gets a 400 unless `drop_params` drops it.

| Option | What it sets | Example value |
|-------|-------|-------|
| `pages` | Pages to analyze | `[1, 2]` or `"1-3"` |
| `features` | Azure add-on features | `["languages"]` |
| `outputContentFormat` | Text or Markdown output | `"markdown"` |
| `locale` | Language hint | `"en-US"` |
| `queryFields` | Fields to extract | `["Title", "Authors"]` |
| `stringIndexType` | Unit of span offsets | `"utf16CodeUnit"` |
| `output` | Not supported | Answers 400 |

Use Azure's camelCase names inside `extra_body`. The snake_case `output_content_format` works only at the top level and is ignored inside `extra_body`. LiteLLM does not reject an option name it does not know, so a misspelled name such as `page` or `query_fields` is ignored with no error at either level.

### Page numbers

Numbers in `extra_body.pages` are Azure's page numbers, so the first page is `1`. A top-level list of numbers keeps LiteLLM's 0-based page index, so the first page is `0` there. A string such as `"2"` or `"1-3"`, or a list of strings such as `["2"]`, is read as Azure's page numbers at either level. Moving `"pages": [1]` into `extra_body` without changing the number gets you the page before the one you had.

| Request | Pages Azure analyzes |
|-------|-------|
| `"pages": [1]` | Page 2 |
| `"pages": "2"` | Page 2 |
| `"extra_body": {"pages": [1]}` | Page 1 |
| `"extra_body": {"pages": "1-2"}` | Pages 1 and 2 |
| `"extra_body": {"pages": [0]}` | 400, `page numbers start at 1` |

The response's `pages[].index` is 0-based either way, so Azure's page 1 comes back as index `0`.

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="extra_body options - SDK"
import litellm

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://arxiv.org/pdf/2201.04234"
    },
    extra_body={
        "pages": [1],
        "outputContentFormat": "markdown",
    },
)

for page in response.pages:
    print(f"Page {page.index}:")
    print(page.markdown)
```

</TabItem>
<TabItem value="proxy" label="Proxy">

This uses the `azure-layout` model from the [Markdown Output](#markdown-output) config.

```bash showLineNumbers title="cURL Request"
curl -X POST http://localhost:4000/v1/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "azure-layout",
    "document": {
      "type": "document_url",
      "document_url": "https://arxiv.org/pdf/2201.04234"
    },
    "extra_body": {
      "pages": [1],
      "outputContentFormat": "markdown"
    }
  }'
```

</TabItem>
</Tabs>

### Languages and query fields

`features` turns on Azure add-ons such as `languages` and `queryFields`. LiteLLM's default response format has no field for what these return, so send `"req_format": "native"` and read `analyzeResult.languages` or `analyzeResult.documents[0].fields` from Azure's raw body. LiteLLM's reported cost counts only the model's per-page price, so it leaves out what Azure bills on top for an add-on such as `queryFields`.

`queryFields` takes a list of field names or one comma-separated string. Azure answers 400 unless `features` also lists `queryFields`.

```bash showLineNumbers title="Query fields - cURL Request"
curl -X POST http://localhost:4000/v1/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "azure-layout",
    "document": {
      "type": "document_url",
      "document_url": "https://arxiv.org/pdf/2201.04234"
    },
    "req_format": "native",
    "extra_body": {
      "pages": [1],
      "features": ["queryFields"],
      "queryFields": ["Title", "Authors"]
    }
  }'
```

The response's `analyzeResult.documents[0].fields` holds `Title` and `Authors`.

In the SDK, `req_format="native"` still returns an `OCRResponse`, so read Azure's raw body with `response.get_provider_native_response()`.

```python showLineNumbers title="Languages - SDK"
import litellm

response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={
        "type": "document_url",
        "document_url": "https://arxiv.org/pdf/2201.04234"
    },
    req_format="native",
    extra_body={
        "pages": [1],
        "features": ["languages"],
    },
)

native = response.get_provider_native_response()
print(native["analyzeResult"]["languages"])
```

### Other options

`locale` takes one tag such as `en-US`. A list or a comma-separated string gets a 400 that names the field, such as `extra_body.locale`.

`stringIndexType` takes `textElements`, `unicodeCodePoint`, or `utf16CodeUnit` and sets the unit of the span offsets in the response. LiteLLM's default response format then carries that unit in a `stringIndexType` field, except for Azure's default `textElements`. LiteLLM needs `unicodeCodePoint` or `utf16CodeUnit` to split `prebuilt-layout` Markdown into pages in the default format, so `textElements` gets a 400 there. With `drop_params` set, LiteLLM drops it instead and asks for `unicodeCodePoint`.

```bash showLineNumbers title="Locale and offset unit - cURL Request"
curl -X POST http://localhost:4000/v1/ocr \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "azure-layout",
    "document": {
      "type": "document_url",
      "document_url": "https://arxiv.org/pdf/2201.04234"
    },
    "extra_body": {
      "pages": [1],
      "locale": "en-US",
      "stringIndexType": "utf16CodeUnit"
    }
  }'
```

The response carries `"stringIndexType": "utf16CodeUnit"`.

`output` asks Azure for extra files such as figure images. Azure serves those only under the analyze result id, which LiteLLM does not return, so `output` gets a 400 at either level.

### Invalid values and `drop_params`

LiteLLM checks the shape of each value before it calls Azure, such as a page range or a single locale tag, and a value that fails the check gets a 400. With `drop_params` set in the request, on the deployment's `litellm_params`, under `litellm_settings` in the proxy config, or as `litellm.drop_params = True` in the SDK, LiteLLM drops such an `extra_body` value instead and uses the top-level value for that option, or leaves the option out when there is none. A dropped `pages` with no top-level `pages` means Azure analyzes, and bills, every page of the document. It also drops an invalid top-level `outputContentFormat`, `locale`, `queryFields`, or `stringIndexType`, and `output` at either level. Before v1.117.0, an invalid top-level `pages` or `features` still gets a 400 with `drop_params` set, even when `extra_body` sets a valid value for it.

A value with the right shape that Azure itself rejects, such as an unknown feature name or locale, still gets Azure's own 400 with `drop_params` set.

## Async Support

```python showLineNumbers title="Async Usage"
import litellm
import asyncio

async def process_document():
    response = await litellm.aocr(
        model="azure_ai/doc-intelligence/prebuilt-layout",
        document={
            "type": "document_url",
            "document_url": "https://example.com/document.pdf"
        }
    )
    return response

# Run async function
response = asyncio.run(process_document())
```

## Cost Tracking

LiteLLM automatically tracks costs for Azure Document Intelligence OCR:

| Model | Cost per 1,000 Pages |
|-------|---------------------|
| prebuilt-read | $1.50 |
| prebuilt-layout | $10.00 |
| prebuilt-document | $10.00 |

```python showLineNumbers title="View Cost"
response = litellm.ocr(
    model="azure_ai/doc-intelligence/prebuilt-layout",
    document={"type": "document_url", "document_url": "https://..."}
)

# Access cost information
print(f"Cost: ${response._hidden_params.get('response_cost', 0)}")
```

## Additional Resources

- [Azure Document Intelligence Documentation](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/)
- [Pricing Details](https://azure.microsoft.com/en-us/pricing/details/ai-document-intelligence/)
- [Supported File Formats](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/concept-model-overview)
- [LiteLLM OCR Documentation](https://docs.litellm.ai/docs/ocr)

