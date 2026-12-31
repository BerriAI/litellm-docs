---
title: "CoralBricks API with LiteLLM AI Gateway"
sidebar_label: "CoralBricks"
description: "Run DeepSeek V4.1 Flash, Qwen4 35B A3B and GLM 5.4 on CoralBricks in Value, Standard and Fast tiers from the Python SDK or AI Gateway, on chat, Responses and Messages routes with cost tracking."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# CoralBricks

## Overview

| Property | Details |
|-------|-------|
| Description | CoralBricks serves open-weight models ([DeepSeek V4.1 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017), Qwen4 35B A3B and GLM 5.4) and abliterated variants of them, in price and speed tiers over an OpenAI-compatible API |
| Provider Route on LiteLLM | `coralbricks/` |
| Link to Provider Doc | [CoralBricks](https://www.coralbricks.ai) |
| Default Base URL | `https://inference.coralbricks.ai/v1` |
| Supported Operations | `/chat/completions`, `/responses`, `/messages` |

CoralBricks is its own provider on LiteLLM rather than a generic OpenAI-compatible route, so its spend is priced from the CoralBricks cost map entries and reported under `coralbricks` instead of being pooled with OpenAI traffic. `/responses` and `/messages` requests are forwarded to the matching CoralBricks endpoints as they arrive, with no translation through chat completions

## API Key

```python showLineNumbers title="Environment Variables"
import os

os.environ["CORALBRICKS_API_KEY"] = "your-api-key"
os.environ["CORALBRICKS_API_BASE"] = "https://inference.coralbricks.ai/v1"  # optional override
```

## Models

| Model | Tier | Input / 1M tokens | Cached input / 1M tokens | Output / 1M tokens |
|-------|------|-------------------|--------------------------|--------------------|
| `coralbricks/deepseek-v4.1-flash-value` | Value, the lowest-price tier | $0.005 | $0.00225 | $0.22 |
| `coralbricks/deepseek-v4.1-flash` | Standard, the default tier | $0.19 | $0.008 | $0.60 |
| `coralbricks/deepseek-v4.1-flash-fast` | Fast, the fastest tier | $0.325 | $0.0065 | $1.30 |
| `coralbricks/deepseek-v4.1-flash-abliterated-value` | Abliterated, Value tier | $0.0938 | $0.003 | $0.375 |
| `coralbricks/deepseek-v4.1-flash-abliterated` | Abliterated, Standard tier | $0.29 | $0.029 | $0.99 |
| `coralbricks/deepseek-v4.1-flash-abliterated-fast` | Abliterated, Fast tier | $0.60 | $0.06 | $1.99 |
| `coralbricks/qwen4-35b-a3b-value` | Value tier | $0.03 | $0.0015 | $0.18 |
| `coralbricks/qwen4-35b-a3b` | Standard tier | $0.054 | $0.0027 | $0.324 |
| `coralbricks/qwen4-35b-a3b-fast` | Fast tier | $0.105 | $0.005 | $0.63 |
| `coralbricks/qwen4-35b-a3b-abliterated-value` | Abliterated, Value tier | $0.03 | $0.00375 | $0.1125 |
| `coralbricks/qwen4-35b-a3b-abliterated` | Abliterated, Standard tier | $0.04 | $0.005 | $0.15 |
| `coralbricks/qwen4-35b-a3b-abliterated-fast` | Abliterated, Fast tier | $0.07 | $0.00875 | $0.2625 |
| `coralbricks/glm-5.4-value` | Value tier | $0.28 | $0.052 | $0.88 |
| `coralbricks/glm-5.4-abliterated-value` | Abliterated, Value tier | $0.40 | $0.074 | $1.26 |

Every model has a 1,048,576-token context window and supports streaming, tool calling, structured output, reasoning, and prompt caching. Abliterated models are variants with refusal behavior removed.

- **DeepSeek V4.1 Flash** (Value, Standard, Fast): up to 393,216 output tokens, text and image input.
- **DeepSeek V4.1 Flash Abliterated** (Value, Standard, Fast): up to 131,072 output tokens, text and image input.
- **Qwen4 35B A3B** and **Qwen4 35B A3B Abliterated** (Value, Standard, Fast): up to 131,072 output tokens, text, image and video input.
- **GLM 5.4** and **GLM 5.4 Abliterated** (Value): up to 131,072 output tokens, text and image input.

Pricing follows the [CoralBricks pricing page](https://www.coralbricks.ai/pricing). Cache writes carry no surcharge, so written tokens bill at the input rate, and cached reads bill at the cached input rate. If your contract prices differ, set `input_cost_per_token` / `output_cost_per_token` on the deployment and those override the cost map

CoralBricks still accepts the older `deepseek-v4.1-flash-fast-fp4` name as a deprecated alias of `deepseek-v4.1-flash-fast`, and LiteLLM prices it the same as the Fast tier. Use the names in the table in new deployments

## Usage - LiteLLM Python SDK

### Chat Completions

```python showLineNumbers title="CoralBricks Chat Completion"
import os
from litellm import completion

os.environ["CORALBRICKS_API_KEY"] = "your-api-key"

response = completion(
    model="coralbricks/deepseek-v4.1-flash-fast",
    messages=[{"role": "user", "content": "Write a python function that reverses a string"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="CoralBricks Streaming Chat Completion"
import os
from litellm import completion

os.environ["CORALBRICKS_API_KEY"] = "your-api-key"

response = completion(
    model="coralbricks/deepseek-v4.1-flash-fast",
    messages=[{"role": "user", "content": "Explain a binary search in two sentences"}],
    stream=True,
)

for chunk in response:
    print(chunk)
```

### Responses API

```python showLineNumbers title="CoralBricks Responses API"
import os
import litellm

os.environ["CORALBRICKS_API_KEY"] = "your-api-key"

response = litellm.responses(
    model="coralbricks/deepseek-v4.1-flash-fast",
    input="Explain a binary search in two sentences",
    max_output_tokens=256,
)

print(response.output_text)
```

## Usage - LiteLLM Proxy

Add CoralBricks to your LiteLLM Proxy configuration:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: coralbricks/deepseek-v4.1-flash
      api_key: os.environ/CORALBRICKS_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy:

```bash showLineNumbers title="Start LiteLLM Proxy"
export CORALBRICKS_API_KEY="your-api-key"
export LITELLM_MASTER_KEY="sk-local-coralbricks"
litellm --config config.yaml --port 4000

# RUNNING on http://0.0.0.0:4000
```

<Tabs>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="CoralBricks via Proxy - OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="sk-local-coralbricks",
)

response = client.chat.completions.create(
    model="deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "hello from litellm"}],
)

print(response.choices[0].message.content)
```

</TabItem>

<TabItem value="curl" label="cURL">

```bash showLineNumbers title="CoralBricks via Proxy - cURL"
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "hello from litellm"}]
  }'
