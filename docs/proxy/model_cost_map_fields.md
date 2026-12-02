---
title: "Model Cost Map Field Reference"
description: "Every capability, limit, and reasoning field LiteLLM reads from a model cost map entry or a deployment's model_info, with its values and effect."
---

# Model Cost Map Field Reference

{/* keep-version-note */}

This page lists the fields that LiteLLM reads from an entry in the [Model Cost Map](./model_cost_map) and from a deployment's `model_info`. It explains what each field means and the values it can take. The price fields (`*_cost_per_*` and `*_token_cost*`) follow a particular naming convention and are dealt with in [Model Cost Map](./model_cost_map#every-price-is-usd-per-billable-unit) and [Add Model Pricing](../provider_registration/add_model_pricing). This page covers all the other fields.

## Where a field can be set

The same field names work in three places. The shipped map, [`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), describes a model for everyone. A [custom cost map](./custom_model_cost_map) replaces the shipped map for your install. `litellm.register_model()` adds an entry, or merges its fields into the existing entry, so a field it leaves out keeps its current value. `model_info` on a deployment in `config.yaml` overrides the map entry for that deployment, except for the map-only fields below. LiteLLM also copies most `model_info` fields onto the shared entry for the deployment's backend model, so they apply to every deployment and model group that calls the same model. Prices, `off_peak_pricing`, `token_count_model`, the `token_count_*framing` fields, `reasoning_modes`, `reasoning_contexts`, `supports_pdf_input`, `supports_assistant_prefill`, `supports_continuation`, `deprecation_date`, `successor_model`, `supports_all_json_schema_keywords` and a few Bedrock and Claude flags stay with the one deployment. A token limit is copied only when the cost map has none for that model. Map-only fields are read only from the cost map entry, which LiteLLM looks up by model name. A custom cost map or `register_model()` changes them, but a deployment's `model_info` does not, and their rows below say so.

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

Every `supports_*` field is a boolean, and most of them have three states: `true`, `false`, or absent. Absent means the map makes no claim. For most feature flags, `litellm.supports_*()` then returns `False` and `GET /model/info` shows `null`, but many request paths change a request only on an explicit `false`, so an absent flag does not by itself stop LiteLLM from sending a feature. Flags that exist to turn a default off, such as `supports_sampling_params` or `bedrock_converse_supports_strict_tools`, act only when they are `false`. The "When absent" column says what LiteLLM does without the field. For an ID with no exact entry, [fallback generalizations](../fallback_generalizations.md) can supply capability flags from the model family. Some rules also fill the flags an exact entry leaves out. On Anthropic, Azure AI, Bedrock and Vertex AI, a Claude entry whose ID has a family name followed by a version, such as `claude-sonnet-4-5`, reports `true` for `supports_vision`, `supports_pdf_input`, `supports_function_calling`, `supports_tool_choice`, `supports_parallel_function_calling`, `supports_response_schema`, `supports_system_messages`, `supports_prompt_caching`, `supports_reasoning` and `supports_assistant_prefill` when it leaves them out. IDs in other shapes, such as `claude-3-5-haiku-20241022` or `claude-mythos-preview`, get no fill, so a flag they leave out stays absent. A few providers have their own default too, so with no flag `litellm.supports_web_search()` returns `True` on xAI and `litellm.supports_function_calling()` returns `True` on Fireworks AI.

## Identity, limits, and lifecycle

| Field | Values | Meaning |
|---|---|---|
| `litellm_provider` | A [provider](../providers) name, such as `openai`, `bedrock`, `vertex_ai` | The provider the entry belongs to. Set it on every entry. When it is missing, LiteLLM uses the provider from the request. |
| `mode` | `chat`, `completion`, `responses`, `embedding`, `image_generation`, `image_edit`, `video_generation`, `audio_transcription`, `audio_speech`, `realtime`, `moderation`, `rerank`, `search`, `ocr`, `vector_store`, `guardrail`, `decisions`, `evaluation`, `extraction` | The type of endpoint the model serves. It decides which request path and which price fields apply. An entry without `mode` shows `mode: null` on `/model/info`, and health checks and fallback rules treat it as `chat`. |
| `max_input_tokens` | integer | Largest prompt the model accepts, in tokens. |
| `max_output_tokens` | integer | Largest completion the model returns, in tokens. |
| `max_tokens` | integer | Legacy. `litellm.get_model_info()` returns `max_output_tokens`, or `max_input_tokens` when that is missing, and so does `/model/info` unless the deployment's own `model_info` sets `max_tokens`, which it shows as written. `litellm.get_max_tokens()` returns only `max_output_tokens`. No request path reads a written value. |
| `supported_endpoints` | list of routes, such as `["/v1/chat/completions", "/v1/responses"]` | The OpenAI-style routes the model can be called on. The router enforces the list only when the deployment also sets [`enforce_supported_endpoints: true`](#deployment-only-fields). On a deployment's `model_info`, listing `/v1/messages` or `/v1/responses` for a provider with no built-in support for that route makes LiteLLM forward those requests untranslated to the deployment's `api_base`. A cost map list does neither, but some providers read it to pick a route. For example, Bedrock, Bedrock Mantle and GitHub Copilot send `/v1/responses` calls to their native Responses API only when the list has `/v1/responses`, and otherwise convert them to chat completions. |
| `supported_modalities` | list of `text`, `image`, `audio`, `video` | Input types the model accepts. LiteLLM bills a Gemini Live `/v1/realtime` model from its audio length when this list is exactly `["audio"]` and its output list leaves out `audio`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supported_output_modalities` | list of `text`, `image`, `audio`, `video`, `code` | Output types the model can produce. Gemini reads it to pick the default output budget, and a Gemini Live model on `/v1/realtime` whose list leaves out `audio` answers in text. Thought signatures for assistant images depend on `mode: image_generation`, not on this list. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supported_regions` | list of region names, such as `["global", "us-central1"]` | Regions a Vertex AI model is served in. A request with no region goes to the first one. A request for a region not in the list goes to the first one, with a warning in the logs. Read from the cost map entry only, not from a deployment's `model_info`. |
| `output_vector_size` | integer | Embedding dimensions, for `embedding` models. Read from the cost map entry only, not from a deployment's `model_info`. |
| `tpm`, `rpm` | integer | Tokens and requests per minute. Usage-based routing reads them from a deployment's `litellm_params` first, then its `model_info`, and returns a 429 when every deployment is over. From the cost map they feed the totals on `/model_group/info`. |
| `aliases` | list of model names | Other names that resolve to this entry, such as dated versions. Not read from `litellm.register_model()` or a deployment's `model_info`. |
| `alias_of` | a model key | Marks the entry as another name for the entry given, which supplies its fields. Put nothing else on the row. LiteLLM ignores any other field on it and logs a warning. |
| `deprecation_date` | `YYYY-MM-DD` | The date the provider retires the model. |
| `deprecation_source` | URL | The provider page that states the retirement date. Read from the cost map entry only, not from a deployment's `model_info`. |
| `successor_model` | model name | The model the provider recommends moving to. |
| `source` | URL or text | Where the entry's prices and limits come from. |
| `comment`, `metadata` | text, object | Notes for people reading the map. Not read when a request is served. |

## Reasoning

`supports_reasoning` answers whether the model reasons at all. The per-level flags and `reasoning_effort_levels` say which `reasoning_effort` values it accepts. They drive the supported reasoning efforts list below and the `reasoning_effort` checks on each route, but only some routes enforce them, as each row says. When LiteLLM converts a `/v1/messages` request to chat completions or the Responses API for a provider without a native Messages route, it replaces `minimal`, `xhigh` and `max` with a level from the model's supported list when the list leaves them out. With no list, `minimal` becomes `low`, and `xhigh` and `max` become `high`.

| Field | Values | When absent | Meaning |
|---|---|---|---|
| `supports_reasoning` | `true`, `false` | Not a reasoning model in `/model/info` and the list below. On Groq, xAI, Z.AI, Cerebras, Together AI, Fireworks AI, Mistral, Perplexity and most other built-in OpenAI-compatible providers, `reasoning_effort` then gets a 400, or is dropped under `drop_params`. OpenAI decides from the model name, not this flag, so it sends `reasoning_effort` for o-series, GPT-5 and names it does not know, and refuses it the same way for other models, such as `gpt-4o`. Hosted vLLM, OpenRouter and DeepSeek still send it. Fallback rules can set it for Claude, OpenAI and Gemini model families | The model accepts reasoning parameters. `false` empties the supported list. On OpenAI `/v1/responses`, `false` makes a request with `reasoning` fail with a 400, or drops it under `drop_params`. Some chat integrations, such as OpenAI GPT-5 and adaptive Claude models, decide from the model and do not read it. |
| `reasoning_effort_levels` | list of `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | Levels are taken from the per-level flags | The exact levels the model accepts. Where present it wins over the per-level flags. Set `supports_reasoning: true` with it, since the `/model_group/info` list ignores it on an entry with neither that flag nor a per-level flag. On a deployment's `model_info` it also causes the proxy to [round the request to a declared level](../reasoning_content#reasoning-effort-levels). A cost map list also rounds requests on Mistral and Sarvam, always up, and on Z.AI, in the configured `reasoning_effort_rounding` direction. Sarvam ignores a list added through `register_model()`. |
| `supports_none_reasoning_effort` | `true`, `false` | Accepted, except that Azure GPT-5 chat deployments need `true` to accept `none` and to show it in the supported list | Accepts `reasoning_effort: "none"`. Without `true`, `none` does not unlock `temperature`, `top_p` or `logprobs` on GPT-5 models. Under `drop_params`, `/v1/messages` requests to OpenAI models with no effort list drop `none`, and so does the Codex route unless every deployment sets `true`. |
| `supports_minimal_reasoning_effort` | `true`, `false` | Accepted, except on Gemini 3 and newer, where `minimal` is sent as `low` unless the flag is `true` or the model is a Flash model. Adaptive Claude models always send `low` | The model accepts `minimal`. `false` gets a 400, or a drop under `drop_params`, on the same routes as `low`. Gemini 3 and newer send `low` instead, Flash models included. Claude, Gemini 2.5, Groq and OpenAI-compatible providers ignore it. |
| `supports_low_reasoning_effort` | `true`, `false` | Accepted | The model accepts `low`. `false` makes OpenAI, Azure and Azure AI GPT-5 chat, OpenAI o-series chat, Bedrock Converse for OpenAI GPT models, and the OpenAI, Azure, Bedrock and Vertex AI `/v1/responses` routes refuse `low` with a 400, or drop it under `drop_params`. Claude, Gemini, Groq and OpenAI-compatible providers still send it. |
| `supports_medium_reasoning_effort` | `true`, `false` | Accepted | The model accepts `medium`. `false` gets a 400, or a drop under `drop_params`, on OpenAI GPT-5 and o-series chat, Bedrock Converse for OpenAI GPT models, and the OpenAI, Bedrock and Vertex AI `/v1/responses` routes. Azure, Azure AI and Vertex AI read the flag only from the entry keyed by the model name without a provider prefix, such as `meta/muse-wonder-1.0` for `vertex_ai/meta/muse-wonder-1.0`, not from their own entry. The supported list still includes `medium`, and on Claude `true` counts as support for `output_config.effort`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_high_reasoning_effort` | `true`, `false` | Accepted | The model accepts `high`. `false` gets a 400, or a drop under `drop_params`, on OpenAI GPT-5 and o-series chat, Bedrock Converse for OpenAI GPT models, and the OpenAI, Bedrock and Vertex AI `/v1/responses` routes. Azure, Azure AI and Vertex AI read the flag only from the entry keyed by the model name without a provider prefix, such as `meta/muse-wonder-1.0` for `vertex_ai/meta/muse-wonder-1.0`, not from their own entry. The supported list still includes `high`, and on Claude `true` counts as support for `output_config.effort`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_xhigh_reasoning_effort` | `true`, `false` | Not accepted on GPT-5 chat completions or Gemini. Claude refuses it as `output_config.effort`, which adaptive models also use for `reasoning_effort`, but a Claude model that is not adaptive sends `reasoning_effort: "xhigh"` as a thinking budget. OpenAI o-series chat, Bedrock Converse for OpenAI GPT models, and OpenAI and Azure `/v1/responses` forward it and refuse only `false` | The model accepts `xhigh`. |
| `supports_max_reasoning_effort` | `true`, `false` | Left out of the supported list. GPT-5 models still forward `max` unless `reasoning_effort_levels` leaves it out. Adaptive Claude models accept it, and other Claude models send `reasoning_effort: "max"` as a thinking budget | The model accepts `max`. A Claude model that is not adaptive needs it for `output_config.effort: "max"`, which LiteLLM otherwise refuses. |
| `default_reasoning_effort` | `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max` | LiteLLM assumes reasoning is on | The effort the model uses when a request names none. Only `none` changes behavior. On GPT-5 models that also set `supports_none_reasoning_effort: true`, it lets a request without `reasoning_effort` send non-default `temperature`, `top_p` and `logprobs`, which LiteLLM otherwise drops or refuses. |
| `reasoning_effort_rounding` | `up`, `down` | The [`reasoning_effort_rounding`](./config_settings#litellm_settings---reference) `litellm_settings` key, which defaults to `up` | Deployment `model_info` only. Direction used when a requested level is not in the deployment's own `reasoning_effort_levels`. `none` is never rounded. |
| `reasoning_modes`, `reasoning_contexts` | lists, such as `["standard", "pro"]` and `["auto", "current_turn", "all_turns"]` | Any value is passed through on OpenAI reasoning models and on providers with no fixed list. Some providers have one, such as only `standard` on `chatgpt` and `github_copilot` | Values the model accepts for `reasoning.mode` and `reasoning.context`. On a chat completions request to OpenAI, an unlisted value gets a 400, or is dropped under `drop_params`. When LiteLLM converts a chat completions or `/v1/messages` request to OpenAI's Responses API, an unlisted value is dropped under `drop_params` and otherwise sent as is. Without `drop_params`, a converted chat completions request with an unlisted value gets a 400 on the `fireworks_ai`, `github_copilot`, `perplexity` and `xai` Responses routes. A request sent to `/v1/responses` directly passes the value through unchecked. |
| `supports_adaptive_thinking` | `true`, `false` | Not adaptive. A fallback rule sets `true` for Claude 4.6 and newer on Anthropic, Azure AI, Bedrock and Vertex AI, and for Claude 4.6 and newer IDs with no map entry | Claude model that takes effort through `output_config.effort` instead of a thinking token budget. |
| `supports_legacy_thinking` | `true`, `false` | LiteLLM rewrites `thinking.type: "enabled"` with `budget_tokens` into adaptive thinking, with an effort mapped from the budget. A fallback rule sets `true` for Claude 4.6 on Anthropic, Azure AI, Bedrock and Vertex AI, and for Claude 4.6 IDs with no map entry | Adaptive Claude model that still accepts `thinking.type: "enabled"` with `budget_tokens` as sent. |
| `thinking_always_on` | `true`, `false` | Thinking can be switched off. A fallback rule sets `true` for Claude Fable and Mythos IDs with no map entry | Model that always thinks, such as some Claude and GLM models. On Claude, LiteLLM leaves out `thinking.type: "disabled"` and logs a warning. On GLM, LiteLLM keeps thinking on at `low` effort. |
| `thinking_on_by_default` | `true`, `false` | Off unless requested, or on when `thinking_always_on` is `true`. A fallback rule sets `true` for Claude 5 and newer IDs with no map entry | Claude model that thinks when the request does not say. On these models, `reasoning_effort: "none"` sends `thinking.type: "disabled"`. |
| `supports_output_config` | `true`, `false` | Decided by the per-level flags | Claude model that accepts `output_config.effort`. |
| `supports_anthropic_thinking_payload` | `true`, `false` | `false` | Databricks model for which LiteLLM turns `reasoning_effort` into Anthropic's `thinking` object instead of sending it as is. Databricks Claude models get this from their name, so the flag matters for other models, such as Databricks Gemini. A `thinking` object in the request is sent as is either way. |
| `bedrock_output_config_effort_ceiling` | `low`, `medium`, `high`, `xhigh`, `max` | No ceiling | Highest effort Bedrock accepts for the model. LiteLLM lowers a higher effort to the ceiling. LiteLLM ranks `max` below `xhigh` here, so a ceiling of `xhigh` lets `max` through and a ceiling of `max` lowers `xhigh` to `max`. |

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

LiteLLM builds the list for each deployment in this order. `supports_reasoning: false` gives an empty list. An entry that sets neither `supports_reasoning: true` nor any per-level flag also gives an empty list when the cost map describes the deployment, and `null` when it does not. A deployment whose own `model_info` sets `mode` counts as not described by the cost map, so a non-reasoning model there answers `null` and its whole group shows `null`. Otherwise a `reasoning_effort_levels` list is returned as the answer, sorted from `none` to `max` with unknown values dropped. Without that list, LiteLLM starts from `medium` and `high`, adds `none`, `minimal` and `low` unless their flag is `false`, and adds `xhigh` and `max` only when their flag is `true`. On an Azure GPT-5 entry, `none` is added only when `supports_none_reasoning_effort` is `true`. `supports_medium_reasoning_effort` and `supports_high_reasoning_effort` do not change the list. In the example above, `gemini-3.8-flash` sets `supports_minimal_reasoning_effort: false`, so `minimal` is left out. An entry with `supports_reasoning: true` but no per-level flag and no `reasoning_effort_levels` gives `null`, since LiteLLM has nothing to go on. Set `reasoning_effort_levels` on the entry or on the deployment's `model_info` to get a list for such a model. A group with several deployments lists only the levels every deployment accepts. When any deployment in the group answers `null`, the whole group shows `null`.

## Messages, tools, and structured output

| Field | When absent | Meaning |
|---|---|---|
| `supports_system_messages` | Reported as `false`, or `true` on Claude entries through a fallback rule. Gemini and Vertex AI Gemini then merge the system prompt into the first user message, OpenAI o-series models get their system messages sent as user messages, and other models are unchanged | Accepts a `system` role message. |
| `supports_mid_conversation_system` | Not supported on Anthropic routes, or on `/v1/messages` requests that LiteLLM sends to other providers. A fallback rule sets `true` for Claude 4.8 and newer. Chat completions and `/v1/responses` requests on OpenAI-compatible and hosted vLLM routes treat it as supported, except Fireworks AI `/v1/responses`. It moves the leading system message and later developer messages into `instructions` unless the deployment's `model_info` or the cost map bundled with LiteLLM sets `true`, and a `true` from a custom cost map or `register_model()` alone does not count | Accepts a `system` message after the leading system block. When a model does not, LiteLLM rewrites later system messages before sending. |
| `supports_assistant_prefill` | Reported as `false`, or `true` on Claude entries through a fallback rule. The router's continuation fallback then treats the model as unsupported. Bedrock Converse and the Responses bridge change the request only on `false` | Can continue from a prefilled final assistant message. |
| `supports_function_calling` | Reported as `false`, or `true` on Fireworks AI and, through a fallback rule, on Claude entries. Some integrations then refuse `tools` or leave them out, such as OpenAI o-series and Bedrock Converse for model families it does not list, while together_ai still sends them | Accepts `tools`. |
| `supports_tool_choice` | Reported as `false`, or `true` on Claude entries through a fallback rule. Bedrock Converse, Cohere, Fireworks AI, Azure AI and OpenAI GPT-5 chat then refuse `tool_choice` with a 400, or drop it under `drop_params`. Other providers still send it | Accepts `tool_choice`. |
| `supports_parallel_function_calling` | `false`, or `true` on Claude entries through a fallback rule | Can return several tool calls in one turn. |
| `supports_forced_tool_use` | Allowed | `false` marks a Claude model that rejects a `tool_choice` forcing a tool. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_tool_search` | `false`, except that a fallback rule sets `true` for Claude 4.5 and newer on Anthropic, Azure AI, Bedrock and Vertex AI | Supports provider-side tool search over deferred tools. |
| `supports_search_tool` | Decided from the deployment's provider | Deployment `model_info` only. Whether the Codex model catalog offers Codex's `tool_search` for the model. |
| `supports_computer_use` | `false` | Supports the computer use tool. |
| `supports_web_search` | Reported as `false`, except that `litellm.supports_web_search()` returns `True` on xAI. Groq, except its compound models, and Perplexity then refuse `web_search_options` with a 400, or drop it under `drop_params`. The router still sends requests with a web search tool to the deployment | Supports the provider's built-in web search. For a request with a web search tool in `tools`, the router leaves out a deployment whose own `model_info` sets `false`, and returns a 429 when that leaves none. A cost map `false` is only reported and never changes routing. |
| `supports_url_context` | `false` | Supports Gemini's URL context tool. |
| `supports_search_tools_with_functions` | `false` | Gemini model that accepts built-in search tools and function tools in one request. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_response_schema` | Reported as `false`, except always `true` on Fireworks AI, Databricks, Predibase, LM Studio and Nebius, and `true` on Claude entries through a fallback rule. Groq, Z.AI, Gemini and Vertex AI then send the schema through a tool call or the prompt, while together_ai still sends `response_format` | Accepts a JSON schema in `response_format`. |
| `supports_native_structured_output` | Decided by the provider integration | The provider enforces the schema itself, so LiteLLM does not fall back to a tool call. |
| `supports_sampling_params` | Accepted, except on Claude models that LiteLLM knows reject them | `false` marks a model that rejects `top_p`, `top_k`, and non-default `temperature`. On Gemini, a request with `temperature`, `top_p` or `top_k` then gets a 400, or they are dropped under `drop_params`. |
| `supports_logprobs` | Accepted | `false` marks a model that rejects `logprobs`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_native_streaming` | Streams natively, except Azure o-series chat models other than o3 and models with no map entry on `/v1/responses` | Read only on `/v1/responses` for OpenAI-style providers and on Azure o-series chat. There `false` makes LiteLLM call without streaming and replay the response as a stream, and on Azure o-series `true` turns native streaming back on. |

## Input and output types

| Field | When absent | Meaning |
|---|---|---|
| `supports_vision` | Reported as `false`, or `true` on Claude entries through a fallback rule. Images are still sent, except on DeepSeek, which sends only the text | Accepts image input. For a request with images, the router can leave out a deployment set to `false`. |
| `supports_pdf_input` | Reported as `false`, or `true` on Claude entries through a fallback rule. PDFs are still sent, except that `azure_ai` drops them under `drop_params`, and Ollama refuses them with a 400, or drops them under `drop_params`, unless the deployment's own `model_info` sets `true`, whatever the cost map says. Fireworks AI chat refuses every `file` content part with a 400, even under `drop_params` and with `true`. Elsewhere only `false` gets a 400, or drops the PDF under `drop_params` | Accepts PDF input. |
| `supports_audio_input` | `false`. Under `drop_params`, LiteLLM removes audio parts from a chat completions request that it sends to the Responses API. A Decisions request with audio gets a 400, or loses the audio under `drop_params` | Accepts audio input. |
| `supports_video_input` | `false`. A Decisions request with video gets a 400, or loses the video under `drop_params` | Accepts video input. |
| `supports_audio_output` | `false` | Can return audio. |
| `supports_embedding_image_input` | `false` | Embedding model that accepts images. |
| `supports_image_size` | `true`, except Gemini 2.5 Flash models | Gemini image model that accepts an image size. |
| `supports_part_media_resolution` | `true` for Gemini 3 and newer | Gemini model that accepts a media resolution per content part. |
| `supports_media_in_tool_response` | `true` for Gemini 3 and newer | Gemini model that accepts images or files inside a tool result. |
| `supported_audio_formats` | Not a Lyria model | List of `mp3`, `wav`. Output formats a Vertex AI Lyria model returns. Set it together with `vertex_ai_audio_api`. A `response_format` outside the list gets a 400, or is dropped under `drop_params`. |

Some shipped entries still carry the deprecated `supports_image_input` and `supports_multimodal` keys, but LiteLLM reads neither key.

## Prompt caching

[Prompt Caching](../completion/prompt_caching) shows `supports_prompt_caching`, the breakpoint flags and `supports_bedrock_converse_cache_point` with examples.

| Field | Values | Meaning |
|---|---|---|
| `supports_prompt_caching` | `true`, `false` | The model caches prompt prefixes. |
| `prompt_cache_min_tokens` | integer | Smallest prefix the model caches. When it is absent, LiteLLM uses 1024. The `MINIMUM_PROMPT_CACHE_TOKEN_COUNT` environment variable overrides it for every model. |
| `supports_openai_prompt_cache_breakpoint` | `true`, `false` | The model accepts OpenAI's explicit `prompt_cache_breakpoint` markers. When it is absent, LiteLLM reads `supports_prompt_cache_breakpoint`. |
| `supports_prompt_cache_breakpoint` | `true`, `false` | Older name for `supports_openai_prompt_cache_breakpoint`, still read when that field is absent. |
| `supports_bedrock_converse_cache_point` | `true`, `false` | Whether a Bedrock Converse request carries `cachePoint` blocks. LiteLLM reads it before `supports_prompt_caching`. OpenAI models on Bedrock never get them. A model with no map entry gets them for Anthropic-style `cache_control`, but for OpenAI `prompt_cache_breakpoint` markers only Claude and Nova models get them unless the entry sets `true`. On `/v1/responses` requests that LiteLLM converts for Bedrock, a model with no map entry loses its cache marks under `drop_params`. |
| `supports_explicit_context_caching` | `true`, `false` | `false` marks a Gemini or Vertex AI model that caches only implicitly, so LiteLLM does not create a `cachedContents` cache for it. Read from the cost map entry only, not from a deployment's `model_info`. <SinceVersion v="1.113.0" /> The first 1.113.0 release candidate will carry it, and on the 1.108 LTS line v1.108.22 is the first release that reads it. |
| `supports_thinking_cache_preservation` | `true`, `false` | Claude model whose cached prefix can include thinking blocks. |

## Provider-specific fields

| Field | Values | Meaning |
|---|---|---|
| `bedrock_converse_supports_strict_tools` | `false` | Bedrock rejects `strict` on a tool for this Claude model, so LiteLLM leaves it out. |
| `supports_tool_schema_defs` | `true`, `false` | Bedrock Converse model that keeps `$defs` in tool schemas. Defaults to `true` for Claude and `false` for other models. With `false`, LiteLLM inlines every `$ref`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_regex_lookaround` | `true`, `false` | `false` makes LiteLLM strip lookahead and lookbehind from tool schema patterns on Bedrock Converse. A model LiteLLM does not know is treated as `false`. |
| `supports_parallel_tool_use_config` | `true` | Bedrock Converse model that accepts the parallel tool use setting. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_bedrock_converse_tool_result_images` | `false` | Bedrock does not accept an image nested in a tool result, so LiteLLM puts the image next to the result. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_bedrock_native_structured_output` | `true`, `false` | `true` turns on Bedrock's native structured output for `output_config.format`, and for `response_format` when the request asks for thinking. `false` turns it off, even when `supports_bedrock_native_structured_output_by_default` is set. |
| `supports_bedrock_native_structured_output_by_default` | `true` | Use Bedrock's native structured output without opting in. |
| `supports_bedrock_runtime_chat_completions_response_format`, `supports_bedrock_runtime_chat_completions_tools_with_reasoning` | `true` | On Bedrock's OpenAI-compatible chat completions route, a request with a JSON schema `response_format` stays on that route only when the first flag is `true`. A request with tools stays only when the second flag is `true` or `reasoning_effort` is exactly `"none"`, so tools without any `reasoning_effort` also fall back to Converse. A `json_object` `response_format` always falls back to Converse. The flags do not pick the route. The `chat_completions/` model prefix does, and so do Grok and GPT 5.6 and newer when their entry lists `/v1/chat/completions` in `supported_endpoints`. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_bedrock_runtime_chat_completions_inline_reasoning` | `true` | The chat completions route returns reasoning inline in a `<reasoning>` block, which LiteLLM splits out. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_all_json_schema_keywords` | `true`, `false` | Bedrock Mantle model that accepts every JSON schema keyword. Defaults to `false` only for Gemma 4. With `false`, LiteLLM drops keywords such as `propertyNames` and `if` from schemas. |
| `use_openai_responses_path` | `true` | Bedrock Mantle model served under the `openai/v1` path. |
| `supports_per_turn_control` | `true`, `false` | Bedrock Invoke Claude model that accepts the per-turn control beta. On `/v1/messages`, LiteLLM drops the beta unless this is `true`. On `/chat/completions`, a client's beta header is sent as is. A fallback rule sets `true` for Claude 4.5 and newer on Bedrock. |
| `supports_server_side_fallback` | `true`, `false` | Claude model on Bedrock Invoke `/v1/messages` or Databricks that accepts the server-side fallback beta. When it does not, LiteLLM drops the beta under `drop_params`. A fallback rule sets `true` for Claude 4.5 and newer on Bedrock, Bedrock Mantle and Databricks. |
| `supports_anthropic_compaction` | `true` | Claude model that supports Anthropic's context compaction. Read only when the router compacts context on an `anthropic` or `openai` deployment, from the `anthropic` entry with the same model name. |
| `supports_speed` | `true` | Claude model on the `anthropic` provider that takes the `speed` parameter. Read from the cost map entry only, not from a deployment's `model_info`. Without it, and always on Bedrock, Vertex AI and Azure, a request with `speed` gets a 400, or the parameter is dropped under `drop_params`. |
| `supports_fast_mode` | `true` | Shown on `/model_group/info`, `true` when every deployment in the group is an `anthropic` model whose entry sets it. No request path reads it. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_continuation` | `true` | Gemini model that supports long decode continuation. Returned by `litellm.supports_continuation()`, `/model/info` and `/model_group/info`. No request path reads it. |
| `uses_embed_content` | `true` | Gemini embedding model that the Vertex AI route calls through `embedContent`. The `gemini/` route does not read it. |
| `gemini_native_audio`, `gemini_audio_only_live` | `true` | Gemini Live model that produces audio natively or only audio. Read from the cost map entry only, not from a deployment's `model_info`. |
| `vertex_ai_audio_api` | `lyria_predict`, `lyria_interactions` | Which Vertex AI API a Lyria model is called through. |
| `audio_transcription_config` | `azure_speech` | Routes a transcription model to Azure Speech. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_nova_canvas_image_edit` | `true` | Amazon Nova Canvas model that supports image edits. Read from the cost map entry only, not from a deployment's `model_info`. |
| `supports_box_questions` | `true` | Decisions model that accepts box questions. |
| `provider_specific_entry` | object | Per-provider values such as price multipliers or request shape hints. Shared cost code reads a region key, such as `us`, and `fast` as token cost multipliers. Other keys belong to one provider integration. |

## Token counting

| Field | Values | Meaning |
|---|---|---|
| `token_count_model` | `{"model": ..., "region": ..., "litellm_provider": "bedrock" or "bedrock_mantle"}` | The Bedrock model whose count API the proxy's token count endpoints call. `/utils/token_counter` uses it only with `call_endpoint=true`. |
| `token_count_tokenizer` | `kimi_k3` | A named local tokenizer to count with. A value on a deployment's `model_info` is copied to the shared model entry, so every deployment of that model uses it. |
| `token_count_framing`, `token_count_tool_framing` | integer | Tokens the provider adds to a chat completions prompt, used only for local counts. `token_count_tool_framing` replaces `token_count_framing` when the request has tools. A framing field on a deployment's `model_info` replaces the cost map value for that field and for every field that falls back to it, so `token_count_framing` there replaces them all. |
| `token_count_responses_framing`, `token_count_responses_tool_framing` | integer | The same overheads on `/v1/responses`. When they are absent, a request with tools uses `token_count_tool_framing`, then `token_count_framing`, and a request without tools uses `token_count_framing`. |

## Pricing modifiers

These change how the price fields are applied. The price fields themselves are in [Model Cost Map](./model_cost_map).

| Field | Values | Meaning |
|---|---|---|
| `tiered_pricing` | list of objects, each with a token range, or `max_results_range` for search providers, and its own rates | Rates that vary with prompt size, or with result count for search. |
| `off_peak_pricing` | object with `hours_utc`, `windows` (each with `hours_utc` and optional `weekdays`), or both, plus optional `weekday_timezone` and rate fields | Discounted rates inside the listed UTC time windows, optionally only on some weekdays. A rate it leaves out falls back to the standard rate. |
| `search_context_cost_per_query` | object with `search_context_size_low`, `search_context_size_medium`, `search_context_size_high` | Web search price per query by context size. OpenAI, Azure and Bedrock bill the requested size, medium by default. Anthropic, Gemini and Vertex AI always bill medium. Perplexity bills only `search_context_size_low`, Groq only `search_context_size_medium`, and xAI the first rate set out of medium, low and high. When no rate is set, xAI uses a built-in price, Gemini and Vertex AI Gemini bill $0.035 per grounded request, or per query with `web_search_billing_unit: per_query`, and other providers bill `0`. |
| `web_search_billing_unit` | `per_query`, `per_prompt` | Whether Gemini search grounding bills each query or each prompt. |
| `search_free_requests` | `{"count": int, "period": "day" or "month", "shared_group": name}` | Free Gemini and Vertex AI grounding requests per period, shared by models of the same provider in the same group, so Gemini and Vertex AI models keep separate counts. Off unless `litellm.apply_search_free_tier` is set, and needs Redis. |
| `regional_processing_uplift_multiplier_eu`, `regional_processing_uplift_multiplier_us` | number, such as `1.1` | Multiplier on all token costs for OpenAI EU or US data residency. |
| `fedramp_uplift_multiplier` | number | Multiplier on all token costs for OpenAI's FedRAMP endpoint. |
| `regional_endpoint_uplift_multiplier` | number | Multiplier on all token costs for a Vertex AI regional endpoint. |

## Deployment-only fields

These fields go only in a deployment's `model_info` in `config.yaml`, and LiteLLM does not read them from the cost map. `reasoning_effort_rounding` and `supports_search_tool` are deployment-only too, and their rows are above.

| Field | Values | Meaning |
|---|---|---|
| `base_model` | a cost map key, such as `azure/gpt-4o` | The cost map entry that prices the deployment and supplies its limits and flags, in place of the entry for `litellm_params.model`. It can also go in `litellm_params`. Cost reads the `litellm_params` value first and the model info lookup reads the `model_info` value first, so set it in one place. Without it, an Azure deployment whose name is not a cost map key is priced from the model name Azure returns in the response, and costs `0` only when that name has no rates either. See [Custom Pricing](./custom_pricing#set-base_model-for-cost-tracking-eg-azure-deployments). |
| `pricing_provider` | a provider name, such as `anthropic` | Prices the deployment from that provider's cost map entries instead of the provider it is called through. |
| `enforce_supported_endpoints` | `true`, `false` | With `true`, a deployment whose `supported_endpoints` lists no chat-style route is left out of chat completions, completions, `/v1/messages`, `/v1/responses`, Gemini and interactions calls. When no deployment is left, the request gets a 400 that names the supported endpoints. A list with any chat-style route allows all of them, and other routes, such as embeddings, are never checked. See [Model Management](./model_management#reject-chat-calls-on-non-chat-models). |
| `access_windows` | list of objects with `start` and `end` local times, an IANA `timezone` and `team_ids` | Reserves the deployment for the listed teams during a daily window. Requests from other teams, or from keys with no team, go to other deployments in the group, or get a 400 when none is left. LiteLLM refuses to load an invalid window. See [Model Access](./model_access#reserve-a-deployment-for-a-team-during-a-time-window). |
| `access_groups` | list of names | [Model access groups](./model_access_groups) the deployment belongs to. A key allowed only through a group is routed only to that group's deployments. |
| `blocked` | `true`, `false` | `true` pauses the deployment, so the router skips it. A group whose deployments are all paused returns a 429. |
| `supported_environments` | list of `development`, `staging`, `production` | The deployment loads only when the `LITELLM_ENVIRONMENT` environment variable names an environment in the list. LiteLLM raises an error when that variable is not set. |
| `ptu_count`, `cost_per_ptu_per_hour`, `ptu_effective_from`, `ptu_effective_to`, `ptu_shares` | numbers, UTC timestamps, and a map of team ID to PTUs | Bill provisioned throughput as a flat hourly cost. A deployment with `ptu_shares` serves only the listed teams. See [PTU Flat Cost](./ptu_flat_cost). |
| `allow_fail_open` | `true`, `false` | When tag routing's `!` or `&` rules leave no deployment in the group, LiteLLM uses the default-tagged deployments instead of failing. See [Tag Routing](./tag_routing#fail-open-fallback-allow_fail_open). |
| `enable_tag_filtering` | `true`, `false` | Overrides `router_settings.enable_tag_filtering` for the model group. |
| `max_embedding_batch_size` | positive integer | The router skips the deployment for an embedding request with more inputs, and returns a 400 when none is left. |
| `encrypted_content_boundary` | text | Deployments with the same value can replay each other's encrypted reasoning, such as regional endpoints of one OpenAI organization. |
| `internal_router_model` | `true` | Spend log rows for calls routed to the deployment get a `router_metadata` block with the requested group and the chosen model. |
| `custom_tokenizer` | object with `identifier`, `revision` and `auth_token` | A Hugging Face tokenizer that the proxy counts tokens with for this deployment. All three keys are required, so set `auth_token: null` for a public tokenizer. See [Proxy Config](./configs#set-custom-tokenizer). |
| `litellm_routing_preferences` | object with `quality_tier` and optional `keywords` | The quality tier the deployment serves for the quality auto router, and keywords that route a message straight to it. |
| `disable_background_health_check`, `health_check_*` | See [Health Checks](./health#health-check-tuning-reference) | Skip the deployment in background health checks, or shape its probe, such as the timeout, `max_tokens` or voice. |

`display_name`, `discoverable`, `custom_tags` and `custom_metadata` only change how the model is shown or listed, and `tier` is not read. LiteLLM fills `id` when it is not set, and it fills `db_model`, `created_at`, `created_by`, `updated_at`, `updated_by`, `team_id`, `team_public_model_name`, `access_via_team_ids` and `member_auto_router` itself.

## Check what LiteLLM resolved

`GET /model/info` returns each deployment's `model_info` merged with what LiteLLM looks up for its model. `GET /model_group/info` returns the per-group view with `supported_reasoning_efforts`. In the SDK, `litellm.get_model_info(model="gpt-6.2-sol")` returns the lookup for one model.

The lookup returns a fixed set of fields, so some fields on this page, such as `supported_regions`, `supports_sampling_params`, `supports_logprobs` and `deprecation_date`, do not appear in it. A flag the entry leaves out shows as `null` there and makes the `litellm.supports_*()` helpers return `False`, unless a fallback rule or a provider default fills it, as [How to read a boolean flag](#how-to-read-a-boolean-flag) describes.
