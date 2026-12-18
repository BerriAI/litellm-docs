---
description: CocoIndex is an open-source incremental data transformation framework for AI that embeds text and transcribes audio through LiteLLM.
---

# CocoIndex

{/* keep-version-note */}

[CocoIndex](https://github.com/cocoindex-io/cocoindex) is an open-source (Apache-2.0) incremental data transformation framework for AI. You declare in Python how sources map to targets such as vector indexes, databases and knowledge graphs, and a Rust engine keeps the targets in sync, reprocessing only the data and code that changed.

CocoIndex's `cocoindex.ops.litellm` module wraps LiteLLM. `LiteLLMEmbedder` embeds text with any embedding model LiteLLM supports and passes the vector schema to CocoIndex's vector targets, and `LiteLLMTranscriber` transcribes audio. Several CocoIndex examples also call LiteLLM for LLM extraction, so a different provider is a change to the model string.

```shell
pip install "cocoindex[litellm]"
```

```python
from cocoindex.ops.litellm import LiteLLMEmbedder

embedder = LiteLLMEmbedder("text-embedding-3-small")
local_embedder = LiteLLMEmbedder("ollama/nomic-embed-text", api_base="http://localhost:11434")
```

- [GitHub](https://github.com/cocoindex-io/cocoindex)
- [Docs](https://cocoindex.io/docs)
- [LiteLLM in CocoIndex](https://cocoindex.io/docs/ops/litellm/)
- [Examples](https://github.com/cocoindex-io/cocoindex/tree/main/examples)
