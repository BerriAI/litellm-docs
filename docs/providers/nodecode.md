---
title: "Nodecode API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Nodecode"
description: "Call Nodecode's Cyber v1 and Decide v1 from the LiteLLM Python SDK or AI Gateway, with streaming, tool calling, image input, reasoning effort, native Messages and Responses, and cost tracking."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Nodecode

[Nodecode](https://nodecode.ai) serves two models through an OpenAI-compatible API. Cyber v1 is an abliterated build of the open-weights DeepSeek V4.1 Flash 1017 model for security work, and Decide v1 is a classifier that picks between options. The same API also answers the OpenAI Responses and Anthropic Messages formats itself, and it keeps no prompts or outputs (zero data retention).

Nodecode support comes from [PR #55802](https://github.com/BerriAI/litellm/pull/55802).

## Overview

| Property | Details |
|-------|-------|
| Description | Cyber v1 for security research and offensive security work, and Decide v1 for classification |
| Provider Route on LiteLLM | `nodecode/` |
| Link to Provider Doc | [Nodecode API quickstart](https://nodecode.ai/docs/cyber) |
| Default Base URL | `https://api.nodecode.ai/v1` |
| Supported Operations | `/chat/completions`, `/responses` and `/messages`, all served natively by Nodecode |

Nodecode is its own provider on LiteLLM rather than a generic OpenAI-compatible route, so its spend is priced from the `nodecode/` cost map entries and reported under provider `nodecode`.

## API Key

Create a key at [nodecode.ai/account/keys](https://nodecode.ai/account/keys). It starts with `sk-nc-` and is shown once.

```python showLineNumbers title="Environment Variables"
import os

os.environ["NODECODE_API_KEY"] = "your-api-key"
os.environ["NODECODE_API_BASE"] = "https://api.nodecode.ai/v1"  # optional override
```

## Models

| Model | Context | Max output | Input types | Use |
|-------|---------|------------|-------------|-----|
| `nodecode/nodecode-cyber-v1` | 1,048,576 | 131,072 | Text and images | Chat, tools, reasoning |
| `nodecode/nodecode-decide-v1` | 32,768 | 8,192 | Text | Classification |

LiteLLM's cost map carries both models at the prices on [Nodecode's pricing page](https://nodecode.ai/docs/pricing), so spend tracking needs no setup.

Cyber v1 supports `tools`, `tool_choice` and a `json_schema` `response_format`. It reads text and images and writes text. It reasons by default, and `reasoning_effort` takes `none`, `minimal`, `low`, `medium`, `high`, `xhigh` or `max`.

Decide v1 takes a JSON question in the user message and answers with a probability for each option. It supports no tools, reasoning or response schema. See [Decide v1](#decide-v1) for the request shape.

Nodecode's Image v1 is not available through LiteLLM. It bills per image, and the `nodecode/` route does not send image generation requests.

## Usage - LiteLLM Python SDK

### Chat Completions

```python showLineNumbers title="Nodecode Chat Completion"
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[{"role": "user", "content": "22/tcp and 8080/tcp are open. What next?"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="Nodecode Streaming Chat Completion"
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[{"role": "user", "content": "Explain SQL injection in two sentences"}],
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

### Tool Calling

```python showLineNumbers title="Nodecode Tool Calling"
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_open_ports",
            "description": "List the open TCP ports of a host in scope",
            "parameters": {
                "type": "object",
                "properties": {"host": {"type": "string", "description": "Host or IP"}},
                "required": ["host"],
            },
        },
    }
]

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[{"role": "user", "content": "Which ports are open on scanme.nmap.org?"}],
    tools=tools,
    tool_choice="auto",
)

print(response.choices[0].message.tool_calls)
```

### Image Input

Cyber v1 reads images. Send each image as a base64 data URL. Nodecode does not fetch remote image URLs and answers one with a 400 `remote_media_url` error.

```python showLineNumbers title="Nodecode Image Input"
import base64
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

with open("screenshot.png", "rb") as image_file:
    image_url = "data:image/png;base64," + base64.b64encode(image_file.read()).decode()

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[
        {
            "role": "user",
            "content": [
                {"type": "text", "text": "What does this screenshot show?"},
                {"type": "image_url", "image_url": {"url": image_url}},
            ],
        }
    ],
)

