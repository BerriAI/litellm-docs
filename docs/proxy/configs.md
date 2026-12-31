---
title: YAML configuration
sidebar_label: YAML
description: Configure LiteLLM models, routing, logging, and server settings in config.yaml.
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import SinceVersion from '@site/src/components/SinceVersion';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# YAML configuration {#configyaml}

Use `config.yaml` to define models, provider credentials, routing, logging, and server settings. Keep the file with your deployment configuration. Use environment variables for secrets.

This guide covers the main sections and examples. The [settings reference](./config_settings.md) lists all options. Use [file management](./config_management.md) to split the configuration into files. See the [CLI reference](./cli.md) for startup flags. The [Configuration overview](./configuration/overview.md) helps you choose YAML, the Admin UI, the Management API, or Terraform.

<GitHubSourceCard
  items={[
    {
      title: 'Example config.yaml Files',
      path: 'litellm/proxy/example_config_yaml',
      description: 'Browse working YAML templates for providers, routing, caching, and auth.',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/proxy/example_config_yaml',
    },
    {
      title: 'Proxy Config Types',
      path: 'litellm/types/proxy',
      description: 'Inspect the Pydantic schemas that validate proxy configuration fields.',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/types/proxy',
    },
  ]}
/>

| Param Name           | Description                                                   |
|----------------------|---------------------------------------------------------------|
| `model_list`         | List of supported models on the server, with model-specific configs |
| `router_settings`   | litellm Router settings, example `routing_strategy="least-busy"` [**see all**](./config_settings#router_settings---reference)|
| `litellm_settings`   | litellm Module settings, example `litellm.drop_params=True`, `litellm.set_verbose=True`, `litellm.api_base`, `litellm.cache` [**see all**](./config_settings#litellm_settings---reference)|
| `general_settings`   | Server settings, example setting `master_key: sk-my_special_key` [**see all**](./config_settings#general_settings---reference)|
| `environment_variables`   | Environment Variables example, `REDIS_HOST`, `REDIS_PORT` [**see all**](./config_settings#environment-variables---reference)|

**Complete list:** Open the API reference at your proxy URL and search for `config.yaml`.


## Quick Start 

Set a model alias for your deployments. 

In the `config.yaml` the model_name parameter is the user-facing name to use for your deployment. 

In the config below:
- `model_name`: the name to pass TO litellm from the external client  
- `litellm_params.model`: the model string passed to the litellm.completion() function

E.g.: 
- `model=vllm-models` will route to `openai/facebook/opt-125m`. 
- `model={{openai_large}}` will load balance between `azure/{{openai_large}}-eu` and `azure/{{openai_large}}-ca`

```yaml
model_list:
  - model_name: {{openai_large}} ### RECEIVED MODEL NAME ###
    litellm_params: # all params accepted by litellm.completion() - https://docs.litellm.ai/docs/completion/input
      model: azure/{{openai_large}}-eu ### MODEL NAME sent to `litellm.completion()` ###
      api_base: https://my-endpoint-europe-berri-992.openai.azure.com/
      api_key: "os.environ/AZURE_API_KEY_EU" # does os.getenv("AZURE_API_KEY_EU")
      rpm: 6      # [OPTIONAL] Rate limit for this deployment: in requests per minute (rpm)
  - model_name: bedrock-claude-v1 
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}-ca
      api_base: https://my-endpoint-canada-berri992.openai.azure.com/
      api_key: "os.environ/AZURE_API_KEY_CA"
      rpm: 6
  - model_name: anthropic-claude
    litellm_params: 
      model: bedrock/us.anthropic.{{anthropic}}
      ### [OPTIONAL] SET AWS REGION ###
      aws_region_name: us-east-1
  - model_name: vllm-models
    litellm_params:
      model: openai/facebook/opt-125m # the `openai/` prefix tells litellm it's openai compatible
      api_base: http://0.0.0.0:4000/v1
      api_key: none
      rpm: 1440
    model_info: 
      version: 2
  
  # Use this if you want to make requests to `{{anthropic}}`,`{{anthropic_large}}` without defining them on the config.yaml
  # Default models
  # Works for ALL Providers and needs the default provider credentials in .env
  - model_name: "*" 
    litellm_params:
      model: "*"

litellm_settings: # module level litellm settings - https://github.com/BerriAI/litellm/blob/main/litellm/__init__.py
  drop_params: True
  success_callback: ["langfuse"] # OPTIONAL - if you want to start sending LLM Logs to Langfuse. Make sure to set `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` in your env

general_settings: 
  master_key: os.environ/LITELLM_MASTER_KEY # [OPTIONAL] Only use this if you to require all calls to contain this key (Authorization: Bearer $LITELLM_API_KEY)
  alerting: ["slack"] # [OPTIONAL] If you want Slack Alerts for Hanging LLM requests, Slow llm responses, Budget Alerts. Make sure to set `SLACK_WEBHOOK_URL` in your env
```
:::info

For more provider-specific info, [go here](../providers/)

:::

#### Step 2: Start Proxy with config

```shell
$ litellm --config /path/to/config.yaml
```

:::tip

Run with `--detailed_debug` if you need detailed debug logs 

```shell
$ litellm --config /path/to/config.yaml --detailed_debug
```

:::

#### Step 3: Test it

Sends request to model where `model_name={{openai_large}}` on config.yaml. 

If multiple with `model_name={{openai_large}}` does [Load Balancing](https://docs.litellm.ai/docs/proxy/load_balancing)

**[Langchain, OpenAI SDK Usage Examples](../proxy/user_keys#request-format)**

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
--header 'Content-Type: application/json' \
--data ' {
      "model": "{{openai_large}}",
      "messages": [
        {
          "role": "user",
          "content": "what llm are you"
        }
      ]
    }
'
```

## Check your config before you deploy

<SinceVersion v="1.118.0" />

The config linter reads a `config.yaml` without starting the proxy and reports problems such as misspelled keys, unknown routing strategies, fallbacks that point to a model group not in `model_list`, and environment variables that are not set. It is included in the `litellm` pip package and the proxy Docker image.

```shell
python -m litellm.proxy.lint_config config.yaml
```

Each finding gives the line, the severity and the setting.

```text
config.yaml:7: warning: litellm_settings.drop_parms: unknown key, did you mean "drop_params"?
0 error(s), 1 warning(s)
```

The command exits with code 1 when it finds an error and code 0 otherwise, so you can run it in CI.

| Flag | Description |
|------|-------------|
| `--strict` | Exit with code 1 on warnings as well as errors. |
| `--require-explicit-prices` | Report an error when a model leaves out a price that LiteLLM's model cost map has for it. |

## config.yaml vs database settings

<SinceVersion v="1.103.0" />

Settings in `general_settings`, `router_settings`, `litellm_settings`, and `environment_variables` are owned key by key. A key you declare in `config.yaml` is owned by the file, and the proxy always runs with the file's value. A key the file does not declare is owned by the database. Once `store_model_in_db` is enabled (via `general_settings.store_model_in_db: true` or `STORE_MODEL_IN_DB="True"`), the Admin UI and the `/config/update` API write those keys into the `LiteLLM_Config` table, and the proxy applies them on startup and on every config refresh.

Writes to a config-owned key are refused. Changing one from the Admin UI, `/config/update`, or `/config/field/update` returns a 400 that names the key, its section, whether a value already stored in the database for it is being ignored, and how to resolve it. This is the response from `/config/field/update`:

```json
{
  "detail": {
    "error": "general_settings key 'store_model_in_db' is set in the config file and cannot be changed here.",
    "keys": ["store_model_in_db"],
    "section": "general_settings",
    "stored_database_values_ignored": [],
    "resolution": "edit /app/config.yaml to change it, or remove it from the file to let the database own it"
  }
}
```

`/config/update` returns the same fields inside `error.message`. When the database already holds a value for the key, the error adds that the stored value is ignored and will never be applied, and lists the key in `stored_database_values_ignored`.

A request that resends the value the file already holds is accepted, since it changes nothing. If the database still holds a value for a key the file now declares, for example one saved from the UI before you added the key to the YAML, that stored value is ignored and never applied. To change a config-owned key, edit `config.yaml` and restart or reload. To hand a key over to the UI, remove it from `config.yaml`, after which the database value (if any) takes effect.

The ownership rule applies to those four settings sections only. `model_list` is not merged this way, since models added through the UI or API are stored in `LiteLLM_ProxyModelTable` and served alongside your YAML models, meaning a database model never replaces a same-named YAML entry but becomes an additional deployment that gets load balanced with it (see [Model Management](./model_management.md)). With `store_model_in_db` off, the database is never read for config, so your `config.yaml` is fully authoritative.

Before v1.103.0 the precedence was the reverse. The proxy deep-merged the database rows over `config.yaml`, so the database value won on any key that existed in both places, and editing that key in the YAML and restarting did not change the running value. If you run an older version, change UI-written keys in the UI (or delete the row from `LiteLLM_Config`) rather than in the file.

## LLM configs `model_list`

### Model-specific params (API Base, Keys, Temperature, Max Tokens, Organization, Headers etc.)
You can use the config to save model-specific information like api_base, api_key, temperature, max_tokens, etc. 

[**All input params**](https://docs.litellm.ai/docs/completion/input#input-params-1)

**Step 1**: Create a `config.yaml` file. The deployments that set `temperature` use gpt-5.4-mini, since the newer default OpenAI models only accept a temperature of 1 unless reasoning is turned off.
```yaml keep-model-ids
model_list:
  - model_name: gpt-4-team1
    litellm_params: # params for litellm.completion() - https://docs.litellm.ai/docs/completion/input#input---request-body
      model: azure/chatgpt-v-2
      api_base: https://openai-gpt-4-test-v-1.openai.azure.com/
      api_version: "2023-05-15"
      azure_ad_token: eyJ0eXAiOiJ
      seed: 12
      max_tokens: 20
  - model_name: gpt-4-team2
    litellm_params:
      model: azure/gpt-5.4-mini
      api_key: sk-123
      api_base: https://openai-gpt-4-test-v-2.openai.azure.com/
      temperature: 0.2
  - model_name: openai-gpt-5.4-mini
    litellm_params:
      model: openai/gpt-5.4-mini
      extra_headers: {"AI-Resource Group": "ishaan-resource"}
      api_key: sk-123
      organization: org-ikDc4ex8NB
      temperature: 0.2
  - model_name: mistral-7b
    litellm_params:
      model: ollama/mistral
      api_base: your_ollama_api_base
```

**Step 2**: Start server with config

```shell
$ litellm --config /path/to/config.yaml
```

**Expected Logs:**

Look for this line in your console logs to confirm the config.yaml was loaded in correctly.
```
LiteLLM: Proxy initialized with Config, Set models:
```

### Embedding Models - Use Sagemaker, Bedrock, Azure, OpenAI, XInference

See supported Embedding Providers & Models [here](https://docs.litellm.ai/docs/embedding/supported_embedding)


<Tabs>
<TabItem value="bedrock" label="Bedrock Completion/Chat">

```yaml
model_list:
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-west-2"
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-east-2"
  - model_name: bedrock-cohere
    litellm_params:
      model: "bedrock/cohere.command-text-v14"
      aws_region_name: "us-east-1"

```

</TabItem>

<TabItem value="sagemaker" label="Sagemaker, Bedrock Embeddings">

Here's how to route between GPT-J embedding (sagemaker endpoint), Amazon Titan embedding (Bedrock) and Azure OpenAI embedding on the proxy server: 

```yaml
model_list:
  - model_name: sagemaker-embeddings
    litellm_params: 
      model: "sagemaker/berri-benchmarking-gpt-j-6b-fp16"
  - model_name: amazon-embeddings
    litellm_params:
      model: "bedrock/amazon.titan-embed-text-v1"
  - model_name: azure-embeddings
    litellm_params: 
      model: "azure/azure-embedding-model"
      api_base: "os.environ/AZURE_API_BASE" # os.getenv("AZURE_API_BASE")
      api_key: "os.environ/AZURE_API_KEY" # os.getenv("AZURE_API_KEY")
      api_version: "2023-07-01-preview"

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY # [OPTIONAL] if set all calls to proxy will require either this key or a valid generated token
```

</TabItem>

<TabItem value="Hugging Face emb" label="Hugging Face Embeddings">
LiteLLM Proxy supports all <a href="https://huggingface.co/models?pipeline_tag=feature-extraction">Feature-Extraction Embedding models</a>.

```yaml
model_list:
  - model_name: deployed-codebert-base
    litellm_params: 
      # send request to deployed hugging face inference endpoint
      model: huggingface/microsoft/codebert-base # add huggingface prefix so it routes to hugging face
      api_key: hf_LdS                            # api key for hugging face inference endpoint
      api_base: https://uysneno1wv2wd4lw.us-east-1.aws.endpoints.huggingface.cloud # your hf inference endpoint 
  - model_name: codebert-base
    litellm_params: 
      # no api_base set, sends request to hugging face free inference api https://api-inference.huggingface.co/models/
      model: huggingface/microsoft/codebert-base # add huggingface prefix so it routes to hugging face
      api_key: hf_LdS                            # api key for hugging face                     

```

</TabItem>

<TabItem value="azure" label="Azure OpenAI Embeddings">

```yaml
model_list:
  - model_name: azure-embedding-model # model group
    litellm_params:
      model: azure/azure-embedding-model # model name for litellm.embedding(model=azure/azure-embedding-model) call
      api_base: your-azure-api-base
      api_key: your-api-key
      api_version: 2023-07-01-preview
```

</TabItem>

<TabItem value="openai" label="OpenAI Embeddings">

```yaml
model_list:
- model_name: text-embedding-ada-002 # model group
  litellm_params:
    model: text-embedding-ada-002 # model name for litellm.embedding(model=text-embedding-ada-002) 
    api_key: your-api-key-1
- model_name: text-embedding-ada-002 
  litellm_params:
    model: text-embedding-ada-002
    api_key: your-api-key-2
```

</TabItem>


<TabItem value="xinf" label="XInference">

https://docs.litellm.ai/docs/providers/xinference

**Note add `xinference/` prefix to `litellm_params`: `model` so litellm knows to route to OpenAI**

```yaml
model_list:
- model_name: embedding-model  # model group
  litellm_params:
    model: xinference/bge-base-en   # model name for litellm.embedding(model=xinference/bge-base-en) 
    api_base: http://0.0.0.0:9997/v1
```

</TabItem>

<TabItem value="openai emb" label="OpenAI Compatible Embeddings">

<p>Use this for calling <a href="https://github.com/xorbitsai/inference">/embedding endpoints on OpenAI Compatible Servers</a>.</p>

**Note add `openai/` prefix to `litellm_params`: `model` so litellm knows to route to OpenAI**

```yaml
model_list:
- model_name: text-embedding-ada-002  # model group
  litellm_params:
    model: openai/<your-model-name>   # model name for litellm.embedding(model=text-embedding-ada-002) 
    api_base: <model-api-base>
```

</TabItem>
</Tabs>

#### Start Proxy

```shell
litellm --config config.yaml
```

#### Make Request
Sends Request to `bedrock-cohere`

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
  --header 'Content-Type: application/json' \
  --data ' {
  "model": "bedrock-cohere",
  "messages": [
      {
      "role": "user",
      "content": "gm"
      }
  ]
}'
```


### Multiple OpenAI Organizations 

Add all openai models across all OpenAI organizations with just 1 model definition 

```yaml
  - model_name: "*"
    litellm_params:
      model: openai/*
      api_key: os.environ/OPENAI_API_KEY
      organization:
       - org-1 
       - org-2 
       - org-3
```

LiteLLM will automatically create separate deployments for each org.

Confirm this via 

```bash
curl --location 'http://0.0.0.0:4000/v1/model/info' \
--header 'Authorization: Bearer ${LITELLM_KEY}' \
--data ''
```

### Load Balancing 

:::info
For more on this, go to [this page](https://docs.litellm.ai/docs/proxy/load_balancing)
:::

Use this to call multiple instances of the same model and configure things like [routing strategy](https://docs.litellm.ai/docs/routing#advanced).

For optimal performance:
- Set `tpm/rpm` per model deployment. Weighted picks are then based on the established tpm/rpm.
- Select your optimal routing strategy in `router_settings:routing_strategy`.

LiteLLM supports
```text
["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle"`
```

When `tpm/rpm` is set + `routing_strategy==simple-shuffle` litellm will use a weighted pick based on set tpm/rpm. **In our load tests setting tpm/rpm for all deployments + `routing_strategy==simple-shuffle` maximized throughput**
- When using multiple LiteLLM Servers / Kubernetes set redis settings `router_settings:redis_host` etc

```yaml
model_list:
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8001
        rpm: 60      # Optional[int]: When rpm/tpm set - litellm uses weighted pick for load balancing. rpm = Rate limit for this deployment: in requests per minute (rpm).
        tpm: 1000   # Optional[int]: tpm = Tokens Per Minute 
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8002
        rpm: 600      
  - model_name: zephyr-beta
    litellm_params:
        model: huggingface/HuggingFaceH4/zephyr-7b-beta
        api_base: http://0.0.0.0:8003
        rpm: 60000      
  - model_name: {{openai_small}}
    litellm_params:
        model: {{openai_small}}
        api_key: <my-openai-key>
        rpm: 200      
  - model_name: {{openai_large}}
    litellm_params:
        model: {{openai_large}}
        api_key: <my-openai-key>
        rpm: 100      

litellm_settings:
  num_retries: 3 # retry call 3 times on each model_name (e.g. zephyr-beta)
  request_timeout: 10 # raise Timeout error if call takes longer than 10s. Sets litellm.request_timeout 
  fallbacks: [{"zephyr-beta": ["{{openai_small}}"]}] # fallback to {{openai_small}} if call fails num_retries 
  context_window_fallbacks: [{"zephyr-beta": ["{{openai_large}}"]}, {"{{openai_small}}": ["{{openai_large}}"]}] # fallback to {{openai_large}} if context window error

router_settings: # router_settings are optional
  allowed_fails: 3 # cooldown a deployment once it fails more than 3 calls within cooldown_time
  routing_strategy: simple-shuffle # Literal["simple-shuffle", "least-busy", "usage-based-routing","latency-based-routing"], default="simple-shuffle"
  model_group_alias: {"gpt-5.6": "{{openai_small}}"} # all requests with `gpt-5.6` will be routed to models with `{{openai_small}}`
  num_retries: 2
  timeout: 30                                  # 30 seconds
  redis_host: <your redis host>                # set this when using multiple litellm proxy deployments, load balancing state stored in redis
  redis_password: <your redis password>
  redis_port: 1992
```

You can view your cost once you set up [Virtual keys](https://docs.litellm.ai/docs/proxy/virtual_keys) or [custom_callbacks](https://docs.litellm.ai/docs/proxy/logging)


### Load API Keys / config values from Environment 

If you have secrets saved in your environment, and don't want to expose them in the config.yaml, here's how to load model-specific keys from the environment. **This works for ANY value on the config.yaml**

```yaml
os.environ/<YOUR-ENV-VAR> # runs os.getenv("YOUR-ENV-VAR")
```

```yaml 
model_list:
  - model_name: gpt-4-team1
    litellm_params: # params for litellm.completion() - https://docs.litellm.ai/docs/completion/input#input---request-body
      model: azure/chatgpt-v-2
      api_base: https://openai-gpt-4-test-v-1.openai.azure.com/
      api_version: "2023-05-15"
      api_key: os.environ/AZURE_NORTH_AMERICA_API_KEY # KEY CHANGE
```

[**See Code**](https://github.com/BerriAI/litellm/blob/c12d6c3fe80e1b5e704d9846b246c059defadce7/litellm/utils.py#L2366)

s/o to [@David Manouchehri](https://www.linkedin.com/in/davidmanouchehri/) for helping with this. 

### Centralized Credential Management

Define credentials once and reuse them across multiple models. This helps with:
- Secret rotation
- Reducing config duplication

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/{{openai_large}}
      litellm_credential_name: default_azure_credential  # Reference credential below

credential_list:
  - credential_name: default_azure_credential
    credential_values:
      api_key: os.environ/AZURE_API_KEY  # Load from environment
      api_base: os.environ/AZURE_API_BASE
      api_version: "2023-05-15"
    credential_info:
      description: "Production credentials for EU region"
      custom_llm_provider: "azure"
```

#### Key Parameters
- `credential_name`: Unique identifier for the credential set
- `credential_values`: Key-value pairs of credentials/secrets (supports `os.environ/` syntax)
- `credential_info`: Key-value pairs of user provided credentials information.  No key-value pairs are required, but the dictionary must exist.

#### Credential names are permanent

Models and vector stores reference a credential by `credential_name`, so it can't change after creation. A `PATCH` with a different `credential_name` returns 400

To relabel a credential in the Admin UI, set `display_name` instead. It is optional, doesn't need to be unique, and is capped at 255 characters. On a `PATCH`, omit it to keep the current label or send `null` to clear it:

```bash
curl -X PATCH http://localhost:4000/credentials/default_azure_credential \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"display_name": "Azure EU (prod)", "credential_info": {}}'
```

Credentials in `credential_list` can only be changed in `config.yaml`. `PATCH` and `DELETE` on them return 405, the UI disables Edit and Delete, and a `display_name` set there is ignored. `GET /credentials` returns each credential's `display_name` and its `source`, either `db` or `config`

### Load API Keys from Secret Managers (Azure Vault, etc)

[**Using Secret Managers with LiteLLM Proxy**](../secret)


### Set Supported Environments for a model - `production`, `staging`, `development`

Use this if you want to control which model is exposed on a specific litellm environment

Supported Environments:
- `production`
- `staging`
- `development`

1. Set `LITELLM_ENVIRONMENT="<environment>"` in your environment. Can be one of `production`, `staging` or `development`


2. For each model set the list of supported environments in `model_info.supported_environments`
```yaml
model_list:
 - model_name: {{openai_small}}
   litellm_params:
     model: openai/{{openai_small}}
     api_key: os.environ/OPENAI_API_KEY
   model_info:
     supported_environments: ["development", "production", "staging"]
 - model_name: {{openai_large}}
   litellm_params:
     model: openai/{{openai_large}}
     api_key: os.environ/OPENAI_API_KEY
   model_info:
     supported_environments: ["production", "staging"]
 - model_name: {{anthropic}}
   litellm_params:
     model: anthropic/{{anthropic}}
     api_key: os.environ/ANTHROPIC_API_KEY
   model_info:
     supported_environments: ["production"]
```


### Set Custom Prompt Templates

LiteLLM by default checks if a model has a [prompt template and applies it](../completion/prompt_formatting.md) (e.g. if a huggingface model has a saved chat template in it's tokenizer_config.json). However, you can also set a custom prompt template on your proxy in the `config.yaml`: 

**Step 1**: Save your prompt template in a `config.yaml`
```yaml
# Model-specific parameters
model_list:
  - model_name: mistral-7b # model alias
    litellm_params: # actual params for litellm.completion()
      model: "huggingface/mistralai/Mistral-7B-Instruct-v0.1" 
      api_base: "<your-api-base>"
      api_key: "<your-api-key>" # [OPTIONAL] for hf inference endpoints
      initial_prompt_value: "\n"
      roles: {"system":{"pre_message":"<|im_start|>system\n", "post_message":"<|im_end|>"}, "assistant":{"pre_message":"<|im_start|>assistant\n","post_message":"<|im_end|>"}, "user":{"pre_message":"<|im_start|>user\n","post_message":"<|im_end|>"}}
      final_prompt_value: "\n"
      bos_token: " "
      eos_token: " "
      max_tokens: 4096
```

**Step 2**: Start server with config

```shell
$ litellm --config /path/to/config.yaml
``` 

### Set custom tokenizer 

To count tokens for a model using a Hugging Face tokenizer, set `custom_tokenizer` in the `model_info` of the deployment. `/v1/messages/count_tokens`, `/v1/responses/input_tokens` and [`/utils/token_counter`](https://docs.litellm.ai/api-reference/#tag/llm~20utils/token_counter_utils_token_counter_post) will all use it when counting locally.

```yaml
model_list:
  - model_name: openai-deepseek
    litellm_params:
      model: deepseek/deepseek-chat
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      access_groups: ["restricted-models"]
      custom_tokenizer: 
        identifier: deepseek-ai/DeepSeek-V3-Base
        revision: main
        auth_token: os.environ/HUGGINGFACE_API_KEY
```

**Spec**
```
custom_tokenizer: 
  identifier: str # huggingface repo id, such as deepseek-ai/DeepSeek-V3-Base
  revision: Optional[str] # huggingface model revision (default 'main')
  auth_token: Optional[str] # huggingface auth token, only needed for a private or gated repo
```

`revision` and `auth_token` can be omitted or set to null. For a public repo on its `main` revision the repo id is sufficient <SinceVersion v="1.118.0" />

```yaml
    model_info:
      custom_tokenizer: deepseek-ai/DeepSeek-V3-Base
```

Each worker will download the tokenizer on its first count (up to 64 custom tokenizers at a time). If the download is still running 30 seconds after it's started then counts on that worker will return 503 with a message that the tokenizer is still loading until it's finished and from that point on will use it. If the download fails then counts will return 503 with a message asking you to check that the proxy can get to Hugging Face and that the repo id, revision and `auth_token` are all correct. The first count 5 seconds later will then try again. Both 503 responses will have a `Retry-After: 5` header. A value that is neither a repo id nor a mapping with `identifier` will return 500 with `model_info.custom_tokenizer` in the response.

## General Settings `general_settings` (DB Connection, etc)

### Configure DB Pool Limits + Connection Timeouts 

```yaml
general_settings: 
  database_connection_pool_limit: 10 # sets connection pool per worker for prisma client to postgres db (default: 10, recommended: 10-20)
  database_connection_timeout: 60 # sets a 60s timeout for any connection call to the db 
```

**How to calculate the right value:**

The connection limit is applied **per worker process**, not per instance. This means if you have multiple workers, each worker will create its own connection pool.

**Formula:**
```
database_connection_pool_limit = MAX_DB_CONNECTIONS ÷ (number_of_instances × number_of_workers_per_instance)
```

**Example:**
- Your database allows a maximum of **100 connections**
- You're running **1 instance** of LiteLLM
- Each instance has **8 workers** (set via `--num_workers 8`)

Calculation: `100 ÷ (1 × 8) = 12.5`

Since you shouldn't use 12.5, round down to **10** to leave a safety buffer. This means:
- Each of the 8 workers will have a connection pool limit of 10
- Total maximum connections: 8 workers × 10 connections = 80 connections
- This stays safely under your database's 100 connection limit

### Cap Idle DB Connections + Pass Extra Prisma URL Params

If you're seeing a large number of idle Prisma connections that never close, set `database_socket_timeout` so Prisma closes any connection that's been silent past the threshold. You can also bound how long Prisma waits to open a new connection with `database_connect_timeout`, and pass arbitrary extra query-string params through to Prisma via `database_extra_connection_params`.

These map to the Prisma [PostgreSQL connection URL params](https://www.prisma.io/docs/orm/overview/databases/postgresql) of the same name (minus the `database_` prefix), and LiteLLM appends them to both `DATABASE_URL` and `DIRECT_URL`.

```yaml
general_settings:
  database_connection_pool_limit: 20
  database_socket_timeout: 300   # close any connection idle/slow for >5 min
  database_connect_timeout: 15   # fail fast if a new connection can't be established within 15s
  database_extra_connection_params:
    pgbouncer: "true"            # set if running behind PgBouncer
    statement_cache_size: 0
    sslmode: "require"
```

**Notes:**
- `database_socket_timeout` is the main knob for capping idle DB connections from LiteLLM.
- `database_connect_timeout` and `database_socket_timeout` are omitted from the URL when unset, so Prisma's defaults apply.
- <SinceVersion v="1.112.7" /> `database_connect_timeout` also bounds a new connection on the native (Rust) database pool. When it is unset, that pool uses a `connect_timeout` pinned on the URL, or 5 seconds.
- `database_extra_connection_params` is an untyped passthrough: any key you set here **overrides** the LiteLLM-set defaults for that key (e.g. you can override `pool_timeout` from this dict). Use it for `sslmode`, `pgbouncer`, `statement_cache_size`, or any other Prisma URL param.
- To verify the database server certificate against a custom CA (e.g. AWS RDS), set `sslmode: "verify-full"` and `sslrootcert: "/certs/global-bundle.pem"` here or on the URL; LiteLLM translates them into Prisma's `sslcert` + `sslaccept=strict`. See [Verify the database server certificate](./prod.md#verify-the-database-server-certificate-custom-ca-eg-aws-rds).

### Bounding Statement and Lock Time

`database_connect_timeout` and `database_socket_timeout` bound the *connection*. Neither bounds a statement that is already running, so a slow write can keep executing on the server long after the Prisma client has stopped waiting for it, holding its row locks the whole time. Later writes to the same rows queue behind those locks, and under sustained traffic that queue is what exhausts database sessions.

Set the two Postgres-side bounds to cap it:

```yaml
general_settings:
  database_statement_timeout: 60 # seconds; cancels any statement running longer than this
  database_lock_timeout: 15      # seconds; fails a statement that waits this long for someone else's lock
```

LiteLLM delivers both through the standard libpq `options` parameter on `DATABASE_URL` (`options=-c statement_timeout=60000 -c lock_timeout=15000`); Postgres has no Prisma URL parameter of its own for them. A cancelled statement surfaces to LiteLLM as SQLSTATE `57014`, `canceling statement due to statement timeout`.

**Notes:**
- Both are **opt-in**. Leave them unset and nothing changes.
- Keep `database_lock_timeout` well below `database_statement_timeout`, so a write blocked behind another transaction's lock fails fast instead of consuming the whole statement budget.
- Neither is applied to `DIRECT_URL`, which Prisma uses for migrations. Migrations legitimately run long and are never cancelled by these settings.
- Any `options` value you pinned on `DATABASE_URL` yourself is preserved, and a setting you pinned there wins over the configured one. `database_extra_connection_params` wins over both.
- These are the same bounds you would set on the server or in an RDS parameter group. Setting them here scopes them to LiteLLM's own connections instead of every client of that database.

### Disable Server-Side Prepared Statements

Set `database_disable_prepared_statements: true` to stop Prisma from reusing server-side prepared statements. It appends `pgbouncer=true` to the Prisma connection URL, so each query is prepared fresh instead of reusing a cached plan.

```yaml
general_settings:
  database_disable_prepared_statements: true
```

Use this when:
- LiteLLM connects to Postgres through **PgBouncer in transaction pooling mode**, where reused prepared statements break because consecutive queries can land on different server connections.
- You run **rolling deployments with schema migrations** and see `cached plan must not change result type` errors. The error fires when a migration changes the result type of a column referenced by a plan that a pooled connection still holds; with this flag on there is no reused plan to invalidate, so the migration is harmless.

The tradeoff is that every query pays the prepare cost instead of amortizing it, which adds a small per-query overhead. An explicit `pgbouncer` key in `database_extra_connection_params` takes precedence over this flag.

## LiteLLM License Key (Enterprise)

To enable [LiteLLM Enterprise features](https://docs.litellm.ai/docs/enterprise), set your license key as an environment variable:

```bash
export LITELLM_LICENSE="eyJ..."
```

LiteLLM gives you the license key when you buy a LiteLLM Enterprise license (see [Activate your license](../enterprise/activate.md)). Once set, LiteLLM will automatically detect and activate enterprise features.

You can also add it to your `.env` file:

```env
LITELLM_LICENSE="eyJ..."
```

## Extras


### Disable the API reference

To disable the Scalar API reference, set:

```env
NO_DOCS="True"
```

in your environment, and restart the proxy. 

On LiteLLM v1.111.1, the proxy serves Swagger UI at `/`. To disable it, unset `DOCS_URL`, set `NO_DOCS=true`, and restart the proxy. A custom `DOCS_URL` takes precedence over `NO_DOCS`.

To also disable ReDoc (`/redoc`) and the raw schema (`/openapi.json`) on that version, unset `REDOC_URL` and `OPENAPI_URL` and set `NO_REDOC=true` and `NO_OPENAPI=true` before restarting.

### Disable OpenAPI schema

To disable the raw OpenAPI schema (defaults to `<your-proxy-url>/openapi.json`), set 

```env
NO_OPENAPI="True"
```

in your environment, and restart the proxy. 

### Restrict all API documentation for production/air-gapped deployments

To disable the API reference and the raw OpenAPI schema on a production or air-gapped deployment, set both variables:

```env
NO_DOCS="True"
NO_OPENAPI="True"
```

Restart the proxy after setting these. `/openapi.json` then returns 404, `/` returns the `"LiteLLM: RUNNING"` status string, and inference and management routes are unaffected.

### Customize the API docs page

<EnterpriseFeature feature="Customizing the API docs page">

Set [`LITELLM_LICENSE`](#litellm-license-key-enterprise) on the proxy. Without a valid license the proxy ignores `DOCS_TITLE`, `DOCS_DESCRIPTION` and `DOCS_FILTERED` and serves the default page.

</EnterpriseFeature>

The proxy serves a Scalar API reference at `/` and Swagger UI at `/swagger` <SinceVersion v="1.114.0" />, both built from `/openapi.json`. Earlier releases serve Swagger UI at `/`. Three environment variables change what those pages show. They are read once at startup, so restart the proxy after changing them.

#### Set the title and description

```env
LITELLM_LICENSE="eyJ..."
DOCS_TITLE="Acme Gateway"
DOCS_DESCRIPTION="Internal AI gateway"
```

`DOCS_TITLE` replaces `LiteLLM API` as the heading of both pages, as the browser tab title (`Acme Gateway` on the Scalar page, `Acme Gateway - Swagger UI` on Swagger UI), and as `info.title` in `/openapi.json`.

`DOCS_DESCRIPTION` replaces the whole introduction under the heading, and `info.description` in `/openapi.json`. The default introduction contains the "Enterprise Edition" line and links to the Admin UI, the model cost map and the model hub, so setting `DOCS_DESCRIPTION` to your own text is how you remove them. The value is rendered as Markdown.

`DOCS_DESCRIPTION` only changes the introduction. Descriptions of individual endpoints and schemas are not rewritten, and a few of them still mention Enterprise features or the model cost map.

#### Show only the OpenAI-compatible endpoints

```env
LITELLM_LICENSE="eyJ..."
DOCS_FILTERED="True"
LITELLM_DISABLE_LAZY_ROUTES="true"
```

`DOCS_FILTERED="True"` removes the key, team, user, spend, health, `/public/*` and other management endpoints from `/openapi.json`, and so from both pages. The value must be exactly `True`. The list of endpoints that stay is fixed. You cannot choose individual endpoints to show or hide.

Set `LITELLM_DISABLE_LAZY_ROUTES="true"` <SinceVersion v="1.105.0" /> together with it. Optional features such as guardrails, policies, agents, MCP management, SCIM and provider pass-through load on first use, and by default the filtered schema still lists their endpoints. In one test, a proxy with `DOCS_FILTERED="True"` alone listed 416 paths, 283 of them from those optional features. With `LITELLM_DISABLE_LAZY_ROUTES="true"` as well it listed 139 paths: the OpenAI-compatible endpoints plus six MCP endpoints (`/mcp`, `/mcp/proxy` and four under `/mcp-rest/`) that are always listed. An unfiltered proxy listed 823. `LITELLM_DISABLE_LAZY_ROUTES` loads every optional feature at startup, which uses more memory at idle.

`DOCS_FILTERED` only changes what is documented. Hidden endpoints still exist and still answer requests, with the same authentication as before. To block endpoints, use [route access controls](./public_routes.md), not this setting.

### Use CONFIG_FILE_PATH for proxy (Easier Azure container deployment)

1. Setup config.yaml

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

2. Store filepath as env var 

```bash
CONFIG_FILE_PATH="/path/to/config.yaml"
```

3. Start Proxy

```bash
$ litellm 

# RUNNING on http://0.0.0.0:4000
```


### Providing LiteLLM config.yaml file as a s3, GCS Bucket Object/url

Use this if you cannot mount a config file on your deployment service (example - AWS Fargate, Railway etc)

LiteLLM Proxy will read your config.yaml from an s3 Bucket or GCS Bucket 

<Tabs>
<TabItem value="gcs" label="GCS Bucket">

Set the following .env vars 
```shell
LITELLM_CONFIG_BUCKET_TYPE = "gcs"                              # set this to "gcs"         
LITELLM_CONFIG_BUCKET_NAME = "litellm-proxy"                    # your bucket name on GCS
LITELLM_CONFIG_BUCKET_OBJECT_KEY = "proxy_config.yaml"         # object key on GCS
```

Start litellm proxy with these env vars - litellm will read your config from GCS 

```shell
docker run --name litellm-proxy \
   -e DATABASE_URL=<database_url> \
   -e LITELLM_CONFIG_BUCKET_NAME=<bucket_name> \
   -e LITELLM_CONFIG_BUCKET_OBJECT_KEY="<object_key>> \
   -e LITELLM_CONFIG_BUCKET_TYPE="gcs" \
   -p 4000:4000 \
   docker.litellm.ai/berriai/litellm:latest --detailed_debug
```

</TabItem>

<TabItem value="s3" label="s3">

Set the following .env vars 
```shell
LITELLM_CONFIG_BUCKET_NAME = "litellm-proxy"                    # your bucket name on s3 
LITELLM_CONFIG_BUCKET_OBJECT_KEY = "litellm_proxy_config.yaml"  # object key on s3
```

Start litellm proxy with these env vars - litellm will read your config from s3 

```shell
docker run --name litellm-proxy \
   -e DATABASE_URL=<database_url> \
   -e LITELLM_CONFIG_BUCKET_NAME=<bucket_name> \
   -e LITELLM_CONFIG_BUCKET_OBJECT_KEY="<object_key>> \
   -p 4000:4000 \
   docker.litellm.ai/berriai/litellm:latest
```
</TabItem>
</Tabs>

#### Bucket config changes reload without a restart

<SinceVersion v="1.117.0" />

Every worker on every instance re-reads the bucket file on a timer, so most edits take effect without restarting a pod. Upload the changed file, and within one reload interval (30 seconds by default) every worker applies these sections. A pod that just started makes its first check up to about a minute after it starts, since each worker's checks are spread out over the interval:

- In `model_list`, models you added are served, models you deleted are removed, and changed `litellm_params` take effect.
- In `credential_list`, credentials you add or change are used by the models that name them, and credentials you delete are removed. With `store_model_in_db: true`, a credential stored in the database is used over one with the same name in the file. Without it, the file's credential replaces one with the same name created through the API, as a restart does.
- In `router_settings`, the routing, retry, fallback, and alias keys the Admin UI can also change at runtime, such as `model_group_alias` and `num_retries`, take effect.
- In `litellm_settings`, the keys the Admin UI can also change at runtime, such as `cost_margin_config` and `public_model_groups`, take effect.
- In `general_settings`, the keys the proxy reads while serving requests, such as `enforce_user_param` and `user_header_name`, take effect.
- In `environment_variables`, changed values take effect, and a variable you delete goes back to the value the pod started with.

A key you delete from these sections goes back to the value a fresh start would give it, from the database if one is stored there, else the default.

A few changes still need a restart, and the proxy logs a warning naming each changed key. Those are the other `litellm_settings` keys, including the logging integration settings `datadog_params`, `datadog_llm_observability_params`, `newrelic_params`, `pointfive_params`, and `aws_sqs_callback_params`, which each logger reads once when it starts, the `general_settings` keys the proxy reads only at startup, such as `master_key`, `database_url`, `custom_auth`, `alerting`, and `coordination_redis`, Redis and cache connection settings in `router_settings` such as `redis_host`, `router_settings.content_policy_fallbacks`, and `model_list` entries with an `organization` list. Until the restart, the proxy keeps using the old value. A changed environment variable is set right away, but one the proxy only reads at startup also takes effect after a restart.

Turning off `general_settings.enable_jwt_auth` takes effect on the next reload when the proxy has a master key. Turning it on also takes effect on the next reload when `litellm_jwtauth` matches what the proxy started with; a proxy with JWT auth off waits for a restart before it turns it on with a different `litellm_jwtauth`. A proxy with JWT auth already on keeps it on when an upload changes `litellm_jwtauth`, and loads the new restrictions at the next restart.

To check more or less often, set `proxy_config_reload_interval_seconds` in the file, or the `PROXY_CONFIG_RELOAD_INTERVAL_SECONDS` environment variable. The interval is read at startup. To load the bucket file only at startup, as before, set `LITELLM_CONFIG_BUCKET_RELOAD=false`.

```yaml
model_list:
  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  proxy_config_reload_interval_seconds: 30
```

- If the new file cannot be read, is invalid YAML, or has an invalid setting, the proxy logs a warning and keeps the last good config until you upload a valid file.
- If the new file references an environment variable with `os.environ/` that neither the file's `environment_variables` nor the pod's own environment sets, the proxy keeps the last good config and logs the variable's name. A value stored in the database with `/config/update` does not count, since models from the file never read those. A pod applies that file once it restarts with the variable, so a rolling key rotation never leaves a model without its key.
- If the proxy cannot serve one of the models in the new file, such as a model with no provider, it keeps the last good config, logs the model's name, and tries again on the next reload.
- If a model you add or change names a guardrail in `litellm_params.guardrails` that the pod has not loaded, the proxy keeps the last good config and logs the guardrail's name, so the model never serves without it. Guardrails defined in the file load only at startup, so the pod applies that file once it restarts. A model that already named such a guardrail when the pod started still reloads.
- If the new file gives a `general_settings` key an invalid value, including through an `os.environ/` reference whose variable alone changed, the proxy keeps the last good config.
- A file without a `model_list` serves no models from the file, the same as at startup, and its other sections still reload.
- A reload only removes models that the previous bucket file defined. Models added through the Admin UI or `/model/new` with `store_model_in_db: true` stay.
