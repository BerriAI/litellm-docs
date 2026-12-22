---
title: "Bedrock Image Generation with LiteLLM"
sidebar_label: "AWS Bedrock - Image Generation"
description: "Generate images on AWS Bedrock with Stable Diffusion and Titan Image Generator through the LiteLLM SDK or AI Gateway."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AWS Bedrock - Image Generation

Use Bedrock for image generation with Stable Diffusion and Amazon Titan Image Generator models.

<SinceVersion v="1.115.0" /> LiteLLM no longer translates image generation or edit requests for the retired Amazon Nova Canvas model. Switch generation requests to a supported model below and edit requests to a supported Stability AI edit model.

## Supported Models

| Model Name              | Function Call                               | Cost Tracking |
|-------------------------|---------------------------------------------|---------------|
| Stable Diffusion 3 - v0 | `image_generation(model="bedrock/stability.stability.sd3-large-v1:0", prompt=prompt)` | ✅ |
| Stable Diffusion - v0   | `image_generation(model="bedrock/stability.stable-diffusion-xl-v0", prompt=prompt)` | ✅ |
| Stable Diffusion - v1   | `image_generation(model="bedrock/stability.stable-diffusion-xl-v1", prompt=prompt)` | ✅ |
| Amazon Titan Image Generator - v1 | `image_generation(model="bedrock/amazon.titan-image-generator-v1", prompt=prompt)` | ✅ |
| Amazon Titan Image Generator - v2 | `image_generation(model="bedrock/amazon.titan-image-generator-v2:0", prompt=prompt)` | ✅ |

## Usage

<Tabs>
<TabItem value="sdk" label="SDK">

### Basic Usage

```python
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

### Set Optional Parameters

```python
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = ""

response = image_generation(
    prompt="A cute baby sea otter",
    model="bedrock/stability.stable-diffusion-xl-v0",
    ### OPENAI-COMPATIBLE ###
    size="128x512", # width=128, height=512
    ### PROVIDER-SPECIFIC ### see `AmazonStabilityConfig` in bedrock.py for all params
    seed=30
)
print(f"response: {response}")
```

</TabItem>
<TabItem value="proxy" label="PROXY">

### 1. Setup config.yaml

```yaml
model_list:
  - model_name: bedrock-image-generator
    litellm_params:
      model: bedrock/amazon.titan-image-generator-v2:0
      aws_region_name: "us-east-1"
      aws_access_key_id: my-id # OPTIONAL - all boto3 auth params supported
      aws_secret_access_key: my-key # OPTIONAL - all boto3 auth params supported
```

### 2. Start proxy 

```bash
litellm --config /path/to/config.yaml
```

### 3. Test it! 

**Text to Image:**

```bash
curl -L -X POST 'http://0.0.0.0:4000/v1/images/generations' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer $LITELLM_VIRTUAL_KEY' \
-d '{
    "model": "bedrock-image-generator",
    "prompt": "A cute baby sea otter"
}'
```

</TabItem>
</Tabs>

## Using Inference Profiles with Image Generation

For AWS Bedrock Application Inference Profiles with image generation, use the `model_id` parameter to specify the inference profile ARN:

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import image_generation

response = image_generation(
    model="bedrock/amazon.titan-image-generator-v2:0",
    model_id="<application-inference-profile-arn>",
    prompt="A cute baby sea otter"
)
print(f"response: {response}")
```

</TabItem>
<TabItem value="proxy" label="PROXY">

```yaml
model_list:
  - model_name: bedrock-image-inference-profile
    litellm_params:
      model: bedrock/amazon.titan-image-generator-v2:0
      model_id: <application-inference-profile-arn>
```

</TabItem>
</Tabs>

## Authentication

All standard Bedrock authentication methods are supported for image generation. See [Bedrock Authentication](./bedrock#boto3---authentication) for details.