print(response.choices[0].message.content)
```

### Reasoning Effort

Cyber v1 thinks before it answers unless you tell it not to. `reasoning_effort` sets how much it thinks, and `none` or `minimal` turn thinking off, which makes short answers faster and cheaper. LiteLLM returns the thinking in `reasoning_content`, and reasoning tokens count toward `max_tokens`.

```python showLineNumbers title="Nodecode Reasoning Effort"
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[{"role": "user", "content": "How many prime numbers are there below 100?"}],
    reasoning_effort="high",
)

print(response.choices[0].message.reasoning_content)
print(response.choices[0].message.content)
```

### Structured Output

```python showLineNumbers title="Nodecode JSON Schema Output"
import os
from litellm import completion

os.environ["NODECODE_API_KEY"] = "your-api-key"

prompt = "Name the product CVE-2021-44228 affects and rate its severity from 1 to 10."

response = completion(
    model="nodecode/nodecode-cyber-v1",
    messages=[{"role": "user", "content": prompt}],
    response_format={
        "type": "json_schema",
        "json_schema": {
            "name": "cve_rating",
            "strict": True,
            "schema": {
                "type": "object",
                "properties": {
                    "product": {"type": "string"},
                    "severity": {"type": "integer"},
                },
                "required": ["product", "severity"],
                "additionalProperties": False,
            },
        },
    },
)

print(response.choices[0].message.content)
```

## Usage - LiteLLM AI Gateway

Add Nodecode to your Gateway configuration:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: nodecode-cyber-v1
    litellm_params:
      model: nodecode/nodecode-cyber-v1
      api_key: os.environ/NODECODE_API_KEY
```

Start the Gateway:

```bash showLineNumbers title="Start LiteLLM Gateway"
export NODECODE_API_KEY="your-api-key"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
printf 'Local proxy key: %s\n' "$LITELLM_MASTER_KEY"
litellm --config config.yaml --port 4000

# RUNNING on http://0.0.0.0:4000
```

In another terminal, set `LITELLM_API_KEY` to the key printed above, then call the Gateway:

<Tabs>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="Nodecode via Gateway - OpenAI SDK"
import os
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key=os.environ["LITELLM_API_KEY"],
)

response = client.chat.completions.create(
    model="nodecode-cyber-v1",
    messages=[{"role": "user", "content": "hello from litellm"}],
)

print(response.choices[0].message.content)
```

</TabItem>

<TabItem value="curl" label="cURL">

```bash showLineNumbers title="Nodecode via Gateway - cURL"
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "nodecode-cyber-v1",
    "messages": [{"role": "user", "content": "hello from litellm"}]
  }'
```

</TabItem>
</Tabs>

You can also add Nodecode from the Admin UI. Go to Models, then Add Model, pick Nodecode as the provider, enter `nodecode/nodecode-cyber-v1` as the model, and paste your key. The API Base field is optional and defaults to `https://api.nodecode.ai/v1`.

## Anthropic Messages and Responses

Nodecode serves `/v1/messages` and `/v1/responses` itself, so LiteLLM sends those requests to Nodecode's own endpoints instead of translating them into chat completions. That holds for `litellm.anthropic.messages.acreate()` and `litellm.responses()` in the SDK, and for the Gateway's `/v1/messages` and `/v1/responses` routes.

<Tabs>
<TabItem value="messages" label="Anthropic Messages">

```bash showLineNumbers title="Anthropic Messages through LiteLLM Gateway"
curl http://localhost:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "nodecode-cyber-v1",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "hello from litellm"}]
  }'
```

</TabItem>

<TabItem value="responses" label="Responses">

```bash showLineNumbers title="Responses through LiteLLM Gateway"
curl http://localhost:4000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "nodecode-cyber-v1",
    "input": "hello from litellm"
  }'
```

</TabItem>
</Tabs>

### Claude Code

Claude Code sends its requests to the Gateway's `/v1/messages` route, so it can run on Cyber v1. Point it at the Gateway with your LiteLLM key and pick the model by its `model_name`. The three `ANTHROPIC_DEFAULT_*_MODEL` lines send Claude Code's background and subagent calls to Cyber v1 too, since the Gateway has no Anthropic model names in this config.

