---
title: "Gnani Speech to Text and Text to Speech with LiteLLM"
sidebar_label: "Gnani"
description: "Transcribe audio with Gnani Prisma v3.0 and v2.5 using litellm.transcription(), the OpenAI-compatible /audio/transcriptions endpoint, or live over the /v1/realtime WebSocket, and stream Gnani Timbre speech over the /gnani/api/v1/tts WebSocket on the LiteLLM AI Gateway."
---

# Gnani

<SinceVersion v="1.112.0" />

LiteLLM supports Gnani's Prisma REST speech-to-text API for a single recording (up to 30 seconds) and the proxy will stream the live audio to Gnani via the OpenAI-compatible `/v1/realtime` WebSocket ([see below](#realtime-transcription)). The proxy will also relay back Gnani's Timbre text-to-speech via the WebSocket ([see below](#text-to-speech-websocket)).

| Property | Details |
|-------|-------|
| Description | Gnani's Prisma models transcribe Indic and English speech, including mixed-language audio. |
| Provider Route on LiteLLM | `gnani/` |
| Supported Models | `gnani/prisma-v3.0`, `gnani/prisma-v2.5`, `gnani/timbre-v3.0`, `gnani/timbre-v2.5` |
| Provider Doc | [Gnani REST reference ↗](https://docs.gnani.ai/api/STT/speech-to-text) |
| Supported OpenAI Endpoints | `/audio/transcriptions`, `/realtime` (transcription only, proxy) |
| Native Gnani Routes | `/gnani/api/v1/tts` (Timbre text-to-speech WebSocket, proxy) |

Gnani takes WAV, MP3, OGG, FLAC, AAC and M4A. The correct extension must be used on the upload as Gnani selects its decoder from the filename. For in-memory compressed audio you can pass a tuple such as `("clip.mp3", audio_bytes)`.

Set `GNANI_API_KEY` to your Gnani key or pass `api_key`. To use a different provider host set `GNANI_API_BASE` or pass `api_base`. LiteLLM will append `/stt/v3` to it and the default host is `https://api.vachana.ai`.

## Quick Start

```python
import asyncio
import os
from pathlib import Path

import litellm

os.environ["GNANI_API_KEY"] = ""

audio = Path("lecture.wav")
result = litellm.transcription(model="gnani/prisma-v3.0", file=audio)
print(result.text)

result_v25 = litellm.transcription(model="gnani/prisma-v2.5", file=audio, language="hi")
print(result_v25.text)


async def transcribe():
    result = await litellm.atranscription(
        model="gnani/prisma-v3.0",
        file=audio,
        language="hi,en",
        format="codemix",
        keyterms=["fractions"],
    )
    print(result.text)


asyncio.run(transcribe())
```

## LiteLLM Proxy Usage

Save as `config.yaml`, set `GNANI_API_KEY` and `LITELLM_MASTER_KEY` and kick off the proxy with `litellm --config config.yaml`.

```yaml
model_list:
  - model_name: gnani-prisma-v3
    litellm_params:
      model: gnani/prisma-v3.0
      api_key: os.environ/GNANI_API_KEY
    model_info:
      mode: audio_transcription
  - model_name: gnani-prisma-v2-5
    litellm_params:
      model: gnani/prisma-v2.5
      api_key: os.environ/GNANI_API_KEY
      language: hi
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Prisma v2.5 requires exactly one language so set `language` on the deployment. Any request that doesn't have a `language` uses it and the proxy's `/health` check will need it to invoke the model.

Send a recording with curl.

```bash
curl http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -F model=gnani-prisma-v3 \
  -F file=@lecture.wav
```

Or use the OpenAI SDK. Multipart clients will send the arrays as JSON strings.

```python
import os
from pathlib import Path

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000/v1", api_key=os.environ["LITELLM_MASTER_KEY"])
result = client.audio.transcriptions.create(
    model="gnani-prisma-v3",
    file=Path("lecture.wav"),
    extra_body={"format": "codemix", "keyterms": '["fractions"]'},
)
print(result.text)
```

## Parameters and response

v3.0: omit `language` for auto-detection or supply one to four comma separated hints (e.g. `en`, `hi-IN` or `hi,en`). v2.5: pass exactly one language (e.g. `hi` or `en-IN`). Gnani's own `language_code` field will work and takes precedence over `language`. OpenAI's `languages` list will work too so `languages=["hi", "en"]` will send `hi-IN,en-IN`. It takes precedence over `language` (including the deployment's default `language`) and `language_code` takes precedence over both. LiteLLM sends a two letter code as its Indian locale so `hi` becomes `hi-IN` and it will fix the case of a region code so `hi-in` becomes `hi-IN`. Other `gnani/` model names (e.g. a newer Prisma release) will use the v3.0 parameters.

Both models return JSON with a `text` field. When Gnani reports them the response also contains `language` (the language code as detected), `request_id` and `truncated` which is `true` if Gnani has only transcribed part of the audio. A successful silent clip can return an empty string.

Both models take `format=transcribe` for standard number formatting and `format=verbatim` for spoken forms. Prisma v3.0 also takes `codemix` for mixed scripts and `transliterate` for Latin script. Omit `format` to use the provider's default. OpenAI's separate `response_format` takes only `json`.

Prisma v3.0 takes up to 200 `keyterms`, a `topic` of up to 1600 chars, `previous_text` (it uses the last 600 chars), and one to four `speaker_names`. On v3.0 LiteLLM sends OpenAI's `prompt` as `previous_text` unless you also pass `previous_text`. For word boosting on v2.5 you pass `bias_list=["Prisma"]` and `bias_score=1.5`. OpenAI's `keywords` list becomes `keyterms` on v3.0 and `bias_list` on v2.5 unless you also pass that field. On v2.5 LiteLLM will add Gnani's recommended `bias_score` of 1.0 if you don't pass it as Gnani will boost nothing without a score. v2.5 only boosts single words made of letters so a keyword like `HDFC Bank` or `COVID-19` will get a 400 there and `drop_params` will drop the keywords instead. Use v3.0 for phrases. On v3.0 a `bias_list` you pass will win over `keywords` as Gnani uses `keyterms` over `bias_list`. For digits in the target script on v2.5 use `format="transcribe"` and `itn_native_numerals=True`. See the [Prisma v3.0 model guide](https://docs.gnani.ai/api/STT/models/prisma-v3) and the [Prisma v2.5 model guide](https://docs.gnani.ai/api/STT/models/prisma-v2-5).

Both models support find and replace. You can pass an `enable_substitution=True` and a `substitution_map` of up to ten rules for example `[{"patterns": ["maths"], "replacement": "mathematics"}]`. Gnani validates the audio and context limits and LiteLLM returns its errors to the caller. LiteLLM will pass on to Gnani any options that it doesn't know about (e.g. an option that Gnani adds later) as form fields. With caching on, Gnani's own options (e.g. `format`, `language_code` and `keyterms`) are only included in the cache key if `enable_caching_on_provider_specific_optional_params: true` is set under `litellm_settings` so set it when the same audio is sent with different options.

To trace a request you set `X-API-Request-ID` in `extra_headers` (either in the SDK call or in the deployment's `litellm_params`). LiteLLM will send `extra_headers` to Gnani as HTTP headers and Gnani will return the id back in `request_id`. LiteLLM will always send the configured key in `X-API-Key-ID` and will drop any `X-API-Key-ID` in `extra_headers` regardless of case. A number or boolean (e.g. `1` in YAML) is sent as text.

```yaml
model_list:
  - model_name: gnani-prisma-v3
    litellm_params:
      model: gnani/prisma-v3.0
      api_key: os.environ/GNANI_API_KEY
      extra_headers:
        X-API-Request-ID: support-desk-7
    model_info:
      mode: audio_transcription
```

A transcription request to `gnani-prisma-v3` then returns `"request_id": "support-desk-7"` adjacent to `text`.

## Limitations

These restrictions apply to REST transcription. Prisma REST has no word timestamps, no speaker diarisation and no streaming. For live audio you need [realtime transcription](#realtime-transcription). OpenAI `temperature`, `timestamp_granularities`, `chunking_strategy`, `include`, `known_speaker_names`, `known_speaker_references` and `stream=True` have no equivalent here and neither does `prompt` on v2.5 so LiteLLM will return a 400 for those. It will also return a 400 for a Gnani option that the model in question doesn't accept (e.g. `topic` on v2.5). To drop those instead you can pass `drop_params=True` in the SDK or set `drop_params: true` under `litellm_settings` on the proxy.

Gnani caps the number of requests an account can run at any one time and will return a 429 if there's an overlap. The account we were testing with was only running one request at a time and keys on the same account share that limit. The proxy will by default retry a 429 twice which in our testing covered three overlapping requests. To get more parallel traffic you'd need to raise `num_retries` under `router_settings`. The SDK functions `litellm.transcription` and `litellm.atranscription` do not retry so any SDK code that is making overlapping requests should be calling `atranscription` on a `litellm.Router` with `num_retries` set.

```python
import asyncio
import os

import litellm

router = litellm.Router(
    model_list=[
        {
            "model_name": "gnani-prisma-v3",
            "litellm_params": {"model": "gnani/prisma-v3.0", "api_key": os.environ["GNANI_API_KEY"]},
        }
    ],
    num_retries=4,
)


async def main() -> None:
    results = await asyncio.gather(
        *(router.atranscription(model="gnani-prisma-v3", file=open("lecture.wav", "rb")) for _ in range(3))
    )
    print([result.text for result in results])


asyncio.run(main())
```

Gnani has no published per-second rate in the LiteLLM model cost map so spend comes in at zero until you set your contracted rate as `input_cost_per_second` in the deployment's `litellm_params`. LiteLLM then multiplies that by the length of the recording that it reads via the `soundfile` package. `pip install 'litellm[proxy]'` includes it, a plain `pip install litellm` does not so you'll need to install `soundfile` for SDK spend. LiteLLM can't read the length of AAC and M4A uploads nor of OGG files that contain FLAC audio so those requests will still bill at zero. While spend is zero, key and team budgets will not limit Gnani traffic.

```yaml
model_list:
  - model_name: gnani-prisma-v3
    litellm_params:
      model: gnani/prisma-v3.0
      api_key: os.environ/GNANI_API_KEY
      input_cost_per_second: 0.0001
    model_info:
      mode: audio_transcription
```

## Realtime Transcription

<SinceVersion v="1.113.0" />

The proxy is serving Prisma v3.0 and v2.5 for live audio via its OpenAI-compatible `/v1/realtime` WebSocket. Clients are using the OpenAI Realtime transcription protocol. LiteLLM takes the audio and passes it on to Gnani's streaming API. Gnani does the VAD (voice activity detection) to determine where each utterance ends and so each utterance gets its own final transcript.

### 1. Add the model to your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: gnani-prisma
    litellm_params:
      model: gnani/prisma-v3.0
      api_key: os.environ/GNANI_API_KEY
      input_cost_per_second: 0.0001

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

`api_key` falls back to `GNANI_API_KEY`. `api_base` falls back to `GNANI_API_BASE` and then to `https://api.vachana.ai`. It has to be an `https://` or `wss://` URL (LiteLLM puts the key in the WebSocket handshake). LiteLLM connects over `wss://` and appends `/stt/v3/stream` to the path. Set the Gnani connection options (e.g. `format`, `x-idle-timeout-sec`) in the deployment's `extra_headers`.

The cost map has no Gnani price so set your contracted rate at `input_cost_per_second` to track spend and enforce both key and team budgets.

```bash showLineNumbers title="Start LiteLLM Proxy"
litellm --config config.yaml

# RUNNING on http://0.0.0.0:4000
```

### 2. Transcribe a recording

Connect via `intent=transcription` in the query string. This example reads a 24kHz mono PCM16 WAV file and returns its first final transcript.

```python
import asyncio
import base64
import os
import wave

from openai import AsyncOpenAI


async def transcribe(path):
    async with AsyncOpenAI(base_url="http://localhost:4000/v1", api_key=os.environ["LITELLM_API_KEY"]) as client:
        async with client.realtime.connect(model="gnani-prisma", extra_query={"intent": "transcription"}) as ws:
            await ws.session.update(session={
                "type": "transcription",
                "audio": {"input": {"transcription": {"model": "gnani-prisma", "language": "en"}}},
            })
            with wave.open(path, "rb") as audio:
                assert (audio.getframerate(), audio.getnchannels(), audio.getsampwidth()) == (24000, 1, 2)
                while chunk := audio.readframes(768):
                    await ws.input_audio_buffer.append(audio=base64.b64encode(chunk).decode())
            await ws.input_audio_buffer.commit()
            async for event in ws:
                if event.type == "error":
                    raise RuntimeError(event.error.message)
                if event.type == "conversation.item.input_audio_transcription.completed":
                    print(event.transcript)
                    return


asyncio.run(transcribe("speech.wav"))
```

### 3. Configure the session

| Field | Rules |
| --- | --- |
| `format` | `type` must be `audio/pcm` with one channel. `rate` must be `8000`, `16000`, `24000`, `44100` or `48000` (omitted means 24 kHz). LiteLLM resamples the audio to the 16 kHz that Gnani expects. |
| `transcription.language` | One language (e.g. `hi` or `en-IN`), or `indic-auto` on Prisma v3.0 to detect the language, which is the default. Prisma v2.5 requires an explicit language to be specified prior to the first audio append. A comma separated list is not accepted. |
| `turn_detection` | omitted or `{"type": "server_vad"}`. Gnani's server VAD has fixed settings so `threshold`, `prefix_padding_ms`, `silence_duration_ms`, any other turn detection type and `turn_detection: null` are all rejected. |
| `transcription.prompt` | Rejected. |

With [`drop_params`](/docs/completion/drop_params) set on deployment LiteLLM drops the rejected settings and keeps Gnani's server VAD. A rejected `session.update` returns an `error` event and the session stays open so the client can send a corrected update.

### 4. Stream audio

`input_audio_buffer.append` has base64 mono PCM16 at the session rate (max 4 seconds of audio per append). Gnani needs the audio in real time so LiteLLM is passing it to Gnani in real time. Send each append as the audio comes in (a recording sent faster than real time still takes its own length to get to Gnani).

`input_audio_buffer.commit` ends the current utterance right away. A commit with no speech since the last transcript (i.e. one which occurs after Gnani has already terminated the utterance on its own, or one which occurs over just silence) will generate no reply so don't wait for an `input_audio_buffer.committed` after that. All other client events (including `input_audio_buffer.clear` and `response.create`) will result in an `error` event and the session will remain open.

### 5. Read transcripts

| Event | Fields | When |
| --- | --- | --- |
| `session.created` | `session.type: transcription` | Gnani accepted the connection |
| `session.updated` | Effective settings, same `session.id` | Gnani accepted your `session.update` |
| `input_audio_buffer.speech_started` | `item_id` | Gnani detected speech |
| `input_audio_buffer.speech_stopped` | `item_id` | Right before the utterance's transcript |
| `input_audio_buffer.committed` | `item_id`, `previous_item_id` | Right before the utterance's transcript |
| `conversation.item.input_audio_transcription.completed` | `item_id`, `transcript`, `usage: {"type": "duration", "seconds": 4.032}`, `detected_language_code` when Gnani reports it | Final transcript of each utterance |
| `error` | `error.message` | Gnani or LiteLLM rejected an event |

All four utterance events have one `item_id`. `usage.seconds` is the length of the utterance. Silence between utterances is charged up with the next transcript or when the session closes.

### Session limits

Gnani closes a session after 15 minutes or after 60 seconds of no detected speech. To change the idle limit in the deployment's `extra_headers`, set `x-idle-timeout-sec` (5 to 900). LiteLLM will not automatically re-open a closed session so you'll need to open a new one and continue from the last completed utterance.

```yaml
model_list:
  - model_name: gnani-prisma
    litellm_params:
      model: gnani/prisma-v3.0
      api_key: os.environ/GNANI_API_KEY
      input_cost_per_second: 0.0001
      extra_headers:
        x-idle-timeout-sec: "300"
```

A session on `gnani-prisma` will stay open for up to 5 minutes with no speech.

On Python 3.13 and above the resampler requires the `audioop-lts` package, which is installed by `pip install 'litellm[proxy]'`. {/* keep-python-version */}

## Text to Speech WebSocket

<SinceVersion v="1.116.0" />

The proxy is serving Gnani's Timbre streaming text to speech via `/gnani/api/v1/tts`. The clients are using [Gnani's own WebSocket protocol](https://docs.gnani.ai/api/TTS/tts-websocket). LiteLLM selects a Gnani deployment for the model specified in the `?model=` query string, connects to Gnani using that deployment's key and then just passes the frames both ways.

### 1. Add the model to your config

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: gnani-timbre
    litellm_params:
      model: gnani/timbre-v3.0
      api_key: os.environ/GNANI_API_KEY
      input_cost_per_character: 0.00002

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

The cost map has no per character price for either Timbre model so the proxy just closes every session with code 1008 until the deployment sets `input_cost_per_character`. Set it to your contracted rate.

`api_key` falls back to `GNANI_API_KEY`. `api_base` falls back to `GNANI_API_BASE` and then to `https://api.vachana.ai` and LiteLLM connects over `wss://` to `/api/v1/tts` on that host. A credential named in `litellm_credential_name` and a team's `model_config` credential override work in exactly the same way as they do for `/v1/audio/speech`.

### 2. Stream speech

Connect with your LiteLLM key and send one JSON text message per synthesis. LiteLLM will set the `model` on each message to the deployment's Timbre model so the client can omit it. This example runs two syntheses on one socket and saves each as raw 16 kHz PCM16.

```python
import asyncio
import base64
import json
import os

import websockets


async def synthesize(ws, text):
    await ws.send(json.dumps({
        "text": text,
        "voice": "Shivani",
        "language": "en-IN",
        "audio_config": {"container": "raw", "sample_rate": 16000},
    }))
    audio = bytearray()
    started = False
    async for message in ws:
        event = json.loads(message)
        if event["type"] == "start":
            started = True
        elif event["type"] == "audio":
            audio.extend(base64.b64decode(event["data"]["audio"]))
        elif event["type"] == "complete" and started:
            return bytes(audio)
        elif event["type"] == "error":
            raise RuntimeError(event["message"])


async def main():
    url = "ws://localhost:4000/gnani/api/v1/tts?model=gnani-timbre"
    headers = {"Authorization": f"Bearer {os.environ['LITELLM_API_KEY']}"}
    async with websockets.connect(url, additional_headers=headers) as ws:
        for name, text in (("hello.pcm", "Hello from LiteLLM."), ("goodbye.pcm", "Goodbye for now.")):
            with open(name, "wb") as output:
                output.write(await synthesize(ws, text))


asyncio.run(main())
```

Gnani responds to each message with a `start` event, one or more `audio` events (carrying the base64 audio in `data.audio`) and a `complete` event which may be followed by a further `complete`. Send the next message on the same socket after the `complete` and skip any `complete` which comes in prior to that synthesis's `start` (as the example does).

### 3. Spend and limits

Each message is charged when LiteLLM sends it to Gnani at `input_cost_per_character` times the number of characters in its `text` (spaces included). A message which is rejected by Gnani with an `error` event is still charged. `/v1/audio/speech` doesn't count whitespace so the same text will cost a bit more over the socket. Key and team budgets and rate limits are all checked when the socket opens and the session spend is recorded when it closes. A long session can therefore go over a budget. A session which is refused for a rate limit is closed with code 1008 and the reason.

Under `routing_strategy: usage-based-routing-v2`, each session counts as one request against the `rpm` of the selected deployment (in the same way that a `/v1/audio/speech` call would), and a session which the deployments' `rpm` cannot take is closed with code 1008.

A message which is not a JSON object, any binary message and a message whose `text` is longer than Gnani's 2048 character limit get an `error` event back without ever reaching Gnani, are not billed and the session remains open.

The proxy terminates the session with code 1000 after 60 seconds with nothing in either direction. WebSocket pings don't count as activity so send the next synthesis or reconnect.

The proxy will refuse a session with code 1008 and a reason if the key (or its team) or the deployment has a `pre_call` or `during_call` guardrail as the guardrails can't check the socket's messages. Same applies if the key or `general_settings` has `enforced_params` set as again the socket has no request body in which to carry them.

If the selected deployment fails to connect (i.e. a key is rejected by a Gnani or the host is unreachable) the client receives code 1011. LiteLLM doesn't attempt to connect to another deployment or follow `fallbacks` in this case, simply reports the failure to the router so that `allowed_fails` and `cooldown_time` can be applied and the client's next connection will go to a healthy deployment. A connection made with a team's own `model_config` credential will of course put no deployment into cooldown if it's rejected by a Gnani, so the other keys will continue to use the deployment.
