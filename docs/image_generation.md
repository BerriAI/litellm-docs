
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Image Generations

## Overview

| Feature | Supported | Notes |
|---------|-----------|-------|
| Cost Tracking | ✅ | Works with all supported models |
| Logging | ✅ | Works across all integrations |
| End-user Tracking | ✅ | |
| Fallbacks | ✅ | Works between supported models |
| Loadbalancing | ✅ | Works between supported models |
| Guardrails | ✅ | Applies to input prompts (non-streaming only) |
| Supported Providers | OpenAI, Azure, Google AI Studio, Vertex AI, AWS Bedrock, Black Forest Labs, Recraft, Higgsfield, OpenRouter, Xinference, Nscale | |

## Quick Start

### LiteLLM Python SDK

```python showLineNumbers
from litellm import image_generation
import os 

# set api keys 
os.environ["OPENAI_API_KEY"] = ""

response = image_generation(prompt="A cute baby sea otter", model="gpt-image-2.6-flare")

print(f"response: {response}")
```

### LiteLLM Proxy

### Setup config.yaml 

```yaml showLineNumbers
model_list:
  - model_name: gpt-image-2.5-flare ### RECEIVED MODEL NAME ###
    litellm_params: # all params accepted by litellm.image_generation()
      model: azure/gpt-image-2.5-flare ### MODEL NAME sent to `litellm.image_generation()` ###
      api_base: https://my-endpoint-europe-berri-992.openai.azure.com/
      api_key: "os.environ/AZURE_API_KEY_EU" # does os.getenv("AZURE_API_KEY_EU")

```

### Start proxy 

```bash showLineNumbers
litellm --config /path/to/config.yaml 

# RUNNING on http://0.0.0.0:4000
```

### Test 

<Tabs>
<TabItem value="curl" label="Curl">

```bash
curl -X POST 'http://0.0.0.0:4000/v1/images/generations' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{
    "model": "gpt-image-2.5-flare",
    "prompt": "A cute baby sea otter",
    "n": 1,
    "size": "1024x1024"
}'
```

</TabItem>
<TabItem value="openai" label="OpenAI">

```python showLineNumbers
from openai import OpenAI
client = OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://0.0.0.0:4000"
)


image = client.images.generate(
    prompt="A cute baby sea otter",
    model="gpt-image-2.5-flare",
)

print(image)
```
</TabItem>
</Tabs>

## Input Params for `litellm.image_generation()`

:::info

Any non-openai params will be treated as provider specific params and will be sent in the request body as kwargs to the provider.

