# Native /v1/messages Passthrough for OpenAI-Compatible Providers

This page covers the `/v1/messages` half of the `model_info.supported_endpoints` opt-in. The same field also opts a deployment into native `/v1/responses`, see [Native /v1/responses passthrough](../response_api_native_passthrough.md). The two opt-ins are independent: list both when the server serves both

When a deployment's provider has no native Anthropic Messages support, LiteLLM translates each `/v1/messages` request into the provider's own API: `openai/` deployments go through the OpenAI Responses API (see [the parameter mapping](./messages_to_responses_mapping.md)) and everything else goes through `/v1/chat/completions`. That translation only keeps what the target API can express: `cache_control` blocks are dropped, `thinking` is mapped to the provider's own reasoning parameter, and other Anthropic-only request details are approximated or lost

Many OpenAI-compatible servers (self-hosted vLLM, inference hubs, model vendors with an Anthropic-compatible endpoint) also expose the Anthropic Messages API natively. For those, you can opt a deployment into forwarding the Anthropic payload untranslated. <SinceVersion v="1.92.0" />

## Opt in with `supported_endpoints`

Add `/v1/messages` to `model_info.supported_endpoints` on the deployment:

```yaml
model_list:
  - model_name: my-open-model
    litellm_params:
      model: openai/some-open-model
      api_base: https://inference.example.com/v1
      api_key: os.environ/EXAMPLE_API_KEY
    model_info:
      supported_endpoints: ["/v1/chat/completions", "/v1/messages"]
```

With the opt-in, a request to the proxy's `/v1/messages` is POSTed to `{api_base}/v1/messages` with the Anthropic body unchanged, apart from `cache_control` (see below). A trailing `/v1` on `api_base` is stripped first, so `https://inference.example.com/v1` and `https://inference.example.com` both resolve to `https://inference.example.com/v1/messages`. LiteLLM sends `Authorization: Bearer <api_key>` unless the request already carries an `Authorization` or `x-api-key` header, defaults `anthropic-version` to `2023-06-01`, and forwards `anthropic-beta` headers, both the ones the caller sent and the ones LiteLLM adds for features like context management. Streaming and response parsing work the same way they do for a native Anthropic deployment

Without the opt-in the deployment behaves as before and the request is translated. `/v1/chat/completions` calls to the same deployment are not affected either way

## `cache_control` is reduced to its portable core

Strict implementations of the Messages API reject Anthropic-only `cache_control` extensions such as `ttl` with `cache_control.ttl: 1h is not supported`, and clients like Claude Code send `{"type": "ephemeral", "ttl": "1h"}` on every prompt block whenever 1h prompt caching is on. So by default every `cache_control` in the forwarded body is reduced to `{"type": "ephemeral"}`, at the request level and in system blocks, tools, message content blocks, and `tool_result` content. Application data such as `tool_use.input` and tool `input_schema` is never touched

When the upstream honors `ttl`, keep it with `cache_control_ttl: true` in `model_info`:

```yaml
model_list:
  - model_name: my-open-model
    litellm_params:
      model: openai/some-open-model
      api_base: https://inference.example.com/v1
      api_key: os.environ/EXAMPLE_API_KEY
    model_info:
      supported_endpoints: ["/v1/chat/completions", "/v1/messages"]
      cache_control_ttl: true
```

Deployments of providers with built-in Anthropic Messages support (`anthropic/`, `bedrock/`, `vertex_ai/`, and others) keep forwarding `cache_control` as sent

Test it with an Anthropic-only feature in the request:

```bash
curl http://0.0.0.0:4000/v1/messages \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "content-type: application/json" \
  -H "anthropic-version: 2023-06-01" \
  -d '{
    "model": "my-open-model",
    "max_tokens": 64,
    "system": [{"type": "text", "text": "You are concise", "cache_control": {"type": "ephemeral"}}],
    "messages": [{"role": "user", "content": "Say hi in three words"}]
  }'
```

The response comes back in the provider's native Anthropic shape, including its own `usage` fields such as `cache_creation_input_tokens` and `cache_read_input_tokens`

The opt-in only matters for providers LiteLLM would otherwise translate, such as `openai/` and `custom_openai/` deployments. Providers with built-in Anthropic Messages support (`anthropic/`, `bedrock/`, `vertex_ai/`, and others) already forward natively and ignore it

| Deployment `model` | `/v1/messages` with the opt-in | `/v1/messages` without it |
|---|---|---|
| `openai/<model>` | Native passthrough | Translated via the Responses API |
| `custom_openai/<model>` and other OpenAI-compatible providers without built-in Anthropic Messages support | Native passthrough | Translated via `/v1/chat/completions` |

## Thinking and effort

Clients like Claude Code send `thinking` and `output_config.effort` on every request. By default LiteLLM checks the deployment's model against its own list of Anthropic models that accept those fields, and an open model behind the passthrough is not on that list, so both are dropped before the request is forwarded. Declare what the upstream model supports in `model_info` to keep them

`supports_adaptive_thinking: true` forwards `thinking: {"type": "adaptive"}`, `output_config.effort` and `temperature` exactly as the client sent them. This is the flag that gets the client's effort level to the upstream. vLLM, for example, decides how much to think from `output_config.effort` (vLLM 0.23 or newer, and 0.31 or newer for a typed `thinking: {"type": "adaptive"}`)

```yaml
model_list:
  - model_name: my-reasoning-model
    litellm_params:
      model: hosted_vllm/some-reasoning-model
      api_base: https://vllm.example.com/v1
      api_key: os.environ/EXAMPLE_API_KEY
    model_info:
      supported_endpoints: ["/v1/chat/completions", "/v1/messages"]
      supports_adaptive_thinking: true
```

`supports_reasoning: true` on its own is for an upstream that only understands the older `thinking: {"type": "enabled", "budget_tokens": N}` form. LiteLLM turns an adaptive request into that form, with a budget picked from the effort level, and drops `output_config.effort`. The upstream then gets a token budget but not the effort level itself, and a `temperature` other than 1 is dropped, since Anthropic rejects one under legacy thinking. `supports_adaptive_thinking: true` keeps the temperature

A request that sends `thinking: {"type": "enabled", "budget_tokens": N}` with no effort level is forwarded as sent whichever flag the deployment declares. The flags apply only to the deployment that declares them, so two deployments of the same model in one config can behave differently

## Native `/v1/responses` passthrough

The `/v1/responses` opt-in has its own page: [Native /v1/responses passthrough for OpenAI-compatible providers](../response_api_native_passthrough.md)
