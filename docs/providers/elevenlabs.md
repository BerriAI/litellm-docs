---
title: "ElevenLabs Speech API with LiteLLM: STT and TTS"
sidebar_label: "ElevenLabs"
description: "Transcribe audio with ElevenLabs Scribe and generate speech with Eleven v3 or Multilingual v2 from the Python SDK or AI Gateway, with OpenAI voice mapping."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# ElevenLabs

ElevenLabs provides high-quality AI voice technology, including speech-to-text capabilities through their transcription API.

| Property | Details |
|----------|---------|
| Description | ElevenLabs offers advanced AI voice technology with speech-to-text transcription and text-to-speech capabilities that support multiple languages and speaker diarization. |
| Provider Route on LiteLLM | `elevenlabs/` |
| Provider Doc | [ElevenLabs API ↗](https://elevenlabs.io/docs/api-reference) |
| Supported Endpoints | `/audio/transcriptions`, `/audio/speech`, `/v1/realtime` |

## Quick Start

### LiteLLM Python SDK

<Tabs>
<TabItem value="basic" label="Basic Usage">

```python showLineNumbers title="Basic audio transcription with ElevenLabs"
import litellm

# Transcribe audio file
with open("audio.mp3", "rb") as audio_file:
    response = litellm.transcription(
        model="elevenlabs/scribe_v1",
        file=audio_file,
        api_key="your-elevenlabs-api-key"  # or set ELEVENLABS_API_KEY env var
    )

print(response.text)
```

</TabItem>

<TabItem value="advanced" label="Advanced Features">

```python showLineNumbers title="Audio transcription with advanced features"
import litellm

# Transcribe with speaker diarization and language specification
with open("audio.wav", "rb") as audio_file:
    response = litellm.transcription(
        model="elevenlabs/scribe_v1",
        file=audio_file,
        language="en",           # Language hint (maps to language_code)
        temperature=0.3,         # Control randomness in transcription
        diarize=True,           # Enable speaker diarization
        api_key="your-elevenlabs-api-key"
    )

print(f"Transcription: {response.text}")
print(f"Language: {response.language}")

# Access word-level timestamps if available
if hasattr(response, 'words') and response.words:
    for word_info in response.words:
        print(f"Word: {word_info['word']}, Start: {word_info['start']}, End: {word_info['end']}")
```

</TabItem>

<TabItem value="async" label="Async Usage">

```python showLineNumbers title="Async audio transcription"
import litellm
import asyncio

async def transcribe_audio():
    with open("audio.mp3", "rb") as audio_file:
        response = await litellm.atranscription(
            model="elevenlabs/scribe_v1",
            file=audio_file,
            api_key="your-elevenlabs-api-key"
        )
    
    return response.text

# Run async transcription
result = asyncio.run(transcribe_audio())
print(result)
```

</TabItem>
</Tabs>

### LiteLLM Proxy

#### 1. Configure your proxy

<Tabs>
<TabItem value="config-yaml" label="config.yaml">

```yaml showLineNumbers title="ElevenLabs configuration in config.yaml"
model_list:
  - model_name: elevenlabs-transcription
    litellm_params:
      model: elevenlabs/scribe_v1
      api_key: os.environ/ELEVENLABS_API_KEY

general_settings:
  master_key: your-master-key
```

</TabItem>

<TabItem value="env-vars" label="Environment Variables">

```bash showLineNumbers title="Required environment variables"
export ELEVENLABS_API_KEY="your-elevenlabs-api-key"
export LITELLM_MASTER_KEY="your-master-key"
```

</TabItem>
</Tabs>

#### 2. Start the proxy

```bash showLineNumbers title="Start LiteLLM proxy server"
litellm --config config.yaml

# Proxy will be available at http://localhost:4000
```

#### 3. Make transcription requests

<Tabs>
<TabItem value="curl" label="Curl">

```bash showLineNumbers title="Audio transcription with curl"
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: multipart/form-data" \
  -F file="@audio.mp3" \
  -F model="elevenlabs-transcription" \
  -F language="en" \
  -F temperature="0.3"
```

</TabItem>

<TabItem value="openai-sdk" label="OpenAI Python SDK">

```python showLineNumbers title="Using OpenAI SDK with LiteLLM proxy"
from openai import OpenAI

# Initialize client with your LiteLLM proxy URL
client = OpenAI(
    base_url="http://localhost:4000",
    api_key="your-litellm-api-key"
)

# Transcribe audio file
with open("audio.mp3", "rb") as audio_file:
    response = client.audio.transcriptions.create(
        model="elevenlabs-transcription",
        file=audio_file,
        language="en",
        temperature=0.3,
        # ElevenLabs-specific parameters
        diarize=True,
        speaker_boost=True,
        custom_vocabulary="technical,AI,machine learning"
    )

print(response.text)
```

</TabItem>

<TabItem value="javascript" label="JavaScript/Node.js">

```javascript showLineNumbers title="Audio transcription with JavaScript"
import OpenAI from 'openai';
import fs from 'fs';

const openai = new OpenAI({
  baseURL: 'http://localhost:4000',
  apiKey: 'your-litellm-api-key'
});

async function transcribeAudio() {
  const response = await openai.audio.transcriptions.create({
    file: fs.createReadStream('audio.mp3'),
    model: 'elevenlabs-transcription',
    language: 'en',
    temperature: 0.3,
    diarize: true,
    speaker_boost: true
  });

  console.log(response.text);
}

transcribeAudio();
```

</TabItem>
</Tabs>

## Response Format

ElevenLabs returns transcription responses in OpenAI-compatible format:

```json showLineNumbers title="Example transcription response"
{
  "text": "Hello, this is a sample transcription with multiple speakers.",
  "task": "transcribe",
  "language": "en",
  "words": [
    {
      "word": "Hello",
      "start": 0.0,
      "end": 0.5
    },
    {
      "word": "this",
      "start": 0.5,
      "end": 0.8
    }
  ]
}
```

### Common Issues

1. **Invalid API Key**: Ensure `ELEVENLABS_API_KEY` is set correctly

## Realtime Transcription (Scribe v2 Realtime)

<SinceVersion v="1.113.0" />

LiteLLM routes `scribe_v2_realtime` and `scribe_v3_live` via the proxy's `/v1/realtime` WebSocket which is OpenAI compatible. The client speaks the OpenAI Realtime transcription protocol and LiteLLM opens up the ElevenLabs Realtime speech-to-text socket on the first `session.update` from the client. The audio is then passed through and the ElevenLabs transcripts are mapped back to OpenAI events. Both models are realtime only and use the same settings and events so every example below will work with `elevenlabs/scribe_v3_live` in place of `elevenlabs/scribe_v2_realtime`. `scribe_v3_live` requires a LiteLLM version that has it in the model cost map. For file transcription use `scribe_v2` on `/audio/transcriptions`.

### 1. Add the model to your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: scribe-realtime
    litellm_params:
      model: elevenlabs/scribe_v2_realtime
      api_key: os.environ/ELEVENLABS_API_KEY
      # optional ElevenLabs settings
      keyterms: ["LiteLLM", "Scribe"]
      no_verbatim: true
      vad_silence_threshold_secs: 1.2
```

`api_key` falls back to `ELEVENLABS_API_KEY` and is sent only in the `xi-api-key` header. `api_base` is optional and falls back to `ELEVENLABS_API_BASE`; set it to a regional host such as `https://api.eu.residency.elevenlabs.io`. It must be an absolute `https://` or `wss://` URL; LiteLLM keeps its host and port and replaces the path with `/v1/speech-to-text/realtime`. Embedded credentials and URL fragments are rejected.

These optional `litellm_params` become ElevenLabs session settings. Invalid values fail the session before anything is sent to ElevenLabs.

| Setting | Type | Effect |
| --- | --- | --- |
| `keyterms` | list of strings | Bias recognition toward these terms |
| `secondary_languages` | list of ISO language codes | Additional languages to expect |
| `no_verbatim` | bool | Remove filler words and disfluencies |
| `filter_background_audio` | bool | Suppress background audio |
| `vad_threshold` | number, at least 0 | Voice activity detection threshold |
| `vad_silence_threshold_secs` | number, at least 0 | Silence that ends a VAD segment |
| `min_speech_duration_ms` | integer, at least 0 | Shortest speech that counts |
| `min_silence_duration_ms` | integer, at least 0 | Shortest silence that counts |
| `enable_logging` | bool | `false` turns on ElevenLabs zero retention mode, which ElevenLabs limits to enterprise accounts |

```bash showLineNumbers title="Start LiteLLM Proxy"
litellm --config config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 2. Connect

```text
ws://localhost:4000/v1/realtime?model=scribe-realtime
```

Authenticate with `Authorization: Bearer <proxy key>`. LiteLLM sends `session.created` right away with default settings (24 kHz PCM, server VAD); nothing is sent to ElevenLabs yet.

### 3. Configure the session

Send one `session.update` (or `transcription_session.update`). LiteLLM opens the ElevenLabs session with these settings and sends `session.updated`, with the same session id, once ElevenLabs accepts it. Later updates are ignored. Audio sent before `session.updated` is buffered and replayed, so you can start streaming right away. If no `session.update` arrives and the buffer fills up (200 messages or 10 MB), later audio is dropped until the update arrives.

```json showLineNumbers title="session.update"
{
  "type": "session.update",
  "session": {
    "type": "transcription",
    "audio": {
      "input": {
        "format": {"type": "audio/pcm", "rate": 24000},
        "turn_detection": {"type": "server_vad"},
        "transcription": {"model": "scribe_v2_realtime", "language": "en"}
      }
    }
  }
}
```

| Field | Rules |
| --- | --- |
| `format` | `type` must be `audio/pcm` and `channels` must be `1`. `rate` must be `8000`, `16000`, `22050`, `24000`, `44100` or `48000`; omitted means 24 kHz. |
| `transcription.model` | Optional. Only the model of the deployment itself is accepted (with or without the `elevenlabs/` prefix) e.g. `scribe_v2_realtime` or `elevenlabs/scribe_v2_realtime`. Any other value (the proxy alias included) is rejected or simply ignored if [`drop_params`](/docs/completion/drop_params) is set. |
| `transcription.language` | Optional ISO 639-1 or ISO 639-3 code. Region suffixes are dropped, so `en-US` becomes `en`. |
| `turn_detection` | Omitted or `{"type": "server_vad"}` selects ElevenLabs VAD commits; `null` selects manual commits. Any other `type` is rejected, or falls back to server VAD when [`drop_params`](/docs/completion/drop_params) is set. |
| Beta layout | `input_audio_format: "pcm16"` plus `input_audio_transcription` is accepted at 24 kHz. |

An invalid `session.update` (bad format, rate, model, language or turn detection type) gets an `error` event of type `invalid_request_error` that names the problem, and then the connection closes. Invalid audio after setup, such as invalid base64 or an odd number of PCM bytes, closes the same way.

### 4. Stream audio

`input_audio_buffer.append` carries base64 mono PCM16 at the configured rate. LiteLLM forwards it as ElevenLabs `input_audio_chunk` messages, splitting large appends into chunks of at most 32000 bytes. `input_audio_buffer.commit` and `input_audio_buffer.end` commit the audio sent since the last commit, in either mode. A commit with no new audio is not forwarded, because ElevenLabs closes the session on an empty commit. ElevenLabs also closes the session on a commit with less than 0.3 s of new audio, so LiteLLM pads a shorter commit or clear with silence up to 0.3 s, and that silence is billed like other audio. A commit whose audio has no speech still gets a `completed` event, with an empty transcript. `input_audio_buffer.clear` commits the pending audio and drops that segment's transcript, so the next `completed` event covers only audio sent after the clear. Each clear drops only the transcript of its own segment, even when the transcript of an earlier commit has not arrived yet. The cleared audio is still billed. Once ElevenLabs answers the cleared segment, LiteLLM sends `input_audio_buffer.speech_stopped` if that segment already got `speech_started`, and then `input_audio_buffer.cleared`. A clear with no new audio since the last commit sends nothing. Every other client event, including `response.create`, is dropped.

With server VAD, ElevenLabs commits a segment after a pause of `vad_silence_threshold_secs`, so keep streaming audio (silence included) in real time, or send `input_audio_buffer.commit` to commit at once.

### 5. Read transcripts

| Event | Fields | When |
| --- | --- | --- |
| `session.created` | `session.type: transcription`, default 24 kHz server VAD settings | On connect |
| `session.updated` | Effective settings, same `session.id` | After ElevenLabs accepts your `session.update` |
| `input_audio_buffer.speech_started` | `item_id` | First partial transcript of a segment |
| `conversation.item.input_audio_transcription.delta` | `item_id`, `content_index: 0`, `delta` | New confirmed words, and the rest of the segment on commit |
| `input_audio_buffer.speech_stopped` | `item_id` | The segment is committed or cleared |
| `conversation.item.input_audio_transcription.completed` | `item_id`, `content_index: 0`, `transcript`, `usage: {"type": "duration", "seconds": 7.57}` | Final transcript for the segment |
| `input_audio_buffer.cleared` | | ElevenLabs answered the segment an `input_audio_buffer.clear` committed |
| `error` | `error.type`, `error.message: ElevenLabs realtime transcription failed: <type>` | ElevenLabs reported an error such as `auth_error` or `quota_exceeded` |

ElevenLabs keeps revising the last word of each partial transcript, so a delta carries a word only after a later partial confirms it. When the segment is committed, LiteLLM sends the rest of the transcript as a last delta before `speech_stopped`, so the deltas of a segment add up to its `completed` transcript. For text without spaces, such as Chinese and Japanese, and for text whose last word has no spaces, such as Japanese with an English word in it, a delta carries the characters two partials agree on, minus the last character and any trailing punctuation, which ElevenLabs often revises. If ElevenLabs revises text a delta already carried, later deltas continue from the same word or character position, so the joined deltas can differ from `completed` in the revised words. A revision that changes the number of words, such as `twenty five` becoming `$25`, can make the next delta skip or repeat a word. The `completed` transcript is the authoritative text for the segment.

`error.type` is `invalid_request_error` for errors the client causes (`auth_error`, `quota_exceeded`, `rate_limited`, `invalid_request`, `input_error`, `commit_throttled`, `unaccepted_terms`, `queue_overflow`, `session_time_limit_exceeded`, `chunk_size_exceeded` and `insufficient_audio_activity`), and `server_error` for every other ElevenLabs error. ElevenLabs closes the session after every error. An invalid ElevenLabs key arrives as an `error` event with `auth_error`, followed by a normal close, and the session is logged as a failure rather than a success. If LiteLLM cannot open the ElevenLabs socket at all (a network failure, a timeout or an HTTP rejection of the handshake), the proxy closes the client connection with code `1011` and a reason such as `ElevenLabs realtime connection failed (HTTP 403)`.

### Health checks

Health checks for `scribe_v2_realtime` and `scribe_v3_live` open the ElevenLabs realtime socket with the deployment's settings and then just wait for `session_started` with no audio being sent at all so they're free. A rejected key or a socket that closes first will mark the deployment as unhealthy with the ElevenLabs error (e.g. `ElevenLabs realtime transcription failed: auth_error`).

### Pricing and usage

Scribe v2 Realtime and Scribe v3 Live are priced per second of input audio (`input_cost_per_second` in the model cost map). `usage.seconds` is the audio (including silence) that gets sent to ElevenLabs since the last `completed` event. Audio that comes after the final `completed` event is billed when the session ends. When the deployment sets `keyterms`, each second is also billed at the keyterm prompting add-on rate (`elevenlabs/scribe_v2_realtime/keyterms` or `elevenlabs/scribe_v3_live/keyterms` in the model cost map). Deployment custom pricing only replaces the base rate, the add-on rate is always taken from the cost map.

### Example Python client

Server VAD: configure, stream a mono PCM16 WAV file in 100 ms chunks in real time, add silence so ElevenLabs commits, then print transcript events.

```python showLineNumbers title="Scribe v2 Realtime client"
import asyncio
import base64
import json
import os
import wave

import websockets

URL = "ws://localhost:4000/v1/realtime?model=scribe-realtime"
HEADERS = {"Authorization": f'Bearer {os.environ["LITELLM_API_KEY"]}'}


async def main():
    with wave.open("speech.wav") as w:  # mono PCM16
        rate, audio = w.getframerate(), w.readframes(w.getnframes())
    step = rate * 2 // 10
    async with websockets.connect(URL, additional_headers=HEADERS) as ws:
        await ws.send(json.dumps({
            "type": "session.update",
            "session": {
                "type": "transcription",
                "audio": {"input": {
                    "format": {"type": "audio/pcm", "rate": rate},
                    "turn_detection": {"type": "server_vad"},
                    "transcription": {"model": "scribe_v2_realtime"},
                }},
            },
        }))

        async def send_audio():
            for i in range(0, len(audio), step):
                chunk = base64.b64encode(audio[i : i + step]).decode()
                await ws.send(json.dumps({"type": "input_audio_buffer.append", "audio": chunk}))
                await asyncio.sleep(0.1)
            silence = base64.b64encode(b"\x00\x00" * rate * 3).decode()
            await ws.send(json.dumps({"type": "input_audio_buffer.append", "audio": silence}))

        sender = asyncio.create_task(send_audio())
        async for raw in ws:
            event = json.loads(raw)
            if event["type"].endswith(".delta"):
                print(event["delta"], end="", flush=True)
            elif event["type"].endswith(".completed"):
                print("\n" + event["transcript"], event.get("usage"))
                break
            elif event["type"] == "error":
                print(event["error"])
                break
        sender.cancel()


asyncio.run(main())
```

## Realtime Speech (Eleven v4 Turbo)

<SinceVersion v="1.117.0" />

LiteLLM routes `eleven_v4_turbo` through the proxy's `/v1/realtime` WebSocket so that an app can send text as it's being generated and play the audio before it's finished sending. The client is speaking the OpenAI Realtime protocol, and LiteLLM opens up the [ElevenLabs Text to Dialogue WebSocket](https://elevenlabs.io/docs/api-reference/text-to-dialogue/ttd-websocket) and maps the audio back to OpenAI events. Scribe deployments on that same endpoint will still transcribe audio.

### 1. Add the model to your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: narrator
    litellm_params:
      model: elevenlabs/eleven_v4_turbo
      api_key: os.environ/ELEVENLABS_API_KEY
      voice: os.environ/ELEVENLABS_VOICE_ID
      output_format: pcm_24000
    model_info:
      mode: realtime
```

The ElevenLabs key requires Text to Speech permissions. `voice` is an ElevenLabs voice ID or a LiteLLM voice name (e.g. `alloy`) and defaults to the `alloy` mapping (the ElevenLabs voice Rachel). `session.created` reports which voice ID is in use. The deployment will also accept `language_code`, `seed`, `apply_text_normalization` and `enable_logging`, and `api_base` takes a regional HTTPS or WSS host. `drop_params: true` can be set to drop the settings that ElevenLabs can't apply with a warning rather than just reject them.

### 2. Connect

```
ws://localhost:4000/v1/realtime?model=narrator
```

Send the LiteLLM key as `Authorization: Bearer $LITELLM_API_KEY`. The proxy will send back a `session.created` once the connection is established. A connection with `intent=transcription` will be refused with an `invalid_request_error`, as that model speaks text rather than transcribing audio.

### 3. Pick a voice (optional)

To select a voice from the client, send this prior to the first text.

```json
{"type": "session.update", "session": {"audio": {"output": {"voice": "<VOICE_ID>"}}}}
```

The proxy registers one voice per connection and responds to every `session.update` that keeps that voice with a `session.updated`. A voice change requires a new connection. ElevenLabs sends nothing back when it accepts a voice, so `session.updated` is the one that confirms LiteLLM's own config and an unknown voice ID comes back later as an `error` event with a `voice_not_found`. Any settings that ElevenLabs can't apply (e.g. `instructions` or a different output format) will get an `error` event unless `drop_params` is set, and the same applies to the options on `response.create`.

### 4. Send text

Send each fragment as a user message with `input_text` content, including the spaces between the words.

```json
{"type": "conversation.item.create", "item": {"type": "message", "role": "user", "content": [{"type": "input_text", "text": "Welcome to the show. "}]}}
```

ElevenLabs starts speaking once it has sufficient text buffered. Send `response.create` to speak the remainder of the turn immediately, and the next chunk of text will start a new turn. Send `session.close` to speak whatever is left and then end the connection, and keep reading until the socket closes to get the final audio. There's no way to stop a turn once `response.create` has been sent, as the ElevenLabs socket has no cancel message, so you just close the connection to stop the speech.

LiteLLM keeps the ElevenLabs socket alive whilst the client is quiet, and after 5 minutes of no client messages it sends ElevenLabs the same close as `session.close`, which allows a turn that's still being generated to finish first. Send `{"keep_alive":true}` to keep the connection alive for longer when the client is quiet. Once ElevenLabs has started speaking a turn, it will drop any more text added to that turn that has been sitting around for about a minute without `response.create` or `flush`. So a close after that, either by the client or by the idle limit, will end the turn with a `something_went_wrong` error and that text will not be spoken and will not be billed.

### 5. Read audio

| Event | Contents |
|-------|----------|
| `response.output_audio.delta` | `delta` is base64 audio in the deployment's `output_format` |
| `response.output_audio.done` | ElevenLabs finished the turn's audio |
| `response.done` | `response.usage.input_characters` is the turn's character count |
| `error` | `error.type` and `error.message`, for example `voice_not_found` or `rate_limit_exceeded` |

### Guardrails

If a guardrail is screening the session's typed input then LiteLLM will hold on to the turn's text until the client ends the turn with one of `response.create`, `session.close`, `{"flush":true}`, or `{"close_socket":true}`, and will screen it as a single message. A `{"keep_alive":true}` sent in between, or a `response.create` that is refused with an error, will leave the text held. A blocked phrase that is split across messages will be caught, and a masking guardrail will mask the entire turn, though audio for that turn will only start after that event. A blocked turn will get an `error` event with a `guardrail_violation`, and nothing from that will be spoken or billed. A held turn is capped at 10 MB, and any text item that exceeds that cap will get a `held_text_too_large` error and will not be added. Sessions without such a guardrail will still stream audio prior to the end of the turn. Eleven v4 will perform text in square brackets as an audio tag, so a masking guardrail's bracketed placeholder (e.g. `[EMAIL]`) will come out as a sound rather than be read aloud.

### Health checks

With `model_info.mode: realtime` the health checks open the ElevenLabs socket, register the voice and close it without saying a single piece of text, so they're free. Deployments without it will have the HTTP speech health check.

### Pricing and usage

Eleven v4 Turbo is priced on a per character basis (`input_cost_per_character` in the model cost map). LiteLLM counts the characters it forwards (including spaces), as it has no billing receipt from the socket to go on, so the spend is an estimate and may vary from ElevenLabs' own usage by a few characters. If a client disconnects mid-turn, the estimate will include the text that has already been sent with `response.create` or `session.close` and the unflushed text that ElevenLabs had started to speak or that had reached approximately 40 characters and 8 words (ElevenLabs starts to generate audio at this point). Shorter unflushed text which had not generated any audio is not included. Characters do not count against the key's tokens per minute limit, and the key budget is checked at the time of session open.

### Example Python client

Send two fragments, close the session, and write the audio to a mono 24 kHz WAV file.

```python showLineNumbers title="Eleven v4 Turbo realtime client"
import asyncio
import base64
import json
import os
import wave

import websockets

URL = "ws://localhost:4000/v1/realtime?model=narrator"
HEADERS = {"Authorization": f'Bearer {os.environ["LITELLM_API_KEY"]}'}


async def main():
    async with websockets.connect(URL, additional_headers=HEADERS) as ws:
        async def send_text():
            for text in ("Welcome to the show. ", "Here is today's first story."):
                item = {"type": "message", "role": "user", "content": [{"type": "input_text", "text": text}]}
                await ws.send(json.dumps({"type": "conversation.item.create", "item": item}))
            await ws.send(json.dumps({"type": "session.close"}))

        with wave.open("speech.wav", "wb") as audio:
            audio.setparams((1, 2, 24000, 0, "NONE", "NONE"))
            async for raw in ws:
                event = json.loads(raw)
                if event["type"] == "session.created":
                    await send_text()
                elif event["type"] == "response.output_audio.delta":
                    audio.writeframesraw(base64.b64decode(event["delta"]))
                elif event["type"] == "response.done":
                    print(event["response"]["usage"])
                elif event["type"] == "error":
                    print(event["error"])
                    break


asyncio.run(main())
```

---

## Text-to-Speech (TTS)

ElevenLabs provides high-quality text-to-speech capabilities through their TTS API, supporting multiple voices, languages, and audio formats.

### Overview

| Property | Details |
|----------|---------|
| Description | Convert text to natural-sounding speech using ElevenLabs' advanced TTS models |
| Provider Route on LiteLLM | `elevenlabs/` |
| Supported Operations | `/audio/speech` |
| Link to Provider Doc | [ElevenLabs TTS API ↗](https://elevenlabs.io/docs/api-reference/text-to-speech) |

### Supported Models

| Model | Route | Description |
|-------|-------|-------------|
| Eleven v3 | `elevenlabs/eleven_v3` | Most expressive model. 70+ languages, audio tags support for sound effects and pauses. |
| Eleven Multilingual v2 | `elevenlabs/eleven_multilingual_v2` | Default TTS model. 29 languages, stable and production-ready. |

### Quick Start

#### LiteLLM Python SDK

```python showLineNumbers title="ElevenLabs Text-to-Speech with SDK"
import litellm
import os

os.environ["ELEVENLABS_API_KEY"] = "your-elevenlabs-api-key"

# Basic usage with voice mapping
audio = litellm.speech(
    model="elevenlabs/eleven_multilingual_v2",
    input="Testing ElevenLabs speech from LiteLLM.",
    voice="alloy",  # Maps to ElevenLabs voice ID automatically
)

# Save audio to file
with open("test_output.mp3", "wb") as f:
    f.write(audio.read())
```

#### Using Eleven v3 with Audio Tags

Eleven v3 supports [audio tags](https://elevenlabs.io/docs/overview/capabilities/text-to-speech#audio-tags) for adding sound effects and pauses directly in the text:

```python showLineNumbers title="Eleven v3 with audio tags"
import litellm
import os

os.environ["ELEVENLABS_API_KEY"] = "your-elevenlabs-api-key"

audio = litellm.speech(
    model="elevenlabs/eleven_v3",
    input='Welcome back. <sfx>applause</sfx> Today we have a special guest. <pause duration="1.5s"/> Let me introduce them.',
    voice="alloy",
)

with open("eleven_v3_output.mp3", "wb") as f:
    f.write(audio.read())
```

#### Advanced Usage: Overriding Parameters and ElevenLabs-Specific Features

```python showLineNumbers title="Advanced TTS with custom parameters"
import litellm
import os

os.environ["ELEVENLABS_API_KEY"] = "your-elevenlabs-api-key"

# Example showing parameter overriding and ElevenLabs-specific parameters
audio = litellm.speech(
    model="elevenlabs/eleven_multilingual_v2",
    input="Testing ElevenLabs speech from LiteLLM.",
    voice="alloy",  # Can use mapped voice name or raw ElevenLabs voice_id
    response_format="pcm",  # Maps to ElevenLabs output_format
    speed=1.1,  # Maps to voice_settings.speed
    # ElevenLabs-specific parameters - passed directly to API
    pronunciation_dictionary_locators=[
        {"pronunciation_dictionary_id": "dict_123", "version_id": "v1"}
    ],
    model_id="eleven_multilingual_v2",  # Override model if needed
)

# Save audio to file
with open("test_output.mp3", "wb") as f:
    f.write(audio.read())
```

### Voice Mapping

LiteLLM automatically maps common OpenAI voice names to ElevenLabs voice IDs:

| OpenAI Voice | ElevenLabs Voice ID | Description |
|--------------|---------------------|-------------|
| `alloy` | `21m00Tcm4TlvDq8ikWAM` | Rachel - Neutral and balanced |
| `amber` | `5Q0t7uMcjvnagumLfvZi` | Paul - Warm and friendly |
| `ash` | `AZnzlk1XvdvUeBnXmlld` | Domi - Energetic |
| `august` | `D38z5RcWu1voky8WS1ja` | Fin - Professional |
| `blue` | `2EiwWnXFnvU5JabPnv8n` | Clyde - Deep and authoritative |
| `coral` | `9BWtsMINqrJLrRacOk9x` | Aria - Expressive |
| `lily` | `EXAVITQu4vr4xnSDxMaL` | Sarah - Friendly |
| `onyx` | `29vD33N1CtxCmqQRPOHJ` | Drew - Strong |
| `sage` | `CwhRBWXzGAHq8TQ4Fs17` | Roger - Calm |
| `verse` | `CYw3kZ02Hs0563khs1Fj` | Dave - Conversational |

**Using Custom Voice IDs**: You can also pass any ElevenLabs voice ID directly. If the voice name is not in the mapping, LiteLLM will use it as-is:

```python showLineNumbers title="Using custom ElevenLabs voice ID"
audio = litellm.speech(
    model="elevenlabs/eleven_multilingual_v2",
    input="Testing with a custom voice.",
    voice="21m00Tcm4TlvDq8ikWAM",  # Direct ElevenLabs voice ID
)
```

### Response Format Mapping

LiteLLM maps OpenAI response formats to ElevenLabs output formats:

| OpenAI Format | ElevenLabs Format |
|---------------|-------------------|
| `mp3` | `mp3_44100_128` |
| `pcm` | `pcm_44100` |
| `opus` | `opus_48000_128` |

You can also pass ElevenLabs-specific output formats directly using the `output_format` parameter.

### Supported Parameters

```python showLineNumbers title="All Supported Parameters"
audio = litellm.speech(
    model="elevenlabs/eleven_multilingual_v2",  # Required
    input="Text to convert to speech",           # Required
    voice="alloy",                               # Required: Voice selection (mapped or raw ID)
    response_format="mp3",                      # Optional: Audio format (mp3, pcm, opus)
    speed=1.0,                                  # Optional: Speech speed (maps to voice_settings.speed)
    # ElevenLabs-specific parameters (passed directly):
    model_id="eleven_multilingual_v2",           # Optional: Override model
    voice_settings={                             # Optional: Voice customization
        "stability": 0.5,
        "similarity_boost": 0.75,
        "speed": 1.0
    },
    pronunciation_dictionary_locators=[         # Optional: Custom pronunciation
           {"pronunciation_dictionary_id": "dict_123", "version_id": "v1"}
    ],
)
```

### LiteLLM Proxy

#### 1. Configure your proxy

```yaml showLineNumbers title="ElevenLabs TTS configuration in config.yaml"
model_list:
  - model_name: elevenlabs-tts
    litellm_params:
      model: elevenlabs/eleven_multilingual_v2
      api_key: os.environ/ELEVENLABS_API_KEY

general_settings:
  master_key: your-master-key
```

#### 2. Make TTS requests

##### Simple Usage (OpenAI Parameters)

You can use standard OpenAI-compatible parameters without any provider-specific configuration:

```bash showLineNumbers title="Simple TTS request with curl"
curl http://localhost:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "elevenlabs-tts",
    "input": "Testing ElevenLabs speech via the LiteLLM proxy.",
    "voice": "alloy",
    "response_format": "mp3"
  }' \
  --output speech.mp3
```

```python showLineNumbers title="Simple TTS with OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="your-litellm-api-key"
)

response = client.audio.speech.create(
    model="elevenlabs-tts",
    input="Testing ElevenLabs speech via the LiteLLM proxy.",
    voice="alloy",
    response_format="mp3"
)

# Save audio
with open("speech.mp3", "wb") as f:
    f.write(response.content)
```

##### Advanced Usage (ElevenLabs-Specific Parameters)

**Note**: When using the proxy, provider-specific parameters (like `pronunciation_dictionary_locators`, `voice_settings`, etc.) must be passed in the `extra_body` field.

```bash showLineNumbers title="Advanced TTS request with curl"
curl http://localhost:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "elevenlabs-tts",
    "input": "Testing ElevenLabs speech via the LiteLLM proxy.",
    "voice": "alloy",
    "response_format": "pcm",
    "extra_body": {
      "pronunciation_dictionary_locators": [
          {"pronunciation_dictionary_id": "dict_123", "version_id": "v1"}
      ],
      "voice_settings": {
        "speed": 1.1,
        "stability": 0.5,
        "similarity_boost": 0.75
      }
    }
  }' \
  --output speech.mp3
```

```python showLineNumbers title="Advanced TTS with OpenAI SDK"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="your-litellm-api-key"
)

response = client.audio.speech.create(
    model="elevenlabs-tts",
    input="Testing ElevenLabs speech via the LiteLLM proxy.",
    voice="alloy",
    response_format="pcm",
    extra_body={
        "pronunciation_dictionary_locators": [
               {"pronunciation_dictionary_id": "dict_123", "version_id": "v1"}
        ],
        "voice_settings": {
            "speed": 1.1,
            "stability": 0.5,
            "similarity_boost": 0.75
        }
    }
)

# Save audio
with open("speech.mp3", "wb") as f:
    f.write(response.content)
```



