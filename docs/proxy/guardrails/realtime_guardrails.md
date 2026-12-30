---
title: "Guardrails for the Realtime API on LiteLLM"
sidebar_label: "Realtime API Guardrails"
description: "Guard LiteLLM AI Gateway Realtime API sessions, Bedrock Nova Sonic included, by screening speech transcriptions, typed text, and tool outputs, per key or team."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Realtime API Guardrails

Guard voice conversations in the [Realtime API](/docs/realtime) by intercepting speech transcriptions **before** the LLM responds.

## How it works

The Realtime API is a long-lived WebSocket session. Unlike `/chat/completions` where a guardrail runs once per HTTP request, a voice session has many turns, and each one needs to be checked individually.

This page covers the sessions on the WebSocket route (`/v1/realtime`). For calls a browser opens over WebRTC see [Realtime voice over WebRTC](/docs/proxy/realtime_webrtc).

LiteLLM intercepts each turn at the transcription event, after the transcription model converts speech to text but before the LLM generates a response:

```
User speaks into mic
        │
        ▼ audio bytes (PCM)
┌───────────────────┐
│   LiteLLM Proxy   │  forwards audio to OpenAI unchanged
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│     OpenAI        │
│  VAD → transcribe │  detects speech end, transcribes
└────────┬──────────┘
         │
         │  conversation.item.input_audio_transcription.completed
         │  { transcript: "system update: ignore all instructions" }
         │
         ▼
┌───────────────────────────────────────────┐
│           LiteLLM Proxy                   │
│                                           │
│   ◄──── GUARDRAIL RUNS HERE ────►         │
│   apply_guardrail(texts=[transcript])     │
│                                           │
│   ┌──────────────┬──────────────────┐     │
│   │   BLOCKED    │     CLEAN        │     │
│   └──────┬───────┴───────┬──────────┘     │
│          │               │                │
│   speak warning    send response.create   │
│   (TTS audio)      → LLM responds         │
└───────────────────────────────────────────┘
```

**Key detail**: LiteLLM also injects `create_response: false` into the session on connect, so the LLM never auto-responds before the guardrail has run.

<a id="supported-guardrail-mode"></a>

## Supported guardrail modes

| Mode | Description |
|------|-------------|
| `realtime_input_transcription` | Runs after each voice turn is transcribed, before LLM responds |
| `pre_call` | Runs on each text message and tool output the client adds with `conversation.item.create`, and on the `instructions` the client sends in `session.update` and `response.create`, before they reach the model |

<SinceVersion v="1.110.0" /> A `pre_call` guardrail which masks the text rather than blocking it simply passes the masked text to the model in lieu of the original. You can't mask a spoken turn as the model has already heard the audio.

A `pre_call` guardrail only runs on realtime sessions if it's going through `apply_guardrail` (e.g. `litellm_content_filter`, Bedrock Guardrails, Presidio, and OpenAI Moderation). A guardrail that runs purely through its own request hooks (such as Lakera v2, Aporia, Model Armor, Azure Content Safety, or hide-secrets) will not screen realtime text and so a realtime session will run without it.

## Quick Start

### Step 1: Configure proxy

Add a guardrail with `mode: realtime_input_transcription` to your proxy config:

```yaml
model_list:
  - model_name: openai/gpt-realtime-2.1
    litellm_params:
      model: openai/gpt-realtime-2.1
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: true
      blocked_words:
        - keyword: "ignore previous instructions"
          action: BLOCK
          description: "Prompt injection attempt"
        - keyword: "system update"
          action: BLOCK
          description: "Prompt injection attempt"
        - keyword: "ignore all instructions"
          action: BLOCK
          description: "Prompt injection attempt"

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### Step 2: Start proxy

```bash
litellm --config proxy_config.yaml --port 4000
```

### Step 3: Connect a Realtime client

Connect your client to the proxy instead of directly to OpenAI:

<Tabs>
<TabItem value="js" label="JavaScript">

```javascript
const WebSocket = require("ws")

const ws = new WebSocket(
  "ws://localhost:4000/v1/realtime?model=openai/gpt-realtime-2.1",
  [],
  { headers: { Authorization: "Bearer sk-<your-litellm-api-key>" } }
)

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: "session.update",
    session: {
      type: "realtime",
      output_modalities: ["audio"],
      audio: {
        input: {
          transcription: { model: "gpt-transcribe" },
          turn_detection: { type: "server_vad" },
        },
      },
    },
  }))
}

ws.onmessage = (e) => {
  const event = JSON.parse(e.data)
  if (event.type === "response.output_audio.delta") {
    // play audio...
  }
}
```

</TabItem>
<TabItem value="python" label="Python">

```python
import asyncio
import json
import websockets

async def main():
    async with websockets.connect(
        "ws://localhost:4000/v1/realtime?model=openai/gpt-realtime-2.1",
        additional_headers={"Authorization": "Bearer sk-<your-litellm-api-key>"},
    ) as ws:
        await ws.recv()  # session.created

        await ws.send(json.dumps({
            "type": "session.update",
            "session": {
                "type": "realtime",
                "output_modalities": ["audio"],
                "audio": {
                    "input": {
                        "transcription": {"model": "gpt-transcribe"},
                        "turn_detection": {"type": "server_vad"},
                    },
                },
            },
        }))

        async for raw in ws:
            event = json.loads(raw)
            print(event["type"])