```

</TabItem>
</Tabs>

You can also add CoralBricks from the Admin UI. Go to Models, then Add Model, pick CoralBricks as the provider, choose one of the `coralbricks/` models, and paste your key

## Responses API

The proxy forwards `/v1/responses` requests to the CoralBricks Responses endpoint:

```bash showLineNumbers title="Responses API through LiteLLM Proxy"
curl http://localhost:4000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "deepseek-v4.1-flash",
    "input": "hello from litellm",
    "max_output_tokens": 128
  }'
```

## Anthropic Messages Compatibility

The proxy forwards `/v1/messages` requests to the CoralBricks Messages endpoint, so Anthropic SDK clients work unchanged:

```bash showLineNumbers title="Anthropic Messages through LiteLLM Proxy"
curl http://localhost:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "x-api-key: $LITELLM_MASTER_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "deepseek-v4.1-flash",
    "max_tokens": 128,
    "messages": [{"role": "user", "content": "hello from litellm"}]
  }'
```

## Cost Tracking

The `coralbricks/` models are registered in LiteLLM's model cost map, so per-request spend is computed automatically on all three routes, returned in the `x-litellm-response-cost` response header, and recorded in spend logs under provider `coralbricks`. Cache writes and cached reads are tracked from the usage CoralBricks returns, so a repeated prompt is billed at the cached input rate for its cached prefix

## Custom Endpoints

Set `CORALBRICKS_API_BASE` or pass `api_base` explicitly to route through a different CoralBricks endpoint. The `coralbricks/` route keeps the provider identity and pricing either way

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: deepseek-v4.1-flash
    litellm_params:
      model: coralbricks/deepseek-v4.1-flash
      api_base: https://your-coralbricks-endpoint/v1
      api_key: os.environ/CORALBRICKS_API_KEY
```
