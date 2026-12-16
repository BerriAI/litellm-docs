import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Token Counting

## Overview

LiteLLM provides exact token counting by calling the provider-specific token counting APIs. This gives you an accurate token count prior to sending the request which is useful for cost estimation and context window management.

| Feature | Details |
|---------|---------|
| SDK Method | `litellm.acount_tokens()` |
| Proxy Endpoints | `/v1/messages/count_tokens` (Anthropic format), `/v1/responses/input_tokens` (OpenAI format) |
| Local count: | The SDK and the providers that have no count API use a local count. On the proxy a failed provider count returns an error. See [Proxy errors](#proxy-errors-instead-of-local-estimates) |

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
| Providers with no count API (Groq, Together AI, Fireworks AI, OpenRouter, self-hosted vLLM and other providers) | Local tiktoken count, or the Hugging Face tokenizer of the model if you set one | N/A |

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

In the SDK `acount_tokens()` will use a local tiktoken count if the provider has no count API or if the API key is missing. The proxy count routes don't do this. They simply return an error. See [Proxy errors instead of local estimates](#proxy-errors-instead-of-local-estimates).

```python
# Unsupported provider → automatic fallback
result = await litellm.acount_tokens(
    model="together_ai/meta-llama/Llama-3-8b-chat-hf",
    messages=[{"role": "user", "content": "Hello"}],
)
print(result.tokenizer_type)  # "local_tokenizer"
```

On the proxy the local counting happens in a worker thread so a large payload doesn't block other requests. Each worker process will count at most `TOKEN_COUNTER_MAX_CONCURRENT_COUNTS` payloads (default 4) at a time and queue the remainder which caps the amount of memory a burst of large counts can take. Strings longer than `TOKEN_COUNTER_MAX_EXACT_CHARS` characters (default 4,000,000, so roughly a million tokens) are estimated by tokenizing 16 evenly spaced samples which together total that many characters and then scaling the result by the length of the string. This keeps the cost of the largest payloads bounded.

### Bedrock Claude models

The bedrock-runtime CountTokens API will reject some Claude models with a 400 (Claude Opus 4.8, 5 and 5.5 at the time of writing). For a Claude model that it rejects, LiteLLM will send the same body to bedrock-mantle (`https://bedrock-mantle.<region>.api.aws/anthropic/v1/messages/count_tokens`) signed with the deployment's AWS credentials and report `tokenizer_type: "bedrock_mantle_api"`. A model that the bedrock-runtime CountTokens API counts never gets to Mantle and is simply going to stay at `tokenizer_type: "bedrock_api"`.

The credentials require the IAM action `bedrock-mantle:CountTokens` next to `bedrock:CountTokens`. Without that you get a 403 from Mantle. The SDK then falls back to the local tokenizer. The proxy count routes return the 403. A Bedrock API key (`AWS_BEARER_TOKEN_BEDROCK`) is sent to Mantle as the bearer token so the same policy applies to it.

Set `BEDROCK_MANTLE_API_BASE` to send the Mantle call to another host (e.g. a VPC endpoint). `api_base` and `aws_bedrock_runtime_endpoint` are only relevant for bedrock-runtime. For a non-Claude model such as Amazon Nova or a Claude model that Mantle doesn't serve in the region the SDK will use a local count. The proxy will return the 400 or 404 from AWS. If the deployment has [`token_count_framing` or another framing key](#local-estimates-for-models-without-a-count-api) set the proxy will return a local estimate. If the region has no Mantle host the proxy will return a 500.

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

From v1.108.0 the proxy count routes don't return a local tiktoken estimate when they can't get the count from the provider. Prior to v1.108.0 they would return a 200 with that local tiktoken estimate. For some models that estimate was quite different to the actual count. The proxy count routes are:

- `/v1/messages/count_tokens`
- `/v1/responses/input_tokens`
- Google `:countTokens`
- `/utils/token_counter?call_endpoint=true`

Each error will be in the error format of the API that you're using: Anthropic, OpenAI or Google.

| Condition | Response |
|-----------|----------|
| The provider's count API fails (for example due to a bad key, an outage or a 429). | The status and the message from the provider. |
| An OpenAI, Anthropic or Azure AI deployment has no API key | A 401 that names the missing key |
| A Bedrock deployment has no AWS credentials | A 500 with the credential error |
| A Gemini deployment has no API key | The error that Google returns |
| A Vertex AI partner model (e.g. GLM) has no count API | A 400 that names the model |
| A non-Claude Bedrock model (e.g. Amazon Nova) has no count API | The 400 or 404 from AWS |
| `litellm.disable_token_counter` is set, and the provider has no count API | A 503 |

If the deployment has `token_count_framing` or some other framing key then the proxy returns a local estimate rather than a 400 or 404 from the provider. See [Local estimates for models without a count API](#local-estimates-for-models-without-a-count-api). A Vertex AI partner model with `custom_tokenizer` in `model_info` will still use a local count and will not return the 400.

This change doesn't apply to providers that have no count API (e.g. Groq) who will continue to use a local count. The SDK function `litellm.acount_tokens()` also continues to use a local count.

### Local estimates for models without a count API

To get a local estimate for a model that the provider can't count, set `token_count_framing` in the `model_info` of the deployment. That's a number of tokens. The proxy then adds that number to the local estimate for the chat template tokens that the local tokenizer doesn't see. It also adds that number to the local estimate for any provider that has no count API. If the request is covered by a narrower framing key then the proxy uses the value of that key instead.

A framing key will only change a 400 or a 404 from the provider into a local estimate. The framing keys are `token_count_framing` and the three keys in [Framing for tool requests and the Responses API](#framing-for-tool-requests-and-the-responses-api). The [thinking keys](#framing-for-thinking) are not framing keys in this context. Any one of the framing keys will turn on the local estimate for every request to the deployment (including a request that the key doesn't apply to). On v1.107.0 to v1.109.x only `token_count_framing` would do this. From v1.110.0 onwards, with only `token_count_tool_framing` set, a chat request with no function tool would get a local estimate with the `token_count_framing` value of the cost map entry (or no framing if the entry has none). So set `token_count_framing` as well. For a 401, 403, 429 or 5xx error the proxy will return the error. You need to set the framing keys on each deployment of the model group. A deployment without them will continue to return the 400.

Alternative: set `token_count_model` to count with a different model that the provider can count. Use `model` and `region`. `region` is optional. If you set `token_count_model` then a 400 or 404 from the provider will get a count with that model rather than a local estimate. If the count with `token_count_model` fails the proxy will return the error. Each local estimate still adds the framing keys (e.g. for a provider with no count API or a `/utils/token_counter` request without `call_endpoint=true`).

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

The built-in cost map will set these values for some of the models. Examples would be Kimi K3 on Bedrock and Databricks and Claude Sonnet 5.5 and Haiku 5.5 on Bedrock. Those models can provide a count without `model_info`. A value in `model_info` will take the place of the built-in value.

The `/v1/messages/count_tokens`, `/v1/responses/input_tokens` and `:countTokens` responses give the source of the count in `litellm_count_source`. On `/utils/token_counter` the field is `count_source`. The values are:

- `provider`: the count API of the provider for the deployment
- `token_count_model`: the count API for the model in `token_count_model`. The field `litellm_count_model` contains the name of this model.
- `local_estimate`: a local count

### Framing for tool requests and the Responses API

Some hosts will add a different hidden prompt when a request has tools or when it's going to their own Responses API. `token_count_tool_framing`, `token_count_responses_framing` and `token_count_responses_tool_framing` in `model_info` set the framing for those requests. <SinceVersion v="1.110.0" />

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

The last five keys are the thinking keys. Refer to [Framing for thinking](#framing-for-thinking). <SinceVersion v="1.116.0" />

The proxy adds one framing value from these keys to each local estimate and the thinking keys can add more when the model thinks. A count from the count API of the provider gets no framing and neither does a `/utils/token_counter` request with just a `prompt`. A narrower key replaces `token_count_framing` and is not added to it. For instance, with `token_count_framing: 149` and `token_count_tool_framing: 302`, a request with one function tool adds 302 tokens rather than 451.

A function tool is one which has a name, other than the Anthropic `web_search` tool. That would include OpenAI function tools, Anthropic custom tools and the Anthropic built-in tools such as `web_fetch` and `code_execution`. A request whose only tools are the Anthropic `web_search` tool or tools with no name at all (e.g. the Responses `web_search` and `file_search` tools) uses the keys for a request with no function tool.

A native Responses request is a `/v1/responses/input_tokens` request to a deployment for which the proxy will call the provider's own Responses API. When the proxy is bridging the deployment to chat completions the host will add its chat prompt so the count will be using the chat keys. For instance an Azure AI deployment will use the bridge if its `api_base` is not on `.services.ai.azure.com` or `.openai.azure.com` or if the deployment or the request has `use_chat_completions_api: true`. If `default_litellm_params` in `router_settings` has `api_base` or `use_chat_completions_api` then the proxy will use that value in lieu of the value of the deployment. `/v1/messages/count_tokens` and `/utils/token_counter` will always use the chat keys.

When a key isn't set the proxy will use the next key in the list for the request. A chat request is every count request that is not a native Responses request:

| Request | Keys, in order |
|---------|----------------|
| Chat, no function tool | `token_count_framing` |
| Chat, function tool | `token_count_tool_framing`, `token_count_framing` |
| Native Responses, no function tool | `token_count_responses_framing`, `token_count_framing` |
| Native Responses, function tool | `token_count_responses_tool_framing`, `token_count_responses_framing`, `token_count_tool_framing`, `token_count_framing` |

If `model_info` sets one or more of the keys from the list for a request then the proxy will use only the `model_info` keys for that request. If it doesn't then it will use the built-in values from the cost map. So `token_count_framing` alone in `model_info` applies to every request and replaces all the built-in values. `token_count_tool_framing` alone applies to tool requests on both APIs and requests with no function tool will have the built-in values (apart from on a cost map entry with thinking keys where they will have no framing as [Framing for thinking](#framing-for-thinking) explains). Each value is a whole number of tokens (zero or more). The proxy will ignore any other value.

The local estimate has tools rendered the way the chat template of the model does (e.g. Grok 4.1, Grok 4.3, DeepSeek V4.1). The proxy will find the model from `base_model` if the deployment sets it in `model_info` or `litellm_params`, and from `litellm_params.model` if not. The built-in framing values come from the cost map entry of the same name so you'd write `base_model` with its provider prefix (e.g. `azure_ai/grok-4-1-fast-reasoning`). With `base_model: grok-4-1-fast-reasoning` the proxy still renders the tools the way Grok 4.1 does but finds no cost map entry and therefore adds no framing. A deployment with a custom name therefore requires `base_model` with the prefix to get the built-in framing values:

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

No `base_model` and the same request comes in at 54 tokens as the proxy is using the generic tool render and no framing. An xAI deployment that is still using the old `grok-4-1` name has no cost map entry as xAI serves Grok 4.3 for those names. To count it as Grok 4.3 you'd need to set `base_model: xai/grok-4.3`. `base_model` also changes the other values that the proxy reads from the cost map for the deployment (the prices that spend tracking uses etc.). See [Custom pricing](./proxy/custom_pricing.md).

The cost map has measured framing values for these entries and for others:

| Cost map entry | Keys set |
|----------------|----------|
| `azure_ai/grok-4-1-fast-reasoning` | All four keys |
| `xai/grok-4.3` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-flash` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-pro` | `token_count_framing`, `token_count_tool_framing` |
| `fireworks_ai/deepseek-v4p1-flash` | `token_count_framing` |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash` | `token_count_framing` |

The proxy loads the cost map from GitHub at startup and on `/reload/model_cost_map` so those values make it to the older proxies too. The v1.107.0 to v1.109.x and the patch releases from v1.104.4, v1.105.2 and v1.106.1 all add the `token_count_framing` value of the entry to every local estimate (including tool requests) and don't read the three new keys. To use a different value in that case you'd set `token_count_framing` in `model_info` which would then replace the in-built value. Older releases don't read any of the framing keys. [`LITELLM_LOCAL_MODEL_COST_MAP=True`](./proxy/config_settings.md) holds the cost map of the installed version but also holds the model prices of that version.

#### Framing for thinking

Some hosts will add in a different hidden prompt when the model thinks. Five more `model_info` keys set the framing for these hosts. <SinceVersion v="1.116.0" />

| Key | Meaning | Default |
|-----|---------|---------|
| `token_count_non_thinking_framing` | Tokens added with thinking off | 0 |
| `token_count_thinking_framing` | Tokens added with thinking on | The non-thinking value |
| `token_count_thinking_on_by_default` | The model thinks when the request does not say | `false` |
| `token_count_thinking_switches` | The fields that the host reads to turn thinking on and off as LiteLLM sends them | All six fields |
| `token_count_responses_thinking_switches` | The fields that the host reads to turn thinking on and off in a native Responses request | `reasoning.effort` |

The proxy decides from the request whether the model is thinking. A request turns thinking on or off via the reasoning keys it sends (e.g. `reasoning_effort`, `thinking`, `reasoning`, `chat_template_kwargs` and the same keys in `extra_body`). On `/v1/messages/count_tokens`, `output_config` counts too. A native Responses request will only use the fields in `token_count_responses_thinking_switches`. If the request doesn't set a key the proxy will use the value in `litellm_params` of the deployment. The proxy maps these values in the same way as LiteLLM does prior to making the call to the provider with `drop_params` on so a value that LiteLLM drops does not count. This is true even if the deployment doesn't have `drop_params` set (in which case the call itself fails with a 400 for that value). A value that the `allowed_openai_params` of the deployment allows through will count. If the deployment has [`reasoning_effort_levels`](./reasoning_content.md#reasoning-effort-levels) listed in its `model_info` the proxy will count the level that LiteLLM sends in lieu of the one requested. A value that LiteLLM keeps but omits from the provider's request format still counts (e.g. a top-level `reasoning` sent to Gemini). If the request sets the same key at the top level and in `extra_body` the proxy will count the value that LiteLLM sends to the provider.

A `/v1/messages/count_tokens` request to a host that accepts the Anthropic format literally (e.g. Sail and aiand) will count the `thinking` that LiteLLM sends to the host. On those hosts therefore `thinking: {"type": "disabled"}` turns thinking off, but `reasoning_effort: "none"` and `chat_template_kwargs` do not, since LiteLLM doesn't send either of them there.

A Mistral entry with thinking keys gets its count from Mistral's count API and the proxy passes that API the reasoning effort that LiteLLM is sending with the request to the model. So the count does include the hidden prompt that Mistral bills while the model is thinking.

Some hosts will simply ignore some of the fields. `token_count_thinking_switches` lists the fields that the host reads, as LiteLLM sends them after it has mapped the request to the provider (from `reasoning_effort`, `thinking`, `reasoning.effort`, `reasoning.enabled`, `chat_template_kwargs.thinking` and `chat_template_kwargs.enable_thinking`). The proxy will simply ignore any field that isn't in that list. So `reasoning_effort` in the list of an Anthropic deployment has no effect as LiteLLM will send `thinking` in its place. For instance, Fireworks AI will ignore the `reasoning` object so its entries will have no `reasoning.effort` and no `reasoning.enabled` and a request with `reasoning: {"enabled": false}` will be counted as having thinking on (the way Fireworks AI bills it). Two of the Fireworks AI entries (`fireworks_ai/deepseek-v4p1-flash` and `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash`) have no thinking keys and so they retain their `token_count_framing`. They therefore count the hidden prompt even for a request which turns thinking off (Fireworks AI doesn't bill this). When neither `model_info` nor the cost map entry sets the key the proxy will read all six fields. A `model_info` value will be used in place of the value from the cost map. The proxy will simply ignore a list which contains a field name that it doesn't know, as if the list wasn't set at all. So check the spelling of each field.

A host can read other fields in its own Responses API than it can in chat. `token_count_responses_thinking_switches` lists the fields for a native Responses request in the same way and the proxy will only read `reasoning.effort` if neither `model_info` nor the cost map entry has set it. For instance ZeroGPU will leave its hidden prompt out for `reasoning: {"enabled": false}` in its Responses API so its entry will just list `reasoning.effort` and `reasoning.enabled`.

Thinking is off when a value turns it off (e.g. `reasoning_effort: "none"`, `thinking: {"type": "disabled"}`, `chat_template_kwargs: {"thinking": false}`). Thinking is on when a value sets an effort level or turns it on (e.g. `reasoning_effort: "high"`, `thinking: {"type": "enabled"}`, `chat_template_kwargs: {"enable_thinking": true}`). A value which turns thinking off will beat a value in a different field which turns it on. Within one `reasoning` the `enabled` decides prior to the `effort`. If no value decides then the proxy uses the `token_count_thinking_on_by_default`. The proxy will simply ignore a value of a shape it can't map (e.g. an `extra_body` which is not an object) as if the request had not sent it.

The thinking keys work in conjunction with the tool and Responses keys. `token_count_non_thinking_framing` replaces `token_count_framing` in the key list above. When thinking is on, the proxy adds the difference between `token_count_thinking_framing` and `token_count_non_thinking_framing` to the framing of the request. The total is never less than zero. For example, in `model_info` with these keys:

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

If `model_info` sets one or more thinking keys then the proxy takes each thinking key from `model_info` and from the cost map if `model_info` doesn't set it. The defaults in the table are used if neither sets the key. For the non-thinking value the proxy uses the first that is set of `token_count_non_thinking_framing` and `token_count_framing` in `model_info` and then `token_count_non_thinking_framing` from the cost map entry. If the cost map entry has no thinking keys then it uses the entry's `token_count_framing`. If neither `token_count_non_thinking_framing` nor `token_count_thinking_framing` is set then the proxy adds no thinking framing. For example `token_count_non_thinking_framing: 10` alone on `together_ai/deepseek-ai/DeepSeek-V4.1-Flash` adds 10 tokens with thinking off and 23 tokens (the value from the cost map) with thinking on.

If `model_info` sets no thinking key but one of the other four framing keys then the proxy won't use the thinking keys from the cost map. The key in `model_info` still replaces the built-in values as it did in pre-v1.116.0 releases. For instance `token_count_tool_framing: 50` alone on `baseten/deepseek-ai/DeepSeek-V4.1-Flash` will add 50 tokens to a request with a function tool and 0 tokens to all other requests regardless of whether the model thinks or not. If `model_info` sets no framing key then the proxy will use the keys from the cost map.

The thinking keys don't flip on the local estimate in place of a 400 or 404 from the provider. Only the `token_count_framing` and the tool/Responses keys do. For instance `/v1/messages/count_tokens`, `/v1/responses/input_tokens`, `/v1beta/models/{model}:countTokens` and `/utils/token_counter?call_endpoint=true` will still answer `vertex_ai/deepseek-ai/deepseek-v4.1-flash-maas` with LiteLLM's 400 "LiteLLM does not support counting tokens for Vertex AI model" as Vertex AI has no count API for it. Only the `/utils/token_counter` without `call_endpoint` will do the counting of its thinking framing. To get a local estimate on those paths you'd need to set `token_count_framing` in conjunction with `token_count_thinking_framing` in `model_info` as `token_count_framing` alone will replace the thinking keys from the cost map:

```yaml
model_info:
  token_count_framing: 0
  token_count_thinking_framing: 23
```

A framing value must be a whole number of tokens (zero or more). `token_count_thinking_on_by_default` accepts `true`, `false` and the values which are equivalent in meaning (e.g. `1`, `0`, `"yes"`, `"no"`, `"on"` and `"off"`). Any other value is ignored by the proxy.

The cost map has measured thinking values for DeepSeek V4.1 Flash on several hosts, for example:

| Cost map entry | Thinking framing | On by default |
|----------------|------------------|---------------|
| `baseten/deepseek-ai/DeepSeek-V4.1-Flash` | 24 | Yes |
| `together_ai/deepseek-ai/DeepSeek-V4.1-Flash` | 23 | Yes |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash-1017` | 23 | Yes |
| `vertex_ai/deepseek-ai/deepseek-v4.1-flash-maas` | 23 | No |

LiteLLM doesn't send `thinking` to the Baseten, Together AI and Vertex AI entries in this table or `reasoning_effort` to the Together AI and Vertex AI entries so those fields don't impact the count there. `/v1/messages/count_tokens` is the different one as LiteLLM turns its `thinking` into `reasoning_effort` so `thinking: {"type": "disabled"}` turns thinking off on Baseten. `chat_template_kwargs: {"thinking": false}` turns thinking off on all four, with the only exception being a native Responses request to Fireworks which leaves thinking on.

Pre-v1.116.0 releases don't read the thinking keys. Most entries with thinking keys, including all four in this table, have no other framing key so the releases prior to v1.116.0 add nothing to the framing for them and therefore count the request with thinking on too low by the entry's `token_count_thinking_framing` (which is 23 or 24 tokens for the entries in this table). Upgrade to v1.116.0 or later to get the correct count of the hidden prompt. From v1.116.0 the proxy will ignore the `token_count_framing` of a cost map entry which sets `token_count_thinking_framing`.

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
