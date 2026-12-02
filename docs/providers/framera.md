---
title: "Framera Video Generation with LiteLLM"
sidebar_label: "Framera"
description: "Generate finished AI films up to a minute long, with dialogue, sound and music, through Framera from the LiteLLM Python SDK or AI Gateway. Check status, download content and track cost."
---

# Framera

[Framera](https://framera.ai) makes finished AI films from one prompt. A single request writes the scenes, keeps the characters consistent from shot to shot and adds dialogue, sound and music, returning one MP4 of up to 60 seconds in 480p, 720p or 1080p.

| Property | Details |
|-------|-------|
| Description | Text to video and image to video films of 5 to 60 seconds, with sound |
| Provider Route on LiteLLM | `framera/` |
| Supported Endpoints | `/videos` |
| Link to Provider Doc | [Framera API ↗](https://developer.framera.ai) |

## Quick Start

```python showLineNumbers title="Generate a film"
import os
import time

from litellm import video_content, video_generation, video_status

os.environ["FRAMERA_API_KEY"] = "fr_live_..."

response = video_generation(
    model="framera/odyssey-1-ultra",
    prompt="An old lighthouse keeper reads a letter by lamplight during a storm, smiles, and at dawn rows out towards a ship on the horizon. Warm, hopeful, gentle piano.",
    seconds="30",
    size="1920x1080",
)

while (status := video_status(video_id=response.id)).status not in ("completed", "failed"):
    time.sleep(10)

with open("film.mp4", "wb") as f:
    f.write(video_content(video_id=response.id))
```

Create an API key at [developer.framera.ai](https://developer.framera.ai) and set it as `FRAMERA_API_KEY`. `FRAMERA_API_BASE` overrides the default `https://api.framera.ai`.

## Supported Parameters

| Parameter | Framera field | Notes |
|-----------|---------------|-------|
| `prompt` | `prompt` | The story, the people, the place and the mood |
| `seconds` or `duration` | `durationSeconds` | 5 to 60 in steps of 5 |
| `size` | `resolution` and `aspectRatio` | `1920x1080` becomes 1080p 16:9. The shorter side picks 480p, 720p or 1080p |
| `aspect_ratio` | `aspectRatio` | `16:9`, `9:16`, `1:1`, `21:9`, `4:3` or `3:4` |
| `generate_audio` | `sound` | Dialogue, sound and music on by default |
| `input_reference` | `image` | A public image URL. The film starts on it |
| `frame_images` | `image` and `endImage` | First and last frame URLs. A film with an end frame is up to 15 seconds |
| `input_references` | `references.images` | Up to 4 photos of people, products or places to keep consistent |

`seed` is not supported, so pass `drop_params=True` to ignore it. Other Framera fields such as `metadata` or `webhookUrl` are passed through unchanged.

## AI Gateway

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: framera-film
    litellm_params:
      model: framera/odyssey-1-ultra
      api_key: os.environ/FRAMERA_API_KEY
```

```bash showLineNumbers title="Create a film through the gateway"
curl http://0.0.0.0:4000/v1/videos \
  -H "Authorization: Bearer sk-1234" \
  -H "Content-Type: application/json" \
  -d '{"model": "framera-film", "prompt": "A candlelit tea room at sunset, soft piano", "seconds": "10", "size": "1280x720"}'
```

Poll `GET /v1/videos/{video_id}` until `status` is `completed`, then download the MP4 from `GET /v1/videos/{video_id}/content`.

## Cost Tracking

Each Framera job returns its own price, and LiteLLM records it as the spend for the request. Custom pricing on a deployment still takes precedence, and the per-second rates in the model cost map are a fallback for when no price is reported.
