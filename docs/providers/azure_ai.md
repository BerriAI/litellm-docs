---
title: "Azure AI Foundry (AI Studio) API with LiteLLM"
sidebar_label: "Azure AI"
description: "Call Command R, Mistral Large, Jamba and Claude on Azure AI Foundry (formerly AI Studio) from the Python SDK or AI Gateway, with tool calling and rerank."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Azure AI Studio

LiteLLM supports all models on Azure AI Studio


## Usage

<Tabs>
<TabItem value="sdk" label="SDK">

### ENV VAR
```python
import os 
os.environ["AZURE_AI_API_KEY"] = ""
os.environ["AZURE_AI_API_BASE"] = ""
```

### Example Call

```python
from litellm import completion
import os
## set ENV variables
os.environ["AZURE_AI_API_KEY"] = "azure ai key"
os.environ["AZURE_AI_API_BASE"] = "azure ai base url" # e.g.: https://Mistral-large-dfgfj-serverless.eastus2.inference.ai.azure.com/

# predibase llama-3 call
response = completion(
    model="azure_ai/command-r-plus", 
    messages = [{ "content": "Hello, how are you?","role": "user"}]
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

1. Add models to your config.yaml

  ```yaml
  model_list:
    - model_name: command-r-plus
      litellm_params:
        model: azure_ai/command-r-plus
        api_key: os.environ/AZURE_AI_API_KEY
        api_base: os.environ/AZURE_AI_API_BASE
  ```



2. Start the proxy 

  ```bash
  $ litellm --config /path/to/config.yaml --debug
  ```

3. Send Request to LiteLLM Proxy Server

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import openai
  client = openai.OpenAI(
      api_key="sk-<your-litellm-api-key>",             # pass litellm proxy key, if you're using virtual keys
      base_url="http://0.0.0.0:4000" # litellm-proxy-base url
  )

  response = client.chat.completions.create(
      model="command-r-plus",
      messages = [
        {
            "role": "system",
            "content": "Be a good human!"
        },
        {
            "role": "user",
            "content": "What do you know about earth?"
        }
    ]
  )

  print(response)
  ```

  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://0.0.0.0:4000/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "command-r-plus",
      "messages": [
        {
            "role": "system",
            "content": "Be a good human!"
        },
        {
            "role": "user",
            "content": "What do you know about earth?"
        }
        ],
  }'
  ```
  </TabItem>

  </Tabs>


</TabItem>

</Tabs>

## Foundry project and `/openai/v1` endpoints

<SinceVersion v="1.112.0" />

`api_base` can point at a Foundry resource, at its `/openai/v1` endpoint, or at a Foundry project. LiteLLM chooses the chat route based on the shape of `api_base`. The 1.108 LTS line has this routing from v1.108.16.

| `api_base` | Chat route |
|---|---|
| `https://<resource>.services.ai.azure.com` | `/models/chat/completions` |
| `https://<resource>.services.ai.azure.com/openai/v1` | `/openai/v1/chat/completions` |
| `https://<resource>.services.ai.azure.com/api/projects/<project>` | `/api/projects/<project>/openai/v1/chat/completions` |

An OpenAI model which answers `400 Unknown model` (`code: unknown_model`) on a resource root can make use of the `/openai/v1` base instead.

