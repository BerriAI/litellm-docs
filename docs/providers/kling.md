---
title: "Generate videos with Kling and LiteLLM"
sidebar_label: "Kling"
description: "Use Kling 4.5 Preview with your own API key in the LiteLLM SDK or gateway. Create a video from text or frames, check its status and download it."
---

# Kling

<SinceVersion v="1.118.0" />

Use `kling/kling-4.5-preview` with a [Kling developer API key](https://kling.ai/document-api/api/get-started/authentication). Set `KLING_AI_API_KEY` in the environment of the process that calls Kling. The SDK also accepts `api_key` on each call. The default API base is `https://api-singapore.klingai.com`.

This page covers the [direct Kling integration](https://github.com/BerriAI/litellm/pull/62744). Check that your LiteLLM version includes it. Models under `fal_ai/`, `replicate/` and `runwayml/` still use those providers' credentials.

## Create a short draft

Use [text to video](https://kling.ai/document-api/api/video/4-5-preview/text-to-video) to try a prompt at 480p. Set `seconds` explicitly. If you omit it, LiteLLM sends 30 seconds even when the prompt requests a different duration. The default resolution is 1080p.

```python
import time
from pathlib import Path

import litellm

job = litellm.video_generation(
    model="kling/kling-4.5-preview",
    prompt="A paper boat moves across a still pond.",
    seconds="3",
    resolution="480p",
    aspect_ratio="16:9",
)
print(job.id)

for _ in range(120):
    if job.status in ("completed", "failed"):
        break
    time.sleep(5)
    job = litellm.video_status(video_id=job.id)

if job.status == "completed":
    Path("boat.mp4").write_bytes(litellm.video_content(video_id=job.id))
else:
    print(job.id, job.status, job.error)
```

Keep the full LiteLLM video ID. If the job is still in progress, poll the same ID again. A new create call submits another billable job. For async code, use `avideo_generation`, `avideo_status` and `avideo_content`.

## Use one or two frames

For [image to video](https://kling.ai/document-api/api/video/4-5-preview/image-to-video), pass a JPEG or PNG URL or an open binary file as `input_reference`. The first frame determines the aspect ratio, so omit `aspect_ratio`.

```python
import litellm

with open("start.png", "rb") as first_frame:
    job = litellm.video_generation(
        model="kling/kling-4.5-preview",
        prompt="The camera pans slowly across the water.",
        seconds="3",
        resolution="480p",
        input_reference=first_frame,
    )
print(job.id)
```

To specify the last frame too, replace `input_reference` with `frame_images`. Supply the first frame before the last frame. Use URLs that Kling can access.

```python
import os

import litellm

job = litellm.video_generation(
    model="kling/kling-4.5-preview",
    prompt="The boat drifts to the opposite bank.",
    seconds="3",
    resolution="480p",
    frame_images=[
        {"type": "image_url", "frame_type": "first_frame", "image_url": {"url": os.environ["FIRST_FRAME_URL"]}},
        {"type": "image_url", "frame_type": "last_frame", "image_url": {"url": os.environ["LAST_FRAME_URL"]}},
    ],
)
print(job.id)
```

## Configure the gateway

Set `KLING_AI_API_KEY` on the proxy. Video health checks can submit paid jobs. This example skips them for this deployment. The general setting also skips other deployments marked with `disable_background_health_check` during manual health checks.

```yaml
model_list:
  - model_name: kling-video
    litellm_params:
      model: kling/kling-4.5-preview
      api_key: os.environ/KLING_AI_API_KEY
    model_info:
      disable_background_health_check: true

general_settings:
  health_check_skip_disabled_background_models: true
```

Send the gateway key in the request. Set `LITELLM_BASE_URL` to the gateway origin without `/v1`.

```bash
curl "$LITELLM_BASE_URL/v1/videos" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"kling-video","prompt":"A paper boat moves across a still pond.","seconds":"3","resolution":"480p"}'
```

Use the same key and the returned ID with `GET /v1/videos/{id}`. Once the status is `completed`, download the video with `GET /v1/videos/{id}/content`. See the [video API guide](../videos.md) for more examples.

## Duration and cost

Use whole seconds from 3 through 45. Choose `480p` for a draft or `1080p` for full resolution. For text prompts, a supported `size` such as `1920x1080` sets both the resolution and aspect ratio.

LiteLLM estimates spend once when Kling accepts a job, using the submitted duration and the [list rate for its resolution](https://kling.ai/dev/model-release/kling-4-5-preview). Status checks and downloads add no generation charge. The estimate does not adjust for later task failures or account discounts.

If the gateway returns HTTP 402 with Kling code `1102`, check the developer account balance. Retrying the same request requires available funds. Kling code `1303` indicates a rate or concurrency limit and returns HTTP 429.
