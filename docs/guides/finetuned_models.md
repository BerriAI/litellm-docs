---
sidebar_label: "Fine-tuned Models"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';


# Calling Finetuned Models

## OpenAI

OpenAI turns off these base models on 14th January 2027 and each fine-tuned model will cease to work with its base model ([OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)).

| Model Name                | Function Call                                                          |
|---------------------------|-----------------------------------------------------------------|
| fine tuned `gpt-4.1-2025-04-14` | `response = completion(model="ft:gpt-4.1-2025-04-14", messages=messages)` |
| fine tuned `gpt-4.1-mini-2025-04-14` | `response = completion(model="ft:gpt-4.1-mini-2025-04-14", messages=messages)` |
| fine tuned `gpt-4o-2024-08-06` | `response = completion(model="ft:gpt-4o-2024-08-06", messages=messages)` |
| fine tuned `gpt-4o-mini-2024-07-18` | `response = completion(model="ft:gpt-4o-mini-2024-07-18", messages=messages)` |


## Vertex AI

Fine tuned models on vertex have a numerical model/endpoint id. 

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion
import os

## set ENV variables
os.environ["VERTEXAI_PROJECT"] = "hardy-device-38811"
os.environ["VERTEXAI_LOCATION"] = "us-central1"

response = completion(
  model="vertex_ai/<your-finetuned-model>",  # e.g. vertex_ai/4965075652664360960
  messages=[{ "content": "Hello, how are you?","role": "user"}],
  base_model="vertex_ai/{{gemini_pro}}" # the base model - used for routing
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. Add Vertex Credentials to your env 

```bash
!gcloud auth application-default login
```

2. Setup config.yaml 

```yaml
- model_name: finetuned-gemini
  litellm_params:
    model: vertex_ai/<ENDPOINT_ID>
    vertex_project: <PROJECT_ID>
    vertex_location: <LOCATION>
  model_info:
    base_model: vertex_ai/{{gemini_pro}} # IMPORTANT
```

3. Test it! 

```bash
curl --location 'https://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--header 'Authorization: <LITELLM_KEY>' \
--data '{"model": "finetuned-gemini" ,"messages":[{"role": "user", "content":[{"type": "text", "text": "hi"}]}]}'
```

</TabItem>
</Tabs>