On a project endpoint LiteLLM sends no `api-version` as that route will reject any value. It sends the key as `Authorization: Bearer` so that `api_key` can contain either an API key or a Microsoft Entra token. With no `api_key`, every route in the table will use a token from the credentials in [Keyless auth with Microsoft Entra ID](#keyless-auth-with-microsoft-entra-id). A service principal will get a token for `https://ai.azure.com/.default` unless `azure_scope` or `AZURE_SCOPE` specifies a different scope. A gateway in front of a project will also work as long as its path terminates at `/api/projects/<project>` or continues with `/openai`, `/models` or `/v1`. LiteLLM will preserve the gateway's query parameters (e.g. `subscription-key`) and will only drop `api-version`.

On a resource `/openai/v1` endpoint LiteLLM sends the key in the `api-key` header and passes through any `api_version` you set, such as `preview`.

An OpenAI model such as `azure_ai/gpt-4.1` on a `<resource>.openai.azure.com/openai/v1` or `<resource>.cognitiveservices.azure.com/openai/v1` base goes through the [Azure OpenAI](./azure/azure.md) provider, and its spend is logged under `azure`.

On any Azure OpenAI `/openai/v1` base, an entry with no `api_version` uses the Azure OpenAI v1 API for chat, embeddings, and image generation, even if `AZURE_API_VERSION` holds a dated version.

```yaml
model_list:
  - model_name: gpt-4.1
    litellm_params:
      model: azure_ai/gpt-4.1
      api_base: https://my-resource.services.ai.azure.com/api/projects/my-project
      api_key: os.environ/AZURE_AI_API_KEY
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model": "gpt-4.1", "messages": [{"role": "user", "content": "What is 2+2? Answer in one word."}]}'
```

LiteLLM sends the request to `https://my-resource.services.ai.azure.com/api/projects/my-project/openai/v1/chat/completions`, and the response's message content is `Four`. The same entry also serves `/v1/responses` and `/v1/messages`.

## Keyless auth with Microsoft Entra ID

If there's no `api_key` on the entry and the proxy environment has no Azure key (i.e. no `AZURE_AI_API_KEY`, `AZURE_API_KEY` or `AZURE_OPENAI_API_KEY`), LiteLLM will sign the `azure_ai/` chat completions, Responses and Claude requests with a Microsoft Entra ID token. It works the same way for OpenAI and other models as it does for [Claude on Foundry](./azure/azure_anthropic.md) so a proxy on AKS or an Azure VM can call Foundry using its workload identity or managed identity and no Foundry key.

The smallest config turns on `enable_azure_ad_token_refresh` which then pulls the credential from the environment. A service principal in `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET` always comes first (with or without the flag) and `AZURE_CREDENTIAL` doesn't change that at all so leave `AZURE_CLIENT_SECRET` unset when the proxy is going to use its workload or managed identity (which will still read `AZURE_CLIENT_ID` and `AZURE_TENANT_ID`). Workload identity is used when `AZURE_FEDERATED_TOKEN_FILE` is set (AKS sets this) and user-assigned managed identity when only `AZURE_CLIENT_ID` is set. Otherwise LiteLLM will use `DefaultAzureCredential` which will find a system-assigned managed identity or an `az login` session. Set `AZURE_CREDENTIAL` to force one (e.g. `DefaultAzureCredential`). `ManagedIdentityCredential` there requires `AZURE_CLIENT_ID` and `ClientSecretCredential` requires all three of the service principal variables.

```yaml
model_list:
  - model_name: foundry-gpt
    litellm_params:
      model: azure_ai/<deployment>
      api_base: https://<resource>.services.ai.azure.com

litellm_settings:
  enable_azure_ad_token_refresh: true
```

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"model": "foundry-gpt", "messages": [{"role": "user", "content": "What is 2+2? Answer in one word."}]}'
```

LiteLLM gets a token for `https://cognitiveservices.azure.com/.default`, sends it as `Authorization: Bearer` to `https://<resource>.services.ai.azure.com/models/chat/completions` and the response message content is `Four`. `POST /v1/responses` with the same `model` goes to `/openai/v1/responses` and responds in the same way (streamed or not). Set `azure_scope` on the entry or `AZURE_SCOPE` to ask for a token with a different scope. In the Python SDK, set `litellm.enable_azure_ad_token_refresh = True` and omit `api_key`.

From v1.112.0 (v1.108.16 on the 1.108 LTS line) an OpenAI model can also make use of the resource's `/openai/v1` endpoint and LiteLLM then forwards the chat to `/openai/v1/chat/completions` with the same token.

```yaml
model_list:
  - model_name: foundry-gpt
    litellm_params:
      model: azure_ai/<deployment>
      api_base: https://<resource>.services.ai.azure.com/openai/v1

litellm_settings:
  enable_azure_ad_token_refresh: true
```

Use this `api_base` when chatting on the resource root answers `400 Unknown model` (`code: unknown_model`) for a deployment, or when the identity has only the Cognitive Services OpenAI User role (as the role table below indicates).

### Credentials LiteLLM accepts

| Credential | On the entry | In the environment | Needs `enable_azure_ad_token_refresh` |
|---|---|---|---|
| Workload identity, managed identity, or `az login` | Nothing | What the identity sets, such as `AZURE_CLIENT_ID` and `AZURE_FEDERATED_TOKEN_FILE` on AKS | Yes |
| Service principal | `tenant_id`, `client_id`, `client_secret` | `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` | No |
| A token you fetched yourself | `azure_ad_token` | `AZURE_AD_TOKEN` | No, but the flag or a service principal in the environment overrides it |

