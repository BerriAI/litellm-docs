---
title: "TrendAI Guardrails on LiteLLM AI Gateway"
sidebar_label: "TrendAI Guard"
description: "Integrate the TrendAI Vision One AI Guard API with LiteLLM to enforce content guardrails and PII redaction on LLM requests and responses."
---

# TrendAI Guard

<SinceVersion v="1.118.0" />

Integrate the TrendAI Vision One AI Guard API with LiteLLM to apply content guardrails to LLM requests and responses.

## Prerequisites

### Obtain an API Key

1. On the Vision One console go to **Workflow and Automation** > **Third-Party Integrations** > **LiteLLM**.
2. Click **Generate Token** to create an API key.

**Note:** The account used to generate the API key should be in the same V1 region as your LiteLLM deployment.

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

Requests that breach an active Vision One policy (e.g. any of the sensitive data rules) return HTTP `400` with the reason for the violation as provided by TrendAI. Every message in a request is checked on every request so if a message is blocked by TrendAI it will continue to block subsequent requests that still contain it in their history. If PII redaction is enabled in your policy then both allowed prompts and non-streamed responses are redacted in place. A streamed response which your policy would redact is terminated with a `400` error (on chat, Responses, Messages, Bedrock `converse-stream` and A2A `message/stream`) as a stream cannot carry the redaction yet. To get the redacted response simply send the request without streaming. Chat, Messages and Bedrock `converse-stream` streams all return HTTP `400`. Responses streams return HTTP `200` and terminate with a `response.failed` event. A2A streams return HTTP `200` and terminate with a JSON-RPC event with code `-32000` and `400` in `error.data.code`. With `streaming_buffer_until_moderated: false` the stream returns HTTP `200` and any text that has been streamed prior to the scan completing has already reached the client unredacted when the stream ends with an error event.

TrendAI scans each request and each response in at most 64 windows, with each window containing whole messages where they fit. At the default window size that caps the amount of text scanned at between about 1.6 MB and 3 MB (depending on the size of the messages) and larger texts will still return HTTP `400` even with `unreachable_fallback: fail_open`.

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

You can also add or configure TrendAI under **Guardrails** in the [LiteLLM Admin UI](../ui.md) and test your prompts directly in the [Test Playground](./test_playground.md).

## Parameters

### Required Parameters

| Parameter | Description | Use |
|-----------|-------------|-----|
| `guardrail` | Specifies the guardrail integration. | Set to `trendai`. |
| `mode` | Specifies when the guardrail runs. | Set to `[pre_call, post_call]` to scan prompts and responses. Also supports `during_call` which scans the prompt as the model call is running and can block it but will never redact it, so use `pre_call` for redaction, and a blocked request may already have been sent to the model and billed. `logging_only` scans the logged copy of each request and response and records what it finds in the log's guardrail entry without masking the logged text. On the Bedrock pass-through routes `/bedrock/model/{model}/converse` and `/bedrock/model/{model}/converse-stream` it scans only the response and on A2A it can skip the prompt, or indeed the whole call on a URL agent's `message/stream`. |
| `api_base` | Base URL for the AI Guard API. | Example: `https://api.xdr.trendmicro.com/v3.0/aiSecurity`. Falls back to `TRENDAI_AI_GUARD_BASE_URL`. |
| `api_key` | API key to authenticate with the AI Guard API. | Set to `os.environ/TMV1_API_KEY` or via the `TMV1_API_KEY` environment variable. |

### Optional Parameters

| Parameter | Description | Use |
|-----------|-------------|-----|
| `app_name` | Application name for policy assignment and tracking in Vision One. | Falls back to `TMV1_APPLICATION_NAME` then `litellm`. |
| `default_on` | Does the guardrail run on every request irrespective of whether it's been explicitly selected? A `logging_only` guardrail runs on every request either way. | Default: `false`. |
| `unreachable_fallback` | Policy for handling AI Guard API errors. | Specify `fail_closed` to reject with HTTP `503` or `fail_open` to permit requests. With `fail_open` a request or reply will go through once one of its scans times out or can't connect, without scanning the rest of it. A key or URL that TrendAI rejects (i.e. any HTTP `4xx` other than `408` or `429`) will still return HTTP `503` with `fail_open` so a bad key will never turn scanning off. With `streaming_buffer_until_moderated: false` each background scan of a stream will still wait for its own timeout. Default: `fail_closed`. |
| `timeout` | Timeout for AI Guard API requests, in seconds. | Default: `5.0`. |
| `streaming_buffer_until_moderated` | Buffer streamed `post_call` responses until moderation is complete. | Set to `false` for incremental delivery (chunks keep flowing as each scan runs and a failed scan will terminate the stream prior to its next chunk). Each scan sends the entire response so far and a new one kicks off on every 5th chunk whilst none is running, hence a long response will take many scans rather than the one scan of the default buffered mode. Default: `true`. |
| `request_content_chunk_size_bytes` | Target UTF-8 byte size per request scan window. | Default: `49500`. |
| `response_content_chunk_size_bytes` | Target UTF-8 byte size per response scan window. | Default: `49500`. |
| `stream_overlap_size` | Character overlap between scan windows. | Default: `256`. |