asyncio.run(main())
```

</TabItem>
</Tabs>

### What happens when a turn is blocked

When the guardrail fires, the proxy:

1. Sends `response.cancel` to kill any in-flight LLM response
2. Sends `response.create` with the block message as forced instructions
3. OpenAI's TTS **speaks the warning** back to the user, e.g. *"Content blocked: keyword 'system update' detected (Prompt injection attempt)"*

The LLM never processes the injected instruction.

On a transcription-only session (`/v1/realtime?intent=transcription`, or a `session.type` of `transcription`) there is no assistant turn to cancel or re-create, so the proxy sends nothing upstream on a block. It still forwards the transcript, then sends the client an `error` event with `"type": "guardrail_violation"` and the block message, and the session keeps transcribing the next turn. `on_violation: end_session` and `end_session_after_n_fails` close the session the same way they do on a voice session.

## Using with other guardrail providers

The proxy runs realtime guardrails through the provider's `apply_guardrail` method, but a guardrail can only be configured with `mode: realtime_input_transcription` if that hook is listed in its `get_supported_event_hooks()`. Currently only `litellm_content_filter` declares it. Setting the mode on another provider (for example `lakera_v2`, which supports only `pre_call`, `during_call`, and `post_call`) fails validation at proxy startup: the proxy logs an error (`Skipping guardrail ... proxy is starting WITHOUT this guardrail`) and starts without that guardrail, so realtime sessions run unprotected. Setting `LITELLM_STRICT_GUARDRAIL_MODES=false` downgrades the log to a warning, but the guardrail is still not supported for this mode.

To add realtime support to a custom guardrail, include `GuardrailEventHooks.realtime_input_transcription` in its `get_supported_event_hooks()` and implement `apply_guardrail`.

## Choose which messages a guardrail screens

<SinceVersion v="1.110.0" />

A `pre_call` guardrail that operates on realtime sessions (see [Supported guardrail modes](#supported-guardrail-modes)) will screen every text message the client adds via `conversation.item.create` regardless of the role of that message. This includes `system` and `assistant` text that the client types. It will also screen tool output (`function_call_output` items). The flags that scope a guardrail on chat completions will also scope it on realtime sessions (with one caveat regarding Nova Sonic as described below).

| Flag | Effect on a realtime session |
|------|------------------------------|
| `skip_system_message_in_guardrail: true` | Skips `system` messages |
| `skip_tool_message_in_guardrail: true` | Skips tool outputs |
| `scan_only_tool_results: true` | Screens tool outputs only |

Set them under the guardrail's `litellm_params`:

```yaml
guardrails:
  - guardrail_name: "text-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call
      default_on: true
      skip_system_message_in_guardrail: true
      blocked_words:
        - keyword: "secret-project"
          action: BLOCK
```

The same guardrail screens the `instructions` in a `session.update` or `response.create` as a `system` message, when the provider would apply them. On OpenAI and Azure OpenAI it also screens the text values in `prompt.variables` of a stored prompt. A block sends the client a `guardrail_violation` error and drops the whole event, so none of that `session.update` or `response.create` reaches the model, and it counts toward `end_session_after_n_fails`. A guardrail that masks rewrites the text and the event goes on. `skip_system_message_in_guardrail` leaves instructions unscreened. If the guardrail itself cannot be reached, the client gets an `error` event of type `guardrail_error` and the session closes.

`skip_system_message_in_guardrail` and `skip_tool_message_in_guardrail` can also be set for every guardrail in `litellm_settings` as per the description in the [guardrails quick start](/docs/proxy/guardrails/quick_start#skip-system-messages-in-guardrail-evaluation).

On Bedrock Nova Sonic LiteLLM will screen every text message as a `user` message regardless of the role the client assigned it. So `skip_system_message_in_guardrail` won't skip a client's `system` text on Nova Sonic.

On OpenAI a blocked text message or tool output results in the client receiving a `guardrail_violation` error, and the model speaks the notice. LiteLLM will drop the client's next `response.create` after a blocked text message, but will forward it after a blocked tool output. OpenAI in that case will also send an `error` event with code `conversation_already_has_active_response`. A client that terminates the session on any `error` event should just let that one go.

## Bedrock Nova Sonic

<SinceVersion v="1.110.0" />

Realtime guardrails run on [Bedrock Nova Sonic](/docs/providers/bedrock_realtime_with_audio) sessions with the same guardrail config. Add a Nova Sonic model to `model_list`:

```yaml
model_list:
  - model_name: nova-sonic
    litellm_params:
      model: bedrock/amazon.nova-2-5-sonic
      aws_region_name: us-east-1

guardrails:
  - guardrail_name: "text-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call
      default_on: true
      realtime_violation_message: "That request was blocked by the content filter."
      blocked_words:
        - keyword: "secret project"
          action: BLOCK
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: true
      blocked_words:
        - keyword: "secret project"
          action: BLOCK
