---
title: "Cysuo with LiteLLM AI Gateway"
sidebar_label: "Cysuo"
description: "Call DeepSeek V4, GLM-5.3 and ERNIE 5.5 on Cysuo (Guangzhou) from the Python SDK or AI Gateway, across chat, Responses and Messages, with cost tracking."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Cysuo

<SinceVersion v="1.117.0" />

## Overview

| Property | Details |
|-------|-------|
| Description | Cysuo is a model marketplace in Guangzhou that serves DeepSeek, GLM and ERNIE text models over OpenAI and Anthropic compatible APIs. |
| Provider Route on LiteLLM | `cysuo/` |
| Link to Provider Doc | [Cysuo model market ↗](https://cysuo.com/model-market) |
| Base URL | `https://api.cysuo.com/v1` |
| Supported Operations | [`/chat/completions`](#usage---litellm-python-sdk), [`/responses`](#responses-api), [`/messages`](#usage---litellm-proxy-server) |

<br />
<br />

**We support ALL Cysuo text models, just set `cysuo/` as a prefix when sending requests**

## Available Models

Prices are Cysuo's CNY list prices converted to USD at the 2026-12-03 CFETS central parity of 6.7052 CNY per USD.

| Model | Context | Input $/1M | Cached input $/1M | Output $/1M |
|-------|---------|------------|-------------------|-------------|
| `cysuo/deepseek-v4-flash-0731` | 1M | 0.45 | 0.01 | 1.34 |
| `cysuo/deepseek-v4-pro-0813` | 1M | 1.34 | 0.04 | 4.03 |
| `cysuo/deepseek-v4.1-flash` | 1M | 0.30 | 0.01 | 1.19 |
| `cysuo/deepseek-v4.1-flash-1017` | 1M | 0.30 | 0.01 | 1.19 |
| `cysuo/ernie-5.5-flash-preview` | 1M | 0.15 | 0.01 | 0.60 |
| `cysuo/glm-5.1` | 200k | 0.89 | 0.09 | 3.58 |
| `cysuo/glm-5.2` | 1M | 1.19 | 0.30 | 4.18 |
| `cysuo/glm-5.3` | 1M | 1.19 | 0.30 | 4.18 |
| `cysuo/glm-5.3-flash` | 1M | 0.12 | 0.03 | 0.42 |

`cysuo/deepseek-v4.1-flash`, `cysuo/deepseek-v4.1-flash-1017` and `cysuo/glm-5.3-flash` also accept images.

## Required Variables

```python showLineNumbers title="Environment Variables"
os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key
os.environ["CYSUO_API_BASE"] = ""  # optional, defaults to https://api.cysuo.com/v1
```

Each Cysuo key routes to the supplier resources enabled for it on Cysuo, and a resource serves only the protocols its model page lists. Enable a resource that serves the OpenAI protocol for `/chat/completions` and `/responses`, and one that serves the Anthropic protocol for `/messages`.

## Usage - LiteLLM Python SDK

### Non-streaming

```python showLineNumbers title="Cysuo Non-streaming Completion"
import os
from litellm import completion

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = completion(
    model="cysuo/deepseek-v4.1-flash-1017",
    messages=[{"role": "user", "content": "Hello, how are you?"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="Cysuo Streaming Completion"
import os
from litellm import completion

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Write a short story about AI"}],
    stream=True,
)

for chunk in response:
    print(chunk)
```

### Responses API

Cysuo serves `/v1/responses` natively, so LiteLLM sends `litellm.responses` calls straight to it. Cysuo does not reliably keep past responses. Depending on the model, a request with `previous_response_id` can return a 400 or answer without the earlier turns, even when it goes straight to Cysuo. Send the whole conversation in `input` instead.

```python showLineNumbers title="Cysuo Responses API"
import os
import litellm

os.environ["CYSUO_API_KEY"] = ""  # your Cysuo key

response = litellm.responses(
    model="cysuo/glm-5.3",
    input="Say hello",
)

print(response.output_text)
```

## Usage - LiteLLM Proxy Server

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: deepseek-flash
    litellm_params:
      model: cysuo/deepseek-v4.1-flash-1017
      api_key: os.environ/CYSUO_API_KEY
  - model_name: glm
    litellm_params:
      model: cysuo/glm-5.3
      api_key: os.environ/CYSUO_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy:

```bash showLineNumbers title="Start LiteLLM Proxy"
export CYSUO_API_KEY="your-api-key"
export LITELLM_MASTER_KEY="sk-local-cysuo"
litellm --config config.yaml --port 4000

# RUNNING on http://0.0.0.0:4000
```

A deployment configured this way serves `/v1/chat/completions`, `/v1/responses`, and `/v1/messages` on the proxy. Each request goes to the matching Cysuo endpoint as is, with no translation between API shapes, so Claude Code can use a Cysuo model through `/v1/messages`.

<Tabs>
<TabItem value="chat" label="Chat Completions">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-flash",
    "messages": [{"role": "user", "content": "Hello, how are you?"}]
  }'
```

</TabItem>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="Cysuo via Proxy - OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="sk-local-cysuo",
)

response = client.chat.completions.create(
    model="deepseek-flash",
    messages=[{"role": "user", "content": "hello from litellm"}],
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="responses" label="Responses">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/responses \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm",
    "input": "Hello, how are you?"
  }'
```

</TabItem>
<TabItem value="messages" label="Messages">

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/messages \
  -H "x-api-key: $LITELLM_MASTER_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm",
    "max_tokens": 256,
    "messages": [{"role": "user", "content": "Hello, how are you?"}]
  }'
```

</TabItem>
</Tabs>

You can also add Cysuo from the Admin UI. Go to Models, then Add Model, pick Cysuo as the provider, choose one of the `cysuo/` models or the wildcard, and paste your key.

## Cost Tracking

LiteLLM's model cost map has prices for the 9 models above, so spend is tracked without extra config. Cached prompt tokens are billed at each model's cached-input rate. The cost is returned in the `x-litellm-response-cost` response header and recorded in spend logs.

Each supplier resource on Cysuo bills at or below the list price, and most bill well below it. For example, the resources serving `cysuo/deepseek-v4.1-flash-1017` charge 0.56 to 0.8 CNY per million input tokens against its 2 CNY list price. So LiteLLM's spend can read 2.5 to 3.6 times your Cysuo bill, and a key budget blocks the key that much sooner. To match the resource your key uses, set its price on the deployment, converted to USD per token:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: glm
    litellm_params:
      model: cysuo/glm-5.1
      api_key: os.environ/CYSUO_API_KEY
      input_cost_per_token: 0.000000385
      output_cost_per_token: 0.00000154
```

## Custom API Base

**Option 1: Environment variable**

```python showLineNumbers title="Custom API Base via env var"
import os
from litellm import completion

os.environ["CYSUO_API_BASE"] = "https://custom.cysuo.example/v1"
os.environ["CYSUO_API_KEY"] = ""  # your API key

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Hello!"}],
)
```

**Option 2: Pass directly**

```python showLineNumbers title="Custom API Base via parameter"
from litellm import completion

response = completion(
    model="cysuo/glm-5.3",
    messages=[{"role": "user", "content": "Hello!"}],
    api_base="https://custom.cysuo.example/v1",
    api_key="your-api-key",
)
```
