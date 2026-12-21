---
title: "AirCaps AI Speech to Text with LiteLLM"
sidebar_label: "AirCaps AI"
description: "Transcribe recorded audio with speaker labels and word timestamps using AirCaps AI A5S Async v1 through litellm.transcription() or the LiteLLM AI Gateway."
---

# AirCaps AI

<SinceVersion v="1.116.0" />

LiteLLM supports AirCaps AI's A5S Async v1 speech to text model on the `/audio/transcriptions` endpoint.

| Property | Details |
|-------|-------|
| Description | A5S Async v1 transcribes recorded audio with speaker labels and word timestamps in nine languages. |
| Provider Route on LiteLLM | `aircaps/` |
| Supported Models | `aircaps/a5s-async-v1` |
| Provider Doc | [AirCaps AI OpenAI compatibility ↗](https://aircaps.ai/docs/guides/openai-compatibility) |
| Supported OpenAI Endpoints | `/audio/transcriptions` |

Set `AIRCAPS_API_KEY` to a key from the [AirCaps AI console](https://console.aircaps.ai/api-keys) or pass `api_key`. To use a different host set `AIRCAPS_API_BASE` or pass `api_base`. LiteLLM appends `/audio/transcriptions` to it, and the default is `https://api.aircaps.com/v1`.

AirCaps AI answers once the transcript is finished and waits up to 120 seconds for it. A recording that is not finished by then returns a 504 with the code `timeout`, and AirCaps AI does not bill it. LiteLLM tracks spend from the billed seconds that AirCaps AI reports for every call, including calls that ask for `text`.

## Quick Start

```python
import os
from pathlib import Path

import litellm

os.environ["AIRCAPS_API_KEY"] = ""

audio = Path("meeting.mp3")
result = litellm.transcription(model="aircaps/a5s-async-v1", file=audio)
print(result.text)

detailed = litellm.transcription(
    model="aircaps/a5s-async-v1",
    file=audio,
    response_format="verbose_json",
    timestamp_granularities=["word", "segment"],
    diarize=True,
)
for segment in detailed.segments:
    print(segment["speaker_label"], segment["start"], segment["text"])
```

## LiteLLM Proxy Usage

Save as `config.yaml`, set `AIRCAPS_API_KEY` and `LITELLM_MASTER_KEY`, and start the proxy with `litellm --config config.yaml`.

```yaml
model_list:
  - model_name: a5s-async
    litellm_params:
      model: aircaps/a5s-async-v1
      api_key: os.environ/AIRCAPS_API_KEY
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Send a recording with curl.

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=a5s-async \
  -F file=@meeting.mp3 \
  -F response_format=verbose_json \
  -F "timestamp_granularities[]=word" \
  -F diarize=true
```

Or use the OpenAI SDK, with AirCaps AI's own options in `extra_body`.

```python
import os
from pathlib import Path

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000/v1", api_key=os.environ["LITELLM_MASTER_KEY"])
result = client.audio.transcriptions.create(
    model="a5s-async",
    file=Path("meeting.mp3"),
    response_format="verbose_json",
    extra_body={"diarize": True, "keyterms": ["LiteLLM"]},
)
print(result.text)
```

## Parameters and response

`language` takes `en` (the default), `es`, `fr`, `de`, `pt`, `hi`, `ja`, `ko` or `zh`, with or without a region such as `en-GB` or `pt-BR`. A5S Async v1 has no automatic language detection, so pass `language` for audio that is not English.

`response_format` takes `json` (the default), `verbose_json` or `text`. LiteLLM refuses any other format, also when `drop_params` is set, because the format decides the shape of the answer. Pass `timestamp_granularities=["word"]` with `verbose_json` for word timings. Segments are always included in `verbose_json`.

LiteLLM passes these AirCaps AI options through as form fields. `diarize=True` adds `speaker` (a number) and `speaker_label` (such as `speaker_0`) to every segment and word in `verbose_json`. `keyterms` takes a list of words or phrases to recognize, for English audio. `smart_format=True` writes numbers, money, dates and times in their written forms. `large_meeting=True` is for recordings with many active speakers. A5S Async v1 has no `prompt`, `temperature`, `stream`, `languages`, `keywords`, `include`, `chunking_strategy`, `known_speaker_names` or `known_speaker_references`, so LiteLLM refuses them unless `drop_params` is set. The same goes for `url`, `source_url` and `audio_url`, because LiteLLM always uploads the recording as a file, and for `accurate_timestamping` and `alignment_mode`, which AirCaps AI bills at a rate LiteLLM cannot tell from the answer. A true/false option that is off, such as `stream=False` or `accurate_timestamping=false`, is not refused. Through the proxy, send each item of a list as its own `keyterms[]` field. With response caching on, pass these options in `extra_body`, or set `litellm.enable_caching_on_provider_specific_optional_params = True`, so that a changed option is not answered from the cache.

`json` returns `text` and `usage`, and `text` returns the transcript only. `verbose_json` also returns `task`, `language`, `duration`, `segments` and, when asked for, `words`. `usage.seconds` is the audio duration that AirCaps AI bills.

LiteLLM adds two headers to every request, `X-AirCaps-Client: litellm` and `X-AirCaps-Client-Version` with the installed LiteLLM version, so AirCaps AI can tell which integration a request came through.
