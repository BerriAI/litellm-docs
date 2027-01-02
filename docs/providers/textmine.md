---
title: "TextMine Document AI embeddings and reranking with LiteLLM"
sidebar_label: "TextMine Document AI"
description: "Embed contract clauses, rerank them for a renewal question and recover the original source text with the LiteLLM Python SDK or Proxy."
---

# TextMine Document AI

{/* keep-version-note */}

Use [TextMine Document AI](https://documents.textmine.com/guide) to find the clause that answers a question. Embeddings give you one vector per passage for a similarity search. Reranking scores candidate passages against the question and returns their original indices. You can send the best matches to a model of your choice.

## Choose a region and key

[Get a regional Document AI key](https://documents.textmine.com/credits) with prepaid credits or use a key from an eligible Microsoft Marketplace subscription. Store it in `TEXTMINE_DOCUMENT_KEY`. The standalone API has separate credentials from the TextMine workspace.

| Key region | API base |
| --- | --- |
| Sweden Central | `https://eu.documents.textmine.com/v1` |
| East US | `https://us.documents.textmine.com/v1` |

Use the region that issued your key. The examples below make paid requests. To check access first, use the [regional starter kit](https://huggingface.co/spaces/TextMine/document-ai/blob/main/README.md#use-textmine-document-ai-with-litellm) to call `GET /v1/models` without running inference.

## Find the renewal clause with the Python SDK

This example uses the released [Infinity adapter](./infinity.md) to call TextMine directly. The adapter needs both the regional API base and the key. For East US, set `region` to `"us"`.

```python
import os

import litellm

region = "eu"
key = os.environ["TEXTMINE_DOCUMENT_KEY"]
if region not in {"eu", "us"} or not key.startswith(f"tdai_{region}_"):
    raise ValueError("Choose the region that issued your Document AI key")

settings = {
    "api_base": f"https://{region}.documents.textmine.com/v1",
    "api_key": key,
    "num_retries": 0,
    "timeout": 60,
}
passages = [
    "Payment is due within 30 days of receipt of each invoice.",
    "The next renewal date is 15 March 2028. The service then renews annually.",
    "Either party can terminate this agreement by giving 60 days of written notice.",
]

vectors = litellm.embedding(
    model="infinity/textmine/document-embed-v1",
    input=passages,
    encoding_format="float",
    **settings,
)
print(len(vectors.data), len(vectors.data[0]["embedding"]))

ranked = litellm.rerank(
    model="infinity/textmine/document-rerank-v1",
    query="When does the agreement renew?",
    documents=passages,
    top_n=2,
    return_documents=False,
    **settings,
)
print(passages[ranked.results[0]["index"]])
```

The first call returns three 768-dimensional vectors. The second ranks all three original passages. It returns index `1` first, which points to the renewal date of 15 March 2028. TextMine requires `return_documents=False`, so the response omits the text. Keep the original passages in order so you can recover the source.

For a larger collection, store the vectors in your index and rerank only the candidates from your similarity search. If you already have candidates, skip the embedding call.

## Run the same models through the Proxy

For released versions, use the starter kit's [Sweden configuration](https://huggingface.co/spaces/TextMine/document-ai/blob/main/proxy-eu.yaml) or [US configuration](https://huggingface.co/spaces/TextMine/document-ai/blob/main/proxy-us.yaml). Set `TEXTMINE_EU_KEY` or `TEXTMINE_US_KEY` for the selected file and a separate `LITELLM_MASTER_KEY` for the proxy. Each file includes the rates for LiteLLM cost tracking.

:::note Native provider availability
The configuration below requires a build that includes [the native TextMine adapter](https://github.com/BerriAI/litellm/pull/62842). Check the linked pull request and your installed version before using it. The native adapter reads the region from the key.
:::

```yaml title="config.yaml"
model_list:
  - model_name: textmine/document-embed-v1
    litellm_params:
      model: textmine/document-embed-v1
      api_key: os.environ/TEXTMINE_DOCUMENT_KEY
    model_info:
      mode: embedding
  - model_name: textmine/document-rerank-v1
    litellm_params:
      model: textmine/document-rerank-v1
      api_key: os.environ/TEXTMINE_DOCUMENT_KEY
      return_documents: false
    model_info:
      mode: rerank

router_settings:
  num_retries: 0

litellm_settings:
  turn_off_message_logging: true
  telemetry: false

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start a local proxy with `litellm --config config.yaml --host 127.0.0.1`. Send the proxy key to LiteLLM. Use `textmine/document-embed-v1` on `/v1/embeddings` and `textmine/document-rerank-v1` on `/v1/rerank`.

## Request limits

Both operations accept up to 32 passages and 4,096 tokens per request. For embeddings, each passage can contain up to 384 tokens including special tokens. For reranking, limit the query to 128 tokens and keep `top_n` at or below the number of passages.

## Estimate cost

[TextMine charges](https://documents.textmine.com/pricing) $0.20 per million embedding input tokens and $0.20 per 1,000 successful rerank searches. The example uses 51 embedding tokens and one search, for a total of $0.0002102 before tax. The rerank charge covers the whole request, regardless of how many matches you return.

See the [data policy](https://documents.textmine.com/privacy) for regional processing and retention details.
