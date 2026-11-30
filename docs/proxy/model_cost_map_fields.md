---
title: "Model Cost Map Field Reference"
description: "Every capability, limit, and reasoning field LiteLLM reads from a model cost map entry or a deployment's model_info, with its values and effect."
---

# Model Cost Map Field Reference

{/* keep-version-note */}

This page lists the fields that LiteLLM reads from an entry in the [Model Cost Map](./model_cost_map) and from a deployment's `model_info`. It explains what each field means and the values it can take. The price fields (`*_cost_per_*` and `*_token_cost*`) follow a particular naming convention and are dealt with in [Model Cost Map](./model_cost_map#every-price-is-usd-per-billable-unit) and [Add Model Pricing](../provider_registration/add_model_pricing). This page covers all the other fields.

## Where a field can be set

The same field names work in three places. The shipped map, [`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), describes a model for everyone. A [custom cost map](./custom_model_cost_map) or `litellm.register_model()` will either replace or add entries for your install. `model_info` on a deployment in `config.yaml` is the one that describes that deployment and will override the map entry for it.

```yaml
model_list:
  - model_name: my-reasoner
    litellm_params:
      model: openai/my-reasoner
      api_base: https://my-endpoint.example.com/v1
    model_info:
      max_input_tokens: 200000
      supports_reasoning: true
      reasoning_effort_levels: ["low", "medium", "high"]
```

## How to read a boolean flag

Every `supports_*` is a boolean and the majority of them are tri-state (`true`, `false` or absent). Absent means the map makes no claim and what LiteLLM then does depends on the flag. A flag that turns a feature on (e.g. `supports_vision`, `supports_xhigh_reasoning_effort`) will be `false` when absent. A flag that is there to turn a default off (e.g. `supports_sampling_params`, `bedrock_converse_supports_strict_tools`) will be `true` when absent and will only appear in the map as `false`. The "When absent" column below tells you which of those is the case. For an ID with no exact entry [fallback generalisations](../fallback_generalizations.md) can supply capability flags from the model family.

## Identity, limits, and lifecycle

| Field | Values | Meaning |
|---|---|---|
| `litellm_provider` | A [provider](../providers) name, such as `openai`, `bedrock`, `vertex_ai` | The provider that the entry belongs to. Required. |
| `mode` | `chat`, `completion`, `responses`, `embedding`, `image_generation`, `image_edit`, `video_generation`, `audio_transcription`, `audio_speech`, `realtime`, `moderation`, `rerank`, `search`, `ocr`, `vector_store`, `guardrail`, `decisions`, `evaluation`, `extraction` | The type of endpoint the model is serving. Mandatory. This determines which request path is used and which price fields are in effect. |
| `max_input_tokens` | integer | Largest prompt the model accepts, in tokens. |
| `max_output_tokens` | integer | Largest completion the model returns, in tokens. |
| `max_tokens` | integer | Legacy. Equal to `max_output_tokens` when the provider publishes one, otherwise `max_input_tokens`. |
| `supported_endpoints` | list of routes e.g. `["/v1/chat/completions", "/v1/responses"]` | The OpenAI style routes the model can be called on. |
| `supported_modalities` | list of `text`, `image`, `audio`, `video` | Input types the model accepts. Informational. |
| `supported_output_modalities` | list of `text`, `image`, `audio`, `code` | The output types that the model can produce. Gemini uses `image` here to route a model as an image generator. |
| `supported_regions` | list of region names, such as `["global", "us-central1"]` | Regions the model is served in. Read for Vertex AI partner models. |
| `output_vector_size` | integer | Embedding dimensions, for `embedding` models. |
| `tpm`, `rpm` | integer | The provider's default tokens and requests per minute for the model. |
| `aliases` | list of model names | Other names that resolve to this entry (e.g. dated versions). |
| `alias_of` | a model key | Marks the entry as being another name for the entry given, that entry supplying the fields. |
| `deprecation_date` | `YYYY-MM-DD` | The date the provider retires the model. |
| `deprecation_source` | URL | The provider page that states the retirement date. |
| `successor_model` | model name | The model the provider recommends moving to. |
| `source` | URL or text | Where the entry's prices and limits were taken from. |
| `comment`, `metadata` | text, object | Notes for people reading the map. Not read when a request is served. |

## Reasoning

`supports_reasoning` answers the question of whether the model reasons at all. The per-level flags and `reasoning_effort_levels` tell you what `reasoning_effort` values it will accept.

| Field | Values | When absent | Meaning |
|---|---|---|---|
| `supports_reasoning` | `true`, `false` | Not a reasoning model | The model does accept reasoning parameters. An explicit `false` means it accepts no effort level regardless of what the per-level flags indicate. |
| `reasoning_effort_levels` | list derived from `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | Levels are taken from the per-level flags | The precise levels that are accepted. Where present it supersedes the per-level flags. On a deployment's `model_info` it also causes the proxy to [round the request to a declared level](../reasoning_content#reasoning-effort-levels). |
| `supports_none_reasoning_effort` | `true`, `false` | Accepted (with the exception of Azure GPT-5 deployments which require `true`) | Accepts `reasoning_effort: "none"` |
| `supports_minimal_reasoning_effort` | `true`, `false` | Accepted | The model accepts `minimal`. Set `false` to remove it. |
| `supports_low_reasoning_effort` | `true`, `false` | Accepted | The model accepts `low`. Set `false` to remove it. |
| `supports_xhigh_reasoning_effort` | `true`, `false` | Not accepted | The model accepts `xhigh`. |
| `supports_max_reasoning_effort` | `true`, `false` | Not accepted | The model accepts `max`. |
| `default_reasoning_effort` | `none`, `minimal`, `low`, `medium`, `high`, `xhigh` | Provider default | The effort the provider applies when a request names none. |
| `reasoning_effort_rounding` | `up`, `down` | The [`reasoning_effort_rounding`](./config_settings) general setting | Deployment `model_info` only. Direction used when a requested level is not in `reasoning_effort_levels`. |
| `reasoning_modes` | list, such as `["standard", "pro"]` | Any value is passed through | Values the model will accept for `reasoning.mode` on `/v1/responses`. |
| `reasoning_contexts` | list, e.g. `["auto", "current_turn", "all_turns"]` | Any value passed through | Values that the model will accept for `reasoning.context` on `/v1/responses`. |
| `supports_adaptive_thinking` | `true`, `false` | Not adaptive | Claude model which takes effort through `output_config.effort` in lieu of a thinking token budget. |
| `supports_legacy_thinking` | `true`, `false` | Rejection of the legacy form | Adaptive Claude model which will still take `thinking.type: "enabled"` with `budget_tokens`. |
| `thinking_always_on` | `true`, `false` | Thinking can be switched off | Claude model which will always think and will never accept `thinking.type: "disabled"`. |
| `thinking_on_by_default` | `true`, `false` | Off unless requested | Claude model that thinks when the request does not say. |
| `supports_output_config` | `true`, `false` | Decided by the per-level flags | Claude model that accepts `output_config.effort`. |
| `supports_anthropic_thinking_payload` | `true`, `false` | `false` | Provider takes Anthropic's `thinking` object literally. Set on Databricks hosted Claude. |
| `bedrock_output_config_effort_ceiling` | `low`, `medium`, `high`, `xhigh`, `max` | No ceiling | The maximum effort that Bedrock will accept for the model. |

### The supported reasoning efforts list

`GET /model_group/info` returns `supported_reasoning_efforts` for each model group so a client can show only the levels that a model takes.

```bash
curl http://localhost:4000/model_group/info -H "Authorization: Bearer $LITELLM_API_KEY"
```

```json
{
  "data": [
    {
      "model_group": "gpt-6.2-sol",
      "supported_reasoning_efforts": ["low", "medium", "high", "xhigh", "max"]
    }
  ]
}
```

LiteLLM builds the list for a given deployment as follows. `supports_reasoning: false` gives an empty list. Otherwise it returns an `reasoning_effort_levels` list as is. Without an `reasoning_effort_levels` list, it starts at `medium` and `high`, adds `none`, `minimal` and `low` (unless their flag is `false`) and adds `xhigh` and `max` only if their flag is `true`. A group with multiple deployments will return the levels that each of the described deployments accepts. `null` is the value that LiteLLM will return when it has nothing to go on i.e. the deployment is not in the cost map and so has no reasoning field set, or the entry has `supports_reasoning: true` set with no per level flag and no `reasoning_effort_levels`. To get a list for such a model you'd need to set `reasoning_effort_levels` on the entry or on the deployment's `model_info`.

## Messages, tools, and structured output

| Field | When absent | Meaning |
|---|---|---|
| `supports_system_messages` | `false` | Accepts a `system` role message. |
| `supports_mid_conversation_system` | `false` | Accepts a `system` message after the leading system block. |
| `supports_assistant_prefill` | `false` | Can continue from a prefilled final assistant message. |
| `supports_function_calling` | `false` | Accepts `tools`. |
| `supports_tool_choice` | `false` | Accepts `tool_choice`. |
| `supports_parallel_function_calling` | `false` | Can return several tool calls in one turn. |
| `supports_forced_tool_use` | Allowed | `false` marks a Claude model that rejects a `tool_choice` forcing a tool. |
| `supports_tool_search` | `false` | Supports provider-side tool search over deferred tools. |
| `supports_computer_use` | `false` | Supports the computer use tool. |
| `supports_web_search` | `false` | Supports the provider's built-in web search. |
| `supports_url_context` | `false` | Supports Gemini's URL context tool. |
| `supports_search_tools_with_functions` | `false` | Gemini model that accepts built-in search tools and function tools in one request. |
| `supports_response_schema` | `false` | Accepts a JSON schema in `response_format`. |
| `supports_native_structured_output` | Decided by the provider integration | The provider enforces the schema itself so LiteLLM doesn't fall back to a tool call. |
| `supports_sampling_params` | Accepted | `false` marks a model that rejects `top_p`, `top_k`, and non-default `temperature`. |
| `supports_logprobs` | Accepted | `false` marks a model that rejects `logprobs`. |
| `supports_native_streaming` | `true` | `false` makes LiteLLM call without streaming and replay the response as a stream. |

## Input and output types

| Field | When absent | Meaning |
|---|---|---|
| `supports_vision` | `false` | Accepts image input. |
| `supports_pdf_input` | `false` | Accepts PDF input. |
| `supports_audio_input` | `false` | Accepts audio input. |
| `supports_video_input` | `false` | Accepts video input. |
| `supports_audio_output` | `false` | Can return audio. |
| `supports_embedding_image_input` | `false` | Embedding model that accepts images. |
| `supports_image_size` | `false` | Gemini image model that accepts an image size. |
| `supports_part_media_resolution` | `false` | Gemini model that accepts a media resolution per content part. |
| `supports_media_in_tool_response` | `false` | Gemini model that accepts images or files inside a tool result. |
| `supported_audio_formats` | No restriction | List of `mp3`, `wav`. Output formats that a Vertex AI audio model can return. |

## Prompt caching

These flags are all explained with examples in [Prompt Caching](../completion/prompt_caching).

| Field | Values | Meaning |
|---|---|---|
| `supports_prompt_caching` | `true`, `false` | The model caches prompt prefixes. |
| `prompt_cache_min_tokens` | integer | Smallest prefix the model caches. Absent means LiteLLM's default minimum applies. |
| `supports_openai_prompt_cache_breakpoint` | `true`, `false` | The model accepts OpenAI's explicit `prompt_cache_breakpoint` markers. |
| `supports_bedrock_converse_cache_point` | `true` | `false` | Does a Bedrock Converse request carry `cachePoint` blocks? If so it makes that decision prior to `supports_prompt_caching`. |
| `supports_prompt_cache_breakpoint` | `true`, `false` | The old single flag for explicit breakpoints has been split into the two fields above. |
| `supports_thinking_cache_preservation` | `true`, `false` | Claude model whose cached prefix can include thinking blocks. |

## Provider-specific fields

| Field | Values | Meaning |
|---|---|---|
| `bedrock_converse_supports_strict_tools` | `false` | Bedrock rejects `strict` on a tool for this Claude model so LiteLLM just leaves it out. |
| `supports_tool_schema_defs` | `true`, `false` | Bedrock Converse model that resolves `$defs` references in tool schemas. |
| `supports_regex_lookaround` | `false` | Bedrock model that rejects lookahead and lookbehind in tool schema patterns. |
| `supports_parallel_tool_use_config` | `true` | Bedrock Converse model that accepts the parallel tool use setting. |
| `supports_bedrock_converse_tool_result_images` | `false` | Bedrock will not accept an image that's nested within a tool result so LiteLLM puts the image alongside the result. |
| `supports_bedrock_native_structured_output` | `true`, `false` | Bedrock model that enforces a response schema natively. |
| `supports_bedrock_native_structured_output_by_default` | `true` | Use Bedrock's native structured output without opting in. |
| `supports_bedrock_runtime_chat_completions_response_format`, `supports_bedrock_runtime_chat_completions_tools_with_reasoning`, `supports_bedrock_runtime_chat_completions_inline_reasoning` | `true` | What the model accepts on Bedrock's OpenAI-compatible chat completions route. |
| `supports_all_json_schema_keywords` | `false` | Bedrock Mantle model that rejects some JSON schema keywords. |
| `use_openai_responses_path` | `true` | Bedrock Mantle model served under the `openai/v1` path. |
| `supports_per_turn_control`, `supports_server_side_fallback` | `true`, `false` | Whether a Claude deployment will accept the corresponding Anthropic beta. Betas which are not supported are dropped when `drop_params` is in use. |
| `supports_anthropic_compaction` | `true` | Claude model that supports Anthropic's context compaction. |
| `supports_fast_mode`, `supports_speed` | `true` | Claude model that takes fast mode and the `speed` parameter. Anthropic API only. |
| `uses_embed_content` | `true` | Gemini embedding model called through `embedContent`. |
| `gemini_native_audio`, `gemini_audio_only_live` | `true` | Gemini Live model that produces audio natively or only audio. |
| `vertex_ai_audio_api` | `lyria_predict`, `lyria_interactions` | Which Vertex AI API a Lyria model is called through. |
| `audio_transcription_config` | `azure_speech` | Routes a transcription model to Azure Speech. |
| `supports_nova_canvas_image_edit` | `true` | Amazon Nova Canvas model that supports image edits. |
| `supports_box_questions` | `true` | Decisions model that accepts box questions. |
| `provider_specific_entry` | object | Per-provider values such as price multipliers or request shape hints. Keys are defined by each provider integration. |

## Token counting

| Field | Values | Meaning |
|---|---|---|
| `token_count_model` | `{"model": ..., "litellm_provider": ...}` | The model whose counter is used for `/utils/token_counter` and pre-call counts. |
| `token_count_tokenizer` | tokenizer name | A named tokenizer to count with. |
| `token_count_framing`, `token_count_tool_framing` | integer | Tokens that the provider adds around the messages and around the tool definitions on chat completions. |
| `token_count_responses_framing`, `token_count_responses_tool_framing` | integer | The same overheads on `/v1/responses`. |

## Pricing modifiers

These change how the price fields are applied. The price fields themselves are in [Model Cost Map](./model_cost_map).

| Field | Values | Meaning |
|---|---|---|
| `tiered_pricing` | list of objects, each an object token range with its own rates | Rates which vary with prompt size. |
| `off_peak_pricing` | object with `hours_utc`, optional `windows` and `weekday_timezone`, and rate fields | Discounted rates within the daily UTC windows. A rate that's not included will fall back to the standard rate. |
| `search_context_cost_per_query` | object with `search_context_size_low`, `search_context_size_medium`, `search_context_size_high` | Web search price per query by context size. |
| `web_search_billing_unit` | `per_query`, `per_prompt` | Whether Gemini search grounding bills each query or each prompt. |
| `search_free_requests` | `{"count": int, "period": "day" or "month", "shared_group": name}` | Free search requests per period, shared by models in the same group. |
| `regional_processing_uplift_multiplier_eu`, `regional_processing_uplift_multiplier_us` | number e.g. `1.1` | Multiplier on all token costs for OpenAI EU or US data residency |
| `fedramp_uplift_multiplier` | number | Multiplier on all token costs for OpenAI's FedRAMP endpoint. |
| `regional_endpoint_uplift_multiplier` | number | Multiplier on all token costs for a Vertex AI regional endpoint. |

## Check what LiteLLM resolved

`GET /model/info` returns on each deployment the merged `model_info` LiteLLM uses, `GET /model_group/info` returns the per-group view with `supported_reasoning_efforts` and in the SDK `litellm.get_model_info(model="gpt-6.2-sol")` returns the same fields for one model.
