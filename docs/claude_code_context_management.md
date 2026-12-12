---
title: Claude Code - Context Management
sidebar_label: Claude Code - Context Management
---

# Claude Code - Context Management

LiteLLM supports Anthropic's `context_management` beta on Anthropic and on many other providers. Where a provider has no native support, an **in-gateway polyfill** applies the edits.

When you send a request to `/v1/messages` (or via `litellm.anthropic.messages.*`) with a `context_management` spec, LiteLLM handles it in one of these ways depending on where the request is routed:

| Routing path | How context_management is applied |
|---|---|
| **Anthropic API**, and Claude on Bedrock Invoke, Vertex AI, Azure AI, and Databricks | Passed through to the provider, which applies edits natively. On Azure AI, LiteLLM drops the `compact-2026-01-12` beta header, so Azure answers `compact_20260112` with a 400. On Bedrock Invoke, LiteLLM sends only `clear_tool_uses_20250919` and `compact_20260112` edits and removes the rest. On the other routes, LiteLLM removes a `clear_thinking_20251015` edit in [some cases](#clear_thinking_20251015-without-thinking) where the request goes out without thinking |
| **OpenAI Responses API** (`openai/*` models, and a few Responses-only deployments of other providers, such as `perplexity/perplexity/sonar`) | `compact_20260112` becomes the Responses API's native compaction. Every other edit, such as `clear_tool_uses_20250919`, runs in the **in-gateway polyfill** |
| **Other providers that LiteLLM calls through their own `/v1/messages` endpoint** (DeepSeek, Tencent, MiniMax, BigModel, EdenAI, DashScope's Anthropic endpoint, Claude on GitHub Copilot and Bedrock Mantle, …) | Passed through as sent. LiteLLM runs no polyfill and does not check the edits, so the provider decides what to do with them. The exception is a `clear_thinking_20251015` edit, which LiteLLM removes in [some cases](#clear_thinking_20251015-without-thinking) where the request goes out without thinking |
| **Any other provider** (OpenAI chat completions, xAI, Gemini, Azure, Bedrock Converse, Bedrock non-Anthropic, …) | **In-gateway polyfill** - LiteLLM applies the edits to the message array before forwarding |

Claude on Databricks <SinceVersion v="1.109.0" /> is passed through for endpoint names that start with `databricks-claude-` or `system.ai.claude-`. Any other Databricks endpoint name runs the polyfill. DashScope's Anthropic endpoint <SinceVersion v="1.109.0" /> is passed through when the deployment's `api_base` points at it. A deployment whose `model_info.supported_endpoints` lists `/v1/messages` is passed through as sent, whatever its provider.

On `openai/*` models, `clear_tool_uses_20250919` runs in the gateway on `/v1/messages` and on `/v1/messages/count_tokens` <SinceVersion v="1.109.0" />, so the count matches the history that `/v1/messages` sends. Earlier versions drop the edit on this path without a warning.

An `openai/*` request with `stop_sequences` goes through chat completions instead, where both edits run in the polyfill. So does every `openai/*` request when the proxy runs with `LITELLM_USE_CHAT_COMPLETIONS_URL_FOR_ANTHROPIC_MESSAGES=true`.

Where the polyfill runs, you write your Claude Code tool loop once and pass `context_management` as you normally would, whichever model is behind the proxy.

## Supported Edit Types

| Edit type | Status | What it does |
|---|---|---|
| `clear_tool_uses_20250919` | ✅ **Supported** | Clears old `tool_result` content from conversation history when a trigger threshold is met, keeping only the most recent `N` tool results intact |
| `clear_thinking_20251015` | ❌ Coming soon | Clears extended-thinking blocks from history. The polyfill skips it and logs no warning. See [how LiteLLM handles it on other routes](#clear_thinking_20251015-without-thinking) |
| `compact_20260112` | ✅ **Supported** | Summarisation edit - LiteLLM calls a configured summary model, injects the summary as a system prefix, and returns a `compaction` block in the response. On the OpenAI Responses API path, OpenAI compacts instead |

## How It Works

```
Claude Code client
        │
        │  POST /v1/messages  { context_management: { edits: [...] } }
        ▼
┌─────────────────────────────────────────────────────────┐
│                    LiteLLM Proxy                        │
│                                                         │
│  1. Detect routing target                               │
│                                                         │
│  ┌──────────────────────┐   ┌────────────────────────┐  │
│  │  Anthropic and other │   │  Any other provider    │  │
│  │  native /v1/messages │   │  (OpenAI, xAI, Gemini, │  │
│  │  endpoints           │   │   Azure, …)            │  │
│  │                      │   │                        │  │
│  │  Pass context_mgmt   │   │  In-gateway polyfill:  │  │
│  │  spec through as-is  │   │                        │  │
│  │  (server applies it) │   │  clear_tool_uses:      │  │
│  └──────────┬───────────┘   │  • Count input tokens  │  │
│             │               │  • Check trigger       │  │
│             │               │  • Clear old results   │  │
│             │               │  • Keep N most recent  │  │
│             │               │                        │  │
│             │               │  compact_20260112:     │  │
│             │               │  • Slice at compaction │  │
│             │               │    block (if present)  │  │
│             │               │  • Check token trigger │  │
│             │               │  • Call summary model  │  │
│             │               │  • Inject summary as   │  │
│             │               │    system prefix       │  │
│             │               └──────────┬─────────────┘  │
│             │                          │                 │
│             └────────────┬─────────────┘                 │
│                          │                               │
│  2. Forward to provider  │                               │
│     (polyfill path drops │                               │
│      context_management) │                               │
└──────────────────────────┼──────────────────────────────┘
                           ▼
                    Upstream model
                           │
                    Response + usage
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│  LiteLLM attaches applied_edits to response             │
│  { context_management: { applied_edits: [...] } }       │
│  (compact also prepends a compaction block to content)  │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
                    Claude Code client
```

On the OpenAI Responses API path, LiteLLM sends `compact_20260112` to OpenAI as the Responses API's own compaction setting, and every other edit takes the right branch.

## Usage

### Basic request

```python
import litellm

response = await litellm.anthropic.messages.acreate(
    model="xai/grok-4",          # any provider
    max_tokens=1024,
    messages=[...],              # your multi-turn tool history
    tools=[{"name": "get_weather", "description": "...", "input_schema": {...}}],
    context_management={
        "edits": [
            {
                "type": "clear_tool_uses_20250919",
                "trigger": {
                    "type": "input_tokens",
                    "value": 80000          # activate when history exceeds 80k tokens
                },
                "keep": {
                    "type": "tool_uses",
                    "value": 3              # keep the 3 most-recent tool results
                }
            }
        ]
    }
)
```

You can also trigger on tool-use count instead of tokens:

```python nolint
"trigger": {"type": "tool_uses", "value": 10}   # activate after 10 tool calls
```

### Via the proxy (curl)

```bash
curl -X POST http://localhost:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "max_tokens": 1024,
    "messages": [...],
    "tools": [...],
    "context_management": {
      "edits": [
        {
          "type": "clear_tool_uses_20250919",
          "trigger": {"type": "input_tokens", "value": 80000},
          "keep":    {"type": "tool_uses",    "value": 3}
        }
      ]
    }
  }'
```

---

## `compact_20260112` - Conversation Compaction

The `compact_20260112` edit type summarizes the conversation history when the input token count exceeds a threshold. LiteLLM's polyfill makes this work on every provider where the polyfill runs, not just Anthropic.

On the OpenAI Responses API path, LiteLLM sends only `trigger.value` to OpenAI, as the Responses API's `compact_threshold`, and OpenAI compacts the conversation itself. OpenAI answers a `trigger.value` under 1,000 with a 400. Without `trigger.value`, OpenAI uses its own default threshold instead of `150000`. LiteLLM's response on this path has no `compaction` block, so the client sends the full history again on the next request and OpenAI compacts it again. The summary model, `instructions`, the 50,000-token minimum, and the `compaction` block and `applied_edits` below apply only where the polyfill runs.

### Setup - configure a summary model

The polyfill calls a separately-configured model to generate the summary. Add `context_management_summary_model` to `general_settings` in your proxy config:

```yaml
# proxy_server_config.yaml
general_settings:
  context_management_summary_model: {{anthropic}}   # any model alias in your model_list
```

Without this setting, the polyfill is a no-op and `applied_edits[0].error: "summary_model_not_configured"` is returned.

### Usage

```python
import litellm

response = await litellm.anthropic.messages.acreate(
    model="gemini/{{gemini_flash}}",   # any provider that runs the polyfill
    max_tokens=1024,
    messages=[...],                # multi-turn history
    context_management={
        "edits": [
            {
                "type": "compact_20260112",
                "trigger": {
                    "type": "input_tokens",
                    "value": 80000          # compact when history exceeds 80k tokens
                }
            }
        ]
    }
)
```

### Via the proxy (curl)

```bash
curl -X POST http://localhost:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{gemini_flash}}",
    "max_tokens": 1024,
    "messages": [...],
    "context_management": {
      "edits": [
        {
          "type": "compact_20260112",
          "trigger": {"type": "input_tokens", "value": 80000}
        }
      ]
    }
  }'
```

### How it works (3 phases)

**Phase A: slice existing compaction block**

If the message history already contains a `compaction` block (from a previous compaction round), everything before that block is dropped and its summary text is prepended to the system prompt. This ensures prior context is carried forward.

**Phase B: threshold check**

LiteLLM counts the effective input tokens of the (sliced) message history. If at or below the trigger threshold, the request is forwarded immediately, with no summary call.

**Phase C: summarize (only when over threshold)**

LiteLLM calls the configured `context_management_summary_model` with the full conversation history and a summarization prompt. The summary is:
- Injected as a `"Previous conversation summary: ..."` prefix in the system message on the downstream model call
- Returned as a `compaction` content block prepended to the response `content` array, so the Claude Code client can maintain rolling compaction state

### Custom summarization prompt

You can override the default summarization instructions via the `instructions` field:

```python
context_management={
    "edits": [
        {
            "type": "compact_20260112",
            "trigger": {"type": "input_tokens", "value": 80000},
            "instructions": "Summarize the key decisions made and open questions. Wrap in <summary></summary> tags."
        }
    ]
}
```

The summary text must be wrapped in `<summary>...</summary>` tags. If the model returns text without these tags, `applied_edits[0].error: "summary_extraction_failed"` is set and the original (uncompacted) conversation is forwarded.

### `compact_20260112` - Knobs

| Field | Required | Default | Description |
|---|---|---|---|
| `trigger.type` | No | `"input_tokens"` | Only `"input_tokens"` is supported; other values fall back with a warning |
| `trigger.value` | No | `150000` | Token threshold. Must be ≥ 50,000 or the request is rejected with a 400 |
| `instructions` | No | Anthropic default prompt | Custom summarization prompt; must instruct the model to wrap output in `<summary>` tags |
| `pause_after_compaction` | Accepted | - | Accepted in request but ignored (warning noted in `applied_edits`) |

### `compact_20260112` - Response

When compaction fires, the response includes `context_management.applied_edits` and a `compaction` block prepended to `content`:

```json
{
  "id": "msg_01XFDUDYJgAACzvnptvVoYEL",
  "type": "message",
  "role": "assistant",
  "content": [
    {
      "type": "compaction",
      "content": "The user is building a Python CLI tool. We have implemented the argument parser and file reader. Next step is to add the output formatter."
    },
    {"type": "text", "text": "Sure, here's the output formatter..."}
  ],
  "model": "{{gemini_flash}}",
  "stop_reason": "end_turn",
  "usage": {"input_tokens": 420, "output_tokens": 120},
  "context_management": {
    "applied_edits": [
      {
        "type": "compact_20260112",
        "summary_input_tokens": 8400,
        "summary_output_tokens": 210
      }
    ]
  }
}
```

If the trigger was not met, `context_management` is **absent** and no `compaction` block is prepended.

### Error handling

The polyfill is best-effort. If the summary call fails or returns no parseable summary, the original conversation is forwarded unchanged and `applied_edits[0].error` is set:

| `error` value | Cause |
|---|---|
| `"summary_model_not_configured"` | `context_management_summary_model` not set in `general_settings` |
| `"summary_call_failed"` | The summary model call raised an exception |
| `"summary_extraction_failed"` | Summary model response contained no `<summary>...</summary>` block |

### Client-side compaction blocks (no `context_management` edit)

If the request does **not** include a `compact_20260112` edit but the message history already contains a `compaction` block (e.g. from a previous Claude Code client-side compaction), LiteLLM automatically applies slice-only forwarding: the prior summary is moved to the system prefix and only the latest user question is sent downstream. No summary model call is made.

---

## `clear_tool_uses_20250919` - Knobs

| Field | Required | Default | Description |
|---|---|---|---|
| `trigger` | No | `{"type": "input_tokens", "value": 100000}` | Must be an object |
| `trigger.type` | No | `"input_tokens"` | `"input_tokens"` or `"tool_uses"` |
| `trigger.value` | No | `100000` | Threshold; edits fire when current value **exceeds** this |
| `keep` | No | `{"type": "tool_uses", "value": 3}` | Must be an object |
| `keep.type` | No | `"tool_uses"` | Must be `"tool_uses"` |
| `keep.value` | No | `3` | Number of most-recent tool results to preserve |
| `clear_at_least.type` | No | - | Must be `"input_tokens"` |
| `clear_at_least.value` | No | - | Clear old tool uses in batches that each free at least this many tokens |
| `exclude_tools` | No | - | Tool names whose uses are never cleared |
| `clear_tool_inputs` | No | `false` | `true`, or a list of tool names, to also empty the `input` of each cleared `tool_use` |

> **Hard floor:** regardless of `keep`, LiteLLM's polyfill never clears the most recently completed `tool_result` - the one the model is about to reply to.

`clear_at_least`, `exclude_tools` and `clear_tool_inputs` work <SinceVersion v="1.109.0" />. Earlier versions accept them and ignore them.

The polyfill accepts some values that Anthropic's API answers with a 400, so send only the values in the table. It treats a `null` `trigger` or `keep` as missing, and counts input tokens for any other `trigger.type`. A `trigger.value` that is not an integer uses `100000` for an `input_tokens` trigger and never fires a `tool_uses` trigger. Any other `keep.type`, or a `keep.value` that is not a non-negative integer, keeps 3 tool results. A `value` of `true` counts as 1.

The polyfill handles `clear_at_least`, `exclude_tools`, small results and malformed fields like this:

- **Batches.** With `clear_at_least`, old tool uses are cleared oldest first in batches. Each batch frees at least `clear_at_least.value` tokens, counting the cleared result and the cleared input with `litellm.token_counter`. An incomplete batch waits for a later request, so the requests in between send the same history and keep hitting the prompt cache.
- **Excluded tools.** Uses of a tool in `exclude_tools` are never cleared, and they do not count toward `keep`, a `tool_uses` trigger, or a batch.
- **Small results.** A tool use whose result is 1 to 46 bytes of text is skipped, unless `clear_tool_inputs` covers that tool.
- **Malformed values.** A malformed field, such as `exclude_tools: "memory"` or a `trigger` or `keep` that is not an object <SinceVersion v="1.109.0" />, gets an HTTP 400 that names the edit and the field, for example `context_management.edits.0.clear_tool_uses_20250919.trigger: Input should be an object`. With `drop_params: true`, which Claude Code and Codex requests get by default, LiteLLM drops only that field instead, uses its default, and still applies the edit and the other edits.

## Responses

### Non-streaming

When at least one edit fires, the response includes a `context_management` field:

```json
{
  "id": "msg_01XFDUDYJgAACzvnptvVoYEL",
  "type": "message",
  "role": "assistant",
  "content": [{"type": "text", "text": "Based on the latest weather data..."}],
  "model": "{{openai_small}}",
  "stop_reason": "end_turn",
  "usage": {
    "input_tokens": 620,
    "output_tokens": 45
  },
  "context_management": {
    "applied_edits": [
      {
        "type": "clear_tool_uses_20250919",
        "cleared_tool_uses": 3,
        "cleared_input_tokens": 8240
      }
    ]
  }
}
```

If the trigger was not met (context is still small), `context_management` is **absent** from the response.

### Streaming

The `context_management.applied_edits` field is included in the final `message_delta` SSE event:

```
event: message_start
data: {"type":"message_start","message":{"id":"msg_01...","type":"message","role":"assistant","content":[],"model":"{{openai_small}}","stop_reason":null,"usage":{"input_tokens":620,"output_tokens":0}}}

event: content_block_start
data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Based on"}}

event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":" the latest weather data..."}}

event: content_block_stop
data: {"type":"content_block_stop","index":0}

event: message_delta
data: {
  "type": "message_delta",
  "delta": {"stop_reason": "end_turn", "stop_sequence": null},
  "usage": {"output_tokens": 45},
  "context_management": {
    "applied_edits": [
      {
        "type": "clear_tool_uses_20250919",
        "cleared_tool_uses": 3,
        "cleared_input_tokens": 8240
      }
    ]
  }
}

event: message_stop
data: {"type":"message_stop"}
```

## Disabling Context Management

### Per-request - omit the field

Simply don't include `context_management` in the request body.

### Per-model - `additional_drop_params`

To opt a model out of the polyfill, list `context_management` in that model's `additional_drop_params`. LiteLLM will silently strip `context_management` from requests to that model instead of running the polyfill:

```yaml
# proxy_server_config.yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      additional_drop_params: ["context_management"]
```

Or at call time:

```python
import litellm
litellm.completion(..., additional_drop_params=["context_management"])
```

`drop_params: true` does not disable the polyfill. `context_management` is a LiteLLM-supported parameter (passed through on native `/v1/messages` endpoints, polyfilled elsewhere), so `drop_params` keeps it. The one exception is a `clear_thinking_20251015` edit on a request whose thinking the client turned off <SinceVersion v="1.114.0" />, [below](#clear_thinking_20251015-without-thinking). Inside a `clear_tool_uses_20250919` edit that the polyfill runs, `drop_params` drops only the malformed fields, such as a `trigger` or `keep` that is not an object, and the edit runs with their defaults. On pass-through routes the edit goes to the provider as sent, so Anthropic still answers a malformed field with its own 400.

Requests from Claude Code and Codex, found by their user agent, get `drop_params: true` by default. A request that sets `drop_params` itself, or `litellm_settings.drop_params: false` in the proxy config, turns that off. So Claude Code and Codex get the drop behavior on this page where other clients get a 400. See [Claude Code and Codex on the proxy](/docs/completion/drop_params#claude-code-and-codex-on-the-proxy).

A `tool_result` text part whose `text` is not a string gets an HTTP 400 <SinceVersion v="1.109.0" />, with or without an edit, on a `/v1/messages` request that runs the polyfill and on every `/v1/messages/count_tokens` request. Where LiteLLM sends the count to Claude, as on Vertex AI and Azure AI, the 400 comes from Claude. With `drop_params: true`, LiteLLM drops that text part instead, before any edit runs.

## `clear_thinking_20251015` without thinking

Claude answers a `clear_thinking_20251015` edit with a 400 when the request has thinking off. When a request to Claude goes out without thinking, LiteLLM removes that edit and keeps the other edits <SinceVersion v="1.114.0" /> in these cases:

- LiteLLM turns off the thinking the client asked for, for example adaptive thinking on a model that cannot take it, or, on `/v1/messages`, the thinking budget LiteLLM maps from `reasoning_effort` when `max_tokens` is 1024 or less, which leaves no room for the smallest budget Claude takes. With a larger `max_tokens`, LiteLLM shrinks that budget to fit and keeps thinking and the edit. A client's own `budget_tokens` goes to Claude as sent. On chat completions, a `reasoning_effort` budget that does not fit in `max_tokens` still fails on the budget.
- On `/v1/messages`, a deployment pins `reasoning_effort: none` on a request that asks for thinking, as Claude Code's requests do. A request without thinking follows the `drop_params` case below, since LiteLLM cannot tell the pin from the client's own effort. On chat completions, the client's thinking wins over the deployment's pin, so thinking and the edit both stay.
- A complexity router tier pins `reasoning_effort: none`, whatever thinking the client sent. LiteLLM decides for each deployment it picks, and a fallback that sets another effort keeps the edit. A model that always thinks turns `reasoning_effort: none` into between-tools thinking where it has that, as Claude Sonnet 5.5 does, and Claude rejects the edit with between-tools thinking too, so LiteLLM removes it. A model that always thinks and has no between-tools thinking, such as Claude Fable 5.2, keeps thinking and the edit, and there the pin itself needs `drop_params`, since LiteLLM rejects `reasoning_effort: none` there without it.
- The client turns thinking off itself, with `reasoning_effort: none` or `thinking: {"type": "disabled"}`, and `drop_params` is on. Without `drop_params`, Claude's 400 comes back, so the client learns that the edit did nothing. On chat completions, `thinking: {"type": "disabled"}` sent with a `reasoning_effort` other than `none`, such as `high`, loses the edit even without `drop_params`.
- A deployment's `additional_drop_params: ["thinking"]` removes the client's thinking.

A request that sends the edit with no thinking and no effort at all, to a model that does not think by default, still gets Claude's 400, with or without `drop_params`, except behind a router tier pinned to `reasoning_effort: none`.

Other providers that LiteLLM calls through their own `/v1/messages` endpoint, such as DeepSeek, MiniMax, Tencent and DashScope's Anthropic endpoint, get the same removal when LiteLLM turns off the thinking the client asked for, as with adaptive thinking on DeepSeek's `deepseek-chat`, when a router tier pins `reasoning_effort: none`, when a deployment drops `thinking`, or when the client sends `thinking: {"type": "disabled"}` with `drop_params` on. MiniMax, Tencent and DashScope also follow the `reasoning_effort: none` cases above, while DeepSeek passes that effort on and keeps the edit. A model there that always thinks, such as BigModel's GLM 5.3, keeps thinking on and keeps the edit in all of these cases.

In all of these cases, LiteLLM logs a warning each time it removes the edit, so a retried request logs one for each attempt. When the request goes out with neither thinking nor an effort, as after a deployment drops `thinking`, the warning suggests `model_info.thinking_on_by_default: true`. Set it for a model that thinks when the request leaves thinking out, and LiteLLM keeps the edit. LiteLLM applies it to every deployment that calls the same model, not only the one it is set on, so another deployment of that model that drops `thinking` then gets Claude's 400. LiteLLM already does this for models its model map marks that way, such as Claude Opus 5, Sonnet 5 and Haiku 5.5, and keeps the edit for a model that always thinks, such as Claude Opus 5.5.

Bedrock works differently on `/v1/messages`. Bedrock Invoke does not accept this edit, so LiteLLM removes it there, and logs a warning only in the cases above. When a request to Bedrock Invoke carries it, LiteLLM also turns thinking on, even under a deployment's `reasoning_effort: none` pin or a client's `thinking: {"type": "disabled"}` sent without `drop_params`. A Claude model with adaptive thinking, such as Claude Sonnet 4.6, gets adaptive thinking at `low` effort, and Claude Opus 4, Opus 4.1, Opus 4.5, Sonnet 4 and Sonnet 4.5 get a 1024-token thinking budget. LiteLLM turns on neither when `max_tokens` is 1024 or less. Other models, such as Claude Haiku 4.5, get neither thinking nor the edit. Bedrock Mantle turns thinking on the same way and sends the edit with it. When Mantle cannot turn thinking back on in the cases above, because the model is not one of these or `max_tokens` is 1024 or less, LiteLLM removes the edit. A Mantle request with neither thinking nor an effort to one of those other models, such as Claude Haiku 4.5, keeps the edit and gets Bedrock's 400. These Mantle rules apply to `bedrock_mantle/` models. The `bedrock/mantle/` route takes only the edits Invoke takes, so it removes this edit as Invoke does.

Behind a router tier pinned to `reasoning_effort: none`, both routes keep thinking off and LiteLLM removes the edit. A model that always thinks, such as Claude Opus 5.5, needs `drop_params` for that pin, and then LiteLLM turns adaptive thinking on at `low` effort as above, and Mantle sends the edit with it. A deployment's `additional_drop_params: ["thinking"]` removes thinking and the edit when the client sends `thinking`. On a model that thinks by default or always thinks, such as Claude Sonnet 5 or Opus 5.5, LiteLLM keeps the edit instead, so Bedrock turns adaptive thinking on at `low` effort, and Mantle sends the edit with it. When the client leaves `thinking` out, that deployment has nothing to remove, so LiteLLM still turns thinking on as above, and on Mantle it sends the edit too.

When Claude rejects a thinking signature from another model, LiteLLM retries without the thinking blocks. A request with a `clear_thinking_20251015` edit keeps thinking on in that retry <SinceVersion v="1.114.0" />, since Claude rejects the edit without thinking.

## Provider Support Matrix

| Provider | `clear_tool_uses_20250919` | `compact_20260112` |
|---|---|---|
| `anthropic/*` | Native pass-through | Native pass-through |
| `bedrock/anthropic.*` (Invoke) | Native pass-through | Native pass-through |
| `bedrock/converse/*` | Polyfill | Polyfill |
| `openai/*` (Responses API, the default on `/v1/messages`) | Polyfill | OpenAI compacts, no `compaction` block returned |
| `openai/*` (chat completions) | Polyfill | Polyfill |
| `azure/*` | Polyfill | Polyfill |
| `xai/*` | Polyfill | Polyfill |
| `gemini/*` | Polyfill | Polyfill |
| Claude on `vertex_ai/*`, and on `databricks/*` (`databricks-claude-*`, `system.ai.claude-*`) | Native pass-through | Native pass-through |
| Claude on `azure_ai/*` | Native pass-through | Azure answers 400, since LiteLLM drops the beta header |
| `vertex_ai/*` (other models) | Polyfill | Polyfill |
| `deepseek/*`, `tencent/*`, `minimax/*`, `dashscope/*` on DashScope's Anthropic endpoint, and other providers with a native `/v1/messages` endpoint | Passed through as sent | Passed through as sent |
| `dashscope/*` on DashScope's OpenAI-compatible endpoint | Polyfill | Polyfill |
| All other providers without a native `/v1/messages` endpoint | Polyfill | Polyfill |

## Notes

- **`compact_20260112` requires `context_management_summary_model`** to be set in `general_settings` wherever the polyfill runs. Without it, the edit is acknowledged but no compaction is performed.
- **Token counting** for polyfill threshold checks uses `litellm.token_counter` (tiktoken `cl100k_base` fallback for unknown models).
- **`clear_tool_uses_20250919`** preserves the message array structure: same number of messages, same role order. Only `tool_result.content` inside matching messages is replaced with `"[Cleared by context management]"`, and the `tool_use.input` of those uses is emptied when `clear_tool_inputs` covers the tool.
- **`compact_20260112`**, where the polyfill runs, collapses the entire prior history to a single system-prefix summary + the last user question. The `compaction` block in the response gives the Claude Code client the summary text to carry forward into the next turn.
- The 50,000-token minimum for `compact_20260112` trigger is enforced at the proxy wherever the polyfill runs; requests with a lower value are rejected with HTTP 400.
