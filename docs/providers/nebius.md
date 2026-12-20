---
title: "Nebius Token Factory API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Nebius Token Factory"
description: "Call Kimi, GLM, DeepSeek, gpt-oss, Nemotron, and the other open models on Nebius Token Factory with the nebius/ prefix, set reasoning effort, embed text, and serve them through the AI Gateway."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Nebius Token Factory

LiteLLM supports [Nebius Token Factory](https://docs.tokenfactory.nebius.com/), the OpenAI-compatible inference API formerly called Nebius AI Studio. Prefix any Token Factory model ID with `nebius/`, for example `nebius/moonshotai/Kimi-K3`. The [model catalog](https://tokenfactory.nebius.com/) lists the models your key can call, and `GET https://api.tokenfactory.nebius.com/v1/models` returns the same list.

LiteLLM sends requests to `https://api.tokenfactory.nebius.com/v1`. Set `NEBIUS_API_BASE` or a deployment's `api_base` to use another endpoint. The legacy `https://api.studio.nebius.ai/v1` host still answers with the same API keys and model IDs. An `https` `api_base` on either host selects the Nebius provider for a model ID such as `moonshotai/Kimi-K3` without the `nebius/` prefix, but keep the prefix on IDs that start with another provider's name, such as `nebius/openai/gpt-oss-120b`.

## API key

```python
import os

os.environ["NEBIUS_API_KEY"] = "sk-your-key"
```

## Chat completions

```python
from litellm import completion

response = completion(
    model="nebius/moonshotai/Kimi-K3",
    messages=[{"role": "user", "content": "What character was Wall-e in love with?"}],
    max_tokens=1024,
)
print(response.choices[0].message.content)
```

Streaming, tool calling, `response_format` on models that support structured output, and image input on vision models work the same way as on OpenAI. Token Factory reports cached prompt tokens in `usage.prompt_tokens_details.cached_tokens`, and LiteLLM bills them at the model's cached input rate.

## Reasoning effort

Pass `reasoning_effort` to any reasoning model. Some models accept only part of the `minimal` to `max` range, for example `openai/gpt-oss-120b` accepts `low`, `medium`, and `high`. For those models LiteLLM rounds the requested level up to the nearest level the model accepts, or down to its strongest level, so `xhigh` reaches gpt-oss-120b as `high` instead of failing.

```python
response = completion(
    model="nebius/openai/gpt-oss-120b",
    messages=[{"role": "user", "content": "Is 221 a prime number?"}],
    reasoning_effort="xhigh",
    max_tokens=2048,
)
```

`reasoning_effort="none"` turns reasoning off on models that support it. On a model that cannot turn reasoning off, such as gpt-oss-120b, Nebius returns a 400 error, and LiteLLM drops the parameter instead when `drop_params` is set.

The Responses API (`reasoning={"effort": ...}`) and the Anthropic `/v1/messages` endpoint (`thinking`) reach Token Factory through LiteLLM's chat completions bridge and get the same rounding.

## Embeddings

```python
from litellm import embedding

response = embedding(
    model="nebius/Qwen/Qwen3-Embedding-8B",
    input=["What character was Wall-e in love with?"],
)
print(response.data[0]["embedding"][:5])
```

## Listing models

`litellm.get_valid_models(custom_llm_provider="nebius")` returns the Nebius models in LiteLLM's model cost map, without models past their published deprecation date. Pass `check_provider_endpoint=True` to list the models your key can call right now from Token Factory's `/v1/models`.

## Usage with the LiteLLM AI Gateway

1. Add Token Factory models to `config.yaml`

  ```yaml
  model_list:
    - model_name: kimi-k3
      litellm_params:
        model: nebius/moonshotai/Kimi-K3
        api_key: os.environ/NEBIUS_API_KEY
    - model_name: "nebius/*"
      litellm_params:
        model: "nebius/*"
        api_key: os.environ/NEBIUS_API_KEY
  ```

2. Start the proxy

  ```bash
  export NEBIUS_API_KEY="sk-your-key"
  export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 16)"
  litellm --config /path/to/config.yaml
  ```

3. Send a request

  <Tabs>

  <TabItem value="openai" label="OpenAI Python SDK">

  ```python
  import os

  import openai

  client = openai.OpenAI(api_key=os.environ["LITELLM_MASTER_KEY"], base_url="http://0.0.0.0:4000")

  response = client.chat.completions.create(
      model="kimi-k3",
      messages=[{"role": "user", "content": "What character was Wall-e in love with?"}],
      max_tokens=1024,
  )
  print(response.choices[0].message.content)
  ```

  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl http://0.0.0.0:4000/v1/chat/completions \
    -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
    -H "Content-Type: application/json" \
    -d '{
      "model": "nebius/openai/gpt-oss-120b",
      "messages": [{"role": "user", "content": "What character was Wall-e in love with?"}],
      "reasoning_effort": "high",
      "max_tokens": 1024
    }'
  ```

  </TabItem>

  </Tabs>

The `nebius/*` wildcard lets clients call any Token Factory model by its full `nebius/...` name, and `GET /v1/models` lists them.

## Supported parameters

Chat completions accept the same parameters as LiteLLM's OpenAI provider, such as `temperature`, `top_p`, `max_tokens`, `stop`, `seed`, `tools`, `tool_choice`, `response_format`, and `stream_options`. LiteLLM sends `max_completion_tokens` as `max_tokens`, and forwards `reasoning_effort` only to models whose catalog entry supports reasoning, or to models missing from the catalog.
