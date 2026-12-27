---
title: CoreWeave Serverless Inference with LiteLLM
sidebar_label: CoreWeave
description: Send chat completions to CoreWeave Serverless Inference with a Forge API key and the LiteLLM Python SDK or proxy.
---

# CoreWeave Serverless Inference

<SinceVersion v="1.116.0" />

Create an API key in [CoreWeave Forge settings](https://forge.coreweave.com/settings) and set the `FORGE_API_KEY` environment variable. LiteLLM uses `https://api.inference.wandb.ai/v1` by default.

Add `coreweave/` to a [CoreWeave model ID](https://docs.coreweave.com/products/inference/serverless/models). For Qwen 4, set `model="coreweave/Qwen/Qwen4-35B-A3B"`. LiteLLM sends `Qwen/Qwen4-35B-A3B` to CoreWeave.

## List available models

Set `check_provider_endpoint=True` to query [CoreWeave's models endpoint](https://docs.coreweave.com/products/inference/serverless/api-reference). LiteLLM caches the result. Without this option, LiteLLM uses its bundled catalog.

```python
from litellm import get_valid_models

models = get_valid_models(custom_llm_provider="coreweave", check_provider_endpoint=True)
print(*models, sep="\n")
```

Each ID includes the `coreweave/` prefix. Pass it directly to `completion`.

## Python SDK

```python
from litellm import completion

response = completion(
    model="coreweave/Qwen/Qwen4-35B-A3B",
    messages=[{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
)
print(response.choices[0].message.content)
```

The SDK uses an explicit `api_key` argument first, then `FORGE_API_KEY`, then `COREWEAVE_API_KEY`. If you use `WANDB_API_KEY`, see [CoreWeave with the `wandb/` prefix](./wandb_inference.md).

## LoRA adapters

For a [CoreWeave LoRA adapter](https://docs.coreweave.com/products/inference/serverless/lora), prefix the full artifact URI with `coreweave/`. For example, set `model="coreweave/wandb-artifact:///team/project/adapter:v0"` and replace `team/project/adapter:v0` with your artifact path and version. Keep all three slashes after `wandb-artifact:`.

If the adapter supports tool calls, pass `tools` and `tool_choice` as you would for the base model. LiteLLM forwards both even when the adapter is absent from its model list.

## LiteLLM Proxy

### Discover models through the proxy

To list the current catalog at `GET /v1/models`, use a [wildcard deployment](../proxy/model_discovery.md) and set `check_provider_endpoint` on that deployment. The wildcard also routes requests to new models. Use the individual aliases below if you only want to offer specific models.

```yaml
model_list:
  - model_name: coreweave/*
    litellm_params:
      model: coreweave/*
      api_key: os.environ/FORGE_API_KEY
      check_provider_endpoint: true
```

### Configure individual models

Save this as `config.yaml`. The proxy reads the Forge key from its environment. Clients can use `qwen4-35b-a3b` or `glm-5.3-flash` as the model name.

```yaml
model_list:
  - model_name: qwen4-35b-a3b
    litellm_params:
      model: coreweave/Qwen/Qwen4-35B-A3B
      api_key: os.environ/FORGE_API_KEY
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
    "model": "qwen4-35b-a3b",
    "messages": [{"role": "user", "content": "Explain a solar eclipse in one sentence."}],
    "stream": true
  }'
```

## Cost estimates

For listed models, LiteLLM estimates spend from uncached input, cached input, and output tokens. To check the rates, find the model ID without the `coreweave/` prefix under `coreweave.models` in the [CoreWeave catalog](https://trace.wandb.ai/inference/modelsdev/models). The `cost` fields `input`, `cache_read`, and `output` are in US dollars per million tokens.

For an unlisted adapter, [configure pricing on the proxy](../proxy/custom_pricing.md) to track its cost.
