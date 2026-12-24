---
title: "Bedrock Image Generation with LiteLLM"
sidebar_label: "AWS Bedrock - Image Generation"
description: "Generate images with Stability AI on AWS Bedrock through the LiteLLM SDK or AI Gateway."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AWS Bedrock - Image Generation

Use Bedrock for image generation with Stability AI models. The examples use Stable Image Core 1.0 in `us-west-2`. AWS lists this model as [legacy](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle-legacy.html), so check that your account has access before using it.

<SinceVersion v="1.115.0" /> LiteLLM no longer translates image generation or edit requests for the retired Amazon Nova Canvas model. Switch generation requests to a supported model below and edit requests to a supported Stability AI edit model.

## Supported Models

| Model Name              | Function Call                               | Cost Tracking |
|-------------------------|---------------------------------------------|---------------|
| Stable Image Core 1.0 | `image_generation(model="bedrock/stability.stable-image-core-v1:1", prompt=prompt, aws_region_name="us-west-2")` | ✅ |

## Usage

<Tabs>
<TabItem value="sdk" label="SDK">

### Basic Usage

```python
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = "us-west-2"

response = image_generation(
    prompt="A cute baby sea otter",
    model="bedrock/stability.stable-image-core-v1:1",
)
print(f"response: {response}")
```

### Set Optional Parameters

```python
import os
from litellm import image_generation

os.environ["AWS_ACCESS_KEY_ID"] = ""
os.environ["AWS_SECRET_ACCESS_KEY"] = ""
os.environ["AWS_REGION_NAME"] = "us-west-2"

response = image_generation(
    prompt="A cute baby sea otter",
    model="bedrock/stability.stable-image-core-v1:1",
    aspect_ratio="16:9",
    seed=30,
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
      model: bedrock/stability.stable-image-core-v1:1
      aws_region_name: "us-west-2"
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

For AWS Bedrock Application Inference Profiles with image generation, set `model_id` to your inference profile ARN. Use a profile for Stable Image Core 1.0 in `us-west-2` with these examples:

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import image_generation

response = image_generation(
    model="bedrock/stability.stable-image-core-v1:1",
    model_id="<application-inference-profile-arn>",
    aws_region_name="us-west-2",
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
      model: bedrock/stability.stable-image-core-v1:1
      model_id: <application-inference-profile-arn>
      aws_region_name: "us-west-2"
```

</TabItem>
</Tabs>

## Authentication

All standard Bedrock authentication methods are supported for image generation. See [Bedrock Authentication](./bedrock#boto3---authentication) for details.
