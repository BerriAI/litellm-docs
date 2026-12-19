---
title: "Google Model Armor Guardrails on LiteLLM Gateway"
sidebar_label: "Google Cloud Model Armor"
description: "Apply Google Cloud Model Armor templates on the LiteLLM AI Gateway to sanitize or block prompts and responses, including document and file scanning."
---
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Google Cloud Model Armor

LiteLLM supports Google Cloud Model Armor guardrails via the [Model Armor API](https://cloud.google.com/security-command-center/docs/model-armor-overview). 


## Supported Guardrails

- [Model Armor Templates](https://cloud.google.com/security-command-center/docs/manage-model-armor-templates) - Content sanitization and blocking based on configured templates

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
  - guardrail_name: model-armor-shield
    litellm_params:
      guardrail: model_armor
      mode: [pre_call, during_call, post_call]  # Run on input, parallel, and output
      template_id: "your-template-id"  # Required: Your Model Armor template ID
      project_id: "your-project-id"    # Your GCP project ID
      location: "us-central1"          # GCP location (default: us-central1)
      credentials: "path/to/credentials.json"  # Path to service account key
      mask_request_content: true       # Enable request content masking
      mask_response_content: true      # Enable response content masking
      fail_on_error: true             # Fail request if Model Armor errors (default: true)
      sanitize_error_detail: true     # Keep raw Model Armor responses out of errors and logs (default: true)
      default_on: true                # Run by default for all requests
```

#### Supported values for `mode`

- `pre_call` Run **before** LLM call, on **input**
- `during_call` Run **in parallel** with LLM call, on **input**
- `post_call` Run **after** LLM call, on **output**
- `pre_mcp_call` Run **before** an MCP tool call, on **input**
- `during_mcp_call` Run **in parallel** with an MCP tool call, on **input**
- `post_mcp_call` Run **after** an MCP tool call, on the tool **result**, before the client or model sees it
- `logging_only` Scan the logged request and completed response without blocking or modifying the client response

#### Scan MCP tool results

Add `post_mcp_call` to scan what an MCP tool returns. LiteLLM sends the text of the tool result, including the string values in `structuredContent`, to the template's `sanitizeModelResponse` endpoint before the result goes back to the MCP client or into the model's context.

```yaml
guardrails:
  - guardrail_name: model-armor-mcp-output
    litellm_params:
      guardrail: model_armor
      mode: [post_call, post_mcp_call]
      template_id: "your-template-id"
      project_id: "your-project-id"
      location: "us-central1"
      mask_response_content: true
      fail_on_error: true
```

When Model Armor flags the result, the raw result is not returned. An MCP client on `/mcp` gets a tool result with `isError: true` and the text "Response blocked by Model Armor", `/mcp-rest/tools/call` answers with HTTP 400, and on `/v1/responses` or `/v1/chat/completions` with a `litellm_proxy` MCP tool the model receives a tool failure in place of the result. With `mask_response_content: true`, a result that only matches a de-identify template comes back with Model Armor's sanitized text in place of the sensitive values. A masking hit on a `structuredContent` key or a non-string value cannot be rewritten, so it blocks the result instead. If the Model Armor API errors, `fail_on_error: true` (the default) withholds the result, which shows up as an `isError: true` tool result on `/mcp` and as HTTP 500 on `/mcp-rest/tools/call`, and `fail_on_error: false` returns the result unscanned. With `default_on: false`, the scan runs only for requests that name the guardrail in the request body or carry it on their key or team. Only text is scanned, so images, audio and embedded resources in a tool result pass through as they are.

A tool result too large for Model Armor to fully scan counts as a Model Armor error on `post_mcp_call`, so `fail_on_error` decides whether it is withheld.

#### Observe without blocking

Use `logging_only` to evaluate a Model Armor template before enforcing it:

```yaml
guardrails:
  - guardrail_name: model-armor-observe
    litellm_params:
      guardrail: model_armor
      mode: logging_only
      template_id: "your-template-id"
      project_id: "your-project-id"
      location: "us-central1"
      credentials: "path/to/credentials.json"
      default_on: true
```

For successful Chat Completions, Responses, and Messages calls through the proxy, this mode scans logged request and response text. It records `success`, `guardrail_flagged`, or `guardrail_failed_to_respond` in `guardrail_information`. Inspect the verdict in Request Logs or the Guardrails Monitor Logs tab. Findings and Model Armor errors do not block the request or change the client response. For streaming requests, LiteLLM forwards chunks without waiting for the completed response scan.

This mode has no input-only or output-only selection. Tool-call arguments and inline documents are not scanned. Use `pre_call` or `during_call` for [document and file scanning](#document-and-file-scanning).

### 2. Start LiteLLM Gateway 


```shell
litellm --config config.yaml --detailed_debug
```

### 3. Test request 

**[Langchain, OpenAI SDK Usage Examples](/docs/proxy/user_keys#request-format)**

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-npnwjPQciVRok5yNZgKmFQ" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Hi, my email is test@example.com"}
    ],
    "guardrails": ["model-armor-shield"]
  }'
```

## Tool Outputs

<SinceVersion v="1.116.0" />

:::warning Existing guardrails start scanning tool outputs
After the upgrade, an existing Model Armor guardrail also scans tool outputs, with no config change. A tool output can match your template, such as a file full of instructions that looks like a prompt injection. That request and every later request in the conversation then get a 400. To keep the text of tool outputs unscanned, set `skip_tool_message_in_guardrail: true` on the guardrail before you upgrade.
:::

On `pre_call` and `during_call`, Model Armor also scans the tool outputs a request sends after the model's last reply, with the template's `sanitizeUserPrompt` endpoint. These are `role: tool` and `role: function` messages on `/v1/chat/completions` and `tool_result` blocks on `/v1/messages` (their text, a `search_result` block's title, source and content, and a `document` block's title, context and text). On `pre_call` and `during_call`, Model Armor does not scan `/v1/responses` requests at all, so neither their user message nor their tool outputs are scanned. Image parts of a tool output are not scanned. File parts follow the [document scan](#document-and-file-scanning) instead. On `/v1/chat/completions`, an inline file in a `role: tool` message is scanned like a file in any other message, whatever the turn and with or without `skip_tool_message_in_guardrail`, and one sent as a `file_id` blocks the request unless you set `skip_unscannable_attachments: true` or `fail_on_error: false`. A base64 `document` inside a `tool_result` block on `/v1/messages` is not scanned. The user's message is scanned first, and the tool outputs are sent only once it passes, so a blocked user message sends no tool output to Model Armor.

Only the current turn is scanned. Tool outputs that come before the last `assistant` message are not sent to Model Armor, even when the guardrail did not see them on an earlier request. A trailing `assistant` message that prefills the model's reply does not count, so the tool outputs before it are still scanned. The user's message is scanned only when the request ends with it, so a request that ends with tool outputs scans only those, and one that ends with an `assistant` prefill sends no user text to Model Armor.

A tool output that matches the template gets the same 400 as a user message. On `pre_call` the model is not called. On `during_call` the model call starts at the same time as the scan, so the model provider still receives, and bills for, the original tool output even though the client gets the 400. The tool output stays in the conversation the client sends back, so later requests in that conversation get the same 400 until the client removes that tool output. With `mask_request_content: true` on `pre_call`, a tool output that only matches a de-identify filter goes to the model with Model Armor's sanitized text in place of each text it changed, so its blocks keep their types and order. The sanitized text goes to the model on that request only. The client keeps the original tool output and sends it back on later requests, where it comes before the model's last reply, so Model Armor does not scan it again and the model gets the original text. On `during_call` the model has already received the original text, so masking does not change what it sees. Each text field of a tool output is its own Model Armor call, so a `tool_result` holding a `search_result` and a text block makes one call each for the title, the source, every content paragraph and the text. A tool output text over 40,000 characters is split at whitespace and scanned one piece at a time. With both `pre_call` and `during_call` in `mode`, as in the config at the top of this page, each mode scans the same tool outputs, so every tool output text makes two Model Armor calls. When Model Armor reports that it skipped a filter on a tool output, LiteLLM treats that as a Model Armor error, so `fail_on_error: true` (the default) fails the request and `fail_on_error: false` sends the tool output on unscanned.

For example, an agent sends back the page its `fetch_page` tool returned:

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Summarize https://example.com/blog"},
      {"role": "assistant", "content": null, "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "fetch_page", "arguments": "{\"url\": \"https://example.com/blog\"}"}}]},
      {"role": "tool", "tool_call_id": "call_1", "content": "<page text that matches your template>"}
    ],
    "tools": [{"type": "function", "function": {"name": "fetch_page", "parameters": {"type": "object", "properties": {"url": {"type": "string"}}}}}],
    "guardrails": ["model-armor-shield"]
  }'
