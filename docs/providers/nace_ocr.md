---
title: "Nace document parsing (OCR) with LiteLLM"
sidebar_label: "Nace OCR"
description: "Parse PDFs, images and Office files into page markdown with Nace NDI through the LiteLLM Python SDK or the AI Gateway /ocr endpoint."
---

# Nace OCR

<SinceVersion v="1.113.0" />

## Overview

| Property | Details |
|-------|-------|
| Description | Nace NDI Parse turns PDFs, images and Office files into page markdown |
| Provider Route on LiteLLM | `nace/` |
| Supported Operations | `/ocr` |
| Link to Provider Doc | [Nace Parse ↗](https://console.nace.ai/docs/perception/parse) |

Nace NDI Parse runs each document as an asynchronous Nace job. LiteLLM splits the result into one entry in `pages` per page when Nace's page markers allow it, as described in [pages and page ranges](#pages-and-page-ranges).

## Models and pricing

| Model | Parse mode | Price per page |
|-------|------------|----------------|
| `nace/parse-low` | `low` | $0.0035 |
| `nace/parse-medium` | `medium` | $0.005 |
| `nace/parse-high` | `high` | $0.007 |

The model suffix sets Nace's parse mode. Any other `nace/parse-*` name gets a 400 before the request reaches Nace.

## Authentication

Set `NACE_API_KEY`, or pass `api_key` to `litellm.ocr()`. The API base defaults to `https://console.nace.ai`; set `NACE_API_BASE` or `NACE_BASE_URL` to use another deployment.

## Quick start

### LiteLLM SDK

```python showLineNumbers title="SDK Usage"
import os

import litellm

os.environ["NACE_API_KEY"] = "nace_sk_..."

response = litellm.ocr(
    model="nace/parse-low",
    document={
        "type": "document_url",
        "document_url": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
    },
)

for page in response.pages:
    print(page.index, page.markdown)
print(response.usage_info.pages_processed)
```

### LiteLLM Proxy

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: nace-parse-low
    litellm_params:
      model: nace/parse-low
      api_key: os.environ/NACE_API_KEY
    model_info:
      mode: ocr
```

Start the proxy with `litellm --config config.yaml`, then send a public document link as JSON:

```bash showLineNumbers title="cURL with a link"
curl http://localhost:4000/v1/ocr \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "nace-parse-low",
    "document": {
      "type": "document_url",
      "document_url": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
    }
  }'
```

Send a local file as multipart form data:

```bash showLineNumbers title="cURL with a file"
curl http://localhost:4000/v1/ocr \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F "model=nace-parse-low" \
  -F "file=@invoice.pdf"
```

## Documents

A public `https` link whose file name ends in an extension Nace reads, such as `.pdf`, `.docx`, `.xlsx` or `.png`, goes to Nace as a link. A link without one can name the file in `document_name`. LiteLLM uploads everything else, including data URIs and local files, then deletes the uploaded file when the call ends. Images use the `image_url` document type with an image URL or a `data:image/...` URI. Local files use the shared `file` document type covered on the [OCR page](../ocr#using-local-files).

## Options

| Option | Description |
|--------|-------------|
| `pages` | Zero-based page indices to parse. LiteLLM sends them to Nace as one-based `page_ranges`. |
| `page_ranges` | One-based inclusive ranges, such as `[{"start": 1, "end": 3}]`. Do not combine with `pages`. |
| `output` | Nace output settings such as `formats` and `table_format`. LiteLLM always requests markdown with page markers. |
| `password` | Password for a protected document. Pass it at the top level, since LiteLLM refuses it inside `extra_body`. Call parameters given to logging callbacks mask it, but the raw provider request that pre-call loggers receive still contains it. |
| `figures`, `diagrams`, `ocr`, `spreadsheet`, `chunking`, `quality`, `name`, `project_id` | Nace Parse options, passed through unchanged. |

The model name sets the parse mode and the document sets the source, so `parse_mode`, `parser`, `source` and `corpus_sources` inside `extra_body` get a 400, and the SDK ignores them at the top level. Pass `output` at the top level, not in `extra_body`. `include_image_base64` and `output.include_images` get a 400 when true, because Nace returns images only as links that need the Nace API key and are deleted with the job. Set `litellm.drop_params = True` in the SDK, or `drop_params: true` under `litellm_settings` in the proxy config, to drop them and parse the document without images.

## Pages and page ranges

`pages` takes zero-based indices. LiteLLM sorts and deduplicates them, merges consecutive pages, and sends one-based inclusive `page_ranges` to Nace. `page_ranges` takes those ranges directly, so `pages=[0, 1]` and `page_ranges=[{"start": 1, "end": 2}]` select the same pages.

When the result splits on Nace's `--- Page N ---` markers, returned pages keep the document's page numbers. On a three-page PDF, `pages=[0, 2]` returns pages at index 0 and 2, and `usage_info.pages_processed` is 2. When the markers do not split cleanly, the whole result comes back as one page at index 0, even with a page selection, and a result with no markdown and no blocks has an empty `pages` list.

## Cost tracking

LiteLLM bills `usage_info.pages_processed` at the model's per-page price, so a six-page `nace/parse-low` call costs $0.021. The proxy reports that amount in the `x-litellm-response-cost` header.

Send `x-req-format: native` on a proxy request to get the Nace job as the response body instead of the LiteLLM OCR shape. In the SDK, pass `req_format="native"` and read the job with `response.get_provider_native_response()`. Its `cost.total_usd` is the charge Nace recorded.

## Limits

A parse is an asynchronous Nace job. The create call waits for up to 60 seconds, or half the request timeout when that is shorter, then LiteLLM polls for up to 120 seconds (`AZURE_OPERATION_POLLING_TIMEOUT`, in seconds). A job that runs longer returns a timeout error, and LiteLLM deletes the job to cancel it. Nace does not bill a cancelled job.

LiteLLM deletes the job and any uploaded file when the call ends. This cleanup is best effort: when a DELETE fails, a running job keeps running and Nace bills it, an uploaded file stays in the workspace, and the job's file links keep working. After a successful delete, links in a native response to other job files, such as a converted PDF or a transcript, stop working.

A zero-retention Nace account keeps a result only when the job finishes inside the create call's wait. When a longer job succeeds without a stored result, LiteLLM returns a 400 that says to raise the timeout or parse fewer pages. A job still running at the polling deadline returns the timeout error instead.
