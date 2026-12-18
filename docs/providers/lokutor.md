---
title: "Lokutor Text-to-Speech API with LiteLLM"
sidebar_label: "Lokutor"
description: "Generate speech with Lokutor from the Python SDK or AI Gateway on /v1/audio/speech, with OpenAI voice names, four output formats and per-character cost tracking."
---

# Lokutor

<SinceVersion v="1.115.0" />

Lokutor is a text-to-speech provider whose speech endpoint takes the same request body as OpenAI's `/v1/audio/speech`. LiteLLM passes the OpenAI parameters through to it, so existing OpenAI clients work by changing the model name.

| Property | Details |
|----------|---------|
| Description | Text-to-speech through Lokutor's OpenAI-compatible speech endpoint. |
| Provider Route on LiteLLM | `lokutor/` |
| Provider Doc | [Lokutor OpenAI-compatible API ↗](https://docs.lokutor.com/integrations/openai-compatible) |
| Supported Endpoints | `/audio/speech` |

## Models

The cost map has `lokutor/tts-1` and `lokutor/default`. The name after `lokutor/` is sent to Lokutor as `model`, and Lokutor accepts any model name, so OpenAI's names such as `tts-1` work unchanged. `GET https://api.lokutor.com/v1/audio/models` lists the names Lokutor reports.

## Credentials

Set `LOKUTOR_API_KEY`, or pass `api_key` on the call or the deployment. The key is sent as `Authorization: Bearer <key>`. LiteLLM calls `https://api.lokutor.com/v1/audio/speech` by default. To use another base URL, set `LOKUTOR_API_BASE` or pass `api_base`, including the `/v1` path, for example `https://api.lokutor.com/v1`.

## Quick Start

### LiteLLM Python SDK

```python showLineNumbers title="Generate speech with the SDK"
import os
from pathlib import Path

import litellm

os.environ["LOKUTOR_API_KEY"] = "your-lokutor-api-key"

response = litellm.speech(
    model="lokutor/tts-1",
    input="the quick brown fox jumped over the lazy dogs",
    voice="alloy",
)
response.write_to_file(Path("speech.mp3"))
```

`litellm.aspeech` takes the same arguments for async code.

### LiteLLM Proxy

#### 1. Configure your proxy

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: lokutor-tts
    litellm_params:
      model: lokutor/tts-1
      api_key: os.environ/LOKUTOR_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

#### 2. Start the proxy

```bash showLineNumbers title="Start LiteLLM proxy server"
export LOKUTOR_API_KEY="your-lokutor-api-key"
export LITELLM_MASTER_KEY="sk-your-master-key"
litellm --config config.yaml
```

#### 3. Generate speech

```bash showLineNumbers title="curl"
curl http://localhost:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "lokutor-tts",
    "input": "the quick brown fox jumped over the lazy dogs",
    "voice": "alloy"
  }' \
  --output speech.mp3
```

## Voices

OpenAI's voice names, such as `alloy`, `echo`, `fable`, `onyx`, `nova`, and `shimmer`, map to Lokutor voices. Lokutor's own voice ids, such as `F1` and `M1`, and the ids of cloned voices are accepted as `voice` too. `GET https://api.lokutor.com/v1/audio/voices` lists the voices and needs no key. A request without a string `voice` answers 400.

## Parameters

| Parameter | Behavior |
|-----------|----------|
| `input` | Up to 5,000 characters per request. |
| `response_format` | `mp3` (default), `opus`, `wav`, or `pcm`. |
| `speed` | Sent to Lokutor unchanged. Lokutor accepts it, but its current voice model speaks at its own pace, so it has no effect yet. |
| `instructions` | Dropped. Lokutor ignores it. |

Lokutor returns `aac` and `flac` requests as WAV, so LiteLLM answers 400 for those formats instead of returning audio in a format the caller did not ask for. Set [`drop_params`](../completion/drop_params.md) to drop the format instead, and Lokutor returns its default, mp3.

Lokutor returns the whole file in one response. `stream=True` changes nothing.

## Cost tracking

The cost map prices `lokutor/tts-1` and `lokutor/default` at $4.10 per million input characters, which is $0.0000041 per character, from [Lokutor's pricing page](https://lokutor.com/pricing/). LiteLLM counts every character of `input`, spaces included.