```

When the page matches the template, the proxy answers:

```json
{
  "error": {
    "message": "Content blocked by Model Armor",
    "type": "invalid_request_error",
    "param": null,
    "code": "400",
    "provider_specific_fields": {
      "error": "Content blocked by Model Armor",
      "guardrail_name": "model-armor-shield",
      "guardrail_mode": ["pre_call", "during_call", "post_call"]
    }
  }
}
```

To stop scanning the text of tool outputs, set `skip_tool_message_in_guardrail: true` on the guardrail. The guardrail then scans no text on a request that ends with a tool output, so the request above reaches the model unscanned. File parts in `role: tool` messages are still scanned, as described above.

Since 1.116.0, `mask_request_content: true` also keeps the rest of a masked user message. The masked text goes where the message's first text part was, and its images, files and `tool_result` blocks stay in order, so the model provider now receives them. Before, the masked user message became plain text and lost those parts. `skip_tool_message_in_guardrail` does not change this.

```yaml
guardrails:
  - guardrail_name: model-armor-shield
    litellm_params:
      guardrail: model_armor
      mode: pre_call
      template_id: "your-template-id"
      project_id: "your-project-id"
      location: "us-central1"
      skip_tool_message_in_guardrail: true
```

To turn it off for every guardrail, set `skip_tool_message_in_guardrail: true` under `litellm_settings`, as described in [Skip tool messages in guardrail evaluation](./quick_start#skip-tool-messages-in-guardrail-evaluation).

## Document and File Scanning

As of v1.92.0, Model Armor scans inline document attachments in addition to message text. On `pre_call` and `during_call`, LiteLLM resolves each attachment in the request messages to bytes and submits it to Model Armor's [byte API](https://cloud.google.com/security-command-center/docs/sanitize-prompts-responses) before the request reaches the LLM. This covers every message in the request, `role: tool` messages included, and `skip_tool_message_in_guardrail` does not turn it off.

LiteLLM recognizes OpenAI `type: file` content blocks with inline `file_data` (a base64 data URI or raw base64) and Anthropic `type: document` blocks with an inline base64 `source`. The attachment's MIME type, declared `format`, or filename extension is mapped to a Model Armor `byteDataType`; PDF, Word, Excel, PowerPoint, CSV, and plain text documents are scanned. Inline content of types the byte API does not support, such as images, is not scanned and passes through.

```json
{
  "role": "user",
  "content": [
    {"type": "text", "text": "Summarize this document"},
    {"type": "file", "file": {"file_data": "data:application/pdf;base64,JVBERi0x...", "filename": "report.pdf"}}
  ]
}
```

A Model Armor finding on a document always blocks the request with an HTTP 400:

```json
{"error": "Content blocked by Model Armor", "model_armor_response": {"sanitizationResult": {"filterMatchState": "MATCH_FOUND"}}}
```

Masking never applies to documents. Model Armor returns findings for a document rather than a sanitized copy, so a match blocks even when `mask_request_content` is enabled.

### Attachments That Cannot Be Scanned

An attachment LiteLLM recognizes as a document but cannot submit for scanning fails closed: the request is blocked with an HTTP 400 unless you set `fail_on_error: false`.

| Case | Default (`fail_on_error: true`) | With `fail_on_error: false` |
|------|--------------------------------|------------------------------|
| `file_id` or remote URL reference (`http://`, `https://`, `gs://`) with no inline bytes | Blocked | Passes through unscanned |
| Document larger than Model Armor's 4 MB limit | Blocked | Passes through unscanned |
| Inline base64 that fails to decode | Blocked | Passes through unscanned |
| Model Armor API error while scanning an attachment | Blocked | Attachment skipped, remaining attachments still scanned |

