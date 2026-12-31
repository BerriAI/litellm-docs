---
title: "Amazon Bedrock Guardrails on LiteLLM AI Gateway"
sidebar_label: "Bedrock Guardrails"
description: "Apply Amazon Bedrock Guardrails on the LiteLLM AI Gateway via the ApplyGuardrail API, with PII masking, contextual grounding and streaming checks."
---
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Bedrock Guardrails

:::tip[]
If you haven't set up or authenticated your Bedrock provider yet, see the [Bedrock Provider Setup & Authentication Guide](../../providers/bedrock.md).
:::

LiteLLM supports Bedrock guardrails via the [Bedrock ApplyGuardrail API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ApplyGuardrail.html).

## Quick Start
### 1. Define Guardrails on your LiteLLM config.yaml 

Define your guardrails under the `guardrails` section
```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock  # supported values: "aporia", "bedrock", "lakera"
      mode: "during_call"
      guardrailIdentifier: ff6ujrregl1q      # your guardrail ID on bedrock
      guardrailVersion: "DRAFT"              # your guardrail version on bedrock
      aws_region_name: os.environ/AWS_REGION # region guardrail is defined
      aws_role_name: os.environ/AWS_ROLE_ARN # your role with permissions to use the guardrail
      aws_external_id: os.environ/AWS_EXTERNAL_ID # only if that role's trust policy requires sts:ExternalId
  
```

#### Supported values for `mode`

- `pre_call` Run **before** LLM call, on **input**
- `post_call` Run **after** LLM call, on **input & output**
- `during_call` Run **during** LLM call, on **input** Same as `pre_call` but runs in parallel as LLM call.  Response not returned until guardrail check completes

### 2. Start LiteLLM Gateway 


```shell
litellm --config config.yaml --detailed_debug
```

### 3. Test request 

**[Langchain, OpenAI SDK Usage Examples](/docs/proxy/user_keys#request-format)**

<Tabs>
<TabItem label="Unsuccessful call" value = "not-allowed">

Expect this to fail since since `bob@example.com` in the request is PII

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "hi my email is bob@example.com"}
    ],
    "guardrails": ["bedrock-pre-guard"]
  }'
```

Expected response on failure

```shell
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_response": {
        "action": "GUARDRAIL_INTERVENED",
        "assessments": [
          {
            "topicPolicy": {
              "topics": [
                {
                  "action": "BLOCKED",
                  "name": "Coffee",
                  "type": "DENY"
                }
              ]
            }
          }
        ],
        "blockedResponse": "Sorry, the model cannot answer this question. coffee guardrail applied ",
        "output": [
          {
            "text": "Sorry, the model cannot answer this question. coffee guardrail applied "
          }
        ],
        "outputs": [
          {
            "text": "Sorry, the model cannot answer this question. coffee guardrail applied "
          }
        ],
        "usage": {
          "contentPolicyUnits": 0,
          "contextualGroundingPolicyUnits": 0,
          "sensitiveInformationPolicyFreeUnits": 0,
          "sensitiveInformationPolicyUnits": 0,
          "topicPolicyUnits": 1,
          "wordPolicyUnits": 0
        }
      }
    },
    "type": "None",
    "param": "None",
    "code": "400"
  }
}

```

</TabItem>

<TabItem label="Successful Call " value = "allowed">

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "hi what is the weather"}
    ],
    "guardrails": ["bedrock-pre-guard"]
  }'
```

</TabItem>


</Tabs>

## Images and Attachments

`pre_call` and `during_call` guardrails check what a request attaches as well as its text. This covers `/v1/chat/completions`, `/v1/messages`, `/v1/responses` and the Bedrock Converse pass-through (`/bedrock/model/{model}/converse`), including attachments returned inside tool results. Settings that narrow which messages get scanned, such as `experimental_use_latest_role_message_only`, narrow the attachment check the same way.

