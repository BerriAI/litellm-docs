---
title: "Zoom AI Services Speech to Text with LiteLLM"
sidebar_label: "Zoom AI Services"
description: "Transcribe audio with Zoom Scribe using litellm.transcription() or the OpenAI-compatible /audio/transcriptions endpoint on the LiteLLM AI Gateway."
---

# Zoom AI Services

<SinceVersion v="1.114.0" />

LiteLLM supports Zoom Scribe Fast (the synchronous file transcription API in Zoom AI Services).

| Property | Details |
|-------|-------|
| Description | Zoom Scribe transcribes recorded audio, with speaker labels, word timings and optional text polishing. |
| Provider Route on LiteLLM | `zoom_ai/` |
| Supported Models | `zoom_ai/zoom-scribe-en`, `zoom_ai/zoom-scribe-en-pro`, `zoom_ai/zoom-scribe-multilingual`, `zoom_ai/whisper`, `zoom_ai/auto` and the single language models `zoom_ai/zoom-scribe-ar`, `-de`, `-es`, `-fr`, `-it`, `-ja`, `-ko`, `-pt` and `-zh` |
| Provider Doc | [Zoom Scribe API ↗](https://developers.zoom.us/docs/ai-services/scribe/) |
| Supported OpenAI Endpoints | `/audio/transcriptions` |

Set `ZOOM_AI_API_KEY` to your Zoom AI Services key or pass `api_key`. To use a different host set `ZOOM_AI_API_BASE` or pass `api_base`. LiteLLM will append `/scribe/transcribe` to it and the default host is `https://api.zoom.us/v2/aiservices`.

`zoom_ai/auto` allows Scribe to pick the model. Without `language` LiteLLM has to have Scribe determine the language once and then run that language's model. A clip of just a few seconds can be incorrectly detected as the wrong language so in that scenario you'd need to pass `language` or use `zoom-scribe-multilingual` for short clips. LiteLLM prices each call at the model that Scribe says it ran, per billed second of audio and at the Fast rate where that model has no price of its own as Scribe's auto-select will pick a standard model.

Diarisation and language detection are charged on top of the model rate (billed per second) whenever those features are turned on. Text polishing is charged the same way whenever Scribe returns `polished_text`. Language detection is on when you pass `language_detection` with either `once` or `continuous` or when you run `zoom-scribe-multilingual` or `auto` without `language` or text polishing.

Text polishing only works in English and Scribe can't combine it with language detection. So with `text_polishing=True` and no `language` LiteLLM just turns language detection off and Scribe transcribes the audio as English. Polishing with a non-English `language` or model results in a 400 from Zoom.

Scribe takes the entire recording in one go and will return a 413 if the upload is too large. A 30 minute recording goes through as a 7MB MP3, the same audio as an 80MB WAV will get a 413 so again, for long recordings you want to compress them as MP3, M4A or WebM.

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

`polished_text` is missing from the response in the instance where Scribe couldn't get the text polished.

## LiteLLM Proxy Usage

Save as `config.yaml`, set `ZOOM_AI_API_KEY` and `LITELLM_MASTER_KEY` and start the proxy with `litellm --config config.yaml`.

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

Send a recording via curl.

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=zoom-scribe \
  -F file=@meeting.wav \
  -F response_format=verbose_json
```

Or use the OpenAI SDK, passing in Scribe's own options in `extra_body`.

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

`language` takes a two letter code or a locale (e.g. `en` or `en-US`) and LiteLLM sends a two letter code as its locale. Without `language` a single language model (e.g. `zoom-scribe-fr`) will use its own language. `zoom-scribe-multilingual` will detect the language continuously unless text polishing is on and `zoom_ai/whisper` will not detect it and will transcribe as English so pass `language` through to Whisper.

`response_format` accepts `json`, `text`, `verbose_json`, `diarized_json`, `srt` and `vtt`. `diarized_json` turns on speaker labels and `srt`/`vtt` will build subtitles from the word timings, creating a new cue when the speaker changes. Any other format results in a 400 or is simply dropped if `drop_params` is set. Pass `timestamp_granularities=["word"]` with `verbose_json` or `diarized_json` for word timings.

LiteLLM passes these Scribe options through to Zoom. `diarization`, `word_time_offsets`, `channel_separation` and `profanity_filter` take booleans. `segmentation_mode` and `vocabulary_id` take strings. `vocabulary` takes a list of phrases to boost. `language_detection` takes a mode (e.g. `continuous`) or Scribe's full JSON object. `text_polishing=True` adds a cleaned up `polished_text` alongside the raw `text`.

`json` returns `text` and `usage` and `text` returns the transcript only. `verbose_json` also returns `duration`, `language` if Scribe reports one, `segments` with numeric ids and `words` with their timings if Scribe returns them. `diarized_json` returns `segments` in OpenAI's diarised form (with string ids, `type` and `speaker`). `usage` returns the billed seconds.
