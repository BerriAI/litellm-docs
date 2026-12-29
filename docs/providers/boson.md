---
title: "Boson AI Realtime, Text-to-Speech, and Avatar APIs with LiteLLM"
sidebar_label: "Boson AI"
description: "Use Boson AI's Higgs Realtime voice models on /v1/realtime, Higgs TTS on /v1/audio/speech, and Higgs Avatar talking-head video on /v1/videos from the Python SDK or AI Gateway."
---

# Boson AI

Boson AI serves the Higgs family of voice models. LiteLLM routes three of its APIs: Higgs Realtime (speech-to-speech over WebSocket, compatible with OpenAI's GA Realtime protocol), Higgs TTS (OpenAI-shaped text-to-speech), and Higgs Avatar (talking-head video generated from a face image and speech).

| Property | Details |
|----------|---------|
| Provider Route on LiteLLM | `boson/` |
| Provider Doc | [Boson AI docs ↗](https://docs.boson.ai/overview) |
| Supported Endpoints | `/realtime`, `/audio/speech`, `/videos` |
| Pricing | [Boson AI pricing ↗](https://docs.boson.ai/pricing) |

## Models

| Model | Endpoint | Notes |
|-------|----------|-------|
| `boson/higgs-realtime-1.5` | `/realtime` | Latest realtime model. Accepts image input and reasons before it answers |
| `boson/higgs-realtime` | `/realtime` | Audio and text only |
| `boson/higgs-tts-3.1` | `/audio/speech` | |
| `boson/higgs-tts-3` | `/audio/speech` | |
| `boson/higgs-avatar` | `/videos` | Sizes `640x640` (default), `640x480`, and `480x640` |

## Credentials

LiteLLM reads `BOSON_API_KEY` and sends it as a Bearer token. Set `BOSON_API_BASE` or `api_base` only to reach a different host. The default is `https://api.boson.ai/v1`.

```bash
export BOSON_API_KEY="your-boson-api-key"
```

## Realtime

Higgs Realtime speaks the OpenAI GA Realtime event protocol, so OpenAI Realtime clients connect to the LiteLLM proxy unchanged. A few things differ from OpenAI. Boson sends `session.created` only after the client's first `session.update`, `output_modalities` must be exactly `["audio"]` or `["text"]`, and voices are Boson presets such as `mary` (the default) or your own cloned voice IDs. Sessions close after 60 minutes, or after 5 minutes without user speech. [Migrate an existing integration ↗](https://docs.boson.ai/models/higgs-realtime/migrate-an-existing-integration) has the full list.

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: higgs-realtime
    litellm_params:
      model: boson/higgs-realtime-1.5
      api_key: os.environ/BOSON_API_KEY
    model_info:
      mode: realtime

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash showLineNumbers title="Start LiteLLM proxy server"
litellm --config config.yaml
```

```python showLineNumbers title="Connect with the OpenAI SDK"
import asyncio
import os

from openai import AsyncOpenAI


async def main() -> None:
    client = AsyncOpenAI(api_key=os.environ["LITELLM_MASTER_KEY"], base_url="http://localhost:4000/v1")
    async with client.realtime.connect(model="higgs-realtime") as connection:
        await connection.session.update(session={"type": "realtime", "output_modalities": ["text"]})
        await connection.conversation.item.create(
            item={"type": "message", "role": "user", "content": [{"type": "input_text", "text": "Say hello."}]}
        )
        await connection.response.create()
        async for event in connection:
            if event.type == "response.output_text.delta":
                print(event.delta, end="", flush=True)
            if event.type == "response.done":
                break


asyncio.run(main())
```

LiteLLM tracks spend from the token usage on each `response.done` event. Web search calls that Boson bills per call are not included.

## Text-to-speech

```python showLineNumbers title="Generate speech with the SDK"
from pathlib import Path

import litellm

response = litellm.speech(
    model="boson/higgs-tts-3.1",
    input="Hello from Higgs TTS.",
    voice="louise",
    response_format="wav",
)
response.write_to_file(Path("speech.wav"))
```

`response_format` accepts `mp3` (the default), `opus`, `aac`, `flac`, `wav`, and `pcm`. Boson TTS has no `speed` or `instructions`, so LiteLLM rejects them unless you set `drop_params`.

LiteLLM also forwards these Boson fields, passed as keyword arguments, in `extra_body`, or in the proxy request body.

| Field | What it does |
|-------|--------------|
| `ref_audio` | Clone a voice for one request from a reference clip (URL, data URI, or base64). Leave `voice` unset when you use it |
| `ref_text` | Transcript of `ref_audio` |
| `language` | ISO 639-3 language code of the input, such as `eng` or `cmn` |
| `normalize` | Set `false` to skip expanding numbers, dates, and other non-standard words |
| `pronunciation_dictionary` | A list of `{"text": ..., "pronunciation": ...}` entries |

```bash showLineNumbers title="Through the proxy"
curl http://localhost:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "higgs-tts", "input": "Hello from Higgs TTS.", "voice": "louise", "language": "eng"}' \
  --output speech.mp3
```

Streaming PCM and word timestamps are not routed through LiteLLM yet.

## Avatar video

Higgs Avatar animates the face in `ref_image` to lip-sync to speech. Pass the words as `prompt`, and LiteLLM sends them to Boson as the avatar's text-to-speech input. Extra speech settings go in `input_tts`.

```python showLineNumbers title="Text-driven avatar video"
import time
from pathlib import Path

import litellm

video = litellm.video_generation(
    model="boson/higgs-avatar",
    prompt="Hi, thanks for joining the demo today.",
    ref_image="https://example.com/face.png",
    size="640x480",
    input_tts={"model": "higgs-tts-3.1", "voice": "louise"},
)
while video.status in ("queued", "in_progress"):
    time.sleep(2)
    video = litellm.video_status(video_id=video.id)

Path("avatar.mp4").write_bytes(litellm.video_content(video_id=video.id))
```

To drive the avatar with recorded speech instead, pass an empty `prompt` and the audio as `input` (URL, data URI, or base64, up to 60 seconds).

```python showLineNumbers title="Audio-driven avatar video"
video = litellm.video_generation(
    model="boson/higgs-avatar",
    prompt="",
    ref_image="https://example.com/face.png",
    input="https://example.com/speech.wav",
)
```

Boson's video object does not report the video's length, so LiteLLM cannot price avatar videos yet and logs them at $0.