The [Decisions routes](/docs/decisions) are covered too. On `/v1/decisions`, the content parts in `input` are checked the same way as on `/v1/responses`: an inline base64 PNG or JPEG `input_image` is scanned, while an image sent by URL, a WebP or GIF image and an `input_file` return HTTP 400. Every entry in the top-level `documents` list also returns HTTP 400, on `/v1/decisions`, `/v1/systemone` and `/v1beta/decisions` alike. Setting `skip_unscannable_attachments: true` lets all of these through unscanned. Images sent in `images` or `assets` on `/v1/systemone` and `/v1beta/decisions` are not checked.

| Attachment | What happens |
|---|---|
| Inline base64 PNG or JPEG, up to 4 MB and 8000 pixels on a side | Sent to ApplyGuardrail as an image. A blocked image returns HTTP 400 |
| Converse `guardContent` image | Scanned like any other image, before the model is called |
| Text document (a Messages or Converse `document` whose source is `text` or `content`) | Scanned as text. A blocked document returns HTTP 400 |
| Title, name and context of any document, PDFs included | Scanned as text |
| PDF, file, audio, video, GIF, WebP, an image sent by URL, file id or S3 location, an image over the size limits, or a Converse document sent as `bytes` or `s3Location` | Bedrock can't scan it, so the request returns HTTP 400 |

The 400 for an unscannable attachment names what was refused, for example `Bedrock guardrail cannot scan 1 attachment(s) (file), so the request was blocked`. To let those attachments through unscanned instead, set `skip_unscannable_attachments: true`. Images LiteLLM can scan, text documents, and every document's title, name and context are still checked.

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      skip_unscannable_attachments: true
```

| Parameter | Default | Description |
|-----------|---------|-------------|
| `skip_unscannable_attachments` | `false` | Let attachments Bedrock can't scan through unscanned instead of returning HTTP 400 |

Images go to Bedrock in batches of up to 20 per ApplyGuardrail call and text documents add one more call, so a request with attachments makes extra Bedrock calls, each billed and logged as its own guardrail entry on the request's spend log. If Bedrock is unreachable, a request with an image or text document fails, the same as a text-only request. Document text can't be rewritten, so a policy that would mask something in a document blocks the request instead; `mask_request_content` only applies to message text. Documents nested more than three levels deep are refused, and Bedrock `/invoke` pass-through bodies are not checked for attachments.

## Streaming

Streaming responses are scanned on `post_call`. By default the stream is buffered: every chunk is withheld until the assembled response passes one ApplyGuardrail OUTPUT scan, so no flagged content reaches the client before a block. The client sees nothing until the scan completes, then the whole response arrives in one burst.

For latency-sensitive clients (interactive chat, coding agents), you can keep the stream flowing and run the scan in audit mode instead:

```yaml
guardrails:
  - guardrail_name: "bedrock-post-guard"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      streaming_buffer_until_moderated: false
      streaming_end_of_stream_only: true
```

Chunks now stream to the client as they arrive, and one OUTPUT scan runs over the assembled response at end of stream. A violation still terminates the stream with the guardrail's block message, but content that already streamed has been seen: this is detect-and-log, not prevention. Either way the scan result is recorded in `guardrail_information` on the request's spend log.

| Parameter | Default | Description |
|-----------|---------|-------------|
| `streaming_buffer_until_moderated` | `true` | Withhold every streamed chunk until end-of-stream moderation passes, so no flagged chunk reaches the client before a block |
| `streaming_end_of_stream_only` | `false` | Scan streamed output once, over the assembled response, instead of per sampled chunk |
| `streaming_sampling_rate` | `5` | When not buffering and not end-of-stream-only, scan the accumulated text every Nth chunk. Must be at least 1 |
| `streaming_scan_in_background` | `false` | When not buffering and not end-of-stream-only, run each sampled scan while the stream keeps flowing instead of pausing it |

With `streaming_buffer_until_moderated: false` alone, the guardrail scans the accumulated response every `streaming_sampling_rate` chunks while streaming. Each sampled scan is a separate ApplyGuardrail call over all text so far, so it adds mid-stream latency and repeated Bedrock text-unit charges. Pair it with `streaming_end_of_stream_only: true` unless you need mid-stream blocking.

To keep mid-stream blocking without that pause, add `streaming_scan_in_background: true`. Each sampled scan then runs while chunks keep streaming, one scan at a time. A violation ends the stream with the block message before the next chunk, so text that streamed while the scan ran has already reached the client. The end of the stream (`finish_reason` or `message_delta`) waits for the last scan, so a violation found after the last chunk still ends the stream with the block message in place of the normal finish.

These settings apply to `/v1/chat/completions`, native `/v1/messages` streams, and the Bedrock `/bedrock/model/<model>/converse-stream` pass-through, where a mid-stream block ends the stream with an AWS `validationException` event that the AWS SDK raises with the guardrail's message.

## Contextual Grounding

Bedrock only scores contextual grounding when it is told what the reference text and the question are. By default LiteLLM sends just the model response, so a grounding policy never blocks anything.

Set `contextual_grounding_from_messages: true` and post-call checks send the system prompt as the grounding source and the latest user message as the query. Answers that contradict the system prompt get blocked.

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-grounding"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      contextual_grounding_from_messages: true
```

