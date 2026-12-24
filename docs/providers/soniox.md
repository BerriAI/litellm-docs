---
title: "Soniox Speech to Text with LiteLLM"
sidebar_label: "Soniox"
description: "Transcribe audio with Soniox using litellm.transcription(), the OpenAI-compatible /audio/transcriptions endpoint, or live over the /v1/realtime WebSocket on the LiteLLM AI Gateway."
---

# Soniox

LiteLLM supports Soniox's async speech-to-text API for recordings, and the proxy streams live audio to Soniox over the OpenAI-compatible `/v1/realtime` WebSocket ([see below](#realtime-transcription)).

| Property | Details |
|-------|-------|
| Description | Soniox transcribes recorded and live speech, with speaker diarization and language identification. |
| Provider Route on LiteLLM | `soniox/` |
| Supported Models | `soniox/stt-async-v6` for recordings, `soniox/stt-rt-v6` for realtime |
| Provider Doc | [Soniox speech-to-text ↗](https://soniox.com/docs/stt/async/async-transcription) |
| Supported OpenAI Endpoints | `/audio/transcriptions`, `/realtime` (transcription only, proxy) |

Set `SONIOX_API_KEY` to your Soniox key or pass `api_key`. To use a different provider host for recordings, set `SONIOX_API_BASE` or pass `api_base`. The default host is `https://api.soniox.com`.

## Quick Start

```python
import os
from pathlib import Path

import litellm

os.environ["SONIOX_API_KEY"] = ""

result = litellm.transcription(model="soniox/stt-async-v6", file=Path("lecture.wav"), language="en")
print(result.text)
```

`language` is sent to Soniox as a language hint. `response_format` is handled by LiteLLM.

## LiteLLM Proxy Usage

Save this as `config.yaml`, set `SONIOX_API_KEY` and `LITELLM_MASTER_KEY`, and start the proxy with `litellm --config config.yaml`.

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

The proxy serves Soniox realtime models, whose names start with `stt-rt-`, over its OpenAI-compatible `/v1/realtime` WebSocket. Clients use the OpenAI Realtime transcription protocol, and LiteLLM passes the audio to Soniox's streaming API.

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

`api_key` falls back to `SONIOX_API_KEY`. `api_base` is the Soniox WebSocket URL and defaults to `wss://stt-rt.soniox.com/transcribe-websocket`. These Soniox options can be set in `litellm_params` as the deployment's defaults: `language_hints`, `language_hints_strict`, `enable_language_identification`, `enable_speaker_diarization`, `context`, `translation`, `client_reference_id`, `max_endpoint_delay_ms`, `endpoint_sensitivity` and `endpoint_latency_adjustment_level`.

### 2. Configure the session

Send a `session.update` before the audio. Input audio must be mono PCM16, and the sample rate defaults to 24 kHz.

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

A client can set these fields under `transcription` for its own session:

| Field | Rules |
| --- | --- |
| `language` | Sent to Soniox as the first language hint, ahead of the deployment's `language_hints`. Ignored when the deployment sets `language_hints_strict` with its own hints. |
| `prompt` | A string. LiteLLM sends it as Soniox context `text`, added after the deployment's context text. |
| `context` | A string, sent as context `text`, or an object with only `general`, `text`, `terms` and `translation_terms`. Each section is added to the deployment's context, and repeated entries are sent once. |
| `enable_speaker_diarization` | `true` or `false`. Overrides the deployment's setting. |
| `enable_language_identification` | `true` or `false`. Overrides the deployment's setting. |

A setting with the wrong type is left out, the rest of the update applies, and the client gets an `error` event that lists what was left out. With [`drop_params`](/docs/completion/drop_params) set on the deployment, LiteLLM leaves it out and only logs a warning.

Soniox limits context to 8,000 tokens. When LiteLLM estimates that the session's prompt and context, together with the deployment's context, are over that limit, it leaves the session's prompt and context out, keeps the deployment's context, and logs a warning.

The first `session.update` or audio append starts the Soniox stream. After that, a `session.update` that changes the prompt, the context or either flag returns the error `Soniox realtime can't change the session once the stream has started`. With `drop_params`, LiteLLM ignores the change and logs a warning. Open a new session to use different settings.

### 3. Read transcripts

With diarization or language identification on, each `conversation.item.input_audio_transcription.delta` event carries the `speaker` and `language` Soniox reported for that text. The `conversation.item.input_audio_transcription.completed` event has a `segments` list that splits the transcript wherever the speaker or language changes.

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
