import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Token Counting

## Overview

LiteLLM provides exact token counting by calling provider-specific token counting APIs. This gives you accurate token counts before sending requests, helping with cost estimation and context window management.

| Feature | Details |
|---------|---------|
| SDK Method | `litellm.acount_tokens()` |
| Proxy Endpoints | `/v1/messages/count_tokens` (Anthropic format), `/v1/responses/input_tokens` (OpenAI format) |
| Local count | The SDK and the providers that have no count API use a local count. On the proxy, a failed provider count returns an error. Refer to [Proxy errors](#proxy-errors-instead-of-local-estimates) |

## Supported Providers

| Provider | Token Counting API | Format |
|----------|-------------------|--------|
| OpenAI | [Responses API `/input_tokens`](https://platform.openai.com/docs/api-reference/responses/input-tokens) | OpenAI Responses |
| Anthropic | [Messages `/count_tokens`](https://docs.anthropic.com/en/docs/build-with-claude/token-counting) | Anthropic Messages |
| Mistral | [Responses API `/v1/responses/input_tokens`](https://docs.mistral.ai/api/endpoint/responses#operation-count_input_tokens_v1_responses_input_tokens_post) | OpenAI Responses |
| Vertex AI (Claude) | Vertex AI Partner Models Token Counter | Anthropic Messages |
| Bedrock (Claude) | AWS Bedrock CountTokens API, then bedrock-mantle for a Claude model it rejects (see [Bedrock Claude models](#bedrock-claude-models)) | Anthropic Messages |
| Gemini | Google AI Studio countTokens API | Anthropic Messages |
| Vertex AI (Gemini) | Vertex AI countTokens API | Anthropic Messages |
| Azure AI (Claude) | Azure AI Anthropic Messages `/count_tokens` | Anthropic Messages |
| Providers with no count API (Groq, Together AI, Fireworks AI, OpenRouter, self-hosted vLLM, and other providers) | Local tiktoken count, or the Hugging Face tokenizer of the model if you set one | N/A |

## SDK Usage

### Basic Usage

```python
import asyncio
import litellm

async def main():
    # OpenAI
    result = await litellm.acount_tokens(
        model="openai/{{openai_large}}",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "openai_api"

    # Anthropic
    result = await litellm.acount_tokens(
        model="anthropic/{{anthropic}}",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "anthropic_api"

    # Mistral
    result = await litellm.acount_tokens(
        model="mistral/mistral-large-4",
        messages=[{"role": "user", "content": "Hello, how are you?"}],
    )
    print(f"Token count: {result.total_tokens}")
    print(f"Tokenizer: {result.tokenizer_type}")  # "mistral_api"

asyncio.run(main())
```

### With Tools and System Message

```python
import asyncio
import litellm

async def main():
    result = await litellm.acount_tokens(
        model="openai/{{openai_large}}",
        messages=[{"role": "user", "content": "What's the weather in Paris?"}],
        tools=[{
            "type": "function",
            "function": {
                "name": "get_weather",
                "description": "Get weather for a city",
                "parameters": {
                    "type": "object",
                    "properties": {"city": {"type": "string"}},
                },
            },
        }],
        system="You are a helpful weather assistant.",
    )
    print(f"Token count (with tools): {result.total_tokens}")

asyncio.run(main())
```

### Response Format

`litellm.acount_tokens()` returns a `TokenCountResponse`:

```python
TokenCountResponse(
    total_tokens=15,           # Token count
    request_model="openai/{{openai_large}}",  # Model requested
    model_used="{{openai_large}}",      # Model used for counting
    tokenizer_type="openai_api",    # "openai_api", "anthropic_api", "mistral_api", "bedrock_api", "bedrock_mantle_api", "local_tokenizer"
    original_response={"input_tokens": 15},  # Raw API response
    error=False,               # True if counting failed
    error_message=None,        # Error details if failed
)
```

### SDK Fallback Behavior

In the SDK, `acount_tokens()` uses a local tiktoken count if the provider has no count API or if the API key is missing. The proxy count routes do not do this. They return an error. Refer to [Proxy errors instead of local estimates](#proxy-errors-instead-of-local-estimates).

```python
# Unsupported provider → automatic fallback
result = await litellm.acount_tokens(
    model="together_ai/meta-llama/Llama-3-8b-chat-hf",
    messages=[{"role": "user", "content": "Hello"}],
)
print(result.tokenizer_type)  # "local_tokenizer"
```

On the proxy, local counting runs in a worker thread, so a large payload does not hold up other requests. Each worker process counts at most `TOKEN_COUNTER_MAX_CONCURRENT_COUNTS` payloads at a time (default 4) and queues the rest, which bounds the memory a burst of large counts can take. Strings longer than `TOKEN_COUNTER_MAX_EXACT_CHARS` characters (default 4,000,000, roughly a million tokens) are estimated by tokenizing 16 evenly spaced samples that together total that many characters and scaling the result by the string's length, which keeps the cost of the largest payloads bounded.

### Bedrock Claude models

The bedrock-runtime CountTokens API rejects some Claude models with a 400 (Claude Opus 4.8, 5 and 5.5 when this was written). For a Claude model it rejects, LiteLLM sends the same body to bedrock-mantle (`https://bedrock-mantle.<region>.api.aws/anthropic/v1/messages/count_tokens`), signed with the deployment's AWS credentials, and reports `tokenizer_type: "bedrock_mantle_api"`. A model bedrock-runtime counts never reaches Mantle and keeps `tokenizer_type: "bedrock_api"`

The credentials need the IAM action `bedrock-mantle:CountTokens` next to `bedrock:CountTokens`. Without it, Mantle returns a 403. The SDK then uses the local tokenizer. The proxy count routes return the 403. A Bedrock API key (`AWS_BEARER_TOKEN_BEDROCK`) is sent to Mantle as the bearer token, so the same policy applies to it

Set `BEDROCK_MANTLE_API_BASE` to send the Mantle call to another host, for example a VPC endpoint. The deployment's `api_base` and `aws_bedrock_runtime_endpoint` apply to bedrock-runtime only. For a non-Claude model such as Amazon Nova, or a Claude model that Mantle does not serve in the region, the SDK uses a local count. The proxy returns the 400 or 404 from AWS. If the deployment sets [`token_count_framing` or another framing key](#local-estimates-for-models-without-a-count-api), the proxy returns a local estimate. If the region has no Mantle host, the proxy returns a 500

## Proxy Usage

### OpenAI Format: `/v1/responses/input_tokens`

<Tabs>
<TabItem value="curl" label="curl">

```bash
curl -X POST "http://localhost:4000/v1/responses/input_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "input": "Hello, how are you?"
  }'
```

</TabItem>
<TabItem value="python" label="Python (httpx)">

```python
import httpx

response = httpx.post(
    "http://localhost:4000/v1/responses/input_tokens",
    headers={
        "Content-Type": "application/json",
        "Authorization": "Bearer sk-<your-litellm-api-key>"
    },
    json={
        "model": "{{openai_large}}",
        "input": "Hello, how are you?"
    }
)

print(response.json())
# {"object": "response.input_tokens", "input_tokens": 13}
```

</TabItem>
</Tabs>

**Response:**
```json
{"object": "response.input_tokens", "input_tokens": 13}
```

### Anthropic Format: `/v1/messages/count_tokens`

See [Anthropic Token Counting](./anthropic_count_tokens.md) for full documentation.

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{anthropic}}",
    "messages": [
      {"role": "user", "content": "Hello, how are you?"}
    ]
  }'
```

### Proxy errors instead of local estimates

From v1.108.0, the proxy count routes do not return a local tiktoken estimate when they cannot use the count from the provider. Before v1.108.0, the routes returned a 200 with this estimate. For some models, the estimate was very different from the correct count. The proxy count routes are:

- `/v1/messages/count_tokens`
- `/v1/responses/input_tokens`
- Google `:countTokens`
- `/utils/token_counter?call_endpoint=true`

Each error uses the error format of the API that you used: Anthropic, OpenAI, or Google.

| Condition | Response |
|-----------|----------|
| The count API of the provider fails, for example because of a bad key, an outage, or a 429 | The status and the message from the provider |
| An OpenAI, Anthropic, or Azure AI deployment has no API key | A 401 that names the missing key |
| A Bedrock deployment has no AWS credentials | A 500 with the credential error |
| A Gemini deployment has no API key | The error that Google returns |
| A Vertex AI partner model, such as GLM, has no count API | A 400 that names the model |
| A non-Claude Bedrock model, such as Amazon Nova, has no count API | The 400 or 404 from AWS |
| `litellm.disable_token_counter` is set, and the provider has no count API | A 503 |

If the deployment sets `token_count_framing` or another framing key, the proxy returns a local estimate in place of a 400 or a 404 from the provider. Refer to [Local estimates for models without a count API](#local-estimates-for-models-without-a-count-api). A Vertex AI partner model with `custom_tokenizer` in `model_info` continues to use a local count and does not return the 400.

This change does not apply to providers with no count API, such as Groq. They continue to use a local count. The SDK function `litellm.acount_tokens()` also continues to use a local count.

### Local estimates for models without a count API

To get a local estimate for a model that the provider cannot count, set `token_count_framing` in the `model_info` of the deployment. The value is a number of tokens. The proxy adds this number to the local estimate for the chat template tokens that the local tokenizer does not see. The proxy also adds it to each local estimate for providers that have no count API. For a request that a narrower framing key covers, the proxy adds the value of that key in its place.

A framing key changes only a 400 or a 404 from the provider into a local estimate. The framing keys are `token_count_framing` and the three keys in [Framing for tool requests and the Responses API](#framing-for-tool-requests-and-the-responses-api). The [thinking keys](#framing-for-thinking) are not framing keys for this purpose. Any one of the framing keys turns on the local estimate for every request to the deployment, also for a request that the key does not apply to. On v1.107.0 to v1.109.x, only `token_count_framing` turns it on. For example, from v1.110.0, with only `token_count_tool_framing` set, a chat request with no function tool gets a local estimate with the `token_count_framing` value of the cost map entry, or with no framing when the entry has none. So set `token_count_framing` too. For a 401, 403, 429, or 5xx error, the proxy returns the error. Set the framing keys on each deployment of the model group. A deployment without them continues to return the 400.

As an alternative, set `token_count_model` to count with a different model that the provider can count. Use the keys `model` and `region`. The key `region` is optional. If you set `token_count_model`, a 400 or a 404 from the provider gets a count with that model in place of a local estimate. If the count with `token_count_model` fails, the proxy returns the error. Each local estimate still adds the framing keys, for example for a provider with no count API, or a `/utils/token_counter` request without `call_endpoint=true`.

```yaml
model_list:
  - model_name: glm
    litellm_params:
      model: vertex_ai/zai-org/glm-5-maas
    model_info:
      token_count_framing: 8  # tokens added to the local estimate

  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-5-5
    model_info:
      token_count_model:
        model: us.anthropic.claude-opus-5-5
        region: us-west-2  # replaces the built-in us-east-1 value
```

The built-in cost map sets these values for some models. Examples are Kimi K3 on Bedrock and Databricks, and Claude Sonnet 5.5 and Haiku 5.5 on Bedrock. These models can give a count without `model_info`. A value in `model_info` replaces the built-in value.

The `/v1/messages/count_tokens`, `/v1/responses/input_tokens`, and `:countTokens` responses show the source of the count in `litellm_count_source`. On `/utils/token_counter`, the field is `count_source`. The values are:

- `provider`: the count API of the provider for the deployment
- `token_count_model`: the count API for the model in `token_count_model`. The field `litellm_count_model` gives the name of this model.
- `local_estimate`: a local count

### Framing for tool requests and the Responses API

Some hosts add a different hidden prompt when a request has tools, or when it goes to their own Responses API. `token_count_tool_framing`, `token_count_responses_framing`, and `token_count_responses_tool_framing` in `model_info` set the framing for these requests. <SinceVersion v="1.110.0" />

| Key | Applies to |
|-----|------------|
| `token_count_framing` | Every request that a narrower key does not cover |
| `token_count_tool_framing` | A request with a function tool |
| `token_count_responses_framing` | A native Responses request |
| `token_count_responses_tool_framing` | A native Responses request with a function tool |
| `token_count_non_thinking_framing` | A request with thinking off, in place of `token_count_framing` |
| `token_count_thinking_framing` | A request with thinking on, in place of `token_count_framing` |
| `token_count_thinking_on_by_default` | A request that does not turn thinking on or off |
| `token_count_thinking_switches` | The request fields that turn thinking on or off |
| `token_count_responses_thinking_switches` | The request fields that turn thinking on or off in a native Responses request |

The last five keys are the thinking keys. Refer to [Framing for thinking](#framing-for-thinking). <SinceVersion v="1.115.0" />

The proxy adds one framing value from these keys to each local estimate, and the thinking keys can add more when the model thinks. A count from the count API of the provider gets no framing, and neither does a `/utils/token_counter` request with only a `prompt`. A narrower key replaces `token_count_framing` and is not added to it. For example, with `token_count_framing: 149` and `token_count_tool_framing: 302`, a request with one function tool adds 302 tokens, not 451.

A function tool is a tool with a name, other than the Anthropic `web_search` tool. This includes OpenAI function tools, Anthropic custom tools, and Anthropic built-in tools such as `web_fetch` and `code_execution`. A request whose only tools are the Anthropic `web_search` tool or tools with no name, such as the Responses `web_search` and `file_search` tools, uses the keys for a request with no function tool.

A native Responses request is a `/v1/responses/input_tokens` request to a deployment for which the proxy calls the provider's own Responses API. When the proxy bridges the deployment to chat completions, the host adds its chat prompt, so the count uses the chat keys. For example, an Azure AI deployment uses the bridge when its `api_base` is not on `.services.ai.azure.com` or `.openai.azure.com`, or when the deployment or the request sets `use_chat_completions_api: true`. If `default_litellm_params` in `router_settings` sets `api_base` or `use_chat_completions_api`, the proxy uses that value in place of the value of the deployment. `/v1/messages/count_tokens` and `/utils/token_counter` always use the chat keys.

When a key is not set, the proxy uses the next key in the list for the request. A chat request is every count request that is not a native Responses request:

| Request | Keys, in order |
|---------|----------------|
| Chat, no function tool | `token_count_framing` |
| Chat, function tool | `token_count_tool_framing`, `token_count_framing` |
| Native Responses, no function tool | `token_count_responses_framing`, `token_count_framing` |
| Native Responses, function tool | `token_count_responses_tool_framing`, `token_count_responses_framing`, `token_count_tool_framing`, `token_count_framing` |

If `model_info` sets one or more keys from the list for a request, the proxy uses only the `model_info` keys for that request. If not, it uses the built-in values from the cost map. So `token_count_framing` alone in `model_info` applies to every request and replaces all the built-in values. `token_count_tool_framing` alone applies to tool requests on both APIs, and requests with no function tool keep the built-in values, except on a cost map entry with thinking keys, where they get no framing, as [Framing for thinking](#framing-for-thinking) explains. Each value is a whole number of tokens, zero or more. The proxy ignores any other value.

The local estimate renders tools the way the chat template of the model does, for example for Grok 4.1, Grok 4.3, and DeepSeek V4.1. The proxy finds the model from `base_model` when the deployment sets it in `model_info` or `litellm_params`, and from `litellm_params.model` if not. The built-in framing values come from the cost map entry with the same name, so write `base_model` with its provider prefix, such as `azure_ai/grok-4-1-fast-reasoning`. With `base_model: grok-4-1-fast-reasoning`, the proxy still renders the tools the way Grok 4.1 does, but it finds no cost map entry and adds no framing. So a deployment with a custom name needs `base_model` with the prefix to get the built-in framing values:

```yaml
model_list:
  - model_name: prod-grok
    litellm_params:
      model: azure_ai/prod-grok
      api_base: https://my-resource.services.ai.azure.com
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/grok-4-1-fast-reasoning
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "prod-grok",
    "messages": [{"role": "user", "content": "What is the weather in Paris?"}],
    "tools": [{
      "name": "get_weather",
      "description": "Get the current weather for a city",
      "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]}
    }]
  }'
# {"input_tokens": 352, "litellm_count_source": "local_estimate"}
```

Without `base_model`, the same request counts 54 tokens, because the proxy uses the generic tool rendering and no framing. An xAI deployment that still uses a deprecated `grok-4-1` name has no cost map entry, because xAI serves Grok 4.3 for these names. To count it like Grok 4.3, set `base_model: xai/grok-4.3`. `base_model` also changes the other values that the proxy reads from the cost map for the deployment, such as the prices that spend tracking uses. Refer to [Custom pricing](./proxy/custom_pricing.md).

The cost map has measured framing values for these entries and for others:

| Cost map entry | Keys set |
|----------------|----------|
| `azure_ai/grok-4-1-fast-reasoning` | All four keys |
| `xai/grok-4.3` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-flash` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-pro` | `token_count_framing`, `token_count_tool_framing` |
| `fireworks_ai/deepseek-v4p1-flash` | `token_count_framing` |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash` | `token_count_framing` |

The proxy loads the cost map from GitHub when it starts and on `/reload/model_cost_map`, so these values also reach older proxies. v1.107.0 to v1.109.x and the patch releases from v1.104.4, v1.105.2, and v1.106.1 add the `token_count_framing` value of the entry to every local estimate, tool requests included, and do not read the three newer keys. To use a different value there, set `token_count_framing` in `model_info`, which replaces the built-in value. Older releases do not read any framing key. [`LITELLM_LOCAL_MODEL_COST_MAP=True`](./proxy/config_settings.md) keeps the cost map of the installed version, but it also keeps the model prices of that version.

#### Framing for thinking

Some hosts add a different hidden prompt when the model thinks. Five more `model_info` keys set the framing for these hosts. <SinceVersion v="1.115.0" />

| Key | Meaning | Default |
|-----|---------|---------|
| `token_count_non_thinking_framing` | Tokens added with thinking off | 0 |
| `token_count_thinking_framing` | Tokens added with thinking on | The non-thinking value |
| `token_count_thinking_on_by_default` | The model thinks when the request does not say | `false` |
| `token_count_thinking_switches` | The fields that the host reads to turn thinking on or off, as LiteLLM sends them | All six fields |
| `token_count_responses_thinking_switches` | The fields that the host reads to turn thinking on or off in a native Responses request | `reasoning.effort` |

The proxy decides from the request whether the model thinks. A request turns thinking on or off with the reasoning keys that it sends, such as `reasoning_effort`, `thinking`, `reasoning`, `chat_template_kwargs`, and the same keys in `extra_body`. On `/v1/messages/count_tokens`, `output_config` counts too. A native Responses request uses only the fields in `token_count_responses_thinking_switches`. When the request does not set a key, the proxy uses the value in `litellm_params` of the deployment. The proxy maps these values the same way as LiteLLM does before it calls the provider with `drop_params` on, so a value that LiteLLM drops does not count. This holds even when the deployment does not set `drop_params`, where the call itself fails with a 400 for that value. A value that the `allowed_openai_params` of the deployment lets through counts. When the deployment lists [`reasoning_effort_levels`](./reasoning_content.md#reasoning-effort-levels) in its `model_info`, the proxy counts the level that LiteLLM sends in place of the requested one. A value that LiteLLM keeps but leaves out of the provider's request format still counts, for example a top-level `reasoning` sent to Gemini. When the request sets the same key at the top level and in `extra_body`, the proxy counts the value that LiteLLM sends to the provider.

A `/v1/messages/count_tokens` request to a host that takes the Anthropic format as is, such as Sail and aiand, counts the `thinking` that LiteLLM sends to the host. So on these hosts `thinking: {"type": "disabled"}` turns thinking off, and `reasoning_effort: "none"` or `chat_template_kwargs` do not, since LiteLLM does not send either of them there.

A Mistral entry with thinking keys gets its count from Mistral's count API, and the proxy sends that API the reasoning effort that LiteLLM sends with the request to the model. So the count includes the hidden prompt that Mistral bills while the model thinks.

Some hosts ignore some of these fields. `token_count_thinking_switches` lists the fields that the host reads, named as LiteLLM sends them after it maps the request for the provider, from `reasoning_effort`, `thinking`, `reasoning.effort`, `reasoning.enabled`, `chat_template_kwargs.thinking`, and `chat_template_kwargs.enable_thinking`. The proxy ignores a field that is not in the list. So `reasoning_effort` in the list of an Anthropic deployment has no effect, since LiteLLM sends Anthropic `thinking` in its place. For example, Fireworks AI ignores the `reasoning` object, so its entries leave out `reasoning.effort` and `reasoning.enabled`, and a request with `reasoning: {"enabled": false}` counts with thinking on, the way Fireworks AI bills it. Two Fireworks AI entries, `fireworks_ai/deepseek-v4p1-flash` and `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash`, have no thinking keys and keep their `token_count_framing`. So they count the hidden prompt even for a request that turns thinking off, which Fireworks AI does not bill. When neither `model_info` nor the cost map entry sets the key, the proxy reads all six fields. A `model_info` value replaces the value from the cost map. The proxy ignores a list with a field name that it does not know, as if the list was not set, so check the spelling of each field.

A host can read other fields in its own Responses API than in chat. `token_count_responses_thinking_switches` lists the fields for a native Responses request in the same way, and the proxy reads only `reasoning.effort` when neither `model_info` nor the cost map entry sets it. For example, ZeroGPU leaves its hidden prompt out for `reasoning: {"enabled": false}` in its Responses API, so its entry lists `reasoning.effort` and `reasoning.enabled`.

Thinking is off when a value turns it off, such as `reasoning_effort: "none"`, `thinking: {"type": "disabled"}`, or `chat_template_kwargs: {"thinking": false}`. Thinking is on when a value sets an effort level or turns it on, such as `reasoning_effort: "high"`, `thinking: {"type": "enabled"}`, or `chat_template_kwargs: {"enable_thinking": true}`. A value that turns thinking off wins over one in another field that turns it on. Inside one `reasoning` object, `enabled` decides before `effort`. When no value decides, the proxy uses `token_count_thinking_on_by_default`. The proxy ignores a value with a shape that it cannot map, for example an `extra_body` that is not an object, as if the request did not send it.

The thinking keys work with the tool and Responses keys. `token_count_non_thinking_framing` takes the place of `token_count_framing` in the key lists above. When thinking is on, the proxy adds the difference between `token_count_thinking_framing` and `token_count_non_thinking_framing` to the framing for the request. The total is never less than 0. For example, with these keys in `model_info`:

```yaml
model_info:
  token_count_non_thinking_framing: 10
  token_count_thinking_framing: 30
  token_count_tool_framing: 300
```

| Request | Thinking | Framing added |
|---------|----------|---------------|
| Chat, no function tool | Off | 10 |
| Chat, no function tool | On | 30 |
| Chat, function tool | Off | 300 |
| Chat, function tool | On | 320 |

If `model_info` sets one or more thinking keys, the proxy takes each thinking key from `model_info`, and from the cost map when `model_info` does not set it. The defaults in the table apply when neither sets the key. For the non-thinking value, the proxy uses the first that is set of `token_count_non_thinking_framing` and `token_count_framing` in `model_info`, then `token_count_non_thinking_framing` from the cost map entry. When the cost map entry has no thinking keys, it uses the entry's `token_count_framing` instead. If neither sets `token_count_non_thinking_framing` or `token_count_thinking_framing`, the proxy adds no thinking framing. For example, `token_count_non_thinking_framing: 10` alone on `together_ai/deepseek-ai/DeepSeek-V4.1-Flash` adds 10 tokens with thinking off and 23 tokens, the value from the cost map, with thinking on.

If `model_info` sets no thinking key but sets one of the other four framing keys, the proxy does not use the thinking keys from the cost map. So the key in `model_info` still replaces the built-in values, as in releases before v1.115.0. For example, `token_count_tool_framing: 50` alone on `baseten/deepseek-ai/DeepSeek-V4.1-Flash` adds 50 tokens to a request with a function tool and no tokens to other requests, whether the model thinks or not. If `model_info` sets no framing key, the proxy uses the keys from the cost map.

The thinking keys do not turn on the local estimate in place of a 400 or a 404 from the provider. Only `token_count_framing` and the tool and Responses keys do. For example, `/v1/messages/count_tokens`, `/v1/responses/input_tokens`, `/v1beta/models/{model}:countTokens`, and `/utils/token_counter?call_endpoint=true` still answer `vertex_ai/deepseek-ai/deepseek-v4.1-flash-maas` with LiteLLM's 400 "LiteLLM does not support counting tokens for Vertex AI model", since Vertex AI has no count API for it. Only `/utils/token_counter` without `call_endpoint` counts its thinking framing. To get a local estimate on those routes, set `token_count_framing` together with `token_count_thinking_framing` in `model_info`, since `token_count_framing` alone replaces the thinking keys from the cost map:

```yaml
model_info:
  token_count_framing: 0
  token_count_thinking_framing: 23
```

A framing value must be a whole number of tokens, zero or more. `token_count_thinking_on_by_default` accepts `true`, `false`, and the numbers and strings that mean the same, such as `1`, `0`, `"yes"`, `"no"`, `"on"`, and `"off"`. The proxy ignores any other value.

The cost map has measured thinking values for DeepSeek V4.1 Flash on several hosts, for example:

| Cost map entry | Thinking framing | On by default |
|----------------|------------------|---------------|
| `baseten/deepseek-ai/DeepSeek-V4.1-Flash` | 24 | Yes |
| `together_ai/deepseek-ai/DeepSeek-V4.1-Flash` | 23 | Yes |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash-1017` | 23 | Yes |
| `vertex_ai/deepseek-ai/deepseek-v4.1-flash-maas` | 23 | No |

LiteLLM does not send `thinking` to the Baseten, Together AI, and Vertex AI entries in this table, or `reasoning_effort` to the Together AI and Vertex AI entries, so these fields do not change the count there. A `/v1/messages/count_tokens` request is different, because LiteLLM turns its `thinking` into `reasoning_effort`, so `thinking: {"type": "disabled"}` turns thinking off on Baseten. `chat_template_kwargs: {"thinking": false}` turns thinking off on all four, except in a native Responses request to Fireworks, which leaves thinking on.

Releases before v1.115.0 do not read the thinking keys. Most entries with thinking keys, including all four in this table, have no other framing key, so these releases add no framing for them and count a request with thinking on too low by the entry's `token_count_thinking_framing`, which is 23 or 24 tokens for the entries in this table. Upgrade to v1.115.0 or later to count the hidden prompt. From v1.115.0, the proxy ignores `token_count_framing` of a cost map entry that sets `token_count_thinking_framing`.

## Proxy Configuration

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

  - model_name: mistral-large-4
    litellm_params:
      model: mistral/mistral-large-4
      api_key: os.environ/MISTRAL_API_KEY
```