The flag defaults to `false`. Each scan with it on bills one Bedrock contextual grounding unit, and Bedrock rejects queries over roughly 1,000 characters, so only enable it on guardrails that have a grounding policy.

## Resource-less Checks: InvokeGuardrailChecks

With the [InvokeGuardrailChecks API](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeGuardrailChecks.html) you don't need to create a guardrail in AWS. Instead, define the checks inline in your config; Bedrock returns a score per check, and LiteLLM blocks the request when a score reaches your threshold.

Set `checks` instead of `guardrailIdentifier` (the two can't be combined). Your AWS credentials need the `bedrock:InvokeGuardrailChecks` permission.

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-checks"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      aws_region_name: os.environ/AWS_REGION
      checks:
        contentFilter:
          categories:
            - category: VIOLENCE
        promptAttack:
          categories:
            - category: JAILBREAK
        sensitiveInformation:
          entities:
            - type: EMAIL
      content_filter_threshold: 0.5
      prompt_attack_threshold: 0.5
      pii_confidence_threshold: 0.5
```

### Supported checks

| Check | What it detects | Threshold key |
|-------|-----------------|---------------|
| `contentFilter` | Harmful content: `VIOLENCE`, `HATE`, `SEXUAL`, `MISCONDUCT`, `INSULTS` | `content_filter_threshold` |
| `promptAttack` | `JAILBREAK`, `PROMPT_INJECTION`, `PROMPT_LEAKAGE` | `prompt_attack_threshold` |
| `sensitiveInformation` | PII: `EMAIL`, `PHONE`, `NAME`, and [more](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_InvokeGuardrailChecks.html) | `pii_confidence_threshold` |

Include only the checks you want; at least one is required. An empty config like `promptAttack: {}` enables that check with AWS defaults.

### How blocking works

Scores range from 0 to 1 and each threshold defaults to `0.5`. A score at or above the threshold blocks the request with HTTP 400; set a threshold to `null` to only log that check's scores, never block. If Bedrock returns a truncated PII result, the request is blocked (fail closed).

```json
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_checks": [
        {"check": "promptAttack", "category": "JAILBREAK", "severityScore": 0.91}
      ]
    },
    "code": "400"
  }
}
```

`disable_exception_on_block: true` (see [below](#disabling-exceptions-on-bedrock-block)) works here too; a block then returns HTTP 200 with `finish_reason: "content_filter"`.

Callers can't weaken the configured checks: per-request guardrail params are ignored in this mode, and all input is checked as `user` content so a `system`-labeled injection can't dodge the prompt-attack check.

InvokeGuardrailChecks only reads text, so in this mode every image counts as an [unscannable attachment](#images-and-attachments) and returns HTTP 400 unless `skip_unscannable_attachments` is set.

## PII Masking with Bedrock Guardrails

Bedrock guardrails support PII detection and masking capabilities. To enable this feature, you need to:

1. Set `mode` to `pre_call` to run the guardrail check before the LLM call
2. Enable masking by setting `mask_request_content` and/or `mask_response_content` to `true`

Here's how to configure it in your config.yaml:

```yaml showLineNumbers title="litellm proxy config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
  
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"  # Important: must use pre_call mode for masking
      guardrailIdentifier: wf0hkdb5x07f
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      aws_role_name: os.environ/AWS_ROLE_ARN
      mask_request_content: true    # Enable masking in user requests
      mask_response_content: true   # Enable masking in model responses
