---
title: "Higgsfield Video and Image Generation with LiteLLM"
sidebar_label: "Higgsfield"
description: "Generate videos, generate images and edit images on Higgsfield through LiteLLM from the Python SDK or AI Gateway, with spend taken from the Higgsfield quote."
---

# Higgsfield

<SinceVersion v="1.117.0" />

Higgsfield serves video and image models from several vendors, such as Kling, Seedance, MiniMax, Muse and Higgsfield Soul, behind one API.

| Property | Details |
|----------|---------|
| Provider Route on LiteLLM | `higgsfield/` |
| Provider Doc | [Higgsfield API docs ↗](https://docs.higgsfield.ai) |
| Supported Operations | [`/videos`](#video-generation), [`/images/generations`](#image-generation), [`/images/edits`](#image-edits) |

The model name is `higgsfield/` followed by the endpoint ID from the Higgsfield docs, for example `higgsfield/meta/muse-video-2.0/text-to-video`.

## Authentication

A Higgsfield key has two parts, an ID and a secret. Join them with a colon.

```python showLineNumbers title="Set the API key"
import os

os.environ["HIGGSFIELD_API_KEY"] = "your-key-id:your-key-secret"
```

Set `HIGGSFIELD_API_BASE` only to send requests to a different base URL. The default is `https://api.higgsfield.ai`.

## Video generation

A video is created as a job. Create it, poll its status until it is `completed`, then download the file.

```python showLineNumbers title="Create, poll and download a video"
import time

from litellm import video_content, video_generation, video_status

video = video_generation(
    model="higgsfield/meta/muse-video-2.0/text-to-video",
    prompt="A red fox walks through fresh snow",
    seconds="4",
    size="1280x720",
)

while video.status not in ("completed", "failed"):
    time.sleep(5)
    video = video_status(video_id=video.id)

if video.status == "completed":
    with open("fox.mp4", "wb") as file:
        file.write(video_content(video_id=video.id))
```

`size` sets the resolution and the aspect ratio. On Kling O3 and Omni, which have quality modes instead of resolutions, it sets the mode. A size the model does not offer returns an error unless `drop_params` is on.

`input_reference` must be a public `https` URL, because Higgsfield downloads the image itself. Pass fields that only Higgsfield has through `extra_body`:

```python showLineNumbers title="Video from a first frame, with a Higgsfield field"
from litellm import video_generation

video = video_generation(
    model="higgsfield/kling-video/o3/first-last-frame",
    prompt="The camera moves slowly forward",
    input_reference="https://example.com/first-frame.png",
    extra_body={"mode": "pro"},
)
```

Remix, list and delete are not supported.

## Image generation

LiteLLM waits for the image and returns it in the usual response. The wait ends after 10 minutes by default; change it with `HIGGSFIELD_POLLING_TIMEOUT`.

```python showLineNumbers title="Generate an image"
from litellm import image_generation

response = image_generation(
    model="higgsfield/higgsfield-ai/soul/cinema",
    prompt="A red fox in fresh snow",
    size="1024x1024",
)

print(response.data[0].url)
```

`n` works only on models with a batch size. The Soul models accept `1` and `4`.

## Image edits

LiteLLM uploads local files to Higgsfield before it submits the edit.

```python showLineNumbers title="Edit an image"
from litellm import image_edit

response = image_edit(
    model="higgsfield/meta/muse-image-2.0/edit",
    image=open("fox.png", "rb"),
    prompt="Add falling snow",
)

print(response.data[0].url)
```

`mask` is not supported.

## AI Gateway

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: muse-video
    litellm_params:
      model: higgsfield/meta/muse-video-2.0/text-to-video
      api_key: os.environ/HIGGSFIELD_API_KEY
  - model_name: soul-cinema
    litellm_params:
      model: higgsfield/higgsfield-ai/soul/cinema
      api_key: os.environ/HIGGSFIELD_API_KEY
```

```bash showLineNumbers title="Create a video"
curl http://localhost:4000/v1/videos \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "muse-video",
    "prompt": "A red fox walks through fresh snow",
    "seconds": "4",
    "size": "1280x720"
  }'
```

## Cost tracking

Before each request LiteLLM asks Higgsfield for the price of that exact request and records it as spend. Many endpoints answer with a text description instead of a number. For those LiteLLM uses the per-second rates Higgsfield publishes, so the recorded spend is an estimate:

- Rates assume the default sound setting and no reference video.
- Edits billed by the length of the source video are recorded at the longest length the endpoint accepts, because the request does not carry the real one.
- The Marketing Studio image models have no published price per image and are recorded without a cost.

To use your own price, set `output_cost_per_second` or `output_cost_per_image` on the deployment. It takes priority over the quote.

A video that fails after Higgsfield accepts it stays in recorded spend, although Higgsfield does not charge for it.