Blocked requests return the reason:

```json
{"error": "Model Armor could not scan an attachment and blocked the request: attachment of 5242880 bytes exceeds Model Armor's 4194304 byte scan limit"}
```

If you use `file_id`, `gs://`, or `http(s)://` attachment references (the pattern Vertex AI recommends), the bytes never reach LiteLLM, so Model Armor cannot scan them and the request is blocked by default. Set `skip_unscannable_attachments: true` to let attachments that carry no inline bytes pass through unscanned while still scanning the ones that do. Unlike `fail_on_error: false`, this leaves fail-closed behavior on real Model Armor API errors (network, quota, bad template) intact; it only affects attachments there is nothing to send.

A document larger than Model Armor's 4 MB byte limit does carry bytes but exceeds what the byte API accepts, so it stays fail-closed under `fail_on_error`; `skip_unscannable_attachments` does not cover it, since that is a real document you likely want blocked rather than forwarded unscanned.

## Supported Params 

### Common Params

- `api_key` - str - Google Cloud service account credentials (optional if using ADC)
- `api_base` - str - Custom Model Armor API endpoint (optional)
- `default_on` - bool - Whether to run the guardrail by default. Default is `false`.
- `mode` - Union[str, list[str]] - Required mode to run the guardrail. Supported values: `pre_call`, `during_call`, `post_call`, `pre_mcp_call`, `during_mcp_call`, `post_mcp_call`, and `logging_only`.

### Model Armor Specific

- `template_id` - str - The ID of your Model Armor template (required)
- `project_id` - str - Google Cloud project ID (defaults to credentials project)
- `location` - str - Google Cloud location/region. Default is `us-central1`
- `credentials` - Union[str, dict] - Path to service account JSON file or credentials dictionary
- `api_endpoint` - str - Custom API endpoint for Model Armor (optional)
- `fail_on_error` - bool - Whether to fail requests if Model Armor encounters errors, including attachments it cannot scan (see [Document and File Scanning](#document-and-file-scanning)). Default is `true`
- `skip_unscannable_attachments` - bool - Let attachment references with no inline bytes (`file_id`, `gs://`, `http(s)://`) pass through unscanned instead of blocking, while still fail-closing on real Model Armor API errors (see [Attachments That Cannot Be Scanned](#attachments-that-cannot-be-scanned)). Default is `false`
- `sanitize_error_detail` - bool - Keep the raw Model Armor API response out of caller-facing error details, debug logs, and guardrail trace payloads. Default is `true`; set `false` to restore verbose output for debugging
- `mask_request_content` - bool - Enable masking of sensitive content in requests. Default is `false`
- `mask_response_content` - bool - Enable masking of sensitive content in responses. Default is `false`


## Further Reading

- [Control Guardrails per API Key](./quick_start#-control-guardrails-per-api-key)
