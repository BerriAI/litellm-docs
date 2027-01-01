import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Token Counting

## Overview

LiteLLM provides exact token counting by calling the provider specific token counting APIs. This gives you an accurate count of tokens prior to sending the request which is useful for cost estimation and for managing your context window.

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
| Claude on Google Cloud | Claude on Google Cloud `count_tokens` for the workspace of the deployment | Anthropic Messages |
| DeepSeek | DeepSeek Anthropic API `count_tokens` | Anthropic Messages |
| xAI (grok), and Azure AI grok that opts in to | xAI `/v1/tokenize-text`, plus the framing from the cost map (see [xAI grok models](#xai-grok-models)) | Text in the grok chat template |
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
    tokenizer_type="openai_api",    # "openai_api", "anthropic_api", "mistral_api", "bedrock_api", "bedrock_mantle_api", "xai_api", "local_tokenizer"
    original_response={"input_tokens": 15},  # Raw API response
    error=False,               # True if counting failed
    error_message=None,        # Error details if failed
)
```

### SDK Fallback Behavior

In the SDK `acount_tokens()` will use a local tiktoken count if the provider has no count API or if the API key is missing. The proxy count routes don't do this. They just return an error. See [Proxy errors instead of local estimates](#proxy-errors-instead-of-local-estimates).

```python
# Unsupported provider → automatic fallback
result = await litellm.acount_tokens(
    model="together_ai/meta-llama/Llama-3-8b-chat-hf",
    messages=[{"role": "user", "content": "Hello"}],
)
print(result.tokenizer_type)  # "local_tokenizer"
```

On the proxy the local counting happens in a worker thread so a large payload won't block other requests. Each worker process will count at most `TOKEN_COUNTER_MAX_CONCURRENT_COUNTS` payloads (default 4) at a time and queue the remainder which caps the amount of memory a burst of large counts can take. Strings longer than `TOKEN_COUNTER_MAX_EXACT_CHARS` chars (default 4 million, so roughly a million tokens) are estimated by tokenizing 16 evenly spaced samples which together total that many chars and scaling the result by the length of the string. This keeps the cost of the largest payloads bounded.

### Bedrock Claude models

The bedrock-runtime CountTokens API will reject some Claude models with a 400 (Claude Opus 4.8, 5 and 5.5 at the time of writing). For a Claude model that it rejects, LiteLLM will send the same body to bedrock-mantle (`https://bedrock-mantle.<region>.api.aws/anthropic/v1/messages/count_tokens`), signed with the deployment's AWS credentials and report `tokenizer_type: "bedrock_mantle_api"`. A model that the bedrock-runtime CountTokens API counts never gets to Mantle and will keep `tokenizer_type: "bedrock_api"`.

The credentials require the IAM action `bedrock-mantle:CountTokens` in conjunction with `bedrock:CountTokens`. If that's not present then Mantle returns a 403. The SDK then uses the local tokenizer. The proxy count routes return the 403. A Bedrock API key (`AWS_BEARER_TOKEN_BEDROCK`) is sent to Mantle as the bearer token and so the same policy applies to it.

Set `BEDROCK_MANTLE_API_BASE` to have the Mantle call go to another host (e.g. a VPC endpoint). `api_base` and `aws_bedrock_runtime_endpoint` apply to bedrock-runtime only. For a non-Claude model such as Amazon Nova, or a Claude model that Mantle doesn't serve in the region, the SDK will use a local count. The proxy will return the 400 or 404 from AWS. If the deployment has [`token_count_framing` or another framing key](#local-estimates-for-models-without-a-count-api) set then the proxy will return a local estimate. If the region has no Mantle host then the proxy will return a 500.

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

OpenAI's `access_programs` field is forwarded with the count request <SinceVersion v="1.118.0" />, so a count for a model that needs an access program matches the request you send to `/v1/responses`. Earlier versions removed it.

```bash
curl -X POST "http://localhost:4000/v1/responses/input_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "input": "Hello, how are you?",
    "access_programs": {"cyber": "standard"}
  }'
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

From v1.108.0 the proxy count routes don't return a local tiktoken estimate when they can't get the count from the provider. Prior to v1.108.0 they would return a 200 with that estimate. For some models the estimate was quite different to the actual count. The proxy count routes are:

- `/v1/messages/count_tokens`
- `/v1/responses/input_tokens`
- Google `:countTokens`
- `/utils/token_counter?call_endpoint=true`

Each error will be in the error format of the API that you're using: Anthropic, OpenAI or Google.

| Condition | Response |
|-----------|----------|
| The count API from the provider fails (e.g. due to a bad key, an outage or a 429). | The status and the message from the provider. |
| An OpenAI, Anthropic or Azure AI deployment has no API key | A 401 that refers to the missing key |
| A Bedrock deployment has no AWS credentials | A 500 with the credential error |
| A Gemini deployment has no API key | The error that Google returns |
| A Vertex AI partner model (e.g. GLM) has no count API | A 400 that names the model |
| A non-Claude Bedrock model (e.g. Amazon Nova) has no count API | The 400 or 404 from AWS |
| `litellm.disable_token_counter` is set, and the provider has no count API | A 503 |
| The count API of an Anthropic, OpenAI, Azure AI Claude, Mistral, or Claude on Google Cloud deployment will not return before the timeout. | A 408 <SinceVersion v="1.111.0" /> |

If the deployment has `token_count_framing` or some other framing key then the proxy returns a local estimate in lieu of a 400 or 404 from the provider. See [Local estimates for models without a count API](#local-estimates-for-models-without-a-count-api). A Vertex AI partner model with `custom_tokenizer` in `model_info` will still use a local count and will not return the 400. An `xai/` deployment will return a local estimate in lieu of any error from xAI unless `litellm.disable_token_counter` is set. See [xAI grok models](#xai-grok-models). A `deepseek/` deployment returns a local estimate in lieu of a 400, 404, 405, 408, 422, 429 or 5xx from DeepSeek, and a 503 when `litellm.disable_token_counter` is set. A `bedrock_mantle/` deployment returns a local estimate in lieu of any error from Mantle, and the error itself when `litellm.disable_token_counter` is set. <SinceVersion v="1.117.0" />

This change doesn't apply to providers with no count API (e.g. Groq) who will continue to use a local count. The SDK function `litellm.acount_tokens()` will also continue to use a local count.

A `/utils/token_counter?call_endpoint=true` request with just a `prompt` is sent to the provider's count API as a single user message (same as `messages` with that text). It will therefore return the same count or the same error. Prior to v1.111.0 only the Gemini and Vertex AI deployments would send the prompt to their count API. A deployment with a `mode` other than `chat` or `responses` (e.g. an OpenAI embedding model) counts the prompt as raw text. Gemini and Vertex AI are the exception in that they will send the prompt to their count API regardless of the `mode`. So a Vertex AI embedding model (e.g. `text-embedding-005`) will return the 404 from Vertex for a prompt with `call_endpoint=true`. To get the local count, leave out `call_endpoint=true`. A model with no deployment and a provider with no count API (e.g. a `groq/` deployment) will also count the prompt as raw text. The proxy reads `mode` from the `model_info` of the deployment or from its cost map entry. A deployment with no `mode` in either of those places is counted as `chat`, so you'll need to set `mode: embedding` in `model_info` for an embedding model which isn't listed in the cost map. <SinceVersion v="1.111.0" />

The proxy selects the count API from the provider prefix of the model. So an `openai/` deployment whose `api_base` points to another OpenAI-compatible server (e.g. Groq) will send the prompt to the `/responses/input_tokens` route of that server and return its error if that server doesn't have that route. Set `token_count_framing` in the `model_info` of the deployment to get a local estimate in lieu of a 400 or 404 from that server. A server that returns a 405 (e.g. Fireworks AI) will still return the 405, so give the deployment the provider's own prefix (e.g. `fireworks_ai/`) which will count locally.

For Anthropic, OpenAI, Azure AI Claude and Mistral deployments the proxy will wait for the count API for the `timeout` of the deployment, otherwise its `request_timeout`, otherwise the `request_timeout` in the `litellm_settings` or the `REQUEST_TIMEOUT` environment variable, otherwise the `timeout` in the `router_settings`, otherwise 6000 seconds. A `stream_timeout` does not apply to count calls. If the count API doesn't respond within that time then the proxy returns a 408. This applies to `/utils/token_counter?call_endpoint=true`, `/v1/messages/count_tokens`, `/v1/responses/input_tokens` and Google `:countTokens`. DeepSeek deployments use the same settings but will wait a maximum of 10 seconds and if a count times out it will return a local estimate in lieu of the 408. <SinceVersion v="1.111.0" /> A `timeout` in the `router_settings` of a key or team applies to chat calls but not to count calls.

Claude on Google Cloud deployments are the same, first in `v1.116.0-rc.1`. <SinceVersion v="1.116.0" /> Bedrock Mantle (`bedrock_mantle/`) deployments use the same settings, just with a timeout of at most 30 seconds and a local estimate in place of the 408 if the timeout is exceeded. <SinceVersion v="1.117.0" /> Count calls to `bedrock/`, Vertex AI Claude, xAI and Azure AI grok deployments don't use any of the above settings and just wait a fixed 30 seconds. Gemini and Vertex AI Gemini count calls ignore all the settings above apart from `request_timeout` in `litellm_settings` and `REQUEST_TIMEOUT`. They wait 600 seconds if neither of those is set and return a 500 if the wait expires.

```yaml
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      timeout: 10  # seconds for chat and count calls to this deployment

router_settings:
  timeout: 30  # for deployments with no timeout
```

### Local estimates for models without a count API

To get a local estimate for a model that the provider can't count, set `token_count_framing` in the `model_info` of the deployment. That's a number of tokens. The proxy then adds that number to the local estimate for the chat template tokens that the local tokenizer doesn't see. It also adds it to each local estimate for providers that have no count API. If the request is one that a narrower framing key covers, the proxy will use the value of that key instead.

A framing key will only change a 400 or 404 from the provider into a local estimate. The framing keys are `token_count_framing` and the three keys in [Framing for tool requests and the Responses API](#framing-for-tool-requests-and-the-responses-api). Any one of them will turn on the local estimate for every request to the deployment (including a request for which the key doesn't apply). On v1.107.0 to v1.109.x only `token_count_framing` would do this. From v1.110.0 onwards with only `token_count_tool_framing` set, a chat request with no function tool would get a local estimate with the `token_count_framing` value of the cost map entry (or no framing if the entry has none). So set `token_count_framing` as well. For a 401, 403, 429 or 5xx error the proxy just returns the error. You need to set the framing keys on each deployment of the model group. A deployment without them will continue to return the 400.

Alternative: set `token_count_model` to count using a different model that the provider can count. Use the keys `model`, `region` and `litellm_provider`. `region` and `litellm_provider` are optional. `litellm_provider` names the provider that is counting `model` (e.g. `xai`). A `model` that begins with `xai/` implies `litellm_provider: xai`. For xAI see [Azure AI grok](#azure-ai-grok). If you set `token_count_model` then a 400 or 404 from the provider will be counted using that model rather than a local estimate. If the count using `token_count_model` fails the proxy will return the error. Each local estimate still has the framing keys (e.g. for a provider with no count API or a `/utils/token_counter` request with no `call_endpoint=true`).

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

The built-in cost map will set these values for some of the models. Examples would be Kimi K3 on Bedrock and Databricks and Claude Sonnet 5.5 and Haiku 5.5 on Bedrock. Those models can provide a count without `model_info` and a value in `model_info` will replace the built-in value.

The `/v1/messages/count_tokens`, `/v1/responses/input_tokens` and `:countTokens` responses show the source of the count in `litellm_count_source`. On `/utils/token_counter` the field is `count_source`. The values are:

- `provider`: the count API of the provider for the deployment
- `token_count_model`: the count API for the model in `token_count_model`. The field `litellm_count_model` contains the name of this model.
- `local_estimate`: a local count

### Framing for tool requests and the Responses API

Some hosts will add a different hidden prompt when a request has tools or is going to their own Responses API. Three of the `model_info` keys set the framing for those requests. <SinceVersion v="1.110.0" />

| Key | Applies to |
|-----|------------|
| `token_count_framing` | Every request that a narrower key does not cover |
| `token_count_tool_framing` | A request with a function tool |
| `token_count_responses_framing` | A native Responses request |
| `token_count_responses_tool_framing` | A native Responses request with a function tool |

The proxy adds one frame to each local estimate. A count from the count API of the provider gets no framing at all. The only exception to this is a count from xai. xAI gets the framing as it only counts the text and not the hidden prompt. See [xAI grok models](#xai-grok-models). A `/utils/token_counter` request which has only a `prompt` gets no framing at all unless it sets `call_endpoint=true` for a chat deployment whose provider has a count API. In that case the prompt counts as one user message and is framed the same as `messages`. A narrower key replaces `token_count_framing` and is not added to it. For instance, with `token_count_framing: 149` and `token_count_tool_framing: 302` a request with just one function tool will add 302 tokens rather than 451.

A function tool is a tool which has a name (other than the Anthropic `web_search` tool). That would include OpenAI function tools, Anthropic custom tools and the Anthropic built-in tools such as `web_fetch` and `code_execution`. A request whose only tools are the Anthropic `web_search` tool or tools with no name at all (e.g. the Responses `web_search` and `file_search` tools) uses the keys for a request with no function tool.

A native Responses request is a `/v1/responses/input_tokens` request to a deployment where the proxy calls the provider's own Responses API. When the proxy is bridging the deployment to chat completions the host will add its chat prompt so the count will be based on the chat keys. For instance an Azure AI deployment will use the bridge if its `api_base` is not on `.services.ai.azure.com` or `.openai.azure.com`, or if the deployment or the request has `use_chat_completions_api: true`. If `default_litellm_params` in `router_settings` has `api_base` or `use_chat_completions_api` then the proxy will use that value in lieu of the value of the deployment. `/v1/messages/count_tokens` and `/utils/token_counter` will always use the chat keys.

If a key isn't set the proxy will use the next key in the list for the request. A chat request is every count request that is not a native Responses request:

| Request | Keys, in order |
|---------|----------------|
| Chat, no function tool | `token_count_framing` |
| Chat, function tool | `token_count_tool_framing`, `token_count_framing` |
| Native Responses, no function tool | `token_count_responses_framing`, `token_count_framing` |
| Native Responses, function tool | `token_count_responses_tool_framing`, `token_count_responses_framing`, `token_count_tool_framing`, `token_count_framing` |

If `model_info` sets one or more of the keys from the list for a request then the proxy will use only the `model_info` keys for that request. If it doesn't then it will use the built-in values from the cost map. So `token_count_framing` alone in `model_info` will apply to every request and replace all the built-in values. `token_count_tool_framing` alone applies to tool requests on both APIs and requests with no function tool will keep the built-in values. Each value is a whole number of tokens (zero or more). The proxy will ignore any other value.

Local estimate has tools as the chat template of the model does (e.g. Grok 4.1, Grok 4.3, DeepSeek V4.1). The proxy picks up the model from `base_model` if the deployment sets it in `model_info` or `litellm_params`, and from `litellm_params.model` if it's not. The built-in framing values come from the cost map entry of the same name so write `base_model` with its provider prefix (e.g. `azure_ai/grok-4-1-fast-reasoning`). With `base_model: grok-4-1-fast-reasoning` the proxy still renders the tools as Grok 4.1 does but finds no cost map entry and therefore adds no framing. A deployment with a custom name therefore requires `base_model` with the prefix to get the built-in framing values:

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

No `base_model` and the same request comes in at 54 tokens as the proxy is using the generic tool render and no framing. An xAI deployment that is still using the old `grok-4-1` name will have no cost map entry as xAI serves Grok 4.3 for those names. To count it as Grok 4.3 you need to set `base_model: xai/grok-4.3`. `base_model` also changes the other values that the proxy reads from the cost map for the deployment (the prices that spend tracking uses etc). See [Custom pricing](./proxy/custom_pricing.md).

The cost map has measured framing values for these entries and for others:

| Cost map entry | Keys set |
|----------------|----------|
| `azure_ai/grok-4-1-fast-reasoning` | All four keys |
| `azure_ai/grok-4-1-fast-non-reasoning` | All four keys |
| `xai/grok-4.7` | `token_count_framing`, `token_count_tool_framing` |
| `xai/grok-4.20` | `token_count_framing`, `token_count_tool_framing` |
| `xai/grok-4.3` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-flash` | `token_count_framing`, `token_count_tool_framing` |
| `deepseek/deepseek-v4-pro` | `token_count_framing`, `token_count_tool_framing` |
| `fireworks_ai/deepseek-v4p1-flash` | `token_count_framing` |
| `fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash` | `token_count_framing` |

The proxy loads the cost map from GitHub at startup and on `/reload/model_cost_map` so those values do propagate to the older proxies. The v1.107.0 to v1.109.x and the patch releases from v1.104.4, v1.105.2 and v1.106.1 all add the `token_count_framing` value of the entry to every local estimate (including tool requests) and don't read the three new keys. To use a different value on those releases you'd set `token_count_framing` in `model_info` which would then replace the built-in value. Older releases don't read any of the framing keys. [`LITELLM_LOCAL_MODEL_COST_MAP=True`](./proxy/config_settings.md) retains the cost map of the installed version but also retains the model prices of that version.

### Tokenizer for a custom-named deployment

A local count uses the tokenizer of the model that the deployment is serving. If the name in `litellm_params.model` doesn't map to a local tokenizer (e.g. an Azure AI Foundry deployment called `azure_ai/my-flash`), the proxy will read `base_model` from `model_info` and then from `litellm_params` and count using the tokenizer of that model. Prior to v1.112.0 only an OpenAI or Kimi K3 `base_model` would have changed the tokenizer so a deployment of that type would have counted with tiktoken. <SinceVersion v="1.112.0" /> This applies to every local count on `/utils/token_counter`, `/v1/messages/count_tokens`, `/v1/responses/input_tokens` and Google `:countTokens`.

The proxy drops everything before the first `/` of `base_model` and matches the rest of the name:

| Rest of the name | Example `base_model` | Tokenizer | Download |
|------------------|----------------------|-----------|----------|
| Contains `deepseek-v3` or `deepseek-v4` (in any letter case) (`.` or `_` will also work in place of the `-` and so will `deepseek-chat-v3`), or is `deepseek-chat`, `deepseek-reasoner` or `deepseek-flash` (with or without `:free`) | `azure_ai/deepseek-v4-flash` | DeepSeek | None, it ships with LiteLLM |
| A Claude name the cost map lists as an `anthropic` model, other than Claude 3.x, behind one provider prefix | `anthropic/claude-sonnet-5-5`, `vertex_ai/claude-opus-5-5` | Anthropic | None, it ships with LiteLLM |
| Contains `llama-2` or `llama-3` | `hosted_vllm/meta-llama/Llama-3.3-70B-Instruct` | Llama | From `huggingface.co` |
| An OpenAI or Azure OpenAI model | `azure/gpt-4o` | The tiktoken encoding of that model | None |

Any other name keeps the deployment on tiktoken. That covers all the Claude names which aren't listed in the cost map as `anthropic` models (e.g. `anthropic/claude-opus-4-1`, `bedrock/us.anthropic.claude-sonnet-5-5` or `vertex_ai/claude-opus-5-5@default`), names which have two prefixes in them (e.g. `openrouter/anthropic/claude-sonnet-5-5`), Claude 3.x, the Bedrock Llama ids (e.g. `bedrock/meta.llama3-3-70b-instruct-v1:0`), DeepSeek R1 and Cohere models. Write `base_model` with its provider prefix regardless as the built-in framing values come from the cost map entry for the full name. A Bedrock Kimi K3 `base_model` (e.g. `bedrock/us.moonshotai.kimi-k3`) also counts with the Kimi K3 tokenizer (as it did prior to v1.112.0) via its cost map entry and that tokenizer still downloads from `huggingface.co`.

If the deployment's own model is one of the DeepSeek, Claude or Llama names from the table then the proxy will retain that tokenizer and will only go to `base_model` if `base_model` is one of the OpenAI models. A deployment named after an OpenAI model (e.g. `openai/gpt-4o`) will still take a DeepSeek, Claude or Llama `base_model`. If that tokenizer can't load or `disable_hf_tokenizer_download` is set then it will count with the tiktoken encoding for the `base_model` name rather than its own (which may be a few tokens different). A `custom_tokenizer` in `model_info` wins over both names.

```yaml
model_list:
  - model_name: my-flash
    litellm_params:
      model: azure_ai/my-flash
      api_base: os.environ/AZURE_AI_API_BASE
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/deepseek-v4-flash
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "my-flash",
    "messages": [{"role": "user", "content": "東京で一番おいしいラーメン屋はどこですか？"}]
  }'
# {"input_tokens": 22, "litellm_count_source": "local_estimate"}
```

A deployment called `azure_ai/deepseek-v4-flash` gives the same count. Without `base_model` the same request comes in at 29 tokens as the proxy counts it with tiktoken.

A Llama `base_model` has the proxy go and download the tokenizer from `huggingface.co` into the Hugging Face cache on the first count that requires it. Each worker then loads it on its first count. That first count will wait at most 5 seconds. If the download hasn't finished in that time it just falls back to using tiktoken as it did prior to v1.112.0 and the download continues in the background for the subsequent counts. On each worker the deployments whose `base_model` maps to the same tokenizer will share one load. If the download fails then the counts will use tiktoken and the proxy will attempt the download again after 60 seconds (this can be changed via `HUGGINGFACE_TOKENIZER_LOAD_RETRY_SECONDS`).

A Llama `base_model` therefore makes a request to `huggingface.co` that the proxy didn't make prior to v1.112.0, so you'll need to account for that on a locked-down network. Each of these settings will block that request. `HF_HUB_OFFLINE=1` in the proxy environment will only block the Hugging Face downloads and will leave the DeepSeek and Claude tokenizers intact. A Llama `base_model` will then only count with Llama if its tokenizer is already in the Hugging Face cache. Otherwise it will count with tiktoken. A deployment whose `custom_tokenizer` is not in the cache will then return a 500 on every count. `litellm_settings.disable_hf_tokenizer_download: true` will count a Llama `base_model` with tiktoken and will also move the DeepSeek and Claude tokenizers to tiktoken. `LITELLM_OFFLINE_MODE=true` will count a Llama `base_model` with tiktoken (even with a cached tokenizer) and will keep the DeepSeek and Claude tokenizers but will also freeze the cost map and will stop the other requests in [Outbound requests](./proxy/outbound_requests.md).

### xAI grok models

xAI have no API that will give you a count of a chat request. Their `/v1/tokenize-text` API does return the tokens of the text though. For an `xai/` deployment the proxy will render the request in the chat template of Grok and pass that text to `tokenize-text`. It then adds on the framing of the deployment as the text sent to `tokenize-text` doesn't contain the hidden prompt that xAI adds to every request. The count comes from `provider`. Prior to v1.114.0 these deployments would have had a local estimate. <SinceVersion v="1.114.0" />

```yaml
model_list:
  - model_name: grok-4.7
    litellm_params:
      model: xai/grok-4.7
      api_key: os.environ/XAI_API_KEY
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "grok-4.7",
    "messages": [{"role": "user", "content": "What is the capital of France?"}]
  }'
# {"input_tokens": 1222, "litellm_count_source": "provider"}
```

xAI bills 1222 input tokens (including cached tokens) for the same request to `/v1/messages`. `/v1/responses/input_tokens` and `/utils/token_counter?call_endpoint=true` count the same way. In the SDK `litellm.acount_tokens(model="xai/grok-4.7", ...)` also counts with `tokenize-text`, adds the cost map framing and returns `tokenizer_type: "xai_api"`.

The framing comes from the [`token_count_framing`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) and `token_count_tool_framing` fields of the cost map entry. `model_info` values take precedence over those, as in [Framing for tool requests and the Responses API](#framing-for-tool-requests-and-the-responses-api). xAI can change its hidden prompt so a built-in value can become out of date. If neither the cost map nor `model_info` has set `token_count_framing` for the model then the proxy won't call xAI and will return a local estimate (`xai/grok-4.20-multi-agent` is an example). To count that model via xAI you'd set `token_count_framing` in `model_info`.

The proxy uses the `api_key` and `api_base` from the deployment for the call to xai. If the deployment hasn't set those then it uses `XAI_API_KEY` and `XAI_API_BASE`. A deployment with no key and no `XAI_API_KEY` ends up with a local estimate.

If the xAI call fails for any reason whatsoever (bad key, 429, 5xx, no answer in 30 seconds etc) the proxy returns the local estimate plus the framing with `local_estimate` as the source. That's different to the other providers who just return the error. With `litellm.disable_token_counter` set the proxy returns the error from xai. A request with an image, a Google `:countTokens` request and an Anthropic request that the proxy can't convert to chat messages all get the local estimate plus the framing.

A `response_format` JSON schema, an Anthropic `output_format` or a Responses `text.format` schema is sent off to xAI with the prompt. The count includes the instruction tokens that the host will bill for either a schema or for `json_object`.

The cost map on GitHub got `token_count_framing` values for a number of the `xai/` Grok models in December 2026 (e.g. `xai/grok-4.7`, `xai/grok-4.20`). The older proxies that read the framing keys would add those values to their local `xai/` count so their total would be different without an upgrade. `LITELLM_LOCAL_MODEL_COST_MAP=True` retains the old counts.

#### Azure AI grok

Azure AI has no count API for Grok models and the proxy will only send an Azure prompt to xAI if you opt in. To count an Azure AI Grok deployment via xAI you need to set `token_count_model` in the `model_info` of the deployment to the xAI model, with `litellm_provider: xai` and set `XAI_API_KEY` in the environment of the proxy. A `token_count_model` that is in the cost map does not opt in. Only `model_info` does.

```yaml
model_list:
  - model_name: prod-grok
    litellm_params:
      model: azure_ai/prod-grok
      api_base: https://my-resource.services.ai.azure.com
      api_key: os.environ/AZURE_AI_API_KEY
    model_info:
      base_model: azure_ai/grok-4-1-fast-reasoning
      token_count_model:
        model: grok-4-1-fast-reasoning  # or xai/grok-4-1-fast-reasoning, which needs no litellm_provider
        litellm_provider: xai
```

```bash
curl -X POST "http://localhost:4000/v1/messages/count_tokens" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "prod-grok",
    "messages": [{"role": "user", "content": "请用三句话介绍一下长城的历史，以及它为什么被列为世界文化遗产。"}]
  }'
# {"input_tokens": 174, "litellm_count_source": "token_count_model", "litellm_count_model": "grok-4-1-fast-reasoning"}
```

Azure bills 174 input tokens (cached tokens included) for the same request. Without `token_count_model` the proxy returns a local estimate of 195 tokens.

The proxy never ships the `api_key` or the `api_base` of the Azure deployment to xai. It uses the `XAI_API_KEY` and `XAI_API_BASE`. If `XAI_API_KEY` is not set it returns a 401 which names `XAI_API_KEY`. If the call to xAI fails the proxy just returns the error (not an estimate) as you asked for the xAI count. The error will have the status and the message from xAI or it will be a 502 if xAI times out, can't be reached or answers with no token ids.

The count includes the framing of the Azure deployment as Azure has its own hidden prompt. The proxy pulls the cost map entry from `base_model` as per [Framing for tool requests and the Responses API](#framing-for-tool-requests-and-the-responses-api). At the time this was written only the `azure_ai/grok-4-1-fast-reasoning` and `azure_ai/grok-4-1-fast-non-reasoning` entries (and their `eu/` and `us/` copies) had a measured `token_count_framing`. For another Azure AI Grok model set `token_count_framing` and `token_count_tool_framing` for tool requests in `model_info`. If `token_count_framing` is not known then the proxy will log a warning and count the deployment as if `token_count_model` were not set.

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
