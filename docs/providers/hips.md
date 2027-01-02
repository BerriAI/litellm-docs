---
title: "HIPS API with LiteLLM: Python SDK and Gateway"
sidebar_label: "HIPS"
description: "Call chat, embedding, image and audio models on HIPS from the LiteLLM Python SDK or AI Gateway."
---

# HIPS

<SinceVersion v="1.117.0" />

[HIPS](https://hips.com) is an AI inference marketplace on a distributed GPU network. It serves open-weight and frontier chat models, and embedding, image, speech and transcription models. Use it through LiteLLM with the `hips/` model prefix. LiteLLM reads `HIPS_API_KEY` and sends requests to `https://ai.hips.com/v1`. Set `HIPS_API_BASE` to use another base URL.

## Get started

Create an API key in the [HIPS Console](https://console.hips.com) and set it in your environment or secret manager.

```bash
export HIPS_API_KEY="sk-your-key"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="hips/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "Reply with hello."}],
    max_tokens=512,
    reasoning_effort="low",
)
print(response.choices[0].message.content)
```

## Streaming and tool calls

```python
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

stream = completion(
    model="hips/deepseek-v4.1-flash",
    messages=[{"role": "user", "content": "What is the weather in Paris?"}],
    tools=tools,
    stream=True,
    stream_options={"include_usage": True},
)
for chunk in stream:
    print(chunk)
```

`tools`, `tool_choice` and `parallel_tool_calls` are supported. Your application runs the tools and returns a tool result for each call. See [function calling](../completion/function_call.md). `reasoning_effort` applies to reasoning models.

## Embeddings, images and audio

```python
from litellm import embedding, image_edit, image_generation, speech, transcription

vectors = embedding(model="hips/qwen3-embedding-8b", input=["Hello"])

image = image_generation(model="hips/flux-2-pro", prompt="A lighthouse at dawn")

edited = image_edit(model="hips/fibo-edit", image=open("photo.png", "rb"), prompt="Make the sky orange")

audio = speech(model="hips/kokoro-82m", voice="af_heart", input="Hello from HIPS")
audio.write_to_file("hello.mp3")

transcript = transcription(model="hips/whisper-large-v3", file=open("hello.mp3", "rb"))
print(transcript.text)
```

## Models and pricing

The [HIPS model list](https://hips.com/api/models) publishes each model's limits and prices. Use the model ID with the `hips/` prefix, such as `hips/glm-5.3` or `hips/claude-opus-5-5`.

Models with zero data retention run in HIPS pools. The others, such as the frontier chat models and most image models, run in no HIPS pool and are not zero data retention.

LiteLLM records the Certified pool price of a model that runs in a pool, and the list price of the others. HIPS bills the price of the pool that served the request, so a bill can differ from the LiteLLM estimate. For images, LiteLLM records the price of a 1K (1024x1024) output image; larger sizes and input images can cost more.

## Gateway setup

Install `litellm[proxy]`. Set `HIPS_API_KEY` on the gateway process and `LITELLM_MASTER_KEY` to a strong key for your gateway clients. Save this as `config.yaml`.

```yaml
model_list:
  - model_name: "hips/*"
    litellm_params:
      model: "hips/*"
      api_key: os.environ/HIPS_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
litellm --config config.yaml --port 4000
```

In a second terminal with `LITELLM_MASTER_KEY` set, send a request.

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "hips/deepseek-v4.1-flash",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```

## Endpoint support

LiteLLM sends chat completions, embeddings, image generations, image edits, speech and transcriptions to HIPS. It translates `/v1/responses` and `/v1/messages` requests to chat completions.

For chat completions, HIPS does not accept `functions`, `function_call`, `modalities`, `audio`, `prediction`, `web_search_options`, `service_tier`, `prompt_cache_retention`, `n` above 1 or `store=true`. LiteLLM raises `UnsupportedParamsError` for these unless `drop_params` is on.