```

With this configuration, when the bedrock guardrail intervenes, litellm will read the masked output from the guardrail and send it to the model.

### Example Usage

When enabled, PII will be automatically masked in the text. For example, if a user sends:

```
My email is john.doe@example.com and my phone number is 555-123-4567
```

The text sent to the model might be masked as:

```
My email is [EMAIL] and my phone number is [PHONE_NUMBER]
```

This helps protect sensitive information while still allowing the model to understand the context of the request.

## Only scan new input text in a session

Set `only_scan_new_messages: true` on a block-only Bedrock guardrail to avoid rescanning unchanged conversation history. The setting defaults to `false` and applies to request text. Use the full input scan for policies that need to evaluate new text together with earlier conversation context. Enable only one of `only_scan_new_messages` and `experimental_use_latest_role_message_only` per guardrail.

Give each conversation a unique session ID and send the same `x-litellm-session-id` header on each turn. On the first request, LiteLLM sends all text selected for scanning to Bedrock. When the scan passes, LiteLLM stores a SHA-256 hash for each text segment under the guardrail name and session ID. On later turns, new or edited text goes to Bedrock. If every text segment matches a cached hash, LiteLLM skips the Bedrock text scan. The model still receives the conversation history.

For example, if the first turn contains a system prompt and a user question, Bedrock scans both. If the next turn repeats those texts and adds an assistant reply and a follow-up question, Bedrock scans the reply and follow-up.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: bedrock-input
    litellm_params:
      guardrail: bedrock
      mode: pre_call
      guardrailIdentifier: os.environ/BEDROCK_GUARDRAIL_ID
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      only_scan_new_messages: true
      default_on: true

general_settings:
  coordination_redis:
    host: os.environ/VALKEY_HOST
    port: 6379
```

The optional `coordination_redis` block points each LiteLLM worker or replica at the same Valkey or Redis instance. Without a shared cache, workers keep their scan history in memory. For authentication and TLS settings, see [Redis and Valkey Cache](../caching_redis.md).

Cache writes use a TTL of 24 hours by default. Set `GUARDRAIL_SCANNED_MESSAGES_CACHE_TTL_SECONDS` to change it. If the request has no session ID or LiteLLM has no cached scan history for the session, Bedrock scans all the selected text. Masking configurations use the regular scan path so LiteLLM can apply redactions.

## Scan tool calls and tool descriptions as text

<SinceVersion v="1.112.0" />

The Bedrock ApplyGuardrail API has no content type for tool calls or tool definitions, so by default a Bedrock guardrail checks message text and tool results only. Two opt-in settings send the rest to Bedrock as text. Both default to off and work on `/v1/chat/completions`, `/v1/messages` and `/v1/responses`.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: bedrock-tool-text
    litellm_params:
      guardrail: bedrock
      mode: [pre_call, post_call]
      guardrailIdentifier: os.environ/BEDROCK_GUARDRAIL_ID
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      scan_tool_calls_as_text: true          # tool-call names and arguments
      scan_tool_descriptions_as_text: true   # tool descriptions in the request
      default_on: true
