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

Every `supports_*` field is a boolean, and most of them have three states: `true`, `false`, or absent. Absent means the map makes no claim. For most feature flags, `litellm.supports_*()` and `GET /model/info` then report `false`, but many request paths change a request only on an explicit `false`, so an absent flag does not by itself stop LiteLLM from sending a feature. Flags that exist to turn a default off, such as `supports_sampling_params` or `bedrock_converse_supports_strict_tools`, act only when they are `false`. The "When absent" column says what LiteLLM does without the field. For an ID with no exact entry, [fallback generalizations](../fallback_generalizations.md) can supply capability flags from the model family.

## Identity, limits, and lifecycle

| Field | Values | Meaning |
|---|---|---|
| `litellm_provider` | A [provider](../providers) name, such as `openai`, `bedrock`, `vertex_ai` | The provider the entry belongs to. Set it on every entry. When it is missing, LiteLLM uses the provider from the request. |
| `mode` | `chat`, `completion`, `responses`, `embedding`, `image_generation`, `image_edit`, `video_generation`, `audio_transcription`, `audio_speech`, `realtime`, `moderation`, `rerank`, `search`, `ocr`, `vector_store`, `guardrail`, `decisions`, `evaluation`, `extraction` | The type of endpoint the model serves. It decides which request path and which price fields apply. An entry without `mode` is treated as `chat`. |
| `max_input_tokens` | integer | Largest prompt the model accepts, in tokens. |
| `max_output_tokens` | integer | Largest completion the model returns, in tokens. |
| `max_tokens` | integer | Legacy and computed. LiteLLM always returns `max_output_tokens`, or `max_input_tokens` when that is missing, and ignores a value written here. |
| `supported_endpoints` | list of routes, such as `["/v1/chat/completions", "/v1/responses"]` | The OpenAI-style routes the model can be called on. |
| `supported_modalities` | list of `text`, `image`, `audio`, `video` | Input types the model accepts. Gemini Live treats a model whose list is exactly `["audio"]` as a transcription-only live model. |
| `supported_output_modalities` | list of `text`, `image`, `audio`, `video`, `code` | Output types the model can produce. Gemini reads it to decide whether assistant images in the history need thought signatures and which default output budget applies, and a Gemini Live model without `audio` answers in text. |
| `supported_regions` | list of region names, such as `["global", "us-central1"]` | Regions a Vertex AI model is served in. A request with no region goes to the first one. A request for a region not in the list goes to the first one, with a warning in the logs. |
| `output_vector_size` | integer | Embedding dimensions, for `embedding` models. |
| `tpm`, `rpm` | integer | Tokens and requests per minute. On a deployment's `model_info` they are routing limits that usage-based routing enforces, returning a 429 when every deployment is over. From the cost map they feed the totals on `/model_group/info`. |
| `aliases` | list of model names | Other names that resolve to this entry, such as dated versions. Not read from `litellm.register_model()` or a deployment's `model_info`. |
| `alias_of` | a model key | Marks the entry as another name for the entry given, which supplies its fields. |
| `deprecation_date` | `YYYY-MM-DD` | The date the provider retires the model. |
| `deprecation_source` | URL | The provider page that states the retirement date. |
| `successor_model` | model name | The model the provider recommends moving to. |
| `source` | URL or text | Where the entry's prices and limits come from. |
| `comment`, `metadata` | text, object | Notes for people reading the map. Not read when a request is served. |

## Reasoning

`supports_reasoning` answers whether the model reasons at all. The per-level flags and `reasoning_effort_levels` say which `reasoning_effort` values it accepts. They drive the supported reasoning efforts list below and the `reasoning_effort` checks on each route, but provider integrations read them a little differently, so the "When absent" column names the main exceptions.

