---
title: Claude Code - Context Management
sidebar_label: Claude Code - Context Management
---

# Claude Code - Context Management

LiteLLM supports the Anthropic `context_management` beta on Anthropic and on a number of other providers. Where a provider has no native support an **in-gateway polyfill** will apply the edits.

When you send a request to `/v1/messages` (or via `litellm.anthropic.messages.*`) with a `context_management` spec, LiteLLM deals with it in one of the following ways depending on where the request is sent:

| Routing path | How context_management is applied |
|---|---|
| **Anthropic API**, and Claude on Bedrock Invoke, Vertex AI, Azure AI and Databricks | Passed on to the provider who apply the edits natively. On Azure AI LiteLLM strips the `compact-2026-01-12` beta header so Azure responds to `compact_20260112` with a 400. On Bedrock Invoke LiteLLM only passes through `clear_tool_uses_20250919` and `compact_20260112` as edits and strips the rest. On the other routes LiteLLM strips the `clear_thinking_20251015` edit in [some cases](#clear_thinking_20251015-without-thinking) where the request is sent out without thinking. |
| **OpenAI Responses API** (`openai/*` models and a few Responses-only deployments of other providers such as `perplexity/perplexity/sonar`) | `compact_20260112` becomes the native compaction of the Responses API. All other edits (e.g. `clear_tool_uses_20250919`) run in **in-gateway polyfill** |
| **Other providers that LiteLLM calls through their own `/v1/messages` endpoint** (DeepSeek, Tencent, MiniMax, BigModel, EdenAI, DashScope's Anthropic endpoint, Claude on GitHub Copilot and Bedrock Mantle, …) | Passed through as sent. LiteLLM runs no polyfill and makes no edit checks so it's up to the provider what they do with them. The only exception is `clear_thinking_20251015` which LiteLLM strips in [some cases](#clear_thinking_20251015-without-thinking) where the request is simply sent out without thinking |
| **Any other provider** (OpenAI chat completions, xAI, Gemini, Azure, Bedrock Converse, Bedrock non-Anthropic, …) | **In-gateway polyfill** - LiteLLM applies the edits to the message array prior to forwarding |

Claude on Databricks <SinceVersion v="1.109.0" /> is passed through for any endpoint names that begin with `databricks-claude-` or `system.ai.claude-`. All other Databricks endpoint names go through the polyfill. DashScope's Anthropic endpoint <SinceVersion v="1.109.0" /> is passed through if the deployment's `api_base` is pointing at it. A deployment whose `model_info.supported_endpoints` lists `/v1/messages` is passed through as sent regardless of provider.

On `openai/*` models `clear_tool_uses_20250919` runs in the gateway on `/v1/messages` and on `/v1/messages/count_tokens` <SinceVersion v="1.109.0" /> so the count matches the history that `/v1/messages` sends. Earlier versions drop the edit on that path without a warning.

An `openai/*` request with an `stop_sequences` goes via chat completions (in which case both the edits run in the polyfill). So too does every `openai/*` request when the proxy is running with `LITELLM_USE_CHAT_COMPLETIONS_URL_FOR_ANTHROPIC_MESSAGES=true`.

Where the polyfill is running you just write your Claude Code tool loop once and pass `context_management` as you normally would (whichever model is sitting behind the proxy).

## Supported Edit Types

| Edit type | Status | What it does |
|---|---|---|
| `clear_tool_uses_20250919` | ✅ **Supported** | Removes the old `tool_result` content from the conversation history when a trigger threshold is reached. Only the most recent `N` tool results are retained intact. |
| `clear_thinking_20251015` | ❌ Coming soon | Clears the extended thinking blocks from history. The polyfill just skips it and logs no warning. See [how LiteLLM handles it on other routes](#clear_thinking_20251015-without-thinking) |
| `compact_20260112` | ✅ **Supported** | Summarisation edit - LiteLLM makes a call to a configured summary model, injects the summary as a system prefix and returns a `compaction` block in the response. On the OpenAI Responses API path OpenAI compacts instead. |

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

On the OpenAI Responses API path LiteLLM sends `compact_20260112` to OpenAI as the Responses API's own compaction setting and every other edit takes the correct branch.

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
| `clear_at_least.value` | No | - | Clear old tool uses in batches each of which frees at least this many tokens |
| `exclude_tools` | No | - | Tool names whose uses are never cleared |
| `clear_tool_inputs` | No | `false` | `true` (or a list of tool names) to also empty the `input` of each cleared `tool_use` |

> **Hard floor:** regardless of `keep`, LiteLLM's polyfill will never clear the most recently completed `tool_result` (the one the model is about to respond to).

`clear_at_least`, `exclude_tools` and `clear_tool_inputs` work <SinceVersion v="1.109.0" />. Previous versions will accept them and just ignore them.

The polyfill will accept some of the values that Anthropic's API will return a 400 for so you should only send the values in the table. It treats a `null` `trigger` or `keep` as missing and will count input tokens for any other `trigger.type`. An `trigger.value` which is not an integer will use an `100000` for an `input_tokens` trigger and will never fire an `tool_uses` trigger. Any other `keep.type` or an `keep.value` which is not a non-negative integer will keep 3 tool results. An `value` of `true` counts as 1.

The polyfill handles `clear_at_least`, `exclude_tools`, small results and malformed fields like this:

- **Batches.** With `clear_at_least` the old tool uses are cleared oldest first in batches. Each batch frees at least `clear_at_least.value` tokens (the cleared result plus the cleared input with `litellm.token_counter`). An incomplete batch will simply wait for a later request so the requests in between will all have the same history and will all be hitting the prompt cache.
- **Excluded tools.** Uses of a tool in `exclude_tools` are never cleared and they don't count towards `keep`, a `tool_uses` trigger, or a batch.
- **Small results.** A tool use whose result is 1 to 46 bytes of text is skipped unless `clear_tool_inputs` covers that tool.
- **Malformed values.**: a malformed field (e.g. `exclude_tools: "memory"`, `trigger` or `keep` which is not an object <SinceVersion v="1.109.0" />) results in an HTTP 400 that names both the edit and the field (e.g. `context_management.edits.0.clear_tool_uses_20250919.trigger: Input should be an object`). With `drop_params: true` (the field that Claude Code and Codex requests get by default) LiteLLM simply drops that field, uses its default and still applies the edit and the other edits.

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

If the trigger wasn't met (context still small) `context_management` is **absent** in the response.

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

Just don't include `context_management` in the request body.

### Per-model - `additional_drop_params`

To opt a model out of the polyfill, simply list `context_management` in that model's `additional_drop_params`. LiteLLM will then silently strip `context_management` from requests to that model rather than run the polyfill:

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

`drop_params: true` doesn't disable the polyfill. `context_management` is a LiteLLM supported parameter (it gets passed through on native `/v1/messages` endpoints, polyfilled in all other cases) so `drop_params` will maintain it. The only exception to that is a `clear_thinking_20251015` edit on a request where the client has disabled their thinking <SinceVersion v="1.114.0" /> i.e. [below](#clear_thinking_20251015-without-thinking). Within a `clear_tool_uses_20250919` edit that the polyfill is running, `drop_params` will only drop the malformed fields (e.g. a `trigger` or `keep` that isn't an object) and the edit will proceed with those fields defaulting. On pass through routes the edit is passed to the provider as is so Anthropic will still return a 400 for a malformed field.

Requests from Claude Code and Codex (as identified by their user agent) default to `drop_params: true`. If a request sets `drop_params` itself or the proxy config sets `litellm_settings.drop_params: false` then that is turned off. So Claude Code and Codex end up with the drop behavior on this page whereas the other clients get a 400. See [Claude Code and Codex on the proxy](/docs/completion/drop_params#claude-code-and-codex-on-the-proxy).

A `tool_result` text part whose `text` is not a string will get an HTTP 400 <SinceVersion v="1.109.0" /> (with or without an edit) on a `/v1/messages` request that runs the polyfill and on every `/v1/messages/count_tokens` request. Where LiteLLM is sending the count to Claude (as it does on Vertex AI and Azure AI) the 400 is coming from Claude. With `drop_params: true` LiteLLM just drops that text part instead, before any edit runs.

## `clear_thinking_20251015` without thinking

Claude answers a `clear_thinking_20251015` edit with a 400 when the request has thinking off. If a request to Claude is sent out with thinking off then LiteLLM strips that edit out and retains the other edits <SinceVersion v="1.114.0" /> in those circumstances:

- LiteLLM turns off the thinking that the client requested (e.g. adaptive thinking on a model which can't do it), or on `/v1/messages` the thinking budget that LiteLLM maps from `reasoning_effort` when `max_tokens` is 1024 or less (i.e. no room for the smallest budget that Claude takes). With a larger `max_tokens` LiteLLM reduces that budget to fit and still allows the thinking and the edit. The client's own `budget_tokens` goes to Claude as sent. On chat completions a `reasoning_effort` budget that doesn't fit in `max_tokens` will still fail on the budget.
- On `/v1/messages` a deployment pins `reasoning_effort: none` on a request which is asking for thinking (as with Claude Code requests). A request without thinking follows the `drop_params` case below as LiteLLM can't tell the difference between the pin and the client's own effort. On chat completions the client's thinking wins over the deployment's pin so both thinking and the edit are retained.
- A complexity router tier pins `reasoning_effort: none` regardless of what thinking the client sent. LiteLLM decides for each deployment it picks, and a fallback that sets another effort keeps the edit. A model that always thinks turns `reasoning_effort: none` into between-tools thinking where it has that (that's what Claude Sonnet 5.5 does) and likewise will reject the edit with between-tools thinking so LiteLLM will just drop it. A model that always thinks and has no between-tools thinking (e.g. Claude Fable 5.2) will continue to think and keep the edit and in that case the pin itself will need `drop_params` as LiteLLM will reject `reasoning_effort: none` there without it.
- The client turns thinking off itself with `reasoning_effort: none` or `thinking: {"type": "disabled"}`, and `drop_params` is on. Without `drop_params` Claude's 400 comes back so the client learns the edit did nothing. On chat completions `thinking: {"type": "disabled"}` sent with a `reasoning_effort` other than `none` (e.g. `high`) loses the edit even without `drop_params`.
- A deployment's `additional_drop_params: ["thinking"]` removes the client's thinking.

A request that just sends the edit through with no thinking at all and no effort whatsoever to a model that doesn't think by default will still get you the 400 from Claude, with or without `drop_params`. The only exception to that is if you're behind a router tier pinned to `reasoning_effort: none`.

Other providers that LiteLLM calls via their own `/v1/messages` endpoint (e.g. DeepSeek, MiniMax, Tencent and DashScope's Anthropic endpoint) get the same removal when LiteLLM turns off the thinking the client asked for, as in the case of adaptive thinking on DeepSeek's `deepseek-chat`, when a router tier pins `reasoning_effort: none`, when a deployment drops `thinking` or when the client sends `thinking: {"type": "disabled"}` with `drop_params` on. MiniMax, Tencent and DashScope all follow the `reasoning_effort: none` cases above, DeepSeek just passes that on and keeps the edit. A model there that always thinks (e.g. BigModel's GLM 5.3) will of course keep thinking and keep the edit in all of the above cases.

In all of these cases LiteLLM will log a warning each time it strips the edit, so a retried request will log one for each attempt. If the request goes out with neither thinking nor any effort (e.g. after a deployment has dropped `thinking`) the warning will suggest `model_info.thinking_on_by_default: true`. Set it for a model that thinks when the request leaves thinking out and LiteLLM will keep the edit. LiteLLM applies this to every deployment that calls that same model (not just the one it is set on) so if you have another deployment of that model that drops `thinking` it will then get Claude's 400. LiteLLM already does this for models that are marked as such in its model map (e.g. Claude Opus 5, Sonnet 5 and Haiku 5.5) and will keep the edit for a model that always thinks (e.g. Claude Opus 5.5).

Bedrock behaves differently on `/v1/messages`. Bedrock Invoke doesn't accept this edit so LiteLLM strips it out there and only logs a warning in the cases listed above. If a request to Bedrock Invoke contains it then LiteLLM will turn thinking on regardless of whether the deployment is pinned to `reasoning_effort: none` or the client has sent `thinking: {"type": "disabled"}` without `drop_params`. A Claude model with adaptive thinking (e.g. Claude Sonnet 4.6) will get adaptive thinking at `low` effort and Claude Opus 4, Opus 4.1, Opus 4.5, Sonnet 4 and Sonnet 4.5 will all get a 1024 token thinking budget. LiteLLM won't turn thinking on when `max_tokens` is 1024 or less. Other models (e.g. Claude Haiku 4.5) will get neither thinking nor the edit. Bedrock Mantle turns thinking on in the same way and sends the edit with it. Where Mantle can't turn thinking back on in the cases above (i.e. the model is not one of those or `max_tokens` is 1024 or less) LiteLLM strips the edit out. A Mantle request that has neither thinking nor an effort to one of those other models (e.g. Claude Haiku 4.5) will keep the edit and get Bedrock's 400. These Mantle rules apply to `bedrock_mantle/` models. The `bedrock/mantle/` route just takes the edits that Invoke takes so it strips out this edit in the same way that Invoke does.

Behind a router tier pinned to `reasoning_effort: none` both routes keep thinking off and LiteLLM removes the edit. A model that always thinks (e.g. Claude Opus 5.5) requires `drop_params` for that pin and LiteLLM then turns adaptive thinking on at `low` effort as described above and Mantle sends the edit with it. A deployment's `additional_drop_params: ["thinking"]` removes the thinking and the edit when the client sends `thinking`. On a model that thinks by default or always thinks (e.g. Claude Sonnet 5 or Opus 5.5) LiteLLM keeps the edit so Bedrock turns adaptive thinking on at `low` effort and Mantle sends the edit with it. When the client omits `thinking` the deployment has nothing to remove so LiteLLM still turns thinking on as described above and on Mantle the edit is sent too.

When Claude rejects a thinking signature from another model, LiteLLM will simply retry without the thinking blocks. A request with a `clear_thinking_20251015` edit will continue to have thinking on in that retry <SinceVersion v="1.114.0" /> as Claude will reject the edit without thinking.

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
| `deepseek/*`, `tencent/*`, `minimax/*`, `dashscope/*` on DashScope's Anthropic endpoint and other providers with a native `/v1/messages` endpoint | Passed through as sent | Passed through as sent |
| `dashscope/*` on DashScope's OpenAI-compatible endpoint | Polyfill | Polyfill |
| All other providers without a native `/v1/messages` endpoint | Polyfill | Polyfill |

## Notes

- **`compact_20260112` requires `context_management_summary_model`** to be set in `general_settings` in the case where the polyfill runs. Without it, the edit will be acknowledged but no compaction will occur.
- **Token counting** for polyfill threshold checks uses `litellm.token_counter` (with tiktoken `cl100k_base` as fallback for unknown models).
- **`clear_tool_uses_20250919`** maintains the message array structure (same number of messages, same role order). The only change is that `tool_result.content` within the matching messages is replaced with `"[Cleared by context management]"` and the `tool_use.input` of those uses is emptied when `clear_tool_inputs` covers the tool.
- **`compact_20260112`** (the polyfill running at that point) collapses the entire prior history down to a single system prefix summary + the last user question. The `compaction` block in the response gives the Claude Code client the summary text to carry forward into the next turn.
- The 50,000 token minimum for `compact_20260112` trigger is enforced at the proxy wherever the polyfill is running and any request with a lower value will be rejected with an HTTP 400.
