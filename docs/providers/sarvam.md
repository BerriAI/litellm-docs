---
title: "Sarvam AI API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Sarvam.ai"
description: "Use Sarvam chat and speech models from the LiteLLM Python SDK and AI Gateway. Configure Saaras transcription and Bulbul speech synthesis for OpenAI clients."
---

# Sarvam.ai

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

LiteLLM supports Sarvam's OpenAI-compatible chat API, including Sarvam 105B and the open-weight models served on Sarvam infrastructure (GLM, Gemma, and DeepSeek).

## Supported models

<SinceVersion v="1.112.0" />

| Model | Context | Max output | Input | USD per 1M in / out |
| --- | --- | --- | --- | --- |
| `sarvam/sarvam-105b` | 128K | 128K | Text | $0.11 / $0.27 |
| `sarvam/sarvam-105b-conversations` | 32K | 8K | Text | $0.11 / $0.27 |
| `sarvam/glm5.3` | 1M | 1M | Text | $1.34 / $4.15 |
| `sarvam/glm5.3-flash` | 1M | 1M | Text, image | $0.14 / $0.48 |
| `sarvam/gemma4` | 256K | 256K | Text, image | $0.37 / $0.96 |
| `sarvam/deepseekv4.1-flash-1017` | 1M | 1M | Text, image | $0.15 / $0.59 |
| `sarvam/deepseekv4.1-flash-1017-interactive` | 1M | 1M | Text, image | $0.27 / $1.12 |

Except on `sarvam-105b-conversations`, Max output is the whole context window, which the prompt and `max_tokens` share. Sarvam rejects a request whose prompt tokens plus `max_tokens` exceed the context.

