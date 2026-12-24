---
title: "CoreWeave Serverless Inference with the wandb prefix"
sidebar_label: "CoreWeave (wandb)"
description: "Use an existing WANDB_API_KEY with CoreWeave Serverless Inference. List available models and send chat requests with the wandb prefix."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# CoreWeave Serverless Inference with the `wandb/` prefix

Keep your existing `wandb/` model IDs and `WANDB_API_KEY`. For a new [CoreWeave Serverless Inference integration](./coreweave.md), use `coreweave/` and `FORGE_API_KEY`.

## API key

Set `WANDB_API_KEY` in the environment where LiteLLM runs. The default API base is `https://api.inference.wandb.ai/v1`.

## List available models

<SinceVersion v="1.116.0" />

Use the following call to query CoreWeave for [available models](https://docs.coreweave.com/products/inference/serverless/models). LiteLLM caches the result and includes the `wandb/` prefix in each ID.

```python
from litellm import get_valid_models

models = get_valid_models(custom_llm_provider="wandb", check_provider_endpoint=True)
print(*models, sep="\n")
```

## Text generation

```python
from litellm import completion

response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    messages=[
        {
            "role": "user",
            "content": "Name a planet in our solar system.",
        }
    ],
)
print(response)
```

## Streaming

```python
from litellm import completion

response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    messages=[
        {
            "role": "user",
            "content": "Name a planet in our solar system.",
        }
    ],
    stream=True,
)

for chunk in response:
    print(chunk)
```

## LiteLLM Proxy

For [live model discovery](./coreweave.md#discover-models-through-the-proxy), use `wandb/*` in both model fields and `os.environ/WANDB_API_KEY` for the key. To make a single model available, configure an alias.

1. Save the proxy configuration.

  ```yaml
  model_list:
    - model_name: my-model
      litellm_params:
        model: wandb/Qwen/Qwen4-35B-A3B
        api_key: os.environ/WANDB_API_KEY
  ```
2. Start the proxy.
  ```bash
  litellm --config config.yaml --host 127.0.0.1
  ```

3. Set `LITELLM_API_KEY` to your proxy key and send a request.

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import os
  import openai
  client = openai.OpenAI(
      api_key=os.environ["LITELLM_API_KEY"],
      base_url="http://127.0.0.1:4000/v1"
  )

  response = client.chat.completions.create(
      model="my-model",
      messages = [
          {
              "role": "user",
              "content": "Name a planet in our solar system."
          }
      ],
  )

  print(response)
  ```
  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://127.0.0.1:4000/v1/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "my-model",
      "messages": [
          {
          "role": "user",
          "content": "Name a planet in our solar system."
          }
      ]
  }'
  ```
  </TabItem>

  </Tabs>

## Supported Parameters

Parameter support depends on the CoreWeave model you select.

### Chat Completion Parameters

| Parameter | Type | Description |
| --------- | ---- | ----------- |
| frequency_penalty | number | Penalizes new tokens based on their frequency in the text |
| function_call | string/object | Controls how the model calls functions |
| functions | array | List of functions for which the model may generate JSON inputs |
| logit_bias | map | Modifies the likelihood of specified tokens |
| max_tokens | integer | Maximum number of tokens to generate |
| n | integer | Number of completions to generate |
| presence_penalty | number | Penalizes tokens based on if they appear in the text so far |
| response_format | object | Format of the response, e.g., `{"type": "json"}` |
| seed | integer | Sampling seed for deterministic results |
| stop | string/array | Sequences where the API will stop generating tokens |
| stream | boolean | Whether to stream the response |
| temperature | number | Controls randomness (0-2) |
| top_p | number | Controls nucleus sampling |


## Error Handling

CoreWeave returns the following errors through LiteLLM.

| Error Code | Message | Cause | Solution |
| ---------- | ------- | ----- | -------- |
| 401 | Authentication failed | Your authentication credentials are incorrect or your W&B project entity and/or name are incorrect. | Ensure you're using the correct API key and that your W&B project name and entity are correct. |
| 403 | Country, region, or territory not supported | Accessing the API from an unsupported location. | Please see [Geographic restrictions](https://docs.wandb.ai/guides/inference/usage-limits/#geographic-restrictions) |
| 429 | Concurrency limit reached for requests | Too many concurrent requests. | Reduce the number of concurrent requests or increase your limits. For more information, see [Usage information and limits](https://docs.wandb.ai/guides/inference/usage-limits/). |
| 429 | You exceeded your current quota, please check your plan and billing details | Out of credits or reached monthly spending cap. | Get more credits or increase your limits. For more information, see [Usage information and limits](https://docs.wandb.ai/guides/inference/usage-limits/). |
| 429 | Personal account unsupported | Switch to a non-personal account.  | Follow [the instructions below](#error-429-personal-entities-unsupported) for a work around. |
| 500 | The server had an error while processing your request | Internal server error. | Retry after a brief wait and contact support if it persists. |
| 503 | The engine is currently overloaded, please try again later | Server is experiencing high traffic. | Retry your request after a short delay. |


### Error 429: Personal entities unsupported

If your W&B key belongs to a personal account, select a team project for inference.

Set the `openai-project` header to your team and project.

```python
response = completion(
    model="wandb/Qwen/Qwen4-35B-A3B",
    extra_headers={"openai-project": "team_name/project_name"},
    # ...
)
```

For more information, see [Personal entities unsupported](https://docs.wandb.ai/guides/inference/usage-limits/#personal-entities-unsupported).

You can find more ways of using custom headers with LiteLLM here - https://docs.litellm.ai/docs/proxy/request_headers.
