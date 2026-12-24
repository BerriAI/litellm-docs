import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /audio/speech

## Overview

| Feature | Supported | Notes |
|---------|-----------|-------|
| Cost Tracking | ✅ | Works with all supported models |
| Logging | ✅ | Works across all integrations |
| End-user Tracking | ✅ | |
| Fallbacks | ✅ | Works between supported models |
| Loadbalancing | ✅ | Works between supported models |
| Guardrails | ✅ | Applies to input text (non-streaming only) |
| Supported Providers | OpenAI, Azure OpenAI, Vertex AI, AWS Polly, ElevenLabs , MiniMax, Mistral |

## **LiteLLM Python SDK Usage**
### Quick Start 

```python
from pathlib import Path
from litellm import speech
import os 

os.environ["OPENAI_API_KEY"] = "sk-.."

speech_file_path = Path(__file__).parent / "speech.mp3"
response = speech(
        model="openai/tts-1-1106",
        voice="alloy",
        input="the quick brown fox jumped over the lazy dogs",
    )
response.stream_to_file(speech_file_path)
```

### Async Usage 

```python
from litellm import aspeech
from pathlib import Path
import os, asyncio

os.environ["OPENAI_API_KEY"] = "sk-.."

async def test_async_speech(): 
    speech_file_path = Path(__file__).parent / "speech.mp3"
    response = await aspeech(
            model="openai/tts-1-1106",
            voice="alloy",
            input="the quick brown fox jumped over the lazy dogs",
            api_base=None,
            api_key=None,
            organization=None,
            project=None,
            max_retries=1,
            timeout=600,
            client=None,
            optional_params={},
        )
    response.stream_to_file(speech_file_path)

asyncio.run(test_async_speech())
```

## **LiteLLM Proxy Usage**

LiteLLM provides an openai-compatible `/audio/speech` endpoint for Text-to-speech calls.

```bash
curl http://0.0.0.0:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "tts-1-1106",
    "input": "The quick brown fox jumped over the lazy dog.",
    "voice": "alloy"
  }' \
  --output speech.mp3
```

**Setup**

```bash
- model_name: tts-1-1106
  litellm_params:
    model: openai/tts-1-1106
    api_key: os.environ/OPENAI_API_KEY
```

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```
## **Supported Providers**

| Provider    | Link to Usage      |
|-------------|--------------------|
| OpenAI      |   [Usage](#quick-start)                 |
| OpenRouter  |   [Usage](./providers/openrouter.md#text-to-speech) |
| Azure OpenAI|   [Usage](/docs/providers/azure/azure_speech)                 |
| Azure AI Speech Service (AVA)|   [Usage](../docs/providers/azure_ai_speech)                 |
| AWS Polly   |   [Usage](#aws-polly-text-to-speech)                 |
| Vertex AI   |   [Usage](/docs/providers/vertex_speech)                 |
| Gemini      |   [Usage](#gemini-text-to-speech)                 |
| ElevenLabs  |   [Usage](../docs/providers/elevenlabs#text-to-speech-tts)                 |
| MiniMax     |   [Usage](/docs/providers/minimax)                 |
| Mistral     |   [Usage](/docs/providers/mistral#text-to-speech)                 |
| Giggy       |   [Usage](#giggy-text-to-speech)                 |

## `/audio/speech` to `/chat/completions` Bridge

LiteLLM allows you to use `/chat/completions` models to generate speech through the `/audio/speech` endpoint. This is useful for models like Gemini's TTS-enabled models that are only accessible via `/chat/completions`.

### Gemini Text-to-Speech

#### Python SDK Usage

```python showLineNumbers title="Gemini Text-to-Speech SDK Usage"
import litellm
import os

# Set your Gemini API key
os.environ["GEMINI_API_KEY"] = "your-gemini-api-key"

def test_audio_speech_gemini():
    result = litellm.speech(
        model="gemini/gemini-2.5-flash-preview-tts",
        input="the quick brown fox jumped over the lazy dogs",
        api_key=os.getenv("GEMINI_API_KEY"),
    )
    
    # Save to file
    from pathlib import Path
    speech_file_path = Path(__file__).parent / "gemini_speech.mp3"
    result.stream_to_file(speech_file_path)
    print(f"Audio saved to {speech_file_path}")

test_audio_speech_gemini()
```

#### Async Usage

```python showLineNumbers title="Gemini Text-to-Speech Async Usage"
import litellm
import asyncio
import os
from pathlib import Path

os.environ["GEMINI_API_KEY"] = "your-gemini-api-key"

