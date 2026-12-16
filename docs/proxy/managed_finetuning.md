# [BETA] LiteLLM Managed Files with Finetuning

<EnterpriseFeature free />

| Property | Value | Comments |
| --- | --- | --- |
| Proxy | ✅ |  |
| SDK | ❌ | Requires postgres DB for storing file ids. |
| Available across all [Batch providers](../batches#supported-providers) | ✅ |  |
| Supported endpoints | `/fine_tuning/jobs` |  |

## Overview

Use this to:

- Create Finetuning jobs across Azure/Vertex AI in the OpenAI format (no additional `custom_llm_provider` parameter required). 
- Control finetuning model access by key/user/team (same as chat completion models)


## (Proxy Admin) Usage

Here's how you give developers access to your finetuning models.

### 1. Setup config.yaml

Include `/fine_tuning` in the `supported_endpoints` list. Informs developers that this model does support the `/fine_tuning` endpoint.

```yaml showLineNumbers title="litellm_config.yaml"
model_list:
  - model_name: "gpt-4.1-azure"
    litellm_params:
      model: azure/gpt-4.1
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2025-04-01-preview"
    model_info:
      supported_endpoints: ["/chat/completions", "/fine_tuning"]
```

This guide is all about fine-tuning on Azure OpenAI, as OpenAI effectively shut down its self-serve fine-tuning API on 15th December 2026 ([OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)). Azure has `gpt-4.1` listed as deprecated, so the only subscription that can still use it is one that has already deployed `gpt-4.1` version 2025-04-14, and Azure will retire the model on 14th April 2027 ([Azure model retirement schedule](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule)). A subscription that never deployed `gpt-4.1` can instead set `model: azure/gpt-oss-20b` (Azure has not deprecated this). There is no `Standard` training for `gpt-oss-20b` so just keep `trainingType` at `GlobalStandard` ([Azure fine-tuning models](https://learn.microsoft.com/en-us/azure/foundry/fine-tuning/overview#supported-models)).

LiteLLM sends the name after `azure/` to Azure as the base model for fine-tuning, so use a name such as `gpt-4.1` in that field. Chat requests to that same entry will send that name to Azure as the name of the deployment, so if your `gpt-4.1` deployment has a different name, you'll need to add a separate model entry for chat. Set `api_version` to `2025-04-01-preview` or later. The older versions will ignore the `trainingType` that step 3 sends, so Azure will fall back to Standard training, which it only provides for each model in some regions.

### 2. Create Virtual Key

```bash showLineNumbers title="create_virtual_key.sh"
curl -L -X POST 'https://{PROXY_BASE_URL}/key/generate' \
-H 'Authorization: Bearer ${PROXY_API_KEY}' \
-H 'Content-Type: application/json' \
-d '{"models": ["gpt-4.1-azure"]}'
```


You can now use the virtual key to access the finetuning models (see Developer flow).

## (Developer) Usage

Here's how to create a LiteLLM managed file and perform the Finetuning CRUD operations on the file. 

### 1. Create request.jsonl 


```json showLineNumbers title="request.jsonl"
{"messages": [{"role": "system", "content": "Clippy is a factual chatbot that is also sarcastic."}, {"role": "user", "content": "What's the capital of France?"}, {"role": "assistant", "content": "Paris, as if everyone doesn't know that already."}]}
{"messages": [{"role": "system", "content": "Clippy is a factual chatbot that is also sarcastic."}, {"role": "user", "content": "Who wrote 'Romeo and Juliet'?"}, {"role": "assistant", "content": "Oh, just some guy named William Shakespeare. Ever heard of him?"}]}
```

### 2. Upload File 

Specify `target_model_names: "<model-name>"` to enable LiteLLM managed files and request validation.

model-name should be the same as the model-name in the request.jsonl

```python showLineNumbers title="create_finetuning_job.py"
from openai import OpenAI

client = OpenAI(
    base_url="http://0.0.0.0:4000",
    api_key="sk-<your-litellm-api-key>",
)

# Upload file
finetuning_input_file = client.files.create(
    file=open("./request.jsonl", "rb"),
    purpose="fine-tune",
    extra_body={"target_model_names": "gpt-4.1-azure"}
)
print(finetuning_input_file)

```


**Where is the file written?**:

All gpt-4.1-azure deployments will be written to. This allows for load balancing across all the gpt-4.1-azure deployments in step 3 when a job is created. Once the job has been created, any retrieve/list/cancel operations will be sent to that deployment.

### 3. Create the Finetuning Job

```python showLineNumbers title="create_finetuning_job.py"
... # Step 2

file_id = finetuning_input_file.id

# Create Finetuning Job
ft_job = client.fine_tuning.jobs.create(
    model="gpt-4.1-azure",  # litellm public model name you want to finetune
    training_file=file_id,
    extra_body={"trainingType": "GlobalStandard"},
)
```

Azure imports the uploaded file in the background and will reject a job where the training file is still importing with `The specified file reference must point to a completed file import.` Just wait about a minute after the upload before you create the job. A larger training file takes longer to import so if you're still getting that error on your create call then you should wait longer.

`GlobalStandard` trains wherever Azure has capacity and then copies the training data and weights to that region. Use `Standard` if you need the data to stay in your resource's region and Azure provides Standard training for the model in that region.

### 4. Retrieve Finetuning Job

```python showLineNumbers title="create_finetuning_job.py"
... # Step 3

response = client.fine_tuning.jobs.retrieve(ft_job.id)
print(response)
```

### 5. List Finetuning Jobs

```python showLineNumbers title="create_finetuning_job.py"
...

client.fine_tuning.jobs.list(extra_query={"target_model_names": "gpt-4.1-azure"})
```

### 6. Cancel a Finetuning Job

```python showLineNumbers title="create_finetuning_job.py"
...

cancel_ft_job = client.fine_tuning.jobs.cancel(
    fine_tuning_job_id=ft_job.id,                          # fine tuning job id
)
```



## E2E Example

```python showLineNumbers title="create_finetuning_job.py"
import time

from openai import OpenAI

client = OpenAI(
    base_url="http://0.0.0.0:4000",
    api_key="sk-...",
    max_retries=0
)


# Upload file
finetuning_input_file = client.files.create(
    file=open("./fine_tuning.jsonl", "rb"), # {"model": "azure-gpt-4o"} <-> {"model": "gpt-4o-my-special-deployment"}
    purpose="fine-tune",
    extra_body={"target_model_names": "gpt-4.1-azure"} # Tells litellm which regions/projects to write the file in.
)
print(finetuning_input_file) # file.id = "litellm_proxy/..." = {"model_name": {"deployment_id": "deployment_file_id"}}

file_id = finetuning_input_file.id
# # file_id = "bGl0ZWxs..."

time.sleep(60) # Azure rejects the job until it finishes importing the file

# ## create fine-tuning job 
ft_job = client.fine_tuning.jobs.create(
    model="gpt-4.1-azure",  # litellm model name you want to finetune
    training_file=file_id,
    extra_body={"trainingType": "GlobalStandard"}, # "Standard" keeps the training data in your resource's region, see step 3
)

print(f"ft_job: {ft_job}")

ft_job_id = ft_job.id
## cancel fine-tuning job 
cancel_ft_job = client.fine_tuning.jobs.cancel(
    fine_tuning_job_id=ft_job_id,                          # fine tuning job id
)

print("response from cancel ft job={}".format(cancel_ft_job))
# list fine-tuning jobs 
list_ft_jobs = client.fine_tuning.jobs.list(
    extra_query={"target_model_names": "gpt-4.1-azure"}   # tell litellm proxy which provider to use
)

print("list of ft jobs={}".format(list_ft_jobs))

# get fine-tuning job 
response = client.fine_tuning.jobs.retrieve(ft_job.id)
print(response)
```

## FAQ

### Where are my files actually written?

When a `target_model_names` is specified the file is written to all deployments that match the `target_model_names`.

No additional infrastructure is required.