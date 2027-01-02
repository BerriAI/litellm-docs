---
sidebar_label: "Web Search Interception"
---

# Web Search Integration

Enable transparent server side web search execution for any LLM provider. LiteLLM will intercept any web search tool calls and run them via your configured search provider (Parallel, Perplexity, Tavily etc).

## Quick Start

### 1. Configure Web Search Interception

Add to your `config.yaml`:

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers:
      - openai
      - minimax
      - anthropic
    search_tool_name: perplexity-search  # Optional

search_tools:
  - search_tool_name: perplexity-search
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY
```

### 2. Use with Any Provider

```python
import litellm

response = await litellm.acompletion(
    model="{{openai_large}}",
    messages=[
        {"role": "user", "content": "What's the weather in San Francisco today?"}
    ],
    tools=[
        {
            "type": "function",
            "function": {
                "name": "litellm_web_search",
                "description": "Search the web for information",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Search query"}
                    },
                    "required": ["query"]
                }
            }
        }
    ]
)

# Response includes search results automatically!
print(response.choices[0].message.content)
```

## How It Works

When a model makes a web search tool call, LiteLLM:

1. **Detects** the `litellm_web_search` tool call in the response
2. **Executes** the search using your configured search provider
3. **Makes a follow-up request** with the search results
4. **Returns** the final answer to the user

```mermaid
sequenceDiagram
    participant User
    participant LiteLLM
    participant LLM as LLM Provider
    participant Search as Search Provider

    User->>LiteLLM: Request with web_search tool
    LiteLLM->>LLM: Forward request
    LLM-->>LiteLLM: Response with tool_call
    Note over LiteLLM: Detect web search<br/>tool call
    LiteLLM->>Search: Execute search
    Search-->>LiteLLM: Search results
    LiteLLM->>LLM: Follow-up with results
    LLM-->>LiteLLM: Final answer
    LiteLLM-->>User: Final answer with search results
```

**Result**: One API call from user → Complete answer with search results

## The Search Tool the Model Sees

Whatever web search tool the request contains gets replaced by LiteLLM's own `litellm_web_search` before the model even sees it. Whether it's Anthropic's `web_search_20250305`, the Responses API's `web_search_preview`, Claude Code's `web_search` or your own `litellm_web_search` function tool (with just a `query` parameter) they all get to the model as the schema below, in the tool format of the API you invoked (i.e. an Anthropic `input_schema`, a Chat Completions `function.parameters` or a flat Responses function tool).

```json title="litellm_web_search input schema"
{
  "type": "object",
  "properties": {
    "query": {
      "type": "string",
      "description": "The search query to execute"
    },
    "objective": {
      "type": "string",
      "description": "Natural-language description of the goal behind the search, including any source or freshness requirements."
    },
    "search_queries": {
      "type": "array",
      "items": {"type": "string"},
      "description": "Two to five short keyword queries (3-6 words each) covering different angles of the objective, e.g. varying names, synonyms, or phrasings. Provide together with objective for the best results."
    }
  },
  "required": ["query"]
}
```

`query` is required and is what the vast majority of search providers will receive. `objective` and `search_queries` are optional and allow the model to state what it is looking for and to fan out a number of keyword searches in a single tool call. LiteLLM only passes through `objective` and `search_queries` to search providers whose API is native to that format (i.e. [Parallel AI](../search/parallel_ai.md)). In that case the `search_queries` list becomes the provider's queries and `objective` is passed alongside it unless the search tool's `litellm_params` already sets an `objective` in which case that will be retained. All the other search providers (Perplexity, Tavily, Exa and the like) will continue to receive the single `query` string and a model that only fills `query` will behave exactly as it did previously on all providers.

The optional fields are validated prior to being passed on: a blank `objective` is simply ignored, `search_queries` has to be an array (a plain string is ignored rather than being split into individual characters), any entries that aren't non-empty strings are dropped and only the first five queries are retained which is of course in line with Parallel's own limit.

With a Parallel AI search tool configured, a tool call from the model and the request LiteLLM builds up from that looks like this. The outbound body is what `--detailed_debug` prints out as the request that LiteLLM sends to `https://api.parallel.ai/v1/search`.

```json title="Tool call emitted by the model"
{
  "name": "litellm_web_search",
  "input": {
    "query": "latest stable Node.js release",
    "objective": "Find the most current stable Node.js release version and what changes were included in that release",
    "search_queries": ["latest stable Node.js release", "Node.js newest version changelog", "current Node.js LTS release"]
  }
}
```

```json title="Request LiteLLM sends to Parallel AI"
{
  "objective": "Find the most current stable Node.js release version and what changes were included in that release",
  "search_queries": ["latest stable Node.js release", "Node.js newest version changelog", "current Node.js LTS release"],
  "mode": "basic",
  "advanced_settings": {"max_results": 5}
}
```

The same tool call with a Tavily search tool results in Tavily `"query": "latest stable Node.js release"` being sent and nothing from the other two fields. For clients that had sent an Anthropic native `web_search_*` tool the `server_tool_use` block in the final response still only contains `query`.

## Supported Providers

Web search integration works with **all providers** that use:
- ✅ **Base HTTP Handler** (`BaseLLMHTTPHandler`)
- ✅ **OpenAI Completion Handler** (`OpenAIChatCompletion`)

### Providers Using Base HTTP Handler

| Provider | Status | Notes |
|----------|--------|-------|
| **OpenAI** | ✅ Supported | GPT-4, GPT-3.5, etc. |
| **Anthropic** | ✅ Supported | Claude models via HTTP handler |
| **MiniMax** | ✅ Supported | All MiniMax models |
| **Mistral** | ✅ Supported | Mistral AI models |
| **Cohere** | ✅ Supported | Command models |
| **Fireworks AI** | ✅ Supported | All Fireworks models |
| **Together AI** | ✅ Supported | All Together AI models |
| **Groq** | ✅ Supported | All Groq models |
| **Perplexity** | ✅ Supported | Perplexity models |
| **DeepSeek** | ✅ Supported | DeepSeek models |
| **xAI** | ✅ Supported | Grok models |
| **Hugging Face** | ✅ Supported | Inference API models |
| **OCI** | ✅ Supported | Oracle Cloud models |
| **Vertex AI** | ✅ Supported | Google Vertex AI models |
| **Bedrock** | ✅ Supported | AWS Bedrock models (converse_like route) |
| **Azure OpenAI** | ✅ Supported | Azure-hosted OpenAI models |
| **Sagemaker** | ✅ Supported | AWS Sagemaker models |
| **Databricks** | ✅ Supported | Databricks models |
| **DataRobot** | ✅ Supported | DataRobot models |
| **Hosted VLLM** | ✅ Supported | Self-hosted VLLM |
| **Heroku** | ✅ Supported | Heroku-hosted models |
| **RAGFlow** | ✅ Supported | RAGFlow models |
| **Compactif** | ✅ Supported | Compactif models |
| **Cometapi** | ✅ Supported | Comet API models |
| **A2A** | ✅ Supported | Agent-to-Agent models |
| **Bytez** | ✅ Supported | Bytez models |

### Providers Using OpenAI Handler

| Provider | Status | Notes |
|----------|--------|-------|
| **OpenAI** | ✅ Supported | Native OpenAI API |
| **Azure OpenAI** | ✅ Supported | Azure-hosted OpenAI |
| **OpenAI-Compatible** | ✅ Supported | Any OpenAI-compatible API |

## Configuration

### WebSearch Interception Parameters

| Parameter | Type | Required | Description | Example |
|-----------|------|----------|-------------|---------|
| `enabled_providers` | List[String] | No | Providers to intercept web search for. Omit to intercept Bedrock only. From v1.114.0 `[]` also means Bedrock only and `["*"]` intercepts all providers. Prior to v1.114.0 setting either one in `config.yaml` intercepted nothing. | `[openai, minimax, anthropic]` |
| `search_tool_name` | String | No | Specific search tool from `search_tools` config. If not set then uses the first available. | `perplexity-search` |
| `live_streaming` | Boolean | No | <SinceVersion v="1.118.0" /> Whether a streamed `/v1/messages` request streams live on providers that serve the Messages API natively. Defaults to `true`. Set `false` to have LiteLLM get the full answer before it sends anything, so a model failure at any point still reaches your router fallbacks. | `false` |

### Provider Values

Use these values in `enabled_providers`:

| Provider | Value | Provider | Value |
|----------|-------|----------|-------|
| OpenAI | `openai` | Anthropic | `anthropic` |
| MiniMax | `minimax` | Mistral | `mistral` |
| Cohere | `cohere` | Fireworks AI | `fireworks_ai` |
| Together AI | `together_ai` | Groq | `groq` |
| Perplexity | `perplexity` | DeepSeek | `deepseek` |
| xAI | `xai` | Hugging Face | `huggingface` |
| OCI | `oci` | Vertex AI | `vertex_ai` |
| Bedrock | `bedrock` | Azure | `azure` |
| Sagemaker | `sagemaker_chat` | Databricks | `databricks` |
| DataRobot | `datarobot` | VLLM | `hosted_vllm` |
| Heroku | `heroku` | RAGFlow | `ragflow` |
| Compactif | `compactif` | Cometapi | `cometapi` |
| A2A | `a2a` | Bytez | `bytez` |

### Intercept Every Provider

<SinceVersion v="1.114.0" />

Set `enabled_providers` to `["*"]` to intercept web search on all providers (those not in the table above included).

```yaml
litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers: ["*"]
    search_tool_name: tavily-search

search_tools:
  - search_tool_name: tavily-search
    litellm_params:
      search_provider: tavily
      api_key: os.environ/TAVILY_API_KEY
```

If a provider is intercepted (whether you named it or `"*"` matched it) a request with an Anthropic `web_search_*`, OpenAI `web_search`, OpenAI `web_search_preview` or `litellm_web_search` tool will use your configured search tool in place of the provider's own search. So will `web_search_options` on a `/v1/chat/completions` request to an OpenAI, Azure or ChatGPT model that LiteLLM is sending through the Responses API (e.g. an `openai/responses/` deployment). On other intercepted providers a `/v1/chat/completions` request with `web_search_options` will use your configured search tool when the model doesn't take `web_search_options` and will always do so for Claude on Bedrock <SinceVersion v="1.117.0" /> (first in `v1.117.0-rc.1`). LiteLLM will leave `web_search_options` alone if `additional_drop_params` lists `web_search_options`, if `tool_choice` is anything other than `auto` or a web search tool or if a `tool_permission` guardrail denies `web_search`. A `tool_choice` that forces a hosted search tool (e.g. `{"type": "web_search"}`) will force your configured search tool instead <SinceVersion v="1.117.0" /> (first in `v1.117.0-rc.1`). All other ways of turning on search (e.g. a Gemini `googleSearch` tool, a model that always searches) will continue to use the provider's own search.

<SinceVersion v="1.118.0" />

On those other providers a streamed request with `web_search_options` (or one with `drop_params` on the request, on the deployment or in `litellm_settings`) will only get the search when the model is able to call tools and the caller may use the search tool (see [Restrict Search Tool Access](../search/index.md#restrict-search-tool-access)). Otherwise LiteLLM will handle `web_search_options` as it would with interception off. The model will be able to call tools when LiteLLM's parameter list for its provider contains `tools` and its cost map entry has `supports_function_calling`. For a deployment the cost map doesn't list (e.g. a Bedrock application inference profile on a `bedrock/converse/` route), `model_info.base_model` or `model_info.supports_function_calling: true` is required. A deployment on a provider that LiteLLM keeps no parameter list for at all (e.g. Crusoe) also requires `allowed_openai_params: ["tools"]`. A streamed request that LiteLLM takes over in this way will get the entire answer in one chunk at the end even if the model ends up not searching. With `drop_params` on, a request with `web_search_options` can now cost a search and a second model call and with `additional_drop_params: ["web_search_options"]` on the deployment LiteLLM will keep dropping it instead. Prior to v1.118.0 LiteLLM would leave `web_search_options` alone on those providers whenever the request was streamed or had `drop_params` on.

If web search is the only tool in the `/v1/messages` request then LiteLLM will do the search and reply with the results (no model call). This is what Claude Code's search requests are expecting. This occurs on the providers that LiteLLM gets to via the chat completion translation (e.g. OpenAI, Azure, Gemini, Bedrock's Nova, Llama and `bedrock/converse/` routes) and on DashScope, Databricks and GitHub Copilot. The other providers that take the request in Anthropic's own format (e.g. Anthropic, DeepSeek, MiniMax, Tencent and Claude on Vertex AI, Azure AI and all the Bedrock routes except `bedrock/converse/`) still do the search and then answer with the model. This is the case for every provider we've intercepted, not just the ones that `"*"` adds.

## Search Providers

Configure which search provider to use. LiteLLM supports multiple search providers:

| Provider | `search_provider` Value | Environment Variable |
|----------|------------------------|----------------------|
| **Perplexity AI** | `perplexity` | `PERPLEXITYAI_API_KEY` |
| **Tavily** | `tavily` | `TAVILY_API_KEY` |
| **Exa AI** | `exa_ai` | `EXA_API_KEY` |
| **Brave Search** | `brave` | `BRAVE_API_KEY` |
| **Parallel AI** | `parallel_ai` | `PARALLEL_AI_API_KEY` |
| **Google PSE** | `google_pse` | `GOOGLE_PSE_API_KEY`, `GOOGLE_PSE_ENGINE_ID` |
| **DataForSEO** | `dataforseo` | `DATAFORSEO_LOGIN`, `DATAFORSEO_PASSWORD` |
| **Firecrawl** | `firecrawl` | `FIRECRAWL_API_KEY` |
| **SearXNG** | `searxng` | `SEARXNG_API_BASE` (required) |
| **Linkup** | `linkup` | `LINKUP_API_KEY` |
| **Serper** | `serper` | `SERPER_API_KEY` |
| **SearchAPI.io** | `searchapi` | `SEARCHAPI_API_KEY` |
| **Microsoft Web IQ** | `webiq` | `WEBIQ_API_KEY` |
| **Seltz** | `seltz` | `SELTZ_API_KEY` |
| **TinyFish** | `tinyfish` | `TINYFISH_API_KEY` |

See [Search Providers Documentation](../search/index.md) for full setup instructions.

## Complete Configuration Example

```yaml
model_list:
  # OpenAI
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  # MiniMax
  - model_name: minimax
    litellm_params:
      model: minimax/MiniMax-M2.1
      api_key: os.environ/MINIMAX_API_KEY

  # Anthropic
  - model_name: claude
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

  # Azure OpenAI
  - model_name: azure-gpt
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://my-azure.openai.azure.com
      api_key: os.environ/AZURE_API_KEY

litellm_settings:
  callbacks: ["websearch_interception"]
  websearch_interception_params:
    enabled_providers:
      - openai
      - minimax
      - anthropic
      - azure
    search_tool_name: perplexity-search

search_tools:
  - search_tool_name: perplexity-search
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY

  - search_tool_name: tavily-search
    litellm_params:
      search_provider: tavily
      api_key: os.environ/TAVILY_API_KEY

  - search_tool_name: parallel-search
    litellm_params:
      search_provider: parallel_ai
      api_key: os.environ/PARALLEL_API_KEY
```

To use Parallel Search, set `search_tool_name: parallel-search` in `websearch_interception_params`.

## Usage Examples

### Python SDK

```python
import litellm

# Configure callbacks
litellm.callbacks = ["websearch_interception"]

# Make completion with web search tool
response = await litellm.acompletion(
    model="{{openai_large}}",
    messages=[
        {"role": "user", "content": "What are the latest AI news?"}
    ],
    tools=[
        {
            "type": "function",
            "function": {
                "name": "litellm_web_search",
                "description": "Search the web for current information",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "query": {
                            "type": "string",
                            "description": "Search query"
                        }
                    },
                    "required": ["query"]
                }
            }
        }
    ]
)

print(response.choices[0].message.content)
```

### Proxy Server

```bash
# Start proxy with config
litellm --config config.yaml

# Make request
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_large}}",
    "messages": [
      {"role": "user", "content": "What is the weather in San Francisco?"}
    ],
    "tools": [
      {
        "type": "function",
        "function": {
          "name": "litellm_web_search",
          "description": "Search the web",
          "parameters": {
            "type": "object",
            "properties": {
              "query": {"type": "string"}
            },
            "required": ["query"]
          }
        }
      }
    ]
  }'
```

## How Search Tool Selection Works

1. **If `search_tool_name` is specified** → Uses that specific search tool
2. **If `search_tool_name` is not specified** → Uses first search tool in `search_tools` list

```yaml
search_tools:
  - search_tool_name: perplexity-search  # ← This will be used if no search_tool_name specified
    litellm_params:
      search_provider: perplexity
      api_key: os.environ/PERPLEXITY_API_KEY

  - search_tool_name: tavily-search
    litellm_params:
      search_provider: tavily
      api_key: os.environ/TAVILY_API_KEY
```

## Troubleshooting

### Web Search Not Working

1. **Check provider is enabled**:
   ```yaml
   enabled_providers:
     - openai  # Make sure your provider is in this list
   ```

2. **Verify search tool is configured**:
   ```yaml
   search_tools:
     - search_tool_name: perplexity-search
       litellm_params:
         search_provider: perplexity
         api_key: os.environ/PERPLEXITY_API_KEY
   ```

3. **Check API keys are set**:
   ```bash
   export PERPLEXITY_API_KEY=your-key
   ```

4. **Enable debug logging**:
   ```python
   litellm.set_verbose = True
   ```

### Common Issues

**Issue**: Model returns tool_calls instead of final answer
- **Cause**: Provider not in `enabled_providers` list
- **Solution**: Add provider to `enabled_providers`

**Issue**: "No search tool configured" error
- **Cause**: No search tools in `search_tools` config
- **Solution**: Add at least one search tool configuration

**Issue**: "Invalid function arguments json string" error (MiniMax)
- **Cause**: Fixed in latest version - arguments weren't properly JSON serialized
- **Solution**: Update to latest LiteLLM version

## Related Documentation

- [Search Providers](../search/index.md) - Detailed search provider setup
- [Claude Code WebSearch](../tutorials/claude_code_websearch.md) - Using with Claude Code
- [Tool Calling](../completion/function_call.md) - General tool calling documentation
- [Callbacks](../observability/custom_callback.md) - Custom callback documentation

## Technical Details

### Architecture

Web search integration is implemented as a custom callback (`WebSearchInterceptionLogger`) that:

1. **Pre-request Hook**: Converts native web search tools to LiteLLM standard format
2. **Post-response Hook**: Detects web search tool calls in responses
3. **Agentic Loop**: Executes searches and makes follow-up requests automatically

### Supported APIs

- ✅ **Chat Completions API** (OpenAI format)
- ✅ **Anthropic Messages API** (Anthropic format)
- ✅ **Streaming**
- ✅ **Non-streaming**

With `stream: true` on `/v1/messages` a deployment served via the provider's own Messages API (e.g. Claude on Anthropic, Bedrock Invoke or Vertex AI, Claude on GitHub Copilot) streams live <SinceVersion v="1.118.0" />, and text comes as the model generates it. When the model does a search it's the LiteLLM that holds back the internal `litellm_web_search` tool call, performs the search and then streams the search result blocks and the subsequent answer. Deployments that LiteLLM is translating for `/v1/messages` (such as OpenAI, Gemini and Bedrock Converse) and all streaming `/v1/chat/completions` requests are sent directly to the provider without streaming and LiteLLM returns the full answer as a stream.

### Response Format Detection

The handler automatically detects response format:
- **OpenAI format**: `tool_calls` in assistant message
- **Anthropic format**: `tool_use` blocks in content

### Performance

- **Latency**: Adds one additional LLM call (follow-up request with search results)
- **Caching**: Search results can be cached (depends on search provider)
- **Parallel Searches**: Multiple search queries executed in parallel

## Contributing

Found a bug or want to add support for a new provider? Head over to our [Contributing Guide](https://github.com/BerriAI/litellm/blob/main/.github/CONTRIBUTING.md).