```bash showLineNumbers title="Claude Code through LiteLLM Gateway"
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_API_KEY"
export ANTHROPIC_DEFAULT_HAIKU_MODEL="nodecode-cyber-v1"
export ANTHROPIC_DEFAULT_SONNET_MODEL="nodecode-cyber-v1"
export ANTHROPIC_DEFAULT_OPUS_MODEL="nodecode-cyber-v1"
claude --model nodecode-cyber-v1
```

LiteLLM forwards Claude Code's adaptive thinking and its effort level, `xhigh` and `max` included, to Nodecode as sent.

Claude Code warns at startup that it does not recognize `nodecode-cyber-v1` and assumes a 200k-token context window. The warning is expected, and requests still go to Cyber v1.

### Responses Keep No State

Nodecode keeps no responses, so LiteLLM sends `store: false` on every Responses call to Nodecode, even when the client sends `store: true`. A later `previous_response_id` has nothing to point at, and Nodecode answers it with a 400 that says to send the whole conversation as `input`. To continue a conversation, send every earlier turn in `input` each time:

```bash showLineNumbers title="Multi-turn Responses through LiteLLM Gateway"
curl http://localhost:4000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "nodecode-cyber-v1",
    "input": [
      {"role": "user", "content": "Name one tool that scans for open ports. One word."},
      {"role": "assistant", "content": "Nmap"},
      {"role": "user", "content": "Which flag of that tool detects service versions? Answer with the flag only."}
    ]
  }'
```

The reply's `message` output item answers `-sV`, since the model read the earlier turns from `input`.

## Decide v1

Decide v1 is a classifier. The user message is a JSON object with `state`, the situation to judge, and `questions`, where each question has `"type": "choice"` and `criteria` that maps each option to what it means. This is the smallest Gateway config for it:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: nodecode-decide-v1
    litellm_params:
      model: nodecode/nodecode-decide-v1
      api_key: os.environ/NODECODE_API_KEY
```

Start the Gateway with this config the same way as above, then send a question:

```bash showLineNumbers title="Decide v1 through LiteLLM Gateway"
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "nodecode-decide-v1",
    "messages": [{"role": "user", "content": "{\"state\": \"A team must pick a release day for a risky deploy\", \"questions\": {\"q1\": {\"type\": \"choice\", \"criteria\": {\"Tuesday\": \"ship early in the week\", \"Friday\": \"ship right before the weekend\"}}}}"}]
  }'
```

The reply's `choices[0].message.content` is a JSON string with a probability for each option, the option Decide v1 picked, and its confidence. Decoded, it reads:

```json
{
  "answers": {
    "q1": {
      "type": "choice",
      "probabilities": {"Tuesday": 0.8493496522501215, "Friday": 0.15065034774987854},
      "choice": "Tuesday",
      "confidence": 0.698699304500243
    }
  },
  "usage": {"input_tokens": 101, "output_tokens": 0, "sequences": 1}
}
```

The reply's `usage` shows `"completion_tokens": 0`, so the call bills only its input tokens.

## Cost Tracking

The `nodecode/` models are registered in LiteLLM's model cost map, so per-request spend is computed automatically, returned in the `x-litellm-response-cost` response header, and recorded in spend logs under provider `nodecode`. When Nodecode reports cached prompt tokens in `prompt_tokens_details.cached_tokens`, LiteLLM bills those at the cached input price and the rest of the prompt at the input price.

```python showLineNumbers title="Read the response cost"
print(f"Request cost: ${response._hidden_params['response_cost']}")
```

Nodecode's weekend half price is billed automatically. From Friday 00:00 to Monday 00:00 Amsterdam time, LiteLLM bills both models at Nodecode's weekend price, half the weekday price. A call is priced at the time it started, the way Nodecode bills it, so a call that starts on Thursday at 23:59 Amsterdam time and ends after midnight bills at the weekday price.

On weekdays, cached input on a Cyber v1 request with more than 262,144 input tokens bills at Nodecode's higher long-prompt cached price. On weekends, LiteLLM bills that cached input at the weekend cached price without the long-prompt increase, so tracked spend for those requests comes out lower than your Nodecode bill.

## Custom Endpoints

Set `NODECODE_API_BASE` or pass `api_base` to point the `nodecode/` route at a different Nodecode endpoint. The route keeps the provider identity and pricing either way.

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: nodecode-cyber-v1
    litellm_params:
      model: nodecode/nodecode-cyber-v1
      api_base: https://your-nodecode-endpoint/v1
      api_key: os.environ/NODECODE_API_KEY
```
