---
title: "GreenPT chat, embeddings and reranking with LiteLLM"
sidebar_label: "GreenPT"
description: "Configure GreenPT credentials and route chat, embedding and reranking requests through the LiteLLM Python SDK or AI Gateway."
---

# GreenPT

<SinceVersion v="1.116.0" />

Set `GREENPT_API_KEY` in the environment where the SDK or gateway runs. The `greenpt/` prefix routes requests to `https://api.greenpt.ai/v1` in the EU. Set `GREENPT_API_BASE` only if you need a [different inference endpoint](https://docs.greenpt.ai/regions).

## Chat

Both examples below use EU models. A Pro Max plan key or API credits can access `greenpt/deepseek-v4.1-flash-1214`. For `greenpt/glm-5.4`, use an API credit key. Check [the models available to your key](https://docs.greenpt.ai/models) before switching regions.

```python
from litellm import completion

reply = completion(
    model="greenpt/deepseek-v4.1-flash-1214",
    messages=[{"role": "user", "content": "What causes a lunar eclipse?"}],
)
print(reply.choices[0].message.content)
```

## Embeddings and reranking

Use the EU endpoint and an API credit key. The [embeddings endpoint](https://docs.greenpt.ai/embeddings) returns one vector per input. The [reranker](https://docs.greenpt.ai/reranker) returns the original document index and a relevance score.

```python
from litellm import embedding, rerank

documents = ["The Moon orbits Earth.", "Mars has two moons."]
vectors = embedding(model="greenpt/green-embedding", input=documents)
print(len(vectors.data[0]["embedding"]))

ranked = rerank(
    model="greenpt/green-rerank",
    query="What orbits Earth?",
    documents=documents,
    top_n=1,
)
print(ranked.results[0]["index"])
```

## AI Gateway

Add these entries to your proxy configuration. Clients pass the alias, such as `eu-glm`, as the request's `model`. The gateway reads the key from its environment.

```yaml
model_list:
  - model_name: eu-deepseek
    litellm_params:
      model: greenpt/deepseek-v4.1-flash-1214
      api_key: os.environ/GREENPT_API_KEY
  - model_name: eu-glm
    litellm_params:
      model: greenpt/glm-5.4
      api_key: os.environ/GREENPT_API_KEY
```
