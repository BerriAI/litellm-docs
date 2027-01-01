---
title: "Soniox Speech to Text with LiteLLM"
sidebar_label: "Soniox"
description: "Transcribe audio with Soniox using litellm.transcription(), the OpenAI-compatible /audio/transcriptions endpoint, or live over the /v1/realtime WebSocket on the LiteLLM AI Gateway."
---

# Soniox

<SinceVersion v="1.89.0" />

LiteLLM supports Soniox's async speech-to-text API for recordings and the proxy streams the live audio to Soniox over the OpenAI compatible `/v1/realtime` WebSocket ([see below](#realtime-transcription)).

| Property | Details |
|-------|-------|
| Description | Soniox transcribes recorded and live speech, with speaker diarization and language identification. |
| Provider Route on LiteLLM | `soniox/` |
| Supported Models | `soniox/stt-async-v6` for recordings, `soniox/stt-rt-v6` for realtime |
| Provider Doc | [Soniox speech-to-text ↗](https://soniox.com/docs/stt/async/async-transcription) |
| Supported OpenAI Endpoints | `/audio/transcriptions`, `/realtime` (transcription only, proxy) |

Set `SONIOX_API_KEY` to your Soniox key or pass `api_key`. To use a different provider host for recordings set `SONIOX_API_BASE` or pass `api_base`. The default host is `https://api.soniox.com`.

## Quick Start

```python
import os
from pathlib import Path

import litellm

os.environ["SONIOX_API_KEY"] = "your-api-key"

result = litellm.transcription(model="soniox/stt-async-v6", file=Path("lecture.wav"), language="en")
print(result.text)
```

`language` is sent off to Soniox as a language hint. `response_format` is dealt with by LiteLLM.

## LiteLLM Proxy Usage

Save as `config.yaml`, set `SONIOX_API_KEY` and `LITELLM_MASTER_KEY` and start the proxy with `litellm --config config.yaml`.

```yaml
model_list:
  - model_name: soniox-async
    litellm_params:
      model: soniox/stt-async-v6
      api_key: os.environ/SONIOX_API_KEY
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=soniox-async \
  -F file=@lecture.wav
```

## Realtime Transcription

<SinceVersion v="1.109.0" />

The proxy serves Soniox's real time models (whose names all start with `stt-rt-`) over its OpenAI compatible `/v1/realtime` WebSocket. The clients are using the OpenAI Realtime transcription protocol and LiteLLM is passing the audio on to Soniox's streaming API.

### 1. Add the model to your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: soniox-rt
    litellm_params:
      model: soniox/stt-rt-v6
      api_key: os.environ/SONIOX_API_KEY
      enable_speaker_diarization: false
      context:
        terms: ["LiteLLM"]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

`api_key` falls back to `SONIOX_API_KEY`. `api_base` is the Soniox WebSocket URL and defaults to `wss://stt-rt.soniox.com/transcribe-websocket`. These Soniox options can be set in `litellm_params` as the deployment defaults: `language_hints`, `language_hints_strict`, `enable_language_identification`, `enable_speaker_diarization`, `context`, `translation`, `client_reference_id`, `max_endpoint_delay_ms`, `endpoint_sensitivity` and `endpoint_latency_adjustment_level`.

### 2. Configure the session

Send a `session.update` prior to the audio. The input audio must be mono PCM16 and the sample rate defaults to 24 kHz.

```json
{
  "type": "session.update",
  "session": {
    "type": "transcription",
    "audio": {
      "input": {
        "format": {"type": "audio/pcm", "rate": 16000},
        "transcription": {
          "language": "es",
          "prompt": "UN Security Council briefing",
          "context": {"terms": ["Gaza", "Rafah"]},
          "enable_speaker_diarization": true,
          "enable_language_identification": true
        }
      }
    }
  }
}
```

A client can set these fields under `transcription` for its own session. All fields bar `language` require a more recent proxy <SinceVersion v="1.117.0" />.

| Field | Rules |
| --- | --- |
| `language` | Sent to Soniox as the initial language hint, ahead of the deployment's `language_hints`. Ignored when the deployment sets `language_hints_strict` with its own hints. |
| `prompt` | A string. LiteLLM sends it as Soniox context `text`, added after the deployment's context text. |
| `context` | A string sent as context `text`, or an object containing only `general`, `text`, `terms` and `translation_terms`. Each section is added to the deployment's context and duplicate entries are sent once. |
| `enable_speaker_diarization` | `true` or `false`. Overrides the deployment's setting. |
| `enable_language_identification` | `true` or `false`. Overrides the deployment's setting. |

A setting with the wrong type is omitted, the rest of the update is applied and the client receives an `error` event which will list what was left out. With [`drop_params`](/docs/completion/drop_params) set on the deployment LiteLLM will omit it and just log a warning.

Soniox caps context at 8k tokens. If LiteLLM estimates that the sum of the session's prompt and context plus the deployment's context exceeds that limit it will drop the session's prompt and context, retain the deployment's context and log a warning.

Soniox charges for context as text, so LiteLLM adds that cost to the session's spend and budgets on top of the audio time <SinceVersion v="1.117.0" />. The deployment's context, the session's prompt and context all count, once per session, and `translation_terms` count only when the deployment sets `translation`. Soniox returns no token count for context, so LiteLLM estimates it and prices it at the model's `input_cost_per_token`. A context section set to `null` is treated as absent.

The first `session.update` or audio append kicks off the Soniox stream. Any subsequent `session.update` that changes the prompt, the context or either flag results in a `Soniox realtime can't change the session once the stream has started` error. With `drop_params` LiteLLM just ignores the change and logs a warning. You need to open a new session to use different settings.

### 3. Read transcripts

With diarization or language identification on, each `conversation.item.input_audio_transcription.delta` event will have the `speaker` and `language` Soniox reported for that text. The `conversation.item.input_audio_transcription.completed` event has a `segments` list which splits the transcript at each change of speaker or language.

```json
{
  "type": "conversation.item.input_audio_transcription.completed",
  "transcript": "Hi doctor Salam Hi",
  "segments": [
    {"speaker": "1", "language": "en", "text": "Hi doctor"},
    {"speaker": "2", "language": "fa", "text": "Salam"},
    {"speaker": "1", "language": "en", "text": "Hi"}
  ]
}
```
