import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /audio/transcriptions

## Overview 

| Feature | Supported | Notes | 
|-------|-------|-------|
| Cost Tracking | ✅ | Works with all supported models |
| Logging | ✅ | Works across all integrations |
| End-user Tracking | ✅ | |
| Fallbacks | ✅ | Works between supported models |
| Loadbalancing | ✅ | Works between supported models |
| Guardrails | ✅ | Applies to output transcribed text (non-streaming only) |
| Supported Providers | `openai`, `azure`, `vertex_ai`, `gemini`, `deepgram`, `groq`, `fireworks_ai`, `ovhcloud`, `mistral`, `gnani` | |

## Quick Start

### LiteLLM Python SDK

```python showLineNumbers title="Python SDK Example"
from litellm import transcription
import os 

# set api keys 
os.environ["OPENAI_API_KEY"] = ""
audio_file = open("/path/to/audio.mp3", "rb")

response = transcription(model="gpt-transcribe", file=audio_file)

print(f"response: {response}")
```

### LiteLLM Proxy

### Add model to config 


<Tabs>
<TabItem value="openai" label="OpenAI">

```yaml showLineNumbers title="OpenAI Configuration"
model_list:
- model_name: gpt-transcribe
  litellm_params:
    model: gpt-transcribe
    api_key: os.environ/OPENAI_API_KEY
  model_info:
    mode: audio_transcription
    
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```
</TabItem>
<TabItem value="openai+azure" label="OpenAI + Azure">

```yaml showLineNumbers title="OpenAI + Azure Configuration"
model_list:
- model_name: gpt-transcribe
  litellm_params:
    model: gpt-transcribe
    api_key: os.environ/OPENAI_API_KEY
  model_info:
    mode: audio_transcription
- model_name: gpt-transcribe
  litellm_params:
    model: azure/gpt-transcribe
    api_version: 2024-02-15-preview
    api_base: os.environ/AZURE_EUROPE_API_BASE
    api_key: os.environ/AZURE_EUROPE_API_KEY
  model_info:
    mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

</TabItem>
</Tabs>

### Start proxy 

```bash showLineNumbers title="Start Proxy Server"
litellm --config /path/to/config.yaml 

# RUNNING on http://0.0.0.0:4000
```

### Test 

<Tabs>
<TabItem value="curl" label="Curl">

```bash showLineNumbers title="Test with cURL"
curl --location 'http://0.0.0.0:4000/v1/audio/transcriptions' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--form 'file=@"/Users/krrishdholakia/Downloads/gettysburg.wav"' \
--form 'model="gpt-transcribe"'
```

</TabItem>
<TabItem value="openai" label="OpenAI Python SDK">

```python showLineNumbers title="Test with OpenAI Python SDK"
from openai import OpenAI
client = OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://0.0.0.0:4000"
)


audio_file = open("speech.mp3", "rb")
transcript = client.audio.transcriptions.create(
  model="gpt-transcribe",
  file=audio_file
)
```
</TabItem>
</Tabs>

## Self-hosted OpenAI-compatible ASR

Route `/v1/audio/transcriptions` to a local SenseVoice model with the `openai`
provider. This example runs FunASR and LiteLLM Proxy on the same host.

### Start FunASR

In a separate Python environment, install matching PyTorch and torchaudio
builds for your platform using the
[FunASR installation guide](https://github.com/modelscope/FunASR/blob/main/docs/installation/installation.md).
Then start a CPU server.

```bash showLineNumbers title="Run SenseVoice locally"
python -m pip install -U funasr fastapi uvicorn python-multipart
funasr-server --host 127.0.0.1 --port 8000 --model sensevoice --device cpu
```

The first start can download model weights. Wait until the server is ready.
For GPU inference, use `--device cuda` with a compatible PyTorch build.

### Configure LiteLLM Proxy

Save this as `config.yaml` in the Proxy environment. End `api_base` at
`/v1`. LiteLLM adds `/audio/transcriptions` and sends `sensevoice` as the
upstream model. Use a model ID offered by the server's `GET /v1/models`.
For a server started with `--model-path`, use `openai/custom`.

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: funasr-sensevoice
    litellm_params:
      model: openai/sensevoice
      api_base: http://127.0.0.1:8000/v1
      api_key: dummy-key
    model_info:
      mode: audio_transcription

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

FunASR ignores the placeholder API key. Keep the backend private. The Proxy
master key only protects requests through LiteLLM. In a container, loopback
points to the container itself. Use a private address reachable from the
Proxy and follow the [FunASR deployment guidance](https://github.com/modelscope/FunASR/blob/main/examples/openai_api/SECURITY.md).

For a new local Proxy, generate a master key and start the service. For an
existing Proxy, keep its [configured master key](./proxy/master_key_rotations.md).

```bash showLineNumbers title="Start a new Proxy"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
litellm --config config.yaml --host 127.0.0.1 --port 4000
```

### Transcribe a recording

In a client terminal, set `LITELLM_MASTER_KEY` to the same value used by the
Proxy. Save a [short Mandarin recording](https://www.funasr.com/assets/audio/speech-sample.a1bd32dc7849.wav)
as `sample.wav` or use your own audio. Send the Proxy's model alias.

```bash showLineNumbers title="Transcribe through LiteLLM"
curl --fail-with-body http://127.0.0.1:4000/v1/audio/transcriptions \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --form 'file=@sample.wav' \
  --form 'model=funasr-sensevoice'