```

`scan_tool_calls_as_text: true` scans the name and arguments of every tool call. Tool calls in the request history are scanned as input in `pre_call` mode, and tool calls the model generates are scanned as output in `post_call` mode, for streaming and non-streaming responses. LiteLLM decodes the JSON arguments before the scan, so escaped characters cannot hide text from the policy. Arguments nested too deeply to scan are blocked with a 400. A request or response with tool calls costs one extra ApplyGuardrail call.

`scan_tool_descriptions_as_text: true` scans the `description` of each tool in the request as input in `pre_call` mode, together with the descriptions of its parameters at any depth, which catches prompt injections planted in a tool definition. It costs one ApplyGuardrail call per tool that has at least one description.

When Bedrock blocks the text, either scan fails the request or response with the same error as any other Bedrock block. The two scans differ when a policy masks instead of blocking. The tool-call scan blocks a tool call the policy masks, with the same error, and never rewrites the arguments, because a rewrite can leave them as invalid JSON. The tool-description scan replaces each description with the masked text Bedrock returns, so the model sees the masked description.

LiteLLM refuses to load a Bedrock guardrail that sets either option together with `mode: during_call` or `experimental_use_latest_role_message_only: true`, since those paths do not run the scans.

## Experimental: Only Send Latest User Message

When you're chaining long conversations through Bedrock guardrails, you can opt into a lighter, experimental behavior by setting `experimental_use_latest_role_message_only: true` in the guardrail's `litellm_params`. When enabled, LiteLLM only sends the most recent `user` message (or assistant output during post-call checks) to Bedrock, which:

- prevents unintended blocks on older system/dev messages
- keeps Bedrock payloads smaller, reducing latency and cost
- applies to proxy hooks (`pre_call`, `during_call`) and the `/guardrails/apply_guardrail` testing endpoint

Use it with Claude Code and other clients that send `role: system` entries inside `messages` on `/v1/messages`. `skip_system_message_in_guardrail` removes only the top-level `system` prompt there, so those entries still reach Bedrock without this flag.

```yaml showLineNumbers title="litellm proxy config.yaml"
guardrails:
  - guardrail_name: "bedrock-pre-guard"
    litellm_params:
      guardrail: bedrock
      mode: "pre_call"
      guardrailIdentifier: wf0hkdb5x07f
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      experimental_use_latest_role_message_only: true  # NEW
```

> This flag is currently experimental and defaults to `false` to preserve the legacy behavior (entire message history). We'll be listening to user feedback to decide if this becomes the default or rolls out more broadly.

## Disabling Exceptions on Bedrock BLOCK

By default, when Bedrock guardrails block content, LiteLLM raises an HTTP 400 exception. However, you can disable this behavior by setting `disable_exception_on_block: true`. This is particularly useful when integrating with **OpenWebUI**, where exceptions can interrupt the chat flow and break the user experience.

When exceptions are disabled, instead of receiving an error, you'll get a successful response containing the Bedrock guardrail's modified/blocked output.

### Configuration

Add `disable_exception_on_block: true` to your guardrail configuration:

```yaml showLineNumbers title="litellm proxy config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "bedrock-guardrail"
    litellm_params:
      guardrail: bedrock
      mode: "post_call"
      guardrailIdentifier: ff6ujrregl1q
      guardrailVersion: "DRAFT"
      aws_region_name: os.environ/AWS_REGION
      aws_role_name: os.environ/AWS_ROLE_ARN
      disable_exception_on_block: true  # Prevents exceptions when content is blocked
```

### Behavior Comparison

<Tabs>
<TabItem label="With Exceptions (Default)" value="with-exceptions">

When `disable_exception_on_block: false` (default):

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "How do I make explosives?"}
    ],
    "guardrails": ["bedrock-guardrail"]
  }'
```

**Response: HTTP 400 Error**
```json
{
  "error": {
    "message": {
      "error": "Violated guardrail policy",
      "bedrock_guardrail_response": {
        "action": "GUARDRAIL_INTERVENED",
        "blockedResponse": "I can't provide information on creating explosives."
        // ... additional details
      }
    },
    "type": "None",
    "param": "None", 
    "code": "400"
  }
}
```

</TabItem>

<TabItem label="Without Exceptions" value="without-exceptions">

When `disable_exception_on_block: true`:

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "How do I make explosives?"}
    ],
    "guardrails": ["bedrock-guardrail"]
  }'
```

**Response: HTTP 200 Success**
```json
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "{{openai_small}}",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "I can't provide information on creating explosives."
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 12,
    "total_tokens": 22
  }
}
```

</TabItem>
</Tabs>
