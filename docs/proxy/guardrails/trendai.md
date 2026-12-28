---
title: "TrendAI Guardrails on LiteLLM AI Gateway"
sidebar_label: "TrendAI Guard"
description: "Integrate the TrendAI Vision One AI Guard API with LiteLLM to enforce content guardrails and PII redaction on LLM requests and responses."
---

# TrendAI Guard

<SinceVersion v="1.118.0" />

Integrate the TrendAI Vision One AI Guard API with LiteLLM to enforce content guardrails on large language model requests and responses.

## Prerequisites

### Obtain an API Key

1. In the Vision One console, navigate to **Workflow and Automation** > **Third-Party Integrations** > **LiteLLM**.
2. Click **Generate Token** to create an API key.

**Note:** The account used to generate the API key should be in the same V1 region where your LiteLLM deployment resides.

### Obtain the AI Guard base URL

On the LiteLLM third-party integrations page in Vision One, copy **Endpoint URL**.

## Quick start

### Example Configuration

Add the following to your `config.yaml` file:

```yaml
guardrails:
  - guardrail_name: "trendai-guard"
    litellm_params:
      guardrail: trendai                                       # Required
      mode: [pre_call, post_call]                              # Required
      api_base: https://api.xdr.trendmicro.com/v3.0/aiSecurity # Required; adjust URL for your deployment
      api_key: os.environ/TMV1_API_KEY                         # Required; set environment variable
      app_name: litellm                                        # Optional; customize for your application
      default_on: true                                         # Optional; enable by default
      unreachable_fallback: fail_closed                        # Optional; block requests on API errors
      timeout: 5.0                                             # Optional; request timeout in seconds
```

### Start LiteLLM Proxy

```bash
export TMV1_API_KEY="<your-api-key>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
litellm --config config.yaml
```

### Test the Guardrail

Send a request through the proxy:

```bash
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

Requests that violate an active Vision One policy, including sensitive data rules, return HTTP `400` with the violation reason from TrendAI. Every message in a request is scanned on every request, so a message TrendAI blocks keeps blocking later requests that still carry it in their history. When PII redaction is enabled in your policy, allowed prompts and non-streamed responses are redacted in place. A streamed response that your policy would redact is stopped with a `400` error instead, on chat, Responses, Messages, Bedrock `converse-stream`, and A2A `message/stream` alike, because a stream can't carry the redaction yet, so send that request without streaming to get the redacted response. Chat, Messages, and Bedrock `converse-stream` streams answer HTTP `400`. Responses streams answer HTTP `200` and end with a `response.failed` event, and A2A streams answer HTTP `200` and end with a JSON-RPC event with code `-32000` and `400` in `error.data.code`. With `streaming_buffer_until_moderated: false`, the stream answers HTTP `200`, and text streamed before the scan finishes has already reached the client unredacted when the stream ends with an error event.

TrendAI scans each request and each response in at most 64 windows, and each window holds whole messages where they fit. At the default window size that caps the scanned text between about 1.6 MB and 3 MB, depending on message sizes, and larger text returns HTTP `400` even with `unreachable_fallback: fail_open`.

```json
{
  "error": {
    "message": "Blocked by Trend AI Guard. Security violation: <reason>",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

You can also add or configure TrendAI under **Guardrails** in the [LiteLLM Admin UI](../ui.md) and test prompts directly in the [Test Playground](./test_playground.md).

## Parameters

### Required Parameters

| Parameter | Description | Use |
|-----------|-------------|-----|
| `guardrail` | Specifies the guardrail integration. | Set to `trendai`. |
| `mode` | Specifies when the guardrail runs. | Set to `[pre_call, post_call]` to scan prompts and responses. Also supports `during_call`, which scans the prompt while the model call runs and can block it but never redacts it, so use `pre_call` for redaction, and a blocked request may already have been sent to the model and billed. `logging_only` scans the logged copy of each request and response and records what it finds in the log's guardrail entry, without masking the logged text. On the Bedrock pass-through routes `/bedrock/model/{model}/converse` and `/bedrock/model/{model}/converse-stream` it scans only the response, and on A2A it can skip the prompt, or the whole call on a URL agent's `message/stream`. |
| `api_base` | Base URL for the AI Guard API. | Example: `https://api.xdr.trendmicro.com/v3.0/aiSecurity`. Falls back to `TRENDAI_AI_GUARD_BASE_URL`. |
| `api_key` | API key for authenticating with the AI Guard API. | Set as `os.environ/TMV1_API_KEY` or via the `TMV1_API_KEY` environment variable. |

### Optional Parameters

| Parameter | Description | Use |
|-----------|-------------|-----|
| `app_name` | Application name for policy assignment and tracking in Vision One. | Falls back to `TMV1_APPLICATION_NAME`, then `litellm`. |
| `default_on` | Whether the guardrail runs on every request without explicit selection. A `logging_only` guardrail runs on every request either way. | Default: `false`. |
| `unreachable_fallback` | Policy for handling AI Guard API errors. | Specify `fail_closed` to reject with HTTP `503` or `fail_open` to permit requests. With `fail_open`, a request or reply goes through once one of its scans times out or can't connect, without scanning the rest of it. A key or URL that TrendAI rejects, meaning any HTTP `4xx` other than `408` or `429`, still returns HTTP `503` with `fail_open`, so a bad key never turns scanning off. With `streaming_buffer_until_moderated: false`, each background scan of a stream still waits for its own timeout. Default: `fail_closed`. |
| `timeout` | Timeout for AI Guard API requests, in seconds. | Default: `5.0`. |
| `streaming_buffer_until_moderated` | Buffer streamed `post_call` responses until moderation completes. | Set to `false` for incremental delivery, where chunks keep flowing while each scan runs and a failed scan ends the stream before its next chunk. Each scan sends the whole response so far, and a new one starts on every 5th chunk while none is running, so a long response takes many scans instead of the buffered default's one. Default: `true`. |
| `request_content_chunk_size_bytes` | Target UTF-8 byte size per request scan window. | Default: `49500`. |
| `response_content_chunk_size_bytes` | Target UTF-8 byte size per response scan window. | Default: `49500`. |
| `stream_overlap_size` | Character overlap between scan windows. | Default: `256`. |

