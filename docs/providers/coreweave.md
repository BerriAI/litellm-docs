---
title: CoreWeave Serverless Inference with LiteLLM
sidebar_label: CoreWeave
description: Send chat completions to CoreWeave Serverless Inference with a Forge API key and the LiteLLM Python SDK or proxy.
---

# CoreWeave Serverless Inference

<SinceVersion v="1.116.0" />

Create an API key in [CoreWeave Forge settings](https://forge.coreweave.com/settings) and set the `FORGE_API_KEY` environment variable. LiteLLM uses `https://api.inference.wandb.ai/v1` by default.

Add `coreweave/` to a [CoreWeave model ID](https://docs.coreweave.com/products/inference/serverless/models). For example, LiteLLM sends `coreweave/zai-org/GLM-5.3-Flash` to CoreWeave as `zai-org/GLM-5.3-Flash`.

## Python SDK

```python
from litellm import completion

response = completion(
    model="coreweave/zai-org/GLM-5.3-Flash",
    messages=[{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
)
print(response.choices[0].message.content)
```

The SDK uses an explicit `api_key` argument first, then `FORGE_API_KEY`, then `COREWEAVE_API_KEY`. If you use `WANDB_API_KEY`, see [Weights & Biases Inference](./wandb_inference.md) for the `wandb/` prefix.

## LiteLLM Proxy

Save this as `config.yaml`. The proxy reads the Forge key from its environment and exposes the model to clients as `glm-5.3-flash`.

```yaml
model_list:
  - model_name: glm-5.3-flash
    litellm_params:
      model: coreweave/zai-org/GLM-5.3-Flash
      api_key: os.environ/FORGE_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Set `LITELLM_MASTER_KEY` to a separate secret that starts with `sk-` and start the proxy.

```bash
litellm --config config.yaml --host 127.0.0.1
```

In a second terminal, set `LITELLM_API_KEY` to the same master key for this local test. Stream a response from the proxy using the model alias.

```bash
curl -N http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3-flash",
    "messages": [{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
    "stream": true
  }'
```