async def test_async_gemini_speech():
    speech_file_path = Path(__file__).parent / "gemini_speech.mp3"
    response = await litellm.aspeech(
        model="gemini/gemini-2.5-flash-preview-tts",
        input="the quick brown fox jumped over the lazy dogs",
        api_key=os.getenv("GEMINI_API_KEY"),
    )
    response.stream_to_file(speech_file_path)
    print(f"Audio saved to {speech_file_path}")

asyncio.run(test_async_gemini_speech())
```

#### LiteLLM Proxy Usage

**Setup Config:**

```yaml showLineNumbers title="Gemini Proxy Configuration"
model_list:
- model_name: gemini-tts
  litellm_params:
    model: gemini/gemini-2.5-flash-preview-tts
    api_key: os.environ/GEMINI_API_KEY
```

**Start Proxy:**

```bash showLineNumbers title="Start LiteLLM Proxy"
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

**Make Request:**

```bash showLineNumbers title="Gemini TTS Request"
curl http://0.0.0.0:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-tts",
    "input": "The quick brown fox jumped over the lazy dog.",
    "voice": "alloy"
  }' \
  --output gemini_speech.mp3
```

From v1.107.0, OpenAI voice names such as `alloy` map to a Gemini prebuilt voice (`alloy` becomes `Kore`). Pass a Gemini voice name such as `Kore` or `Puck` to pick one directly; the full mapping is in the [Gemini provider docs](./providers/gemini#voice-names).

### Vertex AI Text-to-Speech

#### Python SDK Usage

```python showLineNumbers title="Vertex AI Text-to-Speech SDK Usage"
import litellm
import os
from pathlib import Path

# Set your Google credentials
os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "path/to/service-account.json"

def test_audio_speech_vertex():
    result = litellm.speech(
        model="vertex_ai/gemini-2.5-flash-preview-tts",
        input="the quick brown fox jumped over the lazy dogs",
    )
    
    # Save to file
    speech_file_path = Path(__file__).parent / "vertex_speech.mp3"
    result.stream_to_file(speech_file_path)
    print(f"Audio saved to {speech_file_path}")

test_audio_speech_vertex()
```

#### LiteLLM Proxy Usage

**Setup Config:**

```yaml showLineNumbers title="Vertex AI Proxy Configuration"
model_list:
- model_name: vertex-tts
  litellm_params:
    model: vertex_ai/gemini-2.5-flash-preview-tts
    vertex_project: your-project-id
    vertex_location: us-central1
```

**Make Request:**

```bash showLineNumbers title="Vertex AI TTS Request"
curl http://0.0.0.0:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "vertex-tts",
    "input": "The quick brown fox jumped over the lazy dog.",
    "voice": "en-US-Wavenet-D"
  }' \
  --output vertex_speech.mp3
```

### AWS Polly Text-to-Speech

AWS Polly provides neural and standard text-to-speech engines with support for multiple voices and languages.

See the [AWS Polly provider documentation](../docs/providers/aws_polly) for detailed usage examples.

### Giggy Text-to-Speech

[Giggy](https://giggy.ai) provides an OpenAI-compatible `/v1/audio/speech` endpoint across 230+ languages. Set `model` to `openai/giggyspeech`, `api_base` to `https://api.giggy.ai/v1`, and `voice` to a Giggy voice UUID (discoverable via `GET https://api.giggy.ai/v1/voices` or the [Giggy Voice Library](https://giggy.ai/voice-library)).

#### Python SDK Usage

```python showLineNumbers title="Giggy Text-to-Speech SDK Usage"
import os
from pathlib import Path
from litellm import speech

os.environ["GIGGY_API_KEY"] = "giggy_sk_..."

speech_file_path = Path(__file__).parent / "giggy_speech.mp3"
response = speech(
    model="openai/giggyspeech",
    api_base="https://api.giggy.ai/v1",
    api_key=os.environ["GIGGY_API_KEY"],
    voice=os.environ["GIGGY_VOICE_ID"],
    input="Hello from Giggy via LiteLLM.",
)
response.stream_to_file(speech_file_path)
```

#### LiteLLM Proxy Usage

**Setup Config:**

```yaml showLineNumbers title="Giggy Proxy Configuration"
model_list:
- model_name: giggy-tts
  litellm_params:
    model: openai/giggyspeech
    api_base: https://api.giggy.ai/v1
    api_key: os.environ/GIGGY_API_KEY
```

**Make Request:**

```bash showLineNumbers title="Giggy TTS Request"
curl http://0.0.0.0:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "giggy-tts",
    "input": "Hello from Giggy via LiteLLM.",
    "voice": "<your-giggy-voice-uuid>"
  }' \
  --output giggy_speech.mp3
```

See the [Giggy Speech API documentation](https://giggy.ai/docs/speech-api) for voice discovery and pricing details.