LiteLLM can't refresh the token you pass in so requests will fail once it's expired. Prior to v1.110.0 (v1.108.16 on the 1.108 LTS line) an `azure_ad_token` on the entry will also return a 400 on chat so you'll need to use a service principal there on the older versions. [Workload identity credentials](../proxy/model_management.md#workload-identity-credentials) covers an OIDC federated token in `azure_ad_token` and the [Azure OpenAI page](./azure/azure.md#entra-id---use-client_id-username-password) covers a username with password.

### Which credential wins

An `api_key` on the entry always wins. From v1.115.0 onwards Entra credentials on the entry itself (`azure_ad_token` or all three of `tenant_id`, `client_id` and `client_secret`) will win over every key in the environment. LiteLLM will drop a static `azure_ad_token` on the entry when `enable_azure_ad_token_refresh` is on or when a service principal is in the environment and will use that identity instead. So on such a proxy give the entry its own service principal. An `oidc/` reference with `tenant_id` and `client_id` will continue to work with the flag on, but won't work with `AZURE_CLIENT_SECRET` in the environment as LiteLLM will then pair that secret with the entry's `client_id` and ask Entra for a client secret token. Otherwise a key in the proxy's environment will win over `DefaultAzureCredential`, `AZURE_AD_TOKEN` and a service principal set only in the environment. `AZURE_AI_API_KEY` wins that way on chat completions and Responses and `AZURE_API_KEY` and `AZURE_OPENAI_API_KEY` (the [Azure OpenAI](./azure/azure.md) provider's keys) win on chat completions and Claude. In the Python SDK `litellm.api_key` and `litellm.azure_key` will win in the same way. So leave all of those unset on a keyless proxy and give any keyed `azure/` or `azure_ai/` entries on the same proxy their key with `api_key: os.environ/<a variable of your own>`.

### Role the identity needs

Each Foundry route checks a different data action, so the identity needs a role on the resource that grants it the permissions it needs for the actions it performs.

| Request | Foundry route | Data action | Built-in roles that grant it |
|---|---|---|---|
| Chat, resource `api_base` | `/models/chat/completions` | `Microsoft.CognitiveServices/accounts/MaaS/chat/completions/action` | Cognitive Services User, Foundry User |
| Chat, `/openai/v1` `api_base` | `/openai/v1/chat/completions` | `Microsoft.CognitiveServices/accounts/OpenAI/deployments/chat/completions/action` | Cognitive Services OpenAI User, Cognitive Services User, Foundry User |
| Responses, resource or `/openai/v1` `api_base` | `/openai/v1/responses` | `Microsoft.CognitiveServices/accounts/OpenAI/responses/write` | Cognitive Services OpenAI User, Cognitive Services User, Foundry User |
| Chat, project `api_base` | `/api/projects/<project>/openai/v1/chat/completions` | `Microsoft.CognitiveServices/accounts/OpenAI/deployments/chat/completions/action` | Cognitive Services OpenAI User, Cognitive Services User, Foundry User |
| Responses, project `api_base` | `/api/projects/<project>/openai/v1/responses` | `Microsoft.CognitiveServices/accounts/AIServices/agents/write` | Cognitive Services User, Foundry User |
| Claude | `/anthropic/v1/messages` | `Microsoft.CognitiveServices/accounts/AIServices/providers/action` | Cognitive Services User, Foundry User |

An identity with just Cognitive Services OpenAI User gets a 401 on chat against a resource `api_base` and a 401 on Claude and a 403 on Responses against a project. The other routes work fine. Grant it Cognitive Services User (or for OpenAI models set `api_base` to `https://<resource>.services.ai.azure.com/openai/v1`).

## Passing additional params - max_tokens, temperature 
See all litellm.completion supported params [here](../completion/input.md#translated-openai-params)

```python
# !uv add litellm
from litellm import completion
import os
## set ENV variables
os.environ["AZURE_AI_API_KEY"] = "azure ai api key"
os.environ["AZURE_AI_API_BASE"] = "azure ai api base"

# command r plus call
response = completion(
    model="azure_ai/command-r-plus", 
    messages = [{ "content": "Hello, how are you?","role": "user"}],
    max_tokens=20,
    temperature=0.5
)
```

**proxy**

```yaml
  model_list:
    - model_name: command-r-plus
      litellm_params:
        model: azure_ai/command-r-plus
        api_key: os.environ/AZURE_AI_API_KEY
        api_base: os.environ/AZURE_AI_API_BASE
        max_tokens: 20
        temperature: 0.5
```



2. Start the proxy 

  ```bash
  $ litellm --config /path/to/config.yaml
  ```

3. Send Request to LiteLLM Proxy Server

  <Tabs>

  <TabItem value="openai" label="OpenAI Python v1.0.0+">

  ```python
  import openai
  client = openai.OpenAI(
      api_key="sk-<your-litellm-api-key>",             # pass litellm proxy key, if you're using virtual keys
      base_url="http://0.0.0.0:4000" # litellm-proxy-base url
  )

  response = client.chat.completions.create(
      model="mistral",
      messages = [
          {
              "role": "user",
              "content": "what llm are you"
          }
      ],
  )

  print(response)
  ```
  </TabItem>

  <TabItem value="curl" label="curl">

  ```shell
  curl --location 'http://0.0.0.0:4000/chat/completions' \
      --header "Authorization: Bearer $LITELLM_API_KEY" \
      --header 'Content-Type: application/json' \
      --data '{
      "model": "mistral",
      "messages": [
          {
          "role": "user",
          "content": "what llm are you"
          }
      ],
  }'
  ```
  </TabItem>

  </Tabs>

## Function Calling 

<Tabs>
<TabItem value="sdk" label="SDK">

```python
from litellm import completion

# set env
os.environ["AZURE_AI_API_KEY"] = "your-api-key"
os.environ["AZURE_AI_API_BASE"] = "your-api-base"

tools = [
    {
        "type": "function",
        "function": {
            "name": "get_current_weather",
            "description": "Get the current weather in a given location",
            "parameters": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "The city and state, e.g. San Francisco, CA",
                    },
                    "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
                },
                "required": ["location"],
            },
        },
    }
]
messages = [{"role": "user", "content": "What's the weather like in Boston today?"}]

response = completion(
    model="azure_ai/mistral-large-latest",
    messages=messages,
    tools=tools,
    tool_choice="auto",
)
# Add any assertions, here to check response args
print(response)
assert isinstance(response.choices[0].message.tool_calls[0].function.name, str)
assert isinstance(
    response.choices[0].message.tool_calls[0].function.arguments, str
)

```

</TabItem>

<TabItem value="proxy" label="PROXY">

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
-H "Content-Type: application/json" \
-H "Authorization: Bearer $YOUR_API_KEY" \
-d '{
  "model": "mistral",
  "messages": [
    {
      "role": "user",
      "content": "What'\''s the weather like in Boston today?"
    }
  ],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "get_current_weather",
        "description": "Get the current weather in a given location",
        "parameters": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "The city and state, e.g. San Francisco, CA"
            },
            "unit": {
              "type": "string",
              "enum": ["celsius", "fahrenheit"]
            }
          },
          "required": ["location"]
        }
      }
    }
  ],
  "tool_choice": "auto"
}'

```

</TabItem>
</Tabs>

## Supported Models

LiteLLM supports **ALL** azure ai models. Here's a few examples:

| Model Name               | Function Call                                                                                                                                                      |
|--------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Cohere command-r-plus | `completion(model="azure_ai/command-r-plus", messages)` | 
| Cohere command-r | `completion(model="azure_ai/command-r", messages)` | 
| mistral-large-latest | `completion(model="azure_ai/mistral-large-latest", messages)` | 
| AI21-Jamba-Instruct | `completion(model="azure_ai/ai21-jamba-instruct", messages)` | 

## Latest model aliases

<SinceVersion v="1.109.0" />

`azure_ai/<family>-latest` names follow a model family as LiteLLM moves them to newer models, so your application keeps one model string. Use them like any other Azure AI Foundry model name. LiteLLM sends Azure AI Foundry the current target model and bills at that model's price. See [Latest model aliases](../model_latest_aliases.md) for how aliases work and the full list across providers.

| Alias | Model family |
| --- | --- |
| `azure_ai/gpt-luna-latest` | GPT Luna |
| `azure_ai/gpt-sol-latest` | GPT Sol |
| `azure_ai/gpt-terra-latest` | GPT Terra |
| `azure_ai/gpt-astra-latest` | GPT Astra |
| `azure_ai/gpt-mini-latest` | GPT Mini |
| `azure_ai/claude-opus-latest` | Claude Opus |
| `azure_ai/claude-sonnet-latest` | Claude Sonnet |
| `azure_ai/claude-haiku-latest` | Claude Haiku |
| `azure_ai/claude-fable-latest` | Claude Fable |
| `azure_ai/grok-latest` | Grok |
| `azure_ai/kimi-latest` | Kimi |
| `azure_ai/glm-latest` | GLM |
| `azure_ai/glm-flash-latest` | GLM Flash |
| `azure_ai/deepseek-pro-latest` | DeepSeek Pro |
| `azure_ai/deepseek-flash-latest` | DeepSeek Flash |
| `azure_ai/minimax-latest` | MiniMax |

## Usage - Azure Anthropic (Azure Foundry Claude)

LiteLLM funnels Azure Claude deployments through the `azure_ai/` provider so Claude Opus models on Azure Foundry keep working with Tool Search, Effort, streaming, and the rest of the advanced feature set. Point `AZURE_AI_API_BASE` to `https://<resource>.services.ai.azure.com/anthropic` (LiteLLM appends `/v1/messages` automatically) and authenticate with `AZURE_AI_API_KEY` or an Azure AD token.

<Tabs>
<TabItem value="sdk" label="LiteLLM Python SDK">

```python
import os
from litellm import completion

# Configure Azure credentials
os.environ["AZURE_AI_API_KEY"] = "your-azure-ai-api-key"
os.environ["AZURE_AI_API_BASE"] = "https://my-resource.services.ai.azure.com/anthropic"

response = completion(
    model="azure_ai/{{anthropic_large}}",
    messages=[{"role": "user", "content": "Explain how Azure Anthropic hosts Claude Opus differently from the public Anthropic API."}],
    max_tokens=1200,
    temperature=0.7,
    stream=True,
)

for chunk in response:
    if chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
```

</TabItem>
<TabItem value="proxy" label="LiteLLM Proxy">

**1. Set environment variables**

```bash
export AZURE_AI_API_KEY="your-azure-ai-api-key"
export AZURE_AI_API_BASE="https://my-resource.services.ai.azure.com/anthropic"
```

**2. Configure the proxy**

```yaml
model_list:
  - model_name: claude-4-azure
    litellm_params:
      model: azure_ai/{{anthropic_large}}
      api_key: os.environ/AZURE_AI_API_KEY
      api_base: os.environ/AZURE_AI_API_BASE
```

**3. Start LiteLLM**

```bash
litellm --config /path/to/config.yaml
```

**4. Test the Azure Claude route**

```bash
curl --location 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --header 'Authorization: Bearer $LITELLM_KEY' \
  --data '{
    "model": "claude-4-azure",
    "messages": [
      {
        "role": "user",
        "content": "How do I use Claude Opus 4 via Azure Anthropic in LiteLLM?"
      }
    ],
    "max_tokens": 1024
  }'
```

</TabItem>
</Tabs>



## Rerank Endpoint

### Usage



<Tabs>
<TabItem value="sdk" label="LiteLLM SDK Usage">

```python
from litellm import rerank
import os

os.environ["AZURE_AI_API_KEY"] = "sk-.."
os.environ["AZURE_AI_API_BASE"] = "https://.."

query = "What is the capital of the United States?"
documents = [
    "Carson City is the capital city of the American state of Nevada.",
    "The Commonwealth of the Northern Mariana Islands is a group of islands in the Pacific Ocean. Its capital is Saipan.",
    "Washington, D.C. is the capital of the United States.",
    "Capital punishment has existed in the United States since before it was a country.",
]

response = rerank(
    model="azure_ai/cohere-rerank-v3.5",
    query=query,
    documents=documents,
    top_n=3,
)
print(response)
```
</TabItem>

<TabItem value="proxy" label="LiteLLM Proxy Usage">

LiteLLM provides an cohere api compatible `/rerank` endpoint for Rerank calls.

**Setup**

Add this to your litellm proxy config.yaml

```yaml
model_list:
  - model_name: Salesforce/Llama-Rank-V1
    litellm_params:
      model: together_ai/Salesforce/Llama-Rank-V1
      api_key: os.environ/TOGETHERAI_API_KEY
  - model_name: cohere-rerank-v3.5
    litellm_params:
      model: azure_ai/cohere-rerank-v3.5
      api_key: os.environ/AZURE_AI_API_KEY
      api_base: os.environ/AZURE_AI_API_BASE
```

Start litellm

```bash
litellm --config /path/to/config.yaml

# RUNNING on http://0.0.0.0:4000
```

Test request

```bash
curl http://0.0.0.0:4000/rerank \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "cohere-rerank-v3.5",
    "query": "What is the capital of the United States?",
    "documents": [
        "Carson City is the capital city of the American state of Nevada.",
        "The Commonwealth of the Northern Mariana Islands is a group of islands in the Pacific Ocean. Its capital is Saipan.",
        "Washington, D.C. is the capital of the United States.",
        "Capital punishment has existed in the United States since before it was a country."
    ],
    "top_n": 3
  }'
```

</TabItem>
</Tabs>

