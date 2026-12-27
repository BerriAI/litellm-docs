---
title: "PopNow API with LiteLLM: Python SDK and Gateway"
sidebar_label: "PopNow"
description: "Call Claude, GPT, Gemini, DeepSeek, and Kimi chat models through PopNow with LiteLLM Python SDK and Proxy, including streaming, Responses API, and USD cost tracking."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# PopNow

<SinceVersion v="1.116.0" />

## Overview

| Property | Details |
| --- | --- |
| Description | PopNow provides an OpenAI-compatible multi-model inference API billed per token in USD. |
| Provider Route on LiteLLM | `popnow/` |
| Link to Provider Doc | [PopNow Chat API Docs](https://popnow.ai/docs/chat) |
| Base URL | `https://api.popnow.ai/v1` |
| Supported Operations | [`/chat/completions`](#usage---litellm-python-sdk), [`/responses`](#responses-api) |

LiteLLM supports PopNow chat models through the `popnow/` provider prefix. PopNow model IDs keep their nested form, so `popnow/google/gemini-3.7-flash/chat` is sent upstream as `google/gemini-3.7-flash/chat`.

## Required Variables

```python showLineNumbers title="Environment Variables"
import os

os.environ["POPNOW_API_KEY"] = "sk-your-key"
```

Create an API key in the [PopNow API Console](https://popnow.ai/api/console/keys).

To override the default base URL (`https://api.popnow.ai/v1`):

```python showLineNumbers title="Optional Base URL Override"
import os

os.environ["POPNOW_API_BASE"] = "https://api.popnow.ai/v1"
```

## Available Models

LiteLLM bundles pricing, context windows, and reasoning effort metadata for these PopNow chat models. Any other chat model listed at [popnow.ai/docs/chat](https://popnow.ai/docs/chat) also works with the `popnow/` prefix.

| Model | Context Window | Reasoning Effort Levels |
| --- | --- | --- |
| `popnow/anthropic/claude-sonnet-5.5/chat` | 1,000,000 | `none`, `low`, `medium`, `high`, `xhigh`, `max` |
| `popnow/anthropic/claude-opus-5.5/chat` | 1,000,000 | `low`, `medium`, `high` |
| `popnow/openai/gpt-6.1-sol/chat` | 922,000 | `low`, `medium`, `high`, `xhigh`, `max` |
| `popnow/openai/gpt-6.1-terra/chat` | 922,000 | `none`, `low`, `medium`, `high`, `xhigh`, `max` |
| `popnow/google/gemini-3.7-flash/chat` | 1,048,576 | `minimal`, `low`, `medium`, `high` |
| `popnow/google/gemini-4-argon/chat` | 1,048,576 | `low`, `medium`, `high` |
| `popnow/deepseek/v4-pro/chat` | 1,048,576 | `none`, `low`, `high` |
| `popnow/deepseek/v4-flash/chat` | 1,048,576 | `none`, `low`, `high` |
| `popnow/deepseek/v4.1-flash/chat` | 1,048,576 | `none`, `low`, `high` |
| `popnow/moonshot/kimi-k3.1-pro/chat` | 1,048,576 | `low`, `high`, `max` |
| `popnow/moonshot/kimi-k3/chat` | 1,048,576 | `low`, `high`, `max` |

## Usage - LiteLLM Python SDK

### Non-streaming

```python showLineNumbers title="PopNow Non-streaming Completion"
import os
from litellm import completion

os.environ["POPNOW_API_KEY"] = "sk-your-key"

response = completion(
    model="popnow/google/gemini-3.7-flash/chat",
    messages=[{"role": "user", "content": "Hello, how are you?"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="PopNow Streaming Completion"
import os
from litellm import completion

os.environ["POPNOW_API_KEY"] = "sk-your-key"

response = completion(
    model="popnow/deepseek/v4.1-flash/chat",
    messages=[{"role": "user", "content": "Write a short haiku about clouds."}],
    stream=True,
)

for chunk in response:
    delta = chunk.choices[0].delta.content
    if delta:
        print(delta, end="", flush=True)
```

### Reasoning Effort

Pass `reasoning_effort` for reasoning-capable PopNow models:

```python showLineNumbers title="PopNow Reasoning Effort"
import os
from litellm import completion

os.environ["POPNOW_API_KEY"] = "sk-your-key"

response = completion(
    model="popnow/deepseek/v4-pro/chat",
    messages=[{"role": "user", "content": "Solve 17 * 29 step by step."}],
    reasoning_effort="high",
)

print(response.choices[0].message.content)
```

### Responses API

LiteLLM routes `litellm.responses()` directly to PopNow's native `/v1/responses` endpoint:

```python showLineNumbers title="PopNow Responses API"
import os
import litellm

os.environ["POPNOW_API_KEY"] = "sk-your-key"

response = litellm.responses(
    model="popnow/google/gemini-3.7-flash/chat",
    input="Name three primary colors.",
)

print(response.output[0].content[0].text)
```

## Usage - LiteLLM Proxy

<Tabs>
<TabItem value="config" label="config.yaml">

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: popnow-gemini-flash
    litellm_params:
      model: popnow/google/gemini-3.7-flash/chat
      api_key: os.environ/POPNOW_API_KEY

  - model_name: popnow-deepseek-flash
    litellm_params:
      model: popnow/deepseek/v4.1-flash/chat
      api_key: os.environ/POPNOW_API_KEY
      api_base: os.environ/POPNOW_API_BASE
```

</TabItem>
<TabItem value="run" label="Start Proxy and Call">

```bash showLineNumbers title="Start LiteLLM Proxy"
export POPNOW_API_KEY="sk-your-key"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
litellm --config config.yaml
```

```bash showLineNumbers title="Send Chat Request"
curl -X POST "http://0.0.0.0:4000/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "popnow-gemini-flash",
    "messages": [
      {"role": "user", "content": "Hello from LiteLLM Proxy"}
    ]
  }'
```

</TabItem>
</Tabs>

## Additional Resources

- [PopNow Chat API Documentation](https://popnow.ai/docs/chat)
- [PopNow API Keys Console](https://popnow.ai/api/console/keys)
- [PopNow Hosted MCP Documentation](https://popnow.ai/api/mcp)