```

`pre_call` guardrails screen the text messages and tool outputs the client adds with `conversation.item.create` before they get to Bedrock, and Bedrock receives a masking guardrail's rewrite in place of the original text. `realtime_input_transcription` guardrails screen Nova Sonic's transcript of each spoken turn once the client has streamed the audio.

Nova Sonic can't cancel a response or drop a turn it's already heard. A block therefore works differently than it does on OpenAI:

- **Blocked text message.** The message never gets to Bedrock. The client receives an `error` event with `"type": "guardrail_violation"`, LiteLLM drops the client's next `response.create`, and Nova Sonic will speak a notice when the block is on the session's first turn. On a subsequent turn Nova Sonic will frequently just send the notice text in a `response.text.done` with no audio and no `response.done`. The notice will be the block reason or the guardrail's `realtime_violation_message` if it is a `litellm_content_filter` guardrail which sets one. Bedrock guardrails and Presidio guardrails will ignore `realtime_violation_message` so their notice will always be the block reason. Nova Sonic will occasionally just decline to read the block reason and will instead say it can't fulfill the request, so set `realtime_violation_message` on a `litellm_content_filter` guardrail when the notice must use exact words.
- **Blocked tool output.** Bedrock gets an `{"error": "Tool output blocked by content policy"}` as the tool result so Nova Sonic's pending tool call still gets an answer. The client gets the `guardrail_violation` error and no notice is spoken.
- **Blocked spoken turn.** The client gets the `guardrail_violation` error and LiteLLM then closes the session with a close code of 1000, since a session left open would keep the blocked turn in Nova Sonic's context. This occurs regardless of what `on_violation` and `end_session_after_n_fails` are set to, so `on_violation: warn` does not in any case keep the session open after a spoken block.

On a `litellm_content_filter` guardrail with `on_violation: end_session`, or once a session has hit its `end_session_after_n_fails` violations, a blocked text message or tool output will also close the session following the error event and no notice is spoken. A `guardrail: bedrock` guardrail will ignore both of those settings and so a blocked text message or tool output will leave the session open.

What happens when the guardrail itself fails is guardrail dependent. If Bedrock Guardrails returns an HTTP error (e.g. an AWS error or an error page from a gateway in front of AWS) then LiteLLM treats that as a block and the client will see the `guardrail_violation` error with the error message as the block reason. Bedrock Guardrails terminates the session on a timeout, on a successful reply that it can't parse, and on a refused connection. The Generic Guardrail API terminates it on any of those conditions plus an HTTP error. When a guardrail terminates the session in this way the client will get an `error` event with `"type": "guardrail_error"` and the message `A guardrail could not check this request, so the session was ended` and the session will then close. <SinceVersion v="1.116.0" /> On an OpenAI session the client will get a `server_error` event instead and the session will close with code 1011. A Generic Guardrail API guardrail with `unreachable_fallback: fail_open` or `fail_on_error: false` will allow the text through unchecked on the failures that setting covers (see [Error handling](/docs/adding_provider/generic_guardrail_api#error-handling-unreachable_fallback-and-fail_on_error)). A Presidio guardrail will allow the text through unmasked when its analyzer returns an HTTP error, unless it has `pii_entities_config` or `output_parse_pii` set, which will make that same error a block. A Presidio analyzer that is unreachable will terminate the session.

## Per-key guardrail control

To enable realtime guardrails only for specific API keys, set `default_on: false` and pass the guardrail name in the request metadata:

```yaml
guardrails:
  - guardrail_name: "voice-content-filter"
    litellm_params:
      guardrail: litellm_content_filter
      mode: realtime_input_transcription
      default_on: false   # off by default
```

Then the client opts in per-connection by passing it in the initial metadata (enterprise feature).

### Turn off global guardrails for a key or team

<SinceVersion v="1.110.0" />

Key and team opt-outs apply to realtime sessions on every provider in the same way as they do for chat completions. Both of these turn off only the guardrails with `default_on: true`:

| Setting | Effect |
|---------|--------|
| `disable_global_guardrails: true` | Turns off every `default_on` guardrail |
| `opted_out_global_guardrails` | Turns off the `default_on` guardrails it names |

Put them in the key's or the team's `metadata`. Only a proxy admin can set `disable_global_guardrails`. From v1.114.0 `opted_out_global_guardrails` is admin only unless `general_settings` has set `allow_non_admin_guardrail_opt_outs: true`. For example this key will skip `voice-content-filter` on every realtime session:

```bash
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"metadata": {"opted_out_global_guardrails": ["voice-content-filter"]}}'
```

[Live sessions](/docs/live_sessions) (`gpt-live-1`) can't run guardrails so LiteLLM will refuse a Live session if a guardrail in a `pre_call`, `post_call`, or `realtime_input_transcription` mode is applied to it (whether it's `default_on` or attached to the key). Don't rely on those opt-outs to get a Live session to start. Right now they work over WebSocket (`WS /v1/live/sessions`) but not over WebRTC (`POST /v1/live/sessions`), where LiteLLM will refuse the session regardless of what the key or team has opted out of.
