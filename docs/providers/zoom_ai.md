---
title: "Zoom AI Services Speech to Text with LiteLLM"
sidebar_label: "Zoom AI Services"
description: "Transcribe audio with Zoom Scribe using litellm.transcription() or the OpenAI-compatible /audio/transcriptions endpoint on the LiteLLM AI Gateway."
---

# Zoom AI Services

<SinceVersion v="1.114.0" />

LiteLLM supports Zoom Scribe Fast, the synchronous file transcription API in Zoom AI Services.

| Property | Details |
|-------|-------|
| Description | Zoom Scribe transcribes recorded audio, with speaker labels, word timings and optional text polishing. |
| Provider Route on LiteLLM | `zoom_ai/` |
| Supported Models | `zoom_ai/zoom-scribe-en`, `zoom_ai/zoom-scribe-en-pro`, `zoom_ai/zoom-scribe-multilingual`, `zoom_ai/whisper`, `zoom_ai/auto`, and the single-language models `zoom_ai/zoom-scribe-ar`, `-de`, `-es`, `-fr`, `-it`, `-ja`, `-ko`, `-pt` and `-zh` |
| Provider Doc | [Zoom Scribe API ↗](https://developers.zoom.us/docs/ai-services/scribe/) |
| Supported OpenAI Endpoints | `/audio/transcriptions` |

Set `ZOOM_AI_API_KEY` to your Zoom AI Services key or pass `api_key`. To use a different host, set `ZOOM_AI_API_BASE` or pass `api_base`. LiteLLM appends `/scribe/transcribe` to it, and the default host is `https://api.zoom.us/v2/aiservices`.

`zoom_ai/auto` lets Scribe pick the model. Without `language`, LiteLLM asks Scribe to detect the language once and run that language's model, and a clip only a few seconds long can be detected as the wrong language, so pass `language` or use `zoom-scribe-multilingual` for short clips. LiteLLM prices each call at the model Scribe reports it ran, per billed second of audio, and at the Fast rate when that model has no price of its own, since Scribe's automatic selection picks a standard model.

Diarization and language detection are billed on top of the model's rate, per billed second, whenever the request turns them on, and text polishing whenever Scribe returns `polished_text`. Language detection is on when you pass `language_detection` with the mode `once` or `continuous`, or when `zoom-scribe-multilingual` or `auto` runs with neither `language` nor text polishing.

Text polishing works only in English, and Scribe cannot combine it with language detection. So with `text_polishing=True` and no `language`, LiteLLM leaves detection off and Scribe transcribes the audio as English, and polishing with a non-English `language` or model returns a 400 from Zoom.

Scribe takes the whole recording in one request and refuses an upload that is too large with a 413. A 30-minute recording goes through as a 7 MB MP3, while the same audio as an 80 MB WAV gets the 413, so send long recordings compressed, as MP3, M4A or WebM.

## Quick Start

```python
import os
from pathlib import Path

import litellm

os.environ["ZOOM_AI_API_KEY"] = ""

audio = Path("meeting.wav")
result = litellm.transcription(model="zoom_ai/zoom-scribe-en", file=audio)
print(result.text)

detailed = litellm.transcription(
    model="zoom_ai/zoom-scribe-en",
    file=audio,
    response_format="diarized_json",
    text_polishing=True,
)
for segment in detailed.segments:
    print(segment.get("speaker"), segment["text"])
print(getattr(detailed, "polished_text", None))
```

`polished_text` is missing from the response when Scribe could not polish the text.

## LiteLLM Proxy Usage

Save this as `config.yaml`, set `ZOOM_AI_API_KEY` and `LITELLM_MASTER_KEY`, and start the proxy with `litellm --config config.yaml`.

```yaml
model_list:
  - model_name: zoom-scribe
    litellm_params:
      model: zoom_ai/zoom-scribe-en
      api_key: os.environ/ZOOM_AI_API_KEY
    model_info:
      mode: audio_transcription
  - model_name: zoom-scribe-auto
    litellm_params:
      model: zoom_ai/auto
      api_key: os.environ/ZOOM_AI_API_KEY
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Send a recording with curl.

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=zoom-scribe \
  -F file=@meeting.wav \
  -F response_format=verbose_json
```

Or use the OpenAI SDK, passing Scribe's own options in `extra_body`.

```python
import os
from pathlib import Path

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000/v1", api_key=os.environ["LITELLM_MASTER_KEY"])
result = client.audio.transcriptions.create(
    model="zoom-scribe-auto",
    file=Path("meeting.wav"),
    response_format="verbose_json",
    extra_body={"vocabulary": ["LiteLLM"]},
)
print(result.text)
```

## Parameters and response

`language` takes a two-letter code such as `en` or a locale such as `en-US`, and LiteLLM sends a two-letter code as its locale. Without `language`, a single-language model such as `zoom-scribe-fr` uses its own language, `zoom-scribe-multilingual` detects the language continuously unless text polishing is on, and `zoom_ai/whisper` does not detect it and transcribes as English, so pass `language` with Whisper.

`response_format` accepts `json`, `text`, `verbose_json`, `diarized_json`, `srt` and `vtt`. `diarized_json` turns on speaker labels, and `srt` and `vtt` build subtitles from word timings, starting a new cue when the speaker changes. Any other format returns a 400, or is dropped when `drop_params` is set. Pass `timestamp_granularities=["word"]` with `verbose_json` or `diarized_json` for word timings.

LiteLLM passes these Scribe options through to Zoom. `diarization`, `word_time_offsets`, `channel_separation` and `profanity_filter` take booleans. `segmentation_mode` and `vocabulary_id` take strings. `vocabulary` takes a list of phrases to boost. `language_detection` takes a mode such as `continuous`, or Scribe's full JSON object. `text_polishing=True` adds a cleaned-up `polished_text` next to the raw `text`.

`json` returns `text` and `usage`, and `text` returns the transcript alone. `verbose_json` adds `duration`, `language` when Scribe reports one, `segments` with numeric ids, and `words` with their timings when Scribe returns them. `diarized_json` returns `segments` in OpenAI's diarized shape, with string ids, `type` and `speaker`. `usage` reports the billed seconds.
