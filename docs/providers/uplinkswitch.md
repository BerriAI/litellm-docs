---
title: "UplinkSwitch API with LiteLLM: Python SDK and Gateway"
sidebar_label: "UplinkSwitch"
description: Call UplinkSwitch's OpenAI-compatible API gateway through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# UplinkSwitch

<SinceVersion v="1.114.0" />

[UplinkSwitch](https://uplinkswitch.ai) is an OpenAI-compatible API gateway with 500+ chat models, including open-weight, abliterated and uncensored builds, billed from prepaid credits. Use the `uplinkswitch/` prefix with a model ID from UplinkSwitch's model list.

Provider support was added in [PR #56801](https://github.com/BerriAI/litellm/pull/56801). Use a release or build that includes it.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `uplinkswitch/` |
| API key environment variable | `UPLINKSWITCH_API_KEY` |
| Default API base | `https://api.uplinkswitch.com/v1` |
| Optional API base override | `UPLINKSWITCH_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, `/responses` |
| Provider documentation | [UplinkSwitch LiteLLM guide](https://uplinkswitch.ai/guides/litellm) |

## Setup

Create an API key in the [UplinkSwitch console](https://uplinkswitch.ai) and export it before you start the SDK or proxy:

```bash
export UPLINKSWITCH_API_KEY="your-uplinkswitch-api-key"
```

UplinkSwitch model IDs have no vendor prefix, so a LiteLLM model name has one slash, for example `uplinkswitch/glm-5.3`. LiteLLM removes the `uplinkswitch/` prefix and sends `glm-5.3` to UplinkSwitch. `GET https://api.uplinkswitch.com/v1/models` lists the IDs your key can use.

LiteLLM has no prices for UplinkSwitch models yet, so spend tracking shows $0 for these requests. Add your own prices with `input_cost_per_token` and `output_cost_per_token` under `model_info` if you need spend tracking.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="uplinkswitch/glm-5.3",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
)

print(response.choices[0].message.content)
```

For streaming, pass `stream=True` and iterate over the response chunks:

```python
from litellm import completion

response = completion(
    model="uplinkswitch/glm-5.3",
    messages=[{"role": "user", "content": "Say hello in five words"}],
    max_tokens=2000,
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

Some models reason before they answer, and reasoning tokens count toward `max_tokens`, so leave room for both. LiteLLM sends `reasoning_effort` to UplinkSwitch as you set it.

### Tool calls

```python
from litellm import completion

tools = [{
    "type": "function",
    "function": {
        "name": "get_weather",
        "parameters": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    },
}]

response = completion(
    model="uplinkswitch/glm-5.3",
    messages=[{"role": "user", "content": "What is the weather in Paris? Use the tool."}],
    tools=tools,
    max_tokens=2000,
)

print(response.choices[0].message.tool_calls)
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: glm-5.3
    litellm_params:
      model: uplinkswitch/glm-5.3
      api_key: os.environ/UPLINKSWITCH_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Start the proxy with `UPLINKSWITCH_API_KEY` and `LITELLM_MASTER_KEY` exported in its environment:

```bash
litellm --config config.yaml
```

Set `LITELLM_API_KEY` to the master key or a virtual key from the proxy, then send a request using the configured model alias. This is your LiteLLM key, not your UplinkSwitch API key.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "glm-5.3",
    "messages": [{"role": "user", "content": "Say hello in five words"}],
    "max_tokens": 2000
  }'
```

[Responses API](/docs/response_api) requests go to UplinkSwitch's own `/responses` endpoint. [Anthropic Messages](/docs/anthropic_unified) requests go through LiteLLM's translation layer to UplinkSwitch's chat completions endpoint.