USD values are converted from Sarvam's INR rates at ₹94 per USD. `sarvam-105b`, `sarvam-105b-conversations`, and `deepseekv4.1-flash-1017` show Sarvam's introductory rates, which apply [through the end of 2026](https://docs.sarvam.ai/api/getting-started/pricing). See [Sarvam Token Factory pricing](https://www.sarvam.ai/token-factory/pricing) for the current INR rates.

LiteLLM sends `sarvam-105b` and `sarvam-105b-conversations` to `https://api.sarvam.ai/v1`, the API they used before, and every other model to `https://api.sarvam.ai/v2`. Sarvam's `/v1` API serves only those two models, so remove any `api_base` that points at `https://api.sarvam.ai/v1` from the other models. Before v1.112.0, LiteLLM sends every `sarvam/` model to `/v1`, so only `sarvam-105b` and `sarvam-105b-conversations` work on older versions.

Sarvam retired the legacy `sarvam-m` model on both `/v1` and `/v2`. If you are upgrading from `sarvam/sarvam-m`, switch to `sarvam/sarvam-105b`.

On `/v1`, `sarvam-105b-conversations` returns at most 8,192 output tokens, and Sarvam rejects a larger `max_tokens` with a 400 error.

All chat models support tool calling, streaming, structured output (`response_format`), system messages, `tool_choice`, and parallel tool calls. Prompt caching is supported on all seven models: `sarvam-105b`, `sarvam-105b-conversations`, `glm5.3`, `glm5.3-flash`, `gemma4`, `deepseekv4.1-flash-1017`, and `deepseekv4.1-flash-1017-interactive`.

## Usage

```python
import os
from litellm import completion

# Set your Sarvam API key
os.environ["SARVAM_API_KEY"] = "your-api-key"

messages = [{"role": "user", "content": "Hello"}]

response = completion(
    model="sarvam/sarvam-105b",
    messages=messages,
    max_tokens=1024,
)
print(response)
```

## Speech recognition and synthesis

Speech support is in development. Use a LiteLLM build that includes the integration for the endpoint you need. [Track the speech integrations](https://github.com/BerriAI/litellm/issues/52452).

Use `sarvam/saaras:v4` or `sarvam/saaras:v3` to transcribe a recording. Use `sarvam/bulbul:v3` or `sarvam/bulbul:v4-flash` to synthesize speech. Set `SARVAM_API_KEY` in the SDK or proxy environment.

```python
from pathlib import Path

from litellm import speech, transcription

with Path("hindi.wav").open("rb") as audio:
    transcript = transcription(model="sarvam/saaras:v4", file=audio, language="hi")
print(transcript.text)

reply = speech(
    model="sarvam/bulbul:v3",
    input="नमस्ते, आप कैसे हैं?",
    voice="shubh",
    language_code="hi-IN",
    response_format="wav",
)
Path("reply.wav").write_bytes(reply.content)
```

The async SDK functions are `atranscription` and `aspeech`. For a proxy deployment, give each operation a model alias. Set `language_code` on a speech deployment to supply a default. Clients can override it per request. Without a deployment default, each synthesis request must include the language.

```yaml
model_list:
  - model_name: sarvam-stt
    litellm_params:
      model: sarvam/saaras:v4
      api_key: os.environ/SARVAM_API_KEY
  - model_name: sarvam-tts
    litellm_params:
      model: sarvam/bulbul:v3
      api_key: os.environ/SARVAM_API_KEY
      language_code: hi-IN
```

With the proxy running locally, set `LITELLM_API_KEY` to a key with access to these aliases. Upload the recording as multipart form data. The synthesis endpoint returns audio bytes.

```bash
curl --fail-with-body http://localhost:4000/v1/audio/transcriptions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -F model=sarvam-stt -F file=@hindi.wav -F language=hi

curl --fail-with-body http://localhost:4000/v1/audio/speech \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{"model":"sarvam-tts","input":"नमस्ते, आप कैसे हैं?","voice":"shubh","response_format":"wav"}' \
  -o reply.wav
```

### Transcription options

Omit the language to let Saaras detect it. Use `mode` to select `transcribe`, `translate`, `verbatim`, `translit`, or `codemix`. Upload raw 16 kHz PCM with an explicit `input_audio_codec`. For word offsets on v4, request `timestamp_granularities=["word"]` and `response_format="verbose_json"`. Translation and v3 support segment offsets. On v4, pass `keywords=["New Delhi", "राहुल"]` in the SDK or send `keyterms` as a JSON array in a multipart field. [Saaras transcription reference](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe)

### Synthesis options

Choose a speaker for the configured model. For example, use `shubh` with v3 or `shubh_enhi_ads` with v4-flash. Omit the speaker to use Sarvam's default. Use `response_format` for the audio format and `speed` for the speaking rate. The default format is MP3. Use the provider field `speech_sample_rate` when you need a specific sample rate. SDK callers can pass provider fields directly, and OpenAI client callers can pass them in `extra_body`. [Bulbul synthesis reference](https://docs.sarvam.ai/api-reference/text-to-speech/convert)

### Speech usage

LiteLLM calculates transcription cost from the uploaded audio duration. Sarvam lists standard transcription at ₹0.49 per minute. LiteLLM calculates buffered synthesis cost from the input characters, including spaces. Bulbul v3 costs ₹3 per 1,000 characters and v4-flash costs ₹2 per 1,000. The model registry converts these rates to USD at ₹94 per dollar. The REST synthesis response supplies the audio and a request ID. It does not include a billed-character count. [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing)

These SDK functions and OpenAI-compatible routes serve one recording or one text input per request. The HTTP and WebSocket streaming transports require separate gateway support.

### Account administration

Proxy administrators can manage batch transcription jobs at `/sarvam/speech-to-text/job/v1`. Create a job, request upload URLs, upload directly to the returned storage URLs, start the job, and poll its status. A completed job can still contain failed files. Request download URLs only for the output file names whose per-file state is `Success`. Send the provider's required storage headers when transferring files. Keep gateway and provider credentials on their respective hosts. Sarvam bills these jobs to the proxy's provider account. [Batch transcription guide](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/batch-api)

Use `/sarvam/text-to-speech/pronunciation-dictionary` to create, list, update, or delete dictionaries with a proxy admin key. Retrieve one with `GET /sarvam/text-to-speech/pronunciation-dictionary/{dict_id}`. Upload the JSON file as the `file` multipart field and use the `dict_id` query parameter for updates and deletes. To use a dictionary with ordinary gateway keys, set `dict_id` in the synthesis deployment's `litellm_params` and grant those keys access to its alias. [Pronunciation dictionary guide](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/pronunciation-dictionary)

## Responses API

```python
import os
from litellm import responses

os.environ["SARVAM_API_KEY"] = "your-api-key"

response = responses(
    model="sarvam/sarvam-105b",
    input="Hello",
    max_output_tokens=1024,
)
print(response.output_text)
```

LiteLLM sends Responses API calls to Sarvam's chat completions endpoint, because Sarvam does not store conversations. To continue a conversation with `previous_response_id` on the proxy, see [Session Management](../response_api.md#session-management).

## Usage with LiteLLM Proxy Server

Here's how to call a Sarvam.ai model with the LiteLLM Proxy Server.

1. **Modify the `config.yaml`:**

    ```yaml
    model_list:
      - model_name: sarvam-105b
        litellm_params:
          model: sarvam/sarvam-105b  # add sarvam/ prefix to route as Sarvam provider
          api_key: os.environ/SARVAM_API_KEY

    general_settings:
      master_key: os.environ/LITELLM_MASTER_KEY
    ```

2. **Start the proxy:**

    ```bash
    export SARVAM_API_KEY="your-api-key"
    export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
    echo "$LITELLM_MASTER_KEY"
    litellm --config /path/to/config.yaml
    ```

3. **Send a request to LiteLLM Proxy Server:**

    The proxy keeps running in the first terminal. In a new terminal, set the key that step 2 printed:

    ```bash
    export LITELLM_MASTER_KEY="paste-the-key-from-step-2"
    ```

    <Tabs>

    <TabItem value="openai" label="OpenAI Python v1.0.0+">

    ```python
    import os

    import openai

    client = openai.OpenAI(
        api_key=os.environ["LITELLM_MASTER_KEY"],  # or a virtual key
        base_url="http://0.0.0.0:4000"    # litellm-proxy-base url
    )

    response = client.chat.completions.create(
        model="sarvam-105b",
        messages=[
            {
                "role": "user",
                "content": "what llm are you"
            }
        ],
        max_tokens=1024,
    )

    print(response)
    ```
    </TabItem>

    <TabItem value="curl" label="curl">

    ```shell
    curl --location 'http://0.0.0.0:4000/chat/completions' \
        --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
        --header 'Content-Type: application/json' \
        --data '{
        "model": "sarvam-105b",
        "messages": [
            {
            "role": "user",
            "content": "what llm are you"
            }
        ],
        "max_tokens": 1024
    }'
    ```
    </TabItem>

    </Tabs>

## Reasoning

Most models return reasoning in `reasoning_content`. Reasoning tokens count toward `max_tokens` and are billed as output. `sarvam-105b-conversations` does not return reasoning, so LiteLLM rejects `reasoning_effort` on it unless you set `drop_params`. On `gemma4`, reasoning is off by default and only runs when `reasoning_effort` is set. Some models accept only some levels. Since v1.112.0, LiteLLM rounds any other level up to the next level the model accepts, or down to its strongest level. `sarvam-105b` accepts `low`, `medium`, or `high`, so `minimal` is sent as `low` and `xhigh` or `max` as `high`. `glm5.3` and `glm5.3-flash` accept `low`, `high`, or `max`, so `medium` is sent as `high`. LiteLLM never changes `reasoning_effort="none"`. On `sarvam-105b`, `glm5.3`, and `glm5.3-flash`, Sarvam rejects it with a 400 error, and LiteLLM drops it instead when you set `drop_params`, so reasoning stays on. To turn reasoning off on `sarvam-105b`, point it at `https://api.sarvam.ai/v2` with `api_base` and leave `drop_params` off. Some calls there stall, so follow the timeout advice under Limitations. This call asks `gemma4` to reason:

```python
response = completion(
    model="sarvam/gemma4",
    messages=[{"role": "user", "content": "Is 221 a prime number?"}],
    reasoning_effort="low",
    max_tokens=2048,
)
print(response.choices[0].message.reasoning_content)
```

## Token limits

- When `max_tokens` is not set, `glm5.3` stops at 2048 output tokens, and its reasoning can use all of them, which leaves `content` empty. `gemma4` and `deepseekv4.1-flash-1017` returned longer answers in our tests. Set `max_tokens` explicitly on every model.
- The Responses API follows the same defaults, since LiteLLM sends those calls to Sarvam's chat completions endpoint. Set `max_output_tokens` explicitly.
- Reasoning tokens count toward the output budget and are billed as output.

## Limitations

- Images must be sent as base64 data URIs; remote `http(s)` URLs are rejected.
- Beta models require beta access and are not listed above.
- Some `/v2` requests to `sarvam-105b` stall without an answer, so LiteLLM keeps `sarvam-105b` and `sarvam-105b-conversations` on `/v1`. If you point either model at `/v2` with `api_base`, also set `timeout` a little above your longest expected response together with `num_retries`, so LiteLLM retries a stalled call instead of waiting for its default timeout, which is 600 seconds on the SDK and 6000 seconds on the proxy. Each stalled attempt still waits the full `timeout` before the retry starts:

    ```yaml
    model_list:
      - model_name: sarvam-105b
        litellm_params:
          model: sarvam/sarvam-105b
          api_key: os.environ/SARVAM_API_KEY
          api_base: https://api.sarvam.ai/v2
          timeout: 120
          num_retries: 2
    ```