| Field | Values | When absent | Meaning |
|---|---|---|---|
| `supports_reasoning` | `true`, `false` | Not a reasoning model in `/model/info` and the list below. Fallback rules can set it for Claude, OpenAI and Gemini model families | The model accepts reasoning parameters. `false` empties the supported list. On OpenAI `/v1/responses`, `false` makes a request with `reasoning` fail with a 400, or drops it under `drop_params`. Some chat integrations, such as OpenAI GPT-5 and adaptive Claude models, decide from the model and do not read it. |
| `reasoning_effort_levels` | list of `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | Levels are taken from the per-level flags | The exact levels the model accepts. Where present it wins over the per-level flags. Set `supports_reasoning: true` with it, since the `/model_group/info` list ignores it on an entry with neither that flag nor a per-level flag. On a deployment's `model_info` it also causes the proxy to [round the request to a declared level](../reasoning_content#reasoning-effort-levels). |
| `supports_none_reasoning_effort` | `true`, `false` | Accepted, except on Azure GPT-5 chat deployments, which need `true` | Accepts `reasoning_effort: "none"`. Without `true`, `none` does not unlock `temperature`, `top_p` or `logprobs` on GPT-5 models, and the `/v1/messages` adapter drops `none` under `drop_params`. |
| `supports_minimal_reasoning_effort` | `true`, `false` | Accepted, except on Gemini 3 and newer, where `minimal` is sent as `low` unless the flag is `true` or the model is a Flash model | The model accepts `minimal`. Set `false` to remove it. |
| `supports_low_reasoning_effort` | `true`, `false` | Accepted | The model accepts `low`. Set `false` to remove it. |
| `supports_xhigh_reasoning_effort` | `true`, `false` | Not accepted on GPT-5 chat completions, Anthropic and Gemini. OpenAI and Azure `/v1/responses` forward it and refuse only `false` | The model accepts `xhigh`. |
| `supports_max_reasoning_effort` | `true`, `false` | Left out of the supported list. GPT-5 models still forward `max` unless `reasoning_effort_levels` leaves it out, and adaptive Claude models accept it | The model accepts `max`. A Claude model that is not adaptive needs it, or LiteLLM refuses a `max` request. |
| `default_reasoning_effort` | `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | LiteLLM assumes reasoning is on | The effort the model uses when a request names none. Only `none` changes behavior. On GPT-5 models it lets a request without `reasoning_effort` send non-default `temperature`, `top_p` and `logprobs`, which LiteLLM otherwise drops or refuses. |
| `reasoning_effort_rounding` | `up`, `down` | The [`reasoning_effort_rounding`](./config_settings#litellm_settings---reference) `litellm_settings` key, which defaults to `up` | Deployment `model_info` only. Direction used when a requested level is not in the deployment's own `reasoning_effort_levels`. `none` is never rounded. |
| `reasoning_modes`, `reasoning_contexts` | lists, such as `["standard", "pro"]` and `["auto", "current_turn", "all_turns"]` | Any value is passed through on OpenAI reasoning models and on providers with no fixed list. Some providers have one, such as only `standard` on `chatgpt` and `github_copilot` | Values the model accepts for `reasoning.mode` and `reasoning.context` on `/v1/responses`. An unlisted value is dropped under `drop_params`. Otherwise it goes to the provider, except when LiteLLM bridges the request to chat completions, which returns a 400. |
| `supports_adaptive_thinking` | `true`, `false` | Not adaptive, but a fallback rule sets `true` for Claude 4.6 and newer | Claude model that takes effort through `output_config.effort` instead of a thinking token budget. |
| `supports_legacy_thinking` | `true`, `false` | LiteLLM rewrites `thinking.type: "enabled"` with `budget_tokens` into adaptive thinking, with an effort mapped from the budget | Adaptive Claude model that still accepts `thinking.type: "enabled"` with `budget_tokens` as sent. |
| `thinking_always_on` | `true`, `false` | Thinking can be switched off | Model that always thinks, such as some Claude and GLM models. On Claude, LiteLLM leaves out `thinking.type: "disabled"` and logs a warning. On GLM, LiteLLM keeps thinking on at `low` effort. |
| `thinking_on_by_default` | `true`, `false` | Off unless requested, or on when `thinking_always_on` is `true` | Claude model that thinks when the request does not say. On these models, `reasoning_effort: "none"` sends `thinking.type: "disabled"`. |
| `supports_output_config` | `true`, `false` | Decided by the per-level flags | Claude model that accepts `output_config.effort`. |
| `supports_anthropic_thinking_payload` | `true`, `false` | `false` | Databricks model that takes Anthropic's `thinking` object as sent. Databricks Claude models get this from their name, so the flag matters for other models, such as Databricks Gemini. |
| `bedrock_output_config_effort_ceiling` | `low`, `medium`, `high`, `xhigh`, `max` | No ceiling | Highest effort Bedrock accepts for the model. LiteLLM lowers a higher effort to the ceiling. Bedrock ranks `max` below `xhigh`, so a ceiling of `xhigh` lets `max` through. |

### The supported reasoning efforts list

`GET /model_group/info` returns `supported_reasoning_efforts` for each model group so a client can show only the levels that a model takes.

```bash
curl http://localhost:4000/model_group/info -H "Authorization: Bearer $LITELLM_API_KEY"
```

```json keep-model-ids
{
  "data": [
    {
      "model_group": "gpt-6.2-sol",
      "supported_reasoning_efforts": ["low", "medium", "high", "xhigh", "max"]
    },
    {
      "model_group": "gemini-3.8-flash",
      "supported_reasoning_efforts": ["none", "low", "medium", "high"]
    }
  ]
}
```

LiteLLM builds the list for each deployment in this order. `supports_reasoning: false` gives an empty list. An entry that sets neither `supports_reasoning: true` nor any per-level flag also gives an empty list when the cost map describes the deployment, and `null` when it does not. Otherwise a `reasoning_effort_levels` list is returned as the answer, sorted from `none` to `max` with unknown values dropped. Without that list, LiteLLM starts from `medium` and `high`, adds `none`, `minimal` and `low` unless their flag is `false`, and adds `xhigh` and `max` only when their flag is `true`. In the example above, `gemini-3.8-flash` sets `supports_minimal_reasoning_effort: false`, so `minimal` is left out. An entry with `supports_reasoning: true` but no per-level flag and no `reasoning_effort_levels` gives `null`, since LiteLLM has nothing to go on. Set `reasoning_effort_levels` on the entry or on the deployment's `model_info` to get a list for such a model. A group with several deployments lists only the levels every deployment with a non-null answer accepts, and a deployment that answers `null` does not narrow the group.

## Messages, tools, and structured output

| Field | When absent | Meaning |
|---|---|---|
| `supports_system_messages` | Reported as `false`. OpenAI o-series models get their system messages sent as user messages, and other models are unchanged | Accepts a `system` role message. |
| `supports_mid_conversation_system` | Not supported on Anthropic routes. Supported on OpenAI-compatible, Responses and hosted vLLM routes | Accepts a `system` message after the leading system block. When a model does not, LiteLLM rewrites later system messages before sending. |
| `supports_assistant_prefill` | Not supported for the router's continuation fallback. Bedrock Converse and the Responses bridge change the request only on `false` | Can continue from a prefilled final assistant message. |
| `supports_function_calling` | `false` | Accepts `tools`. |
| `supports_tool_choice` | `false` | Accepts `tool_choice`. |
| `supports_parallel_function_calling` | `false` | Can return several tool calls in one turn. |
| `supports_forced_tool_use` | Allowed | `false` marks a Claude model that rejects a `tool_choice` forcing a tool. |
| `supports_tool_search` | `false`, except that a fallback rule sets `true` for Claude 4.5 and newer on Anthropic, Azure AI, Bedrock and Vertex AI | Supports provider-side tool search over deferred tools. |
| `supports_search_tool` | Decided from the deployment's provider | Deployment `model_info` only. Whether the Codex model catalog offers Codex's `tool_search` for the model. |
| `supports_computer_use` | `false` | Supports the computer use tool. |
| `supports_web_search` | Reported as `false`, but the router still sends web search requests to the deployment | Supports the provider's built-in web search. The router leaves out a deployment set to `false` for web search requests. |
| `supports_url_context` | `false` | Supports Gemini's URL context tool. |
| `supports_search_tools_with_functions` | `false` | Gemini model that accepts built-in search tools and function tools in one request. |
| `supports_response_schema` | `false` | Accepts a JSON schema in `response_format`. |
| `supports_native_structured_output` | Decided by the provider integration | The provider enforces the schema itself, so LiteLLM does not fall back to a tool call. |
| `supports_sampling_params` | Accepted, except on Claude models that LiteLLM knows reject them | `false` marks a model that rejects `top_p`, `top_k`, and non-default `temperature`. On Gemini, `false` removes `temperature` and `top_p` at any value. |
| `supports_logprobs` | Accepted | `false` marks a model that rejects `logprobs`. |
| `supports_native_streaming` | Streams natively, except Azure o-series chat models and models with no map entry on `/v1/responses` | `false` makes LiteLLM call without streaming and replay the response as a stream. |

## Input and output types

| Field | When absent | Meaning |
|---|---|---|
| `supports_vision` | Reported as `false`, but images are still sent | Accepts image input. For a request with images, the router can leave out a deployment set to `false`. |
| `supports_pdf_input` | `false` | Accepts PDF input. |
| `supports_audio_input` | `false` | Accepts audio input. |
| `supports_video_input` | `false` | Accepts video input. |
| `supports_audio_output` | `false` | Can return audio. |
| `supports_embedding_image_input` | `false` | Embedding model that accepts images. |
| `supports_image_size` | `true`, except Gemini 2.5 Flash models | Gemini image model that accepts an image size. |
| `supports_part_media_resolution` | `true` for Gemini 3 and newer | Gemini model that accepts a media resolution per content part. |
| `supports_media_in_tool_response` | `true` for Gemini 3 and newer | Gemini model that accepts images or files inside a tool result. |
| `supported_audio_formats` | Not a Lyria model | List of `mp3`, `wav`. Output formats a Vertex AI Lyria model returns. Set it together with `vertex_ai_audio_api`. A `response_format` outside the list gets a 400, or is dropped under `drop_params`. |

## Prompt caching

These flags are all explained with examples in [Prompt Caching](../completion/prompt_caching).

| Field | Values | Meaning |
|---|---|---|
| `supports_prompt_caching` | `true`, `false` | The model caches prompt prefixes. |
| `prompt_cache_min_tokens` | integer | Smallest prefix the model caches. When it is absent, LiteLLM uses 1024. The `MINIMUM_PROMPT_CACHE_TOKEN_COUNT` environment variable overrides it for every model. |
| `supports_openai_prompt_cache_breakpoint` | `true`, `false` | The model accepts OpenAI's explicit `prompt_cache_breakpoint` markers. When it is absent, LiteLLM reads `supports_prompt_cache_breakpoint`. |
| `supports_prompt_cache_breakpoint` | `true`, `false` | Older name for `supports_openai_prompt_cache_breakpoint`, still read when that field is absent. |
| `supports_bedrock_converse_cache_point` | `true`, `false` | Whether a Bedrock Converse request carries `cachePoint` blocks. LiteLLM reads it before `supports_prompt_caching`. OpenAI models on Bedrock never get them, and a model with no map entry does. |
| `supports_explicit_context_caching` | `true`, `false` | `false` marks a Gemini or Vertex AI model that caches only implicitly, so LiteLLM does not create a `cachedContents` cache for it. |
| `supports_thinking_cache_preservation` | `true`, `false` | Claude model whose cached prefix can include thinking blocks. |

## Provider-specific fields

| Field | Values | Meaning |
|---|---|---|
| `bedrock_converse_supports_strict_tools` | `false` | Bedrock rejects `strict` on a tool for this Claude model, so LiteLLM leaves it out. |
| `supports_tool_schema_defs` | `true`, `false` | Bedrock Converse model that resolves `$defs` references in tool schemas. |
| `supports_regex_lookaround` | `false` | Bedrock model that rejects lookahead and lookbehind in tool schema patterns. |
| `supports_parallel_tool_use_config` | `true` | Bedrock Converse model that accepts the parallel tool use setting. |
| `supports_bedrock_converse_tool_result_images` | `false` | Bedrock does not accept an image nested in a tool result, so LiteLLM puts the image next to the result. |
| `supports_bedrock_native_structured_output` | `true`, `false` | `true` turns on Bedrock's native structured output when the request asks for thinking. `false` turns it off, even when `supports_bedrock_native_structured_output_by_default` is set. |
| `supports_bedrock_native_structured_output_by_default` | `true` | Use Bedrock's native structured output without opting in. |
| `supports_bedrock_runtime_chat_completions_response_format`, `supports_bedrock_runtime_chat_completions_tools_with_reasoning` | `true` | Requests with `response_format`, or with tools and reasoning, go through Bedrock's OpenAI-compatible chat completions route. When absent, they go through Converse. |
| `supports_bedrock_runtime_chat_completions_inline_reasoning` | `true` | The chat completions route returns reasoning inline in a `<reasoning>` block, which LiteLLM splits out. |
| `supports_all_json_schema_keywords` | `false` | Bedrock Mantle model that rejects some JSON schema keywords. |
| `use_openai_responses_path` | `true` | Bedrock Mantle model served under the `openai/v1` path. |
| `supports_per_turn_control` | `true`, `false` | Bedrock Invoke Claude model that accepts the per-turn control beta. When it is not `true`, LiteLLM always drops the beta. |
| `supports_server_side_fallback` | `true`, `false` | Claude model on Bedrock Invoke `/v1/messages` or Databricks that accepts the server-side fallback beta. When it does not, LiteLLM drops the beta under `drop_params`. |
| `supports_anthropic_compaction` | `true` | Claude model that supports Anthropic's context compaction. Read only when the router compacts context on the `anthropic` provider. |
| `supports_speed` | `true` | Claude model that takes the `speed` parameter. Without it, a request with `speed` gets a 400, or the parameter is dropped under `drop_params`. |
| `supports_fast_mode` | `true` | Shown on `/model/info`. No request path reads it. |
| `supports_continuation` | `true` | Gemini model that supports long decode continuation. Returned by `litellm.supports_continuation()` and `/model/info`. No request path reads it. |
| `uses_embed_content` | `true` | Gemini embedding model that the Vertex AI route calls through `embedContent`. The `gemini/` route does not read it. |
| `gemini_native_audio`, `gemini_audio_only_live` | `true` | Gemini Live model that produces audio natively or only audio. |
| `vertex_ai_audio_api` | `lyria_predict`, `lyria_interactions` | Which Vertex AI API a Lyria model is called through. |
| `audio_transcription_config` | `azure_speech` | Routes a transcription model to Azure Speech. |
| `supports_nova_canvas_image_edit` | `true` | Amazon Nova Canvas model that supports image edits. |
| `supports_box_questions` | `true` | Decisions model that accepts box questions. |
| `provider_specific_entry` | object | Per-provider values such as price multipliers or request shape hints. Each provider integration defines its keys. |

## Token counting

| Field | Values | Meaning |
|---|---|---|
| `token_count_model` | `{"model": ..., "region": ..., "litellm_provider": "bedrock" or "bedrock_mantle"}` | The Bedrock model whose count API the proxy's token count endpoints call. `/utils/token_counter` uses it only with `call_endpoint=true`. |
| `token_count_tokenizer` | `kimi_k3` | A named local tokenizer to count with. Read from the cost map only, not from a deployment's `model_info`. |
| `token_count_framing`, `token_count_tool_framing` | integer | Tokens the provider adds to a chat completions prompt, used only for local counts. `token_count_tool_framing` replaces `token_count_framing` when the request has tools. |
| `token_count_responses_framing`, `token_count_responses_tool_framing` | integer | The same overheads on `/v1/responses`. When they are absent, `token_count_framing` applies. |

## Pricing modifiers

These change how the price fields are applied. The price fields themselves are in [Model Cost Map](./model_cost_map).

| Field | Values | Meaning |
|---|---|---|
| `tiered_pricing` | list of objects, each with a token range, or `max_results_range` for search providers, and its own rates | Rates that vary with prompt size, or with result count for search. |
| `off_peak_pricing` | object with `hours_utc`, `windows` (each with `hours_utc` and optional `weekdays`), or both, plus optional `weekday_timezone` and rate fields | Discounted rates inside the listed UTC time windows, optionally only on some weekdays. A rate it leaves out falls back to the standard rate. |
| `search_context_cost_per_query` | object with `search_context_size_low`, `search_context_size_medium`, `search_context_size_high` | Web search price per query by context size. |
| `web_search_billing_unit` | `per_query`, `per_prompt` | Whether Gemini search grounding bills each query or each prompt. |
| `search_free_requests` | `{"count": int, "period": "day" or "month", "shared_group": name}` | Free Gemini and Vertex AI grounding requests per period, shared by models in the same group. Off unless `litellm.apply_search_free_tier` is set, and needs Redis. |
| `regional_processing_uplift_multiplier_eu`, `regional_processing_uplift_multiplier_us` | number, such as `1.1` | Multiplier on all token costs for OpenAI EU or US data residency. |
| `fedramp_uplift_multiplier` | number | Multiplier on all token costs for OpenAI's FedRAMP endpoint. |
| `regional_endpoint_uplift_multiplier` | number | Multiplier on all token costs for a Vertex AI regional endpoint. |

## Check what LiteLLM resolved

`GET /model/info` returns on each deployment the merged `model_info` LiteLLM uses, `GET /model_group/info` returns the per-group view with `supported_reasoning_efforts` and in the SDK `litellm.get_model_info(model="gpt-6.2-sol")` returns the same fields for one model.