```

The JSON response includes the transcript in `text`.

## Supported Providers

- OpenAI
- Azure
- [Fireworks AI](./providers/fireworks_ai.md#audio-transcription)
- [Groq](./providers/groq.md#speech-to-text---whisper)
- [Deepgram](./providers/deepgram.md)
- [Gnani](./providers/gnani.md)
- [Google AI Studio (Gemini)](./providers/gemini.md#audio-transcription-speech-to-text)
- [Mistral (Voxtral)](./providers/mistral.md#audio-transcription)
- [OVHcloud AI Endpoints](./providers/ovhcloud.md)

---

## Fallbacks

You can configure fallbacks for audio transcription to automatically retry with different models if the primary model fails.

<Tabs>
<TabItem value="curl" label="Curl">

```bash showLineNumbers title="Test with cURL and Fallbacks"
curl --location 'http://0.0.0.0:4000/v1/audio/transcriptions' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--form 'file=@"gettysburg.wav"' \
--form 'model="groq/whisper-large-v3"' \
--form 'fallbacks[]="openai/gpt-transcribe"'
```

</TabItem>
<TabItem value="openai" label="OpenAI Python SDK">

```python showLineNumbers title="Test with OpenAI Python SDK and Fallbacks"
from openai import OpenAI
client = OpenAI(
    api_key="sk-<your-litellm-api-key>",
    base_url="http://0.0.0.0:4000"
)

audio_file = open("gettysburg.wav", "rb")
transcript = client.audio.transcriptions.create(
    model="groq/whisper-large-v3",
    file=audio_file,
    extra_body={
        "fallbacks": ["openai/gpt-transcribe"]
    }
)
```
</TabItem>
</Tabs>

### Testing Fallbacks

:::warning[Deprecated for Proxy requests]
Starting in LiteLLM Proxy v1.85.0, `mock_testing_fallbacks` is stripped from incoming Proxy requests and has no effect. It remains supported only for direct `litellm.Router` calls in tests.
:::

To validate audio transcription fallbacks through the Proxy, trigger an actual provider error in a non-production environment and send a normal request with the fallback configuration.

## Enterprise LiteLLM Proxy - Set Max Request File Size

Use `max_file_size_mb` on a deployment's `litellm_params` to limit the uploaded file size for requests sent to `/v1/audio/transcriptions`. Requires a LiteLLM Enterprise license.

```yaml
- model_name: gpt-transcribe
  litellm_params:
    model: gpt-transcribe
    api_key: os.environ/OPENAI_API_KEY
    max_file_size_mb: 0.00001 # max file size in MB (set very small for testing)
  model_info:
    mode: audio_transcription
```

Send a test request with a file that exceeds the limit:

```shell
curl --location 'http://localhost:4000/v1/audio/transcriptions' \
--header "Authorization: Bearer $LITELLM_API_KEY" \
--form 'file=@"gettysburg.wav"' \
--form 'model="gpt-transcribe"'
```

Expected response (HTTP 400):

```json
{"error":{"message":"File size is too large. Please check your file size. Passed file size: 0.7392807006835938 MB. Max file size: 0.0001 MB","type":"bad_request","param":"file","code":400}}
```