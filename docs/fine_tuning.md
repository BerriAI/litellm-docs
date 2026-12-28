import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /fine_tuning

<EnterpriseFeature />

| Feature | Supported | Notes | 
|-------|-------|-------|
| Supported Providers | Azure OpenAI, Vertex AI | - |

#### See an exhaustive list of supported models and providers at [models.litellm.ai](https://models.litellm.ai/)
| Cost Tracking | Not yet | [Let us know if you need this](https://github.com/BerriAI/litellm/issues) |
| Logging | ✅ | Works across all logging integrations |

OpenAI turned off its self-serve fine-tuning API on 15th December 2026 ([OpenAI deprecations](https://developers.openai.com/api/docs/deprecations)). You can't create a job or look up/list/cancel an existing one via OpenAI. Azure OpenAI does still do fine-tuning on `gpt-4.1`, `gpt-4.1-mini` and `gpt-4o-mini` until at least April 2027, but only for Azure subscriptions that have already deployed that model version, as Azure has deprecated all three ([Azure model retirement schedule](https://learn.microsoft.com/en-us/azure/foundry/openai/concepts/model-retirement-schedule)). A subscription that has never deployed those models can fine-tune `gpt-oss-20b` instead, which Azure has not deprecated. Azure has no `Standard` training for `gpt-oss-20b` so you're stuck with `trainingType` at `GlobalStandard` ([Azure fine-tuning models](https://learn.microsoft.com/en-us/azure/foundry/fine-tuning/overview#supported-models)).

Add `finetune_settings` and `files_settings` to your litellm config.yaml to use the fine-tuning endpoints.
## Example config.yaml for `finetune_settings` and `files_settings`
```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/fake
      api_key: fake-key
      api_base: https://exampleopenaiendpoint-production.up.railway.app/

# For /fine_tuning/jobs endpoints
finetune_settings:
  - custom_llm_provider: azure
    api_base: os.environ/AZURE_API_BASE
    api_key: os.environ/AZURE_API_KEY
    api_version: "2025-04-01-preview"
  - custom_llm_provider: "vertex_ai"
    vertex_project: "adroit-crow-413218"
    vertex_location: "us"
    vertex_credentials: "/Users/ishaanjaffer/Downloads/adroit-crow-413218-a956eef1a2a8.json"

# for /files endpoints
files_settings:
  - custom_llm_provider: azure
    api_base: os.environ/AZURE_API_BASE
    api_key: os.environ/AZURE_API_KEY
    api_version: "2025-04-01-preview"
```

## Create File for fine-tuning

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
client = AsyncOpenAI(api_key="sk-<your-litellm-api-key>", base_url="http://0.0.0.0:4000") # base_url is your litellm proxy url

file_name = "openai_batch_completions.jsonl"
response = await client.files.create(
    extra_headers={"custom-llm-provider": "azure"}, # tell litellm proxy which provider to use
    file=open(file_name, "rb"),
    purpose="fine-tune",
)
```
</TabItem>
<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/files \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -H "custom-llm-provider: azure" \
    -F purpose="fine-tune" \
    -F file="@mydata.jsonl"
```
</TabItem>
</Tabs>

## Create fine-tuning job

<Tabs>
<TabItem value="azure" label="Azure OpenAI">

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
ft_job = await client.fine_tuning.jobs.create(
    model="gpt-4.1-2025-04-14",                   # Azure OpenAI model you want to fine-tune
    training_file="file-abc123",                 # file_id from create file response
    extra_body={
        "custom_llm_provider": "azure",          # tell litellm proxy which provider to use
        "trainingType": "GlobalStandard",        # Azure training type, see below
    },
)
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl http://localhost:4000/v1/fine_tuning/jobs \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -d '{
    "model": "gpt-4.1-2025-04-14",
    "training_file": "file-abc123",
    "custom_llm_provider": "azure",
    "trainingType": "GlobalStandard"
    }'
```
</TabItem>
</Tabs>

</TabItem>

</Tabs>

`GlobalStandard` trains wherever Azure has capacity and then copies the training data and weights to that region. Use `Standard` if you need the data to stay in your resource's region and Azure provides Standard training for the model in that region.

### Request Body

<Tabs>
<TabItem value="params" label="Supported Params">

* `model`

    **Type:** string  
    **Required:** Yes  
    The name of the model to fine-tune

* `custom_llm_provider`

    **Type:** `Literal["azure", "openai", "vertex_ai"]`

    **Required:** Yes
    The provider that runs the job. LiteLLM will still accept `openai` but OpenAI shut down its fine-tuning API on 15th December 2026 so those jobs will fail.

* `training_file`

    **Type:** string  
    **Required:** Yes  
    The ID of an uploaded file which contains the training data.
    - See **upload file** on how to upload a file.
    - Your dataset must be a JSONL file.

* `hyperparameters`

    **Type:** object  
    **Required:** No  
    The hyperparameters used in the fine-tuning job.
    > #### Supported `hyperparameters`
    > #### batch_size
    **Type:** string or integer  
    **Required:** No  
    Number of examples in each batch. A larger batch size means the model parameters are updated less frequently (but with lower variance).
    > #### learning_rate_multiplier
    **Type:** string or number  
    **Required:** No  
    Scaling factor for the learning rate. A smaller learning rate may be useful to avoid over-fitting.

    > #### n_epochs
    **Type:** string or integer  
    **Required:** No  
    The number of epochs to train the model for. An epoch is one full pass through the training data.

* `suffix`
    **Type:** string or null  
    **Required:** No  
    **Default:** null  
    A string of up to 18 characters which will be appended to the name of your fine-tuned model.
    Example: A `suffix` of "custom-model-name" would give you a model name of `ft:gpt-4o-mini:openai:custom-model-name:7p4lURel`.

* `validation_file`
    **Type:** string or null  
    **Required:** No  
    The ID of the uploaded file which contains the validation data.
    - If available, this data is used to generate the validation metrics on a periodic basis during fine-tuning.


* `integrations`
    **Type:** array or null  
    **Required:** No  
    A list of integrations to enable for your fine-tuning job.

* `seed`
    **Type:** integer or null  
    **Required:** No  
    The seed is what controls the reproducibility of the job. With the same seed and the same job parameters you should get the same results (though in very rare cases you may not). If you don't specify a seed, one will be generated for you.

* `trainingType`
    **Type:** string  
    **Required:** No  
    **Providers:** Azure OpenAI only  
    The Azure training tiers are `"Standard"`, `"GlobalStandard"`, `"DataZoneStandard"`, and `"DeveloperTier"`. `Standard` keeps the training data and model weights within the region of the resource, `DataZoneStandard` keeps them in its data zone (only the US data zone at present), and `GlobalStandard` and `DeveloperTier` can process them in any region. See [Azure's training types](https://learn.microsoft.com/en-us/azure/foundry/fine-tuning/overview) for details on each tier.
    - A job with no `trainingType` will train on Azure's default (`Standard`) unless the operator has set one for it as described below.
    - LiteLLM 1.83.0 through 1.117.x will send `trainingType: 1` for a job without one, which Azure will then run as global training on API version `2025-03-01-preview` or later. On those versions LiteLLM will also take a `trainingType` that is passed in `extra_body` (whether via the Python SDK, a proxy request or the deployment) and replace it with `1`. Any `trainingType` that is passed in as a keyword argument or as a top-level field of a proxy request will be left as is. If you set such a version then that job will train on `Standard` <SinceVersion v="1.118.0" /> and if Azure has no `Standard` training for the model in your region (e.g. `gpt-4.1` on an East US 2 resource) it will now fail with a 400. Send `"trainingType": "GlobalStandard"` to keep global training. A proxy operator can set it for all callers by putting `trainingType: GlobalStandard` in the `extra_body` of the deployment or its `finetune_settings` entry. A tier that the caller sends still wins and a caller who sends their own `extra_body` will replace the operator's entirely, so their job will fall back to `Standard` unless they explicitly name a tier.
    - Azure ignores this field on API version `2025-02-01-preview` and earlier. If you don't specify an API version then LiteLLM will just send fine-tuning on `2025-04-01-preview` <SinceVersion v="1.118.0" />.
    - The API version you specify is used as is, so an older version will have the effect of Azure ignoring `trainingType`. That will cover the deployment's or the request's `api_version`, `litellm.api_version`, the proxy's `--api_version`, `AZURE_API_VERSION` and `litellm.AZURE_DEFAULT_API_VERSION` once you've changed it. As with chat calls, fine-tuning reads `litellm.AZURE_DEFAULT_API_VERSION` only if `AZURE_API_VERSION` is not set or is empty.
    - A proxy started with `litellm --config` or with no config overwrites `AZURE_API_VERSION` from its environment or config.yaml `environment_variables` at startup with its `--api_version` value (`2025-02-01-preview` by default), so `AZURE_DEFAULT_API_VERSION` under `litellm_settings` has no effect there. Fine-tuning still uses `2025-04-01-preview` unless you've passed `--api_version` or set `AZURE_API_VERSION` to `2025-02-01-preview` yourself. A value saved later via `/config/update` or one kept in a secret manager is used as is.
    - A proxy which loads its config from `CONFIG_FILE_PATH` or a config bucket (as the Helm chart does) will skip that initial step and simply ignore `--api_version`. The fine-tuning there will use the `AZURE_API_VERSION` that you've set, otherwise `AZURE_DEFAULT_API_VERSION` under `litellm_settings` if you've changed that, otherwise `2025-04-01-preview`.

</TabItem>
<TabItem value="example" label="Example Request Body">

```json
{
  "model": "gpt-4.1-mini-2025-04-14",
  "custom_llm_provider": "azure",
  "training_file": "file-abcde12345",
  "hyperparameters": {
    "batch_size": 4,
    "learning_rate_multiplier": 0.1,
    "n_epochs": 3
  },
  "suffix": "custom-model-v1",
  "validation_file": "file-fghij67890",
  "seed": 42
}
```
</TabItem>
</Tabs>

## Cancel fine-tuning job

<Tabs>
<TabItem value="openai" label="OpenAI Python SDK">

```python
# cancel specific fine tuning job
cancel_ft_job = await client.fine_tuning.jobs.cancel(
    fine_tuning_job_id="123",                          # fine tuning job id
    extra_body={"custom_llm_provider": "azure"},       # tell litellm proxy which provider to use
)

print("response from cancel ft job={}".format(cancel_ft_job))
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl -X POST http://localhost:4000/v1/fine_tuning/jobs/ftjob-abc123/cancel \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"custom_llm_provider": "azure"}'
```
</TabItem>

</Tabs>

## List fine-tuning jobs

<Tabs>

<TabItem value="openai" label="OpenAI Python SDK">

```python
list_ft_jobs = await client.fine_tuning.jobs.list(
    extra_query={"custom_llm_provider": "azure"}   # tell litellm proxy which provider to use
)

print("list of ft jobs={}".format(list_ft_jobs))
```
</TabItem>

<TabItem value="curl" label="curl">

```shell
curl -X GET 'http://localhost:4000/v1/fine_tuning/jobs?custom_llm_provider=azure' \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer $LITELLM_API_KEY"
```
</TabItem>

</Tabs>



## [Proxy API Reference](https://docs.litellm.ai/api-reference/#tag/fine-tuning)