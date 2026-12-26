---
title: "Cherry API with LiteLLM"
sidebar_label: "Cherry API"
description: "Call Qwen 3.8 on Cherry API through LiteLLM's OpenAI-compatible route, with streaming, tool calling, and JSON Schema output, from the Python SDK or AI Gateway."
---

# Cherry API

{/* keep-version-note */}

https://api.cherry.ai/docs

| Property | Details |
|-------|-------|
| Description | Hosted OpenAI-compatible chat completions for Qwen 3.8. |
| Provider Route on LiteLLM | `openai/` |
| API Base | `https://api.cherry.ai/api/v1` |
| Provider Doc | [Cherry API ↗](https://api.cherry.ai/docs) |
| Supported OpenAI Endpoints | `/chat/completions` |

| Model | Context window | Input | Output |
|-------|-------|-------|-------|
| `openai/qwen3.8` | 262,144 tokens | $0.20 / 1M tokens | $2.50 / 1M tokens |

The context window covers the prompt and the output together. If you do not set `max_tokens`, the output limit is 4,096 tokens.

## API Key

Create a key in the [Cherry API console](https://api.cherry.ai/?view=keys).

```python
# env variable
os.environ['CHERRY_API_KEY']
```

## Sample Usage

```python
import os
from litellm import completion

response = completion(
    model="openai/qwen3.8",
    api_base="https://api.cherry.ai/api/v1",
    api_key=os.environ["CHERRY_API_KEY"],
    messages=[{"role": "user", "content": "Write a three-sentence noir opening."}],
    max_tokens=512,
    num_retries=0,  # Chat has no idempotency key; automatic retries can bill twice.
)
print(response.choices[0].message.content)
```

## Sample Usage - Streaming

Requests that do not stream time out after 55 seconds. Use `stream=True` for long prompts or long outputs.

```python
import os
from litellm import completion

response = completion(
    model="openai/qwen3.8",
    api_base="https://api.cherry.ai/api/v1",
    api_key=os.environ["CHERRY_API_KEY"],
    messages=[{"role": "user", "content": "Outline a design doc for a webhook worker."}],
    max_tokens=2048,
    stream=True,
    stream_options={"include_usage": True},
    num_retries=0,
)
for chunk in response:
    if chunk.choices and chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
```

## Sample Usage - Tool Calling

```python
import os
from litellm import completion

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "Get the current weather for a city",
            "parameters": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        },
    }
]

response = completion(
    model="openai/qwen3.8",
    api_base="https://api.cherry.ai/api/v1",
    api_key=os.environ["CHERRY_API_KEY"],
    messages=[{"role": "user", "content": "What is the weather in Boston?"}],
    tools=tools,
    tool_choice="auto",
    num_retries=0,
)
print(response.choices[0].message.tool_calls)
```

## Sample Usage - JSON Schema

```python
import json
import os
from litellm import completion

response = completion(
    model="openai/qwen3.8",
    api_base="https://api.cherry.ai/api/v1",
    api_key=os.environ["CHERRY_API_KEY"],
    messages=[{"role": "user", "content": "Suggest a title and mood for a short film."}],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "film",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "mood": {"type": "string"},
                },
                "required": ["title", "mood"],
                "additionalProperties": False,
            },
        },
    },
    num_retries=0,
)
print(json.loads(response.choices[0].message.content))
```

## Usage with LiteLLM Proxy Server

1. Add the model to `config.yaml`. The two cost fields let LiteLLM track spend for this model.

```yaml
model_list:
  - model_name: cherry-qwen3.8
    litellm_params:
      model: openai/qwen3.8
      api_base: https://api.cherry.ai/api/v1
      api_key: os.environ/CHERRY_API_KEY
      input_cost_per_token: 0.0000002
      output_cost_per_token: 0.0000025

router_settings:
  num_retries: 0
```

2. Start the proxy locally. Set a master key with `LITELLM_MASTER_KEY` or `general_settings.master_key`.

```bash
export CHERRY_API_KEY="your-key"
export LITELLM_MASTER_KEY="sk-local-replace-me"
litellm --config config.yaml --host 127.0.0.1 --port 4000
```

3. Send a request to the proxy (disable SDK retries so a dropped connection does not bill twice).

```python
import os
from openai import OpenAI

client = OpenAI(
    api_key=os.environ["LITELLM_MASTER_KEY"],
    base_url="http://127.0.0.1:4000/v1",
    max_retries=0,
)

response = client.chat.completions.create(
    model="cherry-qwen3.8",
    messages=[{"role": "user", "content": "Hello from LiteLLM"}],
)
print(response.choices[0].message.content)
```