[**See Reserved Params**](https://github.com/BerriAI/litellm/blob/2f5f85cb52f36448d1f8bbfbd3b8af8167d0c4c8/litellm/main.py#L4082)
:::

### Required Fields

- `prompt`: *string* - A text description of the image(s) you want.  

### Optional LiteLLM Fields

    model: Optional[str] = None,
    n: Optional[int] = None,
    quality: Optional[str] = None,
    response_format: Optional[str] = None,
    size: Optional[str] = None,
    style: Optional[str] = None,
    user: Optional[str] = None,
    timeout=600,  # default to 10 minutes
    api_key: Optional[str] = None,
    api_base: Optional[str] = None,
    api_version: Optional[str] = None,
    litellm_logging_obj=None,
    custom_llm_provider=None,

- `model`: *string (optional)* The model to use for image generation. Defaults to openai/gpt-image-1

- `n`: *int (optional)* The number of images to generate. Must be between 1 and 10.

- `quality`: *string (optional)* The quality of the image that will be generated.
  *   `auto` (default) will automatically select the best quality for the model in question.
  *   `high`, `medium` and `low` are all supported for the OpenAI `gpt-image` models, and the 2.5 and 2.6 models also support `xhigh` and `max`.
  
- `response_format`: *string (optional)* The format in which the images are returned. Must be either url or b64_json. The `gpt-image` models from OpenAI will always return `b64_json` and will reject this parameter, so you can omit it for those models or set `drop_params=True`.

- `size`: *string (optional)* The size of the images generated. For the OpenAI `gpt-image` models you'd use a size such as `1024x1024`, `1536x1024` (landscape), `1024x1536` (portrait) or `auto` (default). Any size below the model's minimum pixel count (e.g. `512x512`) will be rejected.

- `timeout`: *integer* - The maximum time (in seconds) to wait for the API to respond. Defaults to 600 seconds (10 minutes).

- `user`: *string (optional)* A unique identifier representing your end-user, 

- `api_base`: *string (optional)* - The api endpoint you want to call the model with

- `api_version`: *string (optional)* - (Azure-specific) the api version for the call

- `api_key`: *string (optional)* - The API key to authenticate and authorise the requests. If not supplied the default API key will be used.

- `api_type`: *string (optional)* - The type of API to use.

### Output from `litellm.image_generation()`

```python
{
    "created": 1797394566,
    "background": "opaque",
    "data": [{
        "b64_json": "iVBORw0KGgoAAAANSUhEUgAA...",
        "revised_prompt": None,
        "url": None
    }],
    "output_format": "png",
    "quality": "high",
    "size": "1402x1122",
    "usage": {"input_tokens": 12, "output_tokens": 1674, "total_tokens": 1686}
}
```

The response also carries `model` when the provider reports which model made the image. OpenAI can return a dated snapshot, such as `gpt-image-2-2026-04-21`, for the alias you asked for. LiteLLM returns that value as the provider sent it, on the SDK and on the proxy, and leaves the field out when the provider sends none. [Image edits](./image_edits.md) return it the same way.

## OpenAI Image Generation Models

### Usage
```python showLineNumbers
from litellm import image_generation
import os
os.environ['OPENAI_API_KEY'] = ""
response = image_generation(model='gpt-image-2.6-flare', prompt="cute baby otter")
```

| Model Name           | Function Call                               | Required OS Variables                |
|----------------------|---------------------------------------------|--------------------------------------|
| gpt-image-2.6-flare | `image_generation(model='gpt-image-2.6-flare', prompt="cute baby otter")` | `os.environ['OPENAI_API_KEY']`       |
| gpt-image-2.6-sunburst | `image_generation(model='gpt-image-2.6-sunburst', prompt="cute baby otter")` | `os.environ['OPENAI_API_KEY']`       |

## Azure OpenAI Image Generation Models

### API keys
This can be set as env variables or passed as **params to litellm.image_generation()**
```python showLineNumbers
import os
os.environ['AZURE_API_KEY'] = ""
os.environ['AZURE_API_BASE'] = ""
os.environ['AZURE_API_VERSION'] = ""
```

### Usage
```python showLineNumbers
from litellm import image_generation
response = image_generation(
    model="azure/<your deployment name>",
    prompt="cute baby otter",
    api_key=api_key,
    api_base=api_base,
    api_version=api_version,
)
print(response)
```

| Model Name           | Function Call                               |
|----------------------|---------------------------------------------|
| gpt-image-2.5-flare | `image_generation(model="azure/<your deployment name>", prompt="cute baby otter")` |
| gpt-image-2.5-sunburst | `image_generation(model="azure/<your deployment name>", prompt="cute baby otter")` |

## Xinference Image Generation Models

Use this for Stable Diffusion models hosted on Xinference

#### Usage

See Xinference usage with LiteLLM [here](./providers/xinference.md#image-generation)

## Recraft Image Generation Models

Use this for AI-powered design and image generation with Recraft

#### Usage

```python showLineNumbers
from litellm import image_generation
import os

os.environ['RECRAFT_API_KEY'] = "your-api-key"

response = image_generation(
    model="recraft/recraftv3",
    prompt="A beautiful sunset over a calm ocean",
)
print(response)
```

See Recraft usage with LiteLLM [here](./providers/recraft.md#image-generation)

## OpenRouter Image Generation Models

Use this for image generation models available through OpenRouter (e.g., Google Gemini image generation models)

#### Usage

```python showLineNumbers
from litellm import image_generation
import os

os.environ['OPENROUTER_API_KEY'] = "your-api-key"

response = image_generation(
    model="openrouter/google/gemini-2.5-flash-image",
    prompt="A beautiful sunset over a calm ocean",
    size="1024x1024",
    quality="high",
)
print(response)
```

## OpenAI Compatible Image Generation Models
Use this for calling `/image_generation` endpoints on OpenAI Compatible Servers, example https://github.com/xorbitsai/inference

**Note add `openai/` prefix to model so litellm knows to route to OpenAI**

### Usage
```python showLineNumbers
from litellm import image_generation
response = image_generation(
  model = "openai/<your-llm-name>",     # add `openai/` prefix to model so litellm knows to route to OpenAI
  api_base="http://0.0.0.0:8000/",      # set API Base of your Custom OpenAI Endpoint
  prompt="cute baby otter"
)
```

## Bedrock - Stable Diffusion
Use this for stable diffusion on bedrock


### Usage
```python showLineNumbers
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = ""

response = image_generation(
            prompt="A cute baby sea otter",
            model="bedrock/stability.stable-diffusion-xl-v0",
        )
print(f"response: {response}")
```

## VertexAI - Image Generation Models

### Usage 

Use this for image generation models on VertexAI

```python showLineNumbers
response = litellm.image_generation(
    prompt="An olympic size swimming pool",
    model="vertex_ai/gemini-3.1-flash-image",
    vertex_ai_project="your-project-id",
    vertex_ai_location="global",
)
print(f"response: {response}")
```

## Supported Providers

#### See all supported models and providers at [models.litellm.ai](https://models.litellm.ai/)

| Provider | Documentation Link |
|----------|-------------------|
| OpenAI | [OpenAI Image Generation →](./providers/openai) |
| Azure OpenAI | [Azure OpenAI Image Generation →](/docs/providers/azure) |
| Google AI Studio | [Google AI Studio Image Generation →](./providers/google_ai_studio/image_gen) |
| Vertex AI | [Vertex AI Image Generation →](./providers/vertex_image) |
| AWS Bedrock | [Bedrock Image Generation →](./providers/bedrock) |
| Recraft | [Recraft Image Generation →](./providers/recraft#image-generation) |
| Higgsfield | [Higgsfield Image Generation →](./providers/higgsfield#image-generation) |
| OpenRouter | [OpenRouter Image Generation →](./providers/openrouter#image-generation) |
| Xinference | [Xinference Image Generation →](./providers/xinference#image-generation) |
| Nscale | [Nscale Image Generation →](./providers/nscale#image-generation) | 