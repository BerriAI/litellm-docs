import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# /batches

Covers Batches, Files

| Feature | Supported | Notes | 
|-------|-------|-------|
| Supported Providers | OpenAI, Azure, Vertex, Bedrock, Mistral, vLLM, xAI | - |
| Cost Tracking | ✅ | LiteLLM Enterprise only |
| Logging | ✅ | Works across all logging integrations |

Guardrails configured on your proxy are applied to the records inside a batch input file when it is
uploaded. See [Batch API Guardrails](./proxy/guardrails/batch_guardrails)

## Quick Start 

- Create File for Batch Completion

- Create Batch Request

- List Batches

- Retrieve the Specific Batch and File Content

**Create the batch input file**

Each line is one request in the [OpenAI batch file format](https://platform.openai.com/docs/guides/batch). `custom_id`, `method`, `url`, and `body` are required on every line:

```json showLineNumbers title="mydata.jsonl"
{"custom_id": "request-1", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "{{openai_large}}", "messages": [{"role": "system", "content": "You are a helpful assistant."}, {"role": "user", "content": "Hello world!"}], "max_completion_tokens": 1000}}
{"custom_id": "request-2", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "{{openai_large}}", "messages": [{"role": "system", "content": "You are an unhelpful assistant."}, {"role": "user", "content": "Hello world!"}], "max_completion_tokens": 1000}}
```

<Tabs>
<TabItem value="proxy" label="LiteLLM PROXY Server">

**Setup config.yaml and start the proxy**

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

files_settings:
  - custom_llm_provider: openai
    api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
$ export OPENAI_API_KEY="sk-..."
$ export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)"
$ printf 'Local proxy key: %s\n' "$LITELLM_MASTER_KEY"

$ litellm --config config.yaml

# RUNNING on http://0.0.0.0:4000
```

In another terminal set `LITELLM_API_KEY` to the key printed above and then send the requests listed below.

**Create File for Batch Completion**

```shell
curl http://localhost:4000/v1/files \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -F purpose="batch" \
    -F file="@mydata.jsonl"
```

**Create Batch Request**

```bash
curl http://localhost:4000/v1/batches \
        -H "Authorization: Bearer $LITELLM_API_KEY" \
        -H "Content-Type: application/json" \
        -d '{
            "input_file_id": "file-abc123",
            "endpoint": "/v1/chat/completions",
            "completion_window": "24h"
    }'
```

**Retrieve the Specific Batch**

```bash
curl http://localhost:4000/v1/batches/batch_abc123 \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -H "Content-Type: application/json" \
```


**List Batches**

```bash
curl http://localhost:4000/v1/batches \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -H "Content-Type: application/json" \
```

</TabItem>
<TabItem value="sdk" label="SDK">

**Create File for Batch Completion**

```python
import litellm
import os 
import asyncio

os.environ["OPENAI_API_KEY"] = "sk-.."

file_name = "mydata.jsonl"
_current_dir = os.path.dirname(os.path.abspath(__file__))
file_path = os.path.join(_current_dir, file_name)
file_obj = await litellm.acreate_file(
    file=open(file_path, "rb"),
    purpose="batch",
    custom_llm_provider="openai",
)
print("Response from creating file=", file_obj)
```

**Create Batch Request**

```python
import litellm
import os 
import asyncio

create_batch_response = await litellm.acreate_batch(
    completion_window="24h",
    endpoint="/v1/chat/completions",
    input_file_id=batch_input_file_id,
    custom_llm_provider="openai",
    metadata={"key1": "value1", "key2": "value2"},
)

print("response from litellm.create_batch=", create_batch_response)
```

**Retrieve the Specific Batch and File Content**

```python
# Maximum wait time before we give up
MAX_WAIT_TIME = 300  

# Time to wait between each status check
POLL_INTERVAL = 5

#Time waited till now 
waited = 0

# Wait for the batch to finish processing before trying to retrieve output
# This loop checks the batch status every few seconds (polling)

while True:
    retrieved_batch = await litellm.aretrieve_batch(
        batch_id=create_batch_response.id,
        custom_llm_provider="openai"
    )
    
    status = retrieved_batch.status
    print(f"Batch status: {status}")
    
    if status == "completed" and retrieved_batch.output_file_id:
        print("✅ Batch complete. Output file ID:", retrieved_batch.output_file_id)
        break
    elif status in ["failed", "cancelled", "expired"]:
        raise RuntimeError(f"❌ Batch failed with status: {status}")
    
    await asyncio.sleep(POLL_INTERVAL)
    waited += POLL_INTERVAL
    if waited > MAX_WAIT_TIME:
        raise TimeoutError("❌ Timed out waiting for batch to complete.")

print("retrieved batch=", retrieved_batch)
# just assert that we retrieved a non None batch

assert retrieved_batch.id == create_batch_response.id

# try to get file content for our original file

file_content = await litellm.afile_content(
    file_id=batch_input_file_id, custom_llm_provider="openai"
)

print("file content = ", file_content)
```

**List Batches**

```python
list_batches_response = litellm.list_batches(custom_llm_provider="openai", limit=2)
print("list_batches_response=", list_batches_response)
```

</TabItem>

</Tabs>


## Multi-Account / Model-Based Routing

Route your batch operations to different provider accounts via the model specific credentials in your `config.yaml`. No need for environment variables and enables multi-tenant batch processing.

### How It Works

**Priority Order:**
1. **Encoded Batch/File ID** (highest) - Model info embedded in the ID
2. **Model Parameter** - Via header (`x-litellm-model`), query param, or request body
3. **Custom Provider** (fallback) - Uses environment variables

### Configuration

```yaml keep-model-ids
model_list:
  - model_name: openai-account-1
    litellm_params:
      model: openai/{{openai_large}}
      api_key: sk-account-1-key
      api_base: https://api.openai.com/v1
  
  - model_name: openai-account-2
    litellm_params:
      model: openai/{{openai_large}}
      api_key: sk-account-2-key
      api_base: https://api.openai.com/v1
  
  - model_name: azure-batches
    litellm_params:
      model: azure/gpt-5.6-terra
      api_key: azure-key-123
      api_base: https://my-resource.openai.azure.com
      api_version: "2024-02-01"
```

### Usage Examples

#### Scenario 1: Encoded File ID with Model

When you upload a file with a model parameter, LiteLLM will encode the model info into the file ID. All subsequent calls will then use those credentials.

```bash
# Step 1: Upload file with model
curl http://localhost:4000/v1/files \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-model: openai-account-1" \
  -F purpose="batch" \
  -F file="@batch.jsonl"

# Response includes encoded file ID:
# {
#   "id": "file-bGl0ZWxsbTpmaWxlLUxkaUwzaVYxNGZRVlpYcU5KVEdkSjk7bW9kZWwsb3BlbmFpLWFjY291bnQtMQ",
#   ...
# }

# Step 2: Create batch - automatically routes to openai-account-1
curl http://localhost:4000/v1/batches \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "file-bGl0ZWxsbTpmaWxlLUxkaUwzaVYxNGZRVlpYcU5KVEdkSjk7bW9kZWwsb3BlbmFpLWFjY291bnQtMQ",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h"
  }'

# Batch ID is also encoded with model:
# {
#   "id": "batch_bGl0ZWxsbTpiYXRjaF82OTIwM2IzNjg0MDQ4MTkwYTA3ODQ5NDY3YTFjMDJkYTttb2RlbCxvcGVuYWktYWNjb3VudC0x",
#   "input_file_id": "file-bGl0ZWxsbTpmaWxlLUxkaUwzaVYxNGZRVlpYcU5KVEdkSjk7bW9kZWwsb3BlbmFpLWFjY291bnQtMQ",
#   ...
# }

# Step 3: Retrieve batch - automatically routes to openai-account-1
curl http://localhost:4000/v1/batches/batch_bGl0ZWxsbTpiYXRjaF82OTIwM2IzNjg0MDQ4MTkwYTA3ODQ5NDY3YTFjMDJkYTttb2RlbCxvcGVuYWktYWNjb3VudC0x \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**✅ Benefits:**
- No need to specify model on every request
- File and batch IDs "remember" which account created them
- Automatic routing for retrieve, cancel, and file content operations

#### Scenario 2: Model via Header/Query Parameter

Specify the model for each request individually (don't encode it in the ID).

```bash
# Create batch with model header
curl http://localhost:4000/v1/batches \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-model: openai-account-2" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "file-abc123",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h"
  }'

# Or use query parameter
curl "http://localhost:4000/v1/batches?model=openai-account-2" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "file-abc123",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h"
  }'

# List batches for specific model
curl "http://localhost:4000/v1/batches?model=openai-account-2" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**✅ Use Case:**
- One-off batch operations
- Different models for different operations
- Explicit control over routing

#### Scenario 3: Environment Variables (Fallback)

Traditional approach using environment variables when no model is specified.

```bash
export OPENAI_API_KEY="sk-env-key"

curl http://localhost:4000/v1/batches \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "file-abc123",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h"
  }'
```

**✅ Use Case:**
- Backward compatibility
- Simple single-account setups
- Quick prototyping

### Complete Multi-Account Example

```bash
# Upload file to Account 1
FILE_1=$(curl -s http://localhost:4000/v1/files \
  -H "x-litellm-model: openai-account-1" \
  -F purpose="batch" \
  -F file="@batch1.jsonl" | jq -r '.id')

# Upload file to Account 2
FILE_2=$(curl -s http://localhost:4000/v1/files \
  -H "x-litellm-model: openai-account-2" \
  -F purpose="batch" \
  -F file="@batch2.jsonl" | jq -r '.id')

# Create batch on Account 1 (auto-routed via encoded file ID)
BATCH_1=$(curl -s http://localhost:4000/v1/batches \
  -d "{\"input_file_id\": \"$FILE_1\", \"endpoint\": \"/v1/chat/completions\", \"completion_window\": \"24h\"}" | jq -r '.id')

# Create batch on Account 2 (auto-routed via encoded file ID)
BATCH_2=$(curl -s http://localhost:4000/v1/batches \
  -d "{\"input_file_id\": \"$FILE_2\", \"endpoint\": \"/v1/chat/completions\", \"completion_window\": \"24h\"}" | jq -r '.id')

# Retrieve both batches (auto-routed to correct accounts)
curl http://localhost:4000/v1/batches/$BATCH_1
curl http://localhost:4000/v1/batches/$BATCH_2

# List batches per account
curl "http://localhost:4000/v1/batches?model=openai-account-1"
curl "http://localhost:4000/v1/batches?model=openai-account-2"
```

### SDK Usage with Model Routing

```python
import litellm
import asyncio

# Upload file with model routing
file_obj = await litellm.acreate_file(
    file=open("batch.jsonl", "rb"),
    purpose="batch",
    model="openai-account-1",  # Route to specific account
)

print(f"File ID: {file_obj.id}")
# File ID is encoded with model info

# Create batch - automatically uses openai-account-1 credentials
batch = await litellm.acreate_batch(
    completion_window="24h",
    endpoint="/v1/chat/completions",
    input_file_id=file_obj.id,  # Model info embedded in ID
)

print(f"Batch ID: {batch.id}")
# Batch ID is also encoded

# Retrieve batch - automatically routes to correct account
retrieved = await litellm.aretrieve_batch(
    batch_id=batch.id,  # Model info embedded in ID
)

print(f"Batch status: {retrieved.status}")

# Or explicitly specify model
batch2 = await litellm.acreate_batch(
    completion_window="24h",
    endpoint="/v1/chat/completions",
    input_file_id="file-regular-id",
    model="openai-account-2",  # Explicit routing
)
```

### How ID Encoding Works

LiteLLM encodes model information into file and batch IDs using base64:

```
Original:  file-abc123
Encoded:   file-bGl0ZWxsbTpmaWxlLWFiYzEyMzttb2RlbCxvcGVuYWktdGVzdA
           └─┬─┘ └───────────────────────┬────────────────────────┘
          prefix      base64(litellm:file-abc123;model,openai-test)

Original:  batch_xyz789
Encoded:   batch_bGl0ZWxsbTpiYXRjaF94eXo3ODk7bW9kZWwsb3BlbmFpLXRlc3Q
           └──┬──┘ └────────────────────────┬────────────────────────┘
           prefix       base64(litellm:batch_xyz789;model,openai-test)
```

The encoding:
- ✅ Preserves OpenAI-compatible prefixes (`file-`, `batch_`)
- ✅ Is transparent to clients
- ✅ Enables automatic routing without additional parameters
- ✅ Works across all batch and file endpoints

### Supported Endpoints

All batch and file endpoints support model-based routing:

| Endpoint | Method | Model Routing |
|----------|--------|---------------|
| `/v1/files` | POST | ✅ Via header/query/body |
| `/v1/files/{file_id}` | GET | ✅ Auto from encoded ID + header/query |
| `/v1/files/{file_id}/content` | GET | ✅ Auto from encoded ID + header/query |
| `/v1/files/{file_id}` | DELETE | ✅ Auto from encoded ID |
| `/v1/batches` | POST | ✅ Auto from file ID + header/query/body |
| `/v1/batches` | GET | ✅ Via header/query |
| `/v1/batches/{batch_id}` | GET | ✅ Auto from encoded ID |
| `/v1/batches/{batch_id}/cancel` | POST | ✅ Auto from encoded ID |

## Supported providers

LiteLLM supports the following provider-native batch APIs:

| Provider | Documentation |
| --- | --- |
| Azure OpenAI | [Azure OpenAI batches](./providers/azure#azure-batches-api) |
| OpenAI | [Quick start](#quick-start) |
| Google Vertex AI | [Vertex AI batch APIs](/docs/providers/vertex_batch) |
| Amazon Bedrock | [Amazon Bedrock batch inference](./providers/bedrock_batches) |
| Mistral AI | [Mistral AI Batch API](./providers/mistral_batches) |
| vLLM | [vLLM batches](./providers/vllm_batches), run by LiteLLM when the server has no Files API |
| xAI | [xAI Batch API](./providers/xai_batches) |

Amazon Bedrock is the AWS integration that's supported for batch inference.

## Batch Input File Validation

LiteLLM validates the batch input files at the time of upload. When a client uploads a file to `POST /v1/files` via `purpose="batch"` it is validated locally by LiteLLM and invalid files are rejected prior to anything being passed on to the provider. Validation occurs on every `/v1/files` routing path (so on provider routed uploads via `files_settings` and on [LiteLLM managed files](./proxy/managed_batches) uploads that use `target_model_names`).

Rejections use the OpenAI error format (an `error` object with `message`, `type`, `param` and `code` fields) so existing OpenAI SDK error handling will work exactly as before.

### Limit the batch input file size

Set `max_batch_file_size_mb` under `general_settings` to cap the size of batch input files. The value is an integer in MB. If it's unset then no size cap applies.

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  max_batch_file_size_mb: 10
```

A `purpose="batch"` upload larger than the cap is rejected with HTTP `413`:

```json
{
  "error": {
    "message": "Batch input file is 12.0 MB, which exceeds the configured max_batch_file_size_mb of 10 MB. The file was not forwarded to the provider.",
    "type": "invalid_request_error",
    "param": "file",
    "code": "413"
  }
}
```

`max_batch_file_size_mb` applies only to batch input file uploads. It is separate from `max_request_size_mb`, which applies to every proxy route

### Limit the number of records in a batch file

Set `max_batch_file_records` under `general_settings` to cap the number of request lines that one batch input file can hold. Blank lines are not counted. If it is unset then no record cap applies.

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  max_batch_file_records: 1000
```

A `purpose="batch"` upload with more records than the cap is rejected with an HTTP `413` and the file is not passed on to the provider.

```json
{
  "error": {
    "message": "Batch input file has more than 1000 records, which exceeds the max_batch_file_records of 1000 set in general_settings. The file was not forwarded to the provider.",
    "type": "invalid_request_error",
    "param": "file",
    "code": "413"
  }
}
```

The `general_settings` value applies to every key. A proxy admin can assign a different cap to a single key via `max_batch_file_records` in that key's metadata and can also assign a cap to an entire team in the team's metadata. If both the key and the team have a cap then the lower one wins and the message will tell you where it was set.

### Content validation

LiteLLM always validates the content of `purpose="batch"` uploads. There's no setting to turn this on or off. The filename must end in `.jsonl` (case-insensitive). The file must have at least one non-blank line. Every non-blank line must be valid JSON. Every line must be a JSON object and every object must have `custom_id`, `method`, `url` and `body` as keys.

A file that fails any of these checks is rejected with HTTP `400` and `"type": "invalid_request_error"`. `param` is the field that's failed: `file` if the extension is wrong, the file is empty, the line is not valid JSON or the line is not a JSON object. `param` is the missing key in the case of a missing required key (e.g. `method`). `message` contains the 1-based line number (where applicable). Line numbers count every line in the file including blank lines.

### Provider batch limits

Each provider enforces its own limits on batch input files. Use them to pick a value for `max_batch_file_size_mb`

| Provider | Max input file size | Max requests |
|----------|---------------------|--------------|
| [OpenAI](https://developers.openai.com/api/docs/guides/batch) | 200 MB | 50,000 per batch |
| [Azure OpenAI](https://learn.microsoft.com/en-us/azure/foundry/openai/how-to/batch) | 200 MB | 100,000 per file |
| [Vertex AI](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/multimodal/batch-prediction-gemini) | 1 GB | 200,000 per job |
| [Amazon Bedrock](https://docs.aws.amazon.com/general/latest/gr/bedrock.html) | 1 GB per file | See AWS Service Quotas |

Azure OpenAI raises its file cap to 1GB with bring your own Blob Storage. The Vertex AI cap is on Cloud Storage input. Amazon Bedrock also has a cap on total job size (at 5GB for most models). Set `max_batch_file_size_mb` at or below the smallest of the provider limits that you route your batch traffic to.

## Batch Upload and Download Limits

Two settings govern how often a caller can upload their batch input files and how often they can download the file content. Both are off unless set.

| Setting | What it counts | Window |
| --- | --- | --- |
| `max_batch_file_uploads_per_day` | `POST /v1/files` uploads with `purpose="batch"` | UTC day |
| `max_file_downloads_per_minute` | `GET /v1/files/{file_id}/content` calls for one file | One minute |

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  max_batch_file_uploads_per_day: 50
  max_file_downloads_per_minute: 10
```

A request which exceeds either limit is rejected with an HTTP `429` and a `Retry-After` header which gives the number of seconds until the window resets. For uploads that is 00:00 UTC. The message will contain the name of the limit, its value and where it was set.

```json
{
  "error": {
    "message": "Download limit reached for file file-abc123: max_file_downloads_per_minute is 10 for this key (set in general_settings). Retry in 18 seconds.",
    "type": "rate_limit_error",
    "param": null,
    "code": "429"
  }
}
```

The download limit is file based so you could hit it on one file and still be able to download other files. It's all file id's, whether it's a batch input, a batch output or an error file.

### Setting limits per key or team

The `general_settings` value is a default whereby each key has its own count. A JWT caller without a virtual key is counted against their user id. A proxy admin can change the limit for a single key by setting the same name in that key's metadata which then supersedes the default for that key.

```bash
curl -X POST 'http://localhost:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key": "sk-...", "metadata": {"max_file_downloads_per_minute": 2}}'
```

Setting the name in a team's metadata adds a second constraint which is shared by every key in that team. If both constraints apply then the request must satisfy both and a request which is rejected by one constraint doesn't use up a slot in the other.

Only a proxy admin can set, change or clear `max_batch_file_records`, `max_batch_file_uploads_per_day` and `max_file_downloads_per_minute` in key or team metadata (including the metadata sent to `POST /user/new`). Any request from any other role to change those values will be rejected with a `403`. `/config/update` will reject any value that is not a positive integer.

### What counts against the limits

An upload that fails batch input file validation (i.e. wrong format, too many records, too large) is not counted. An upload that passes validation is counted even if a guardrail or the provider subsequently rejects it and a download is counted even if the provider returns an error for it.

With Redis in place the counts are shared across all proxy instances and workers. Without Redis each worker has its own count so a caller could in theory hit the limit as many times as there are workers and the counts get reset on a proxy restart. Each worker maintains up to 20,000 live counters (one per caller and window, and one per file id for downloads) and if more than that are live then the one closest to expiry is dropped so that the caller will be starting a fresh window quite early.

The limits apply to the `/v1/files` routes above, including `/files` and `/{provider}/v1/files`. Provider pass-through routes are not counted

## How Rate Limiting for Batches API Works

Batch rate limits are enforced when the client makes the `POST /v1/batches` call, not when the input file is uploaded.

1. The client uploads the JSONL input file with `POST /v1/files`. That upload doesn't use up any of the batch TPM or RPM allowance. For Gemini, which never serves an uploaded file back, LiteLLM counts the file during the upload and keeps the count for step 2 (see [Files LiteLLM can't read back](#files-litellm-cant-read-back)).
2. When the client creates the batch, LiteLLM will download and assess the referenced input file, or use the count it kept at upload.
3. LiteLLM atomically checks the entire file against all applicable limits.
4. If a limit would be exceeded then LiteLLM returns `429` and doesn't submit the batch to the provider. Otherwise it records the usage and creates the provider batch.

This enables LiteLLM to accept or reject the batch prior to the provider even processing it.

### What LiteLLM counts

| Limit | Batch charge |
| --- | --- |
| RPM | One request for each JSONL record. |
| TPM | Input tokens found in each record's `body.messages`, `body.prompt`, or `body.input`. |
| Project ITPM | The same input-token count, grouped by each record's `body.model`. |
| Project OTPM | An output token reservation per record, grouped by `body.model`. LiteLLM uses `max_tokens`, `max_completion_tokens` or `max_output_tokens` where available and takes account of `n` or `best_of`. Embedding records have no output token reservation. If no output cap is present then LiteLLM will use the v3 limiter's built in estimate, capped at the smallest applicable OTPM limit. |

If LiteLLM can't tokenize an individual record it uses a conservative estimate based on the size of the serialized record. A malformed JSONL line still counts as one request.

:::important

`LITELLM_TPM_TOKEN_RESERVATION_ENABLED` has no effect on batch rate limiting. That variable is what controls the pre-request reservation for real time requests (e.g. chat completions). `POST /v1/batches` will always use the batch input file limiter as described here unless one of the following batch specific skip settings is enabled.

:::

### Enqueued-token limits

Per-minute windows are a very poor fit for batches as a batch will run for hours but its entire input file will be charged to a single minute at submission. To instead govern batch submissions by the amount of outstanding batch work, set an enqueued token allowance in the key or team metadata:

```bash
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"metadata": {"batch_enqueued_token_limit": 100000}}'
```

`batch_enqueued_token_limit` also works in team metadata. If both the key and its team set the allowance then the batch has to fit both allowances.

Only a proxy admin can set or change `batch_enqueued_token_limit`. Any key/team request from any other role attempting to write it will be rejected with a `403`.

When a key or team sets `batch_enqueued_token_limit` batch submission is governed solely by enqueued token allowance(s), that one and any of the per-model limits below:

1. When the client creates a batch, LiteLLM holds back against the allowance the estimated tokens of the file (i.e. the input tokens plus the output cap of each record).
2. If the batch doesn't fit then LiteLLM returns `429` (naming the enqueued token limit) and doesn't submit the batch to the provider.
3. When LiteLLM returns a response indicating that the batch is in a terminal state (i.e. completed, failed, expired or cancelled) it will refund the reservation. Polling `GET /v1/batches/{batch_id}` and cancelling via `POST /v1/batches/{batch_id}/cancel` both count.
4. Batch submissions are not subject to the per-minute TPM and RPM windows so a batch which would otherwise exceed the key's RPM is accepted as long as it falls within the allowance.

Real time traffic (like chat completions) is unaffected in that it still uses up the keys TPM and RPM exactly as before.

Two details to plan around:

- `disable_batch_input_file_rate_limiting` and `skip_batch_input_file_rate_limiting_for_providers` take priority. Where those apply LiteLLM does no enqueued token accounting at all. They don't apply to API keys that have a model allowlist.
- Reservations for batches whose terminal state LiteLLM never sees (for example, a batch which is only ever polled directly against the provider) will expire after 8 days.

#### Per-model limits on a project

<SinceVersion v="1.111.0" />

When you have several apps sharing one team, run each app as its own project and cap the tokens each app can have enqueued for each model with `model_batch_enqueued_token_limit` in the project metadata.

```bash
curl -X POST 'http://localhost:4000/project/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"project_id": "batch-app-project", "metadata": {"model_batch_enqueued_token_limit": {"gpt-5.5": 2000}}}'
```

Every key in the project shares one counter per model so callers who have their own custom auth and are issuing rotating tokens still end up hitting the same limit. A batch that doesn't fit gets a `429`:

```json
{"error": {"message": "Batch enqueued token limit exceeded for project_model: batch-app-project:gpt-5.5. Batch requires 1221 tokens but only 779 enqueued tokens remaining out of 2000 enqueued token limit. Tokens free up as running batches complete or are cancelled.", "type": "throttling_error", "param": null, "code": "429"}}
```

How a batch is charged:

- The batch is charged against the model it routes to and against every capped model listed in its records' `body.model`. Records which have no `body.model` are charged against the model the batch routes to.
- A managed file (uploaded with `target_model_names`) is only charged against the model that the batch routes to as LiteLLM will rewrite the record to the deployment model on upload.
- Any names that resolve to the same model group (e.g. an alias and its model group, or a deployment id) will share one counter under the most stringent limit set amongst them. A `-latest` model name will be charged against the limit set for the model it points to and a `gpt-5.5-2026-04-23` dated snapshot will be charged against the limit set for its undated name.
- Tokens are refunded in the same way as key and team allowances: either when LiteLLM serves a response which shows the batch in a terminal state, or after 8 days.
- Only set project limits once every proxy instance has run a version that supports them and bear that in mind prior to any rollback. An instance running an older version which is serving the terminal state of a batch will only refund the key and team allowances. The project tokens it skips will remain held until no batch has reserved against that project and model for 8 days. So a project which continues to send batches will continue to hold those tokens. If that fills the project's limit then you'll need to raise the limit to make room.

How it combines with other limits:

- If the key/team also has a `batch_enqueued_token_limit` then the batch must fit all allowances and no other batch limit comes into play (as per the above).
- If there's no key or team wide limit in place and the project limit is what caps both the model that the batch routes to and all the models listed in its records then the per minute batch limits (key, team, user and end user TPM/RPM plus the project's per model TPM, ITPM and OTPM) are all effectively ignored for that batch. Daily `tpd_limit` caps still apply.
- If any of those models has no project cap then the batch will have the normal batch limits on top of the project reservation.

Only a proxy admin can set or change `model_batch_enqueued_token_limit` on a project. A team admin attempting to do so will get a `403`. Each value must be a positive integer as otherwise `/project/new` and `/project/update` will both return `400`. They will also return `400` if the projects' allocations for a model would exceed its [shared pool](#shared-pool-per-model).

The limit applies to callers whose request resolves to a project:

- With custom auth, put the `custom_auth_run_common_checks: true` under the `general_settings` so that LiteLLM loads the project's metadata.
- Native JWT auth doesn't assign a project so JWT callers aren't covered.

#### Shared pool per model

<SinceVersion v="1.114.0" />

To cap the enqueued tokens for all callers together (i.e. all callers on one model), set `batch_enqueued_token_limit` under `model_info` on its `model_list` entry. Every key, every team and every project that calls the model draws from that one pool:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      batch_enqueued_token_limit: 2000

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
  coordination_redis:
    host: os.environ/REDIS_HOST
    port: os.environ/REDIS_PORT
```

The pool is in `model_info` so LiteLLM will never send it to the provider. If multiple deployments of the same model group have set it then the lowest value wins. A model that is only served by a wildcard route (e.g. `openai/*`) will draw from that route's pool unless there's a named `model_list` entry serving it.

Upload a batch input file for the model, then create the batch:

```bash
curl http://localhost:4000/v1/files \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-model: {{openai_large}}" \
  -F purpose="batch" \
  -F file="@batch.jsonl"

curl http://localhost:4000/v1/batches \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input_file_id": "file-abc123", "endpoint": "/v1/chat/completions", "completion_window": "24h"}'
```

A batch that doesn't fit what's left of the pool gets a `429` naming the model even if the caller has no other batch limit. With one team's 1224 token batch still in the queue, the same batch from a different team gets:

```json
{"error": {"message": "Batch enqueued token limit exceeded for model: {{openai_large}}. Batch requires 1224 tokens but only 776 enqueued tokens remaining out of 2000 enqueued token limit. Tokens free up as running batches complete or are cancelled.", "type": "throttling_error", "param": null, "code": "429"}}
```

Once any model has set a pool, every batch create downloads and counts its input file regardless of whether or not the caller has any other batch limit. `disable_batch_input_file_rate_limiting` and `skip_batch_input_file_rate_limiting_for_providers` still don't do that read so the batches they skip aren't counted against any pool. They don't skip it at all for API keys with a model allowlist (the batches in those cases will always count against the pool). Each worker will log one warning the first time an opt-out skips a batch whilst a pool is in place. Batches created via a provider pass-through (e.g. [`/openai_passthrough/v1/batches`](./pass_through/openai_passthrough.md)) are never counted against a pool.

The pool is shared via the Redis that does the rate limiting. That's `general_settings.coordination_redis` (from the config or saved in the Admin UI), otherwise a Redis `cache` under `litellm_settings`, otherwise the Redis that's named in the `REDIS_HOST` and `REDIS_PORT` or `REDIS_URL` environment variables (see [Redis and Valkey Cache](./proxy/caching_redis.md)). With one of those the pool is shared between all the proxy instances and workers. A Redis host only specified in `router_settings` does not share it. Without Redis or with Redis calls failing the workers each have their own pool and so the effective limit is pool x number of workers. If only the `REDIS_*` environment variable names the Redis and it doesn't respond at startup the workers will each keep their own pool until the proxy is restarted. A `coordination_redis` saved in the Admin UI will take effect on the next restart. Without Redis only the worker that has reserved a batch can return its tokens so a batch whose end is served by another worker will remain charged until its reservation expires after 8 days and a restart will forget all reservations whilst those batches are still running.

How a batch is charged:

- The model that the batch is routed to pulls the whole batch from its pool and each record pulls its own tokens from the pool of the model that is serving it. Unlike project limits a `-latest` name or a dated snapshot is not charged to the pool of its undated name.
- Tokens are returned when LiteLLM serves a response showing the batch in a terminal state. Otherwise each reservation expires 8 days after it's been made, regardless of how busy the pool remains.
- Pools and team allocations are only to be added once every proxy instance runs v1.114.0 or later, and you need to be mindful of that before a rollback. An older instance which is serving the terminal state of a batch will skip its pool and team allocation tokens which will remain held for 8 days.

How it combines with other limits:

- The pool never lifts the per-minute (TPM and RPM) or daily batch limits as every caller shares it.
- A key or team wide `batch_enqueued_token_limit`, or a project limit that covers the batch, will still lift the limits outlined above and the batch must also be within the pool.

#### Per-model allocations on a team

<SinceVersion v="1.114.0" />

To split a pool between teams you cap the number of tokens each team can have enqueued per model with `model_batch_enqueued_token_limit` in the team metadata. It takes the same map of model name to positive integer that the projects use:

```bash
curl -X PATCH 'http://localhost:4000/team/<team-b-id>' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"metadata": {"model_batch_enqueued_token_limit": {"{{openai_large}}": 800}}}'
```

`PATCH /team/{team_id}` just merges the map into the team's other metadata. `POST /team/update` replaces the entire `metadata` object so when you use it you'll need to send in every metadata key that the team are going to want to keep, including any team wide `batch_enqueued_token_limit`.

An allocation caps the team and reserves no capacity so Team B's 800 holds nothing back from the other teams. A team batch which doesn't fit its allocation gets a `429` naming `team_model: <team_id>:{{openai_large}}` (just as a project limit would name `project_model:`). It's charged in the same way as a [project limit](#per-model-limits-on-a-project) and its tokens are returned in the same way as the pool's.

When the model has a pool, `/team/new`, `/team/update` and `PATCH /team/{team_id}` will answer `400` and will save nothing if the teams' allocations for it would take them past the pool. If team A already has 1500 then the request above will get:

```json
{"error": {"message": "Team allocations in model_batch_enqueued_token_limit for model {{openai_large}} would add up to 2300 enqueued tokens, over the model's model_info.batch_enqueued_token_limit pool of 2000. Lower this team's allocation or another team's first.", "type": "invalid_request_error", "param": null, "code": "400"}}
```

Team and project allocations are all summed up separately and a project's allocation is not in any way checked against its team's. Only the allocations that a request adds or increases are checked so lowering one will always work even if the total has gone past the pool. Two requests saved at the same time will each be checked against the allocations that were saved prior to them so together they can go past the pool. Allocations on models that share a single wildcard pool are all added together. A pool can be added or reduced and the saved allocations are not rechecked as a result, although every batch create will still have to fit the pool.

A team allocation only caps the team's batches. It doesn't in any way remove the per minute or daily batch limits that the team would otherwise be subject to (the way a team-wide `batch_enqueued_token_limit` does), so those other limits still apply.

Only a proxy admin can set or change `model_batch_enqueued_token_limit` on a team. Other roles get a `403`. Each value must be a positive integer (otherwise `/team/new`, `/team/update` and `PATCH /team/{team_id}` will return `400`). Prior to v1.114.0 LiteLLM would simply ignore this key on teams and in that case an org admin, or a team admin with permission to edit team metadata, could save it. A value saved in that situation will now cap that team's batches and count against the total when another team's allocation is added or increased. You should therefore check the team metadata prior to upgrading.

### Operational behavior

| Behavior | Operational impact |
| --- | --- |
| Accounting is based on the submitted file | Batch TPM and RPM counters are not reconciled against the provider's actual usage. Final cost tracking is a separate exercise. |
| The file can't be read or counted while a TPM, RPM, enqueued token limit, or pool applies | LiteLLM refuses the batch and doesn't submit it. It returns `400` when the provider refused the file and `503` when the provider was unavailable or rate limited, so a `503` can be retried. Set `disable_batch_input_file_rate_limiting: true` to submit such batches uncharged instead. |
| No applicable rate limit is configured | LiteLLM submits the batch without downloading it for rate-limit accounting. |
| The API key has a model allowlist | LiteLLM reads the file and validates each and every `body.model` prior to submission. When no limit applies and the batch's own deployment refuses to serve the file, as Gemini does, LiteLLM logs a warning and submits the batch. Any other read failure refuses the batch. |

### Files LiteLLM can't read back

Gemini never serves an uploaded file back, so LiteLLM can't download a Gemini batch input file when the batch is created. Instead it counts the file when it's uploaded through `POST /v1/files` and stores the count with the file's record in the database. A file uploaded through a `litellm_proxy/...` deployment is counted the same way, whatever provider the other proxy uses. The upload waits for the count, which takes a few seconds for a file of several megabytes and longer for files with many short rows. Files over 20 MB aren't counted, and neither are uploads to a proxy without a database. Each proxy worker counts two uploads at a time, and an upload that arrives while both are busy isn't counted either, so no upload waits behind another one's count.

When the batch is created LiteLLM charges the stored count, exactly as it would charge a file it downloaded. A file with no stored count, such as one uploaded before the upgrade, one over 20 MB, or one uploaded straight to Google, is charged an estimate from its size instead. The estimate is one input token per 4 bytes and one request per 100 bytes, each request with no output cap, and it's charged to the same models a counted copy would be. It runs high for English rows and low for rows heavy in non-Latin text, emoji, or image links, and the request count is high enough that RPM and OTPM limits can refuse a file that would fit once counted. Upload the file through LiteLLM to get an exact count. A file on another LiteLLM proxy is read back through that proxy first, and its stored count is used only when that proxy can't serve it.

### Skipping the input-file pre-read

Reading a large JSONL file can add latency to your batch submission. If you don't need the batch to be charged against TPM or RPM at submission then one of the following options can be used:

```yaml
general_settings:
  # Apply to all batch submissions
  disable_batch_input_file_rate_limiting: true

  # Or apply only to batches routed to selected providers
  skip_batch_input_file_rate_limiting_for_providers:
    - bedrock
```

The provider specific option uses the provider that's configured on the selected route. It doesn't use a `custom_llm_provider` value that's supplied by the client.

For API keys that have a model allowlist, LiteLLM will still need to read the file to validate each `body.model` value so the settings described above have no effect. Those batches are still going to be charged against TPM, RPM, enqueued token limits and pools. A key's allowlist is its own `models` list or access groups. A team's model list doesn't count so the settings above still go on to skip batches from a key that has no list of its own, even when that key's team has models in its model list.

The following options are not supported:

- `skip_batch_input_file_rate_limiting_for_models` is kept in for compatibility, it has no impact. LiteLLM generates a warning at startup when it's configured.
- A `skip_batch_input_file_rate_limiting` flag in the request metadata is simply ignored.

Use the global or provider specific settings above to control this behavior at the server level.

## How Cost Tracking for Batches API Works

**Enterprise:** automated batch cost tracking requires a LiteLLM Enterprise license.

For managed batches, LiteLLM monitors the provider job in the background. When the job reaches a terminal state, LiteLLM:

1. Downloads the provider's output file.
2. Reads each successful output record.
3. Aggregates the prompt, completion and total token usage across those records.
4. Calculates the cost of each record using the batch pricing that has been configured for the deployment.
5. Records the combined usage and cost against the user, key, team, and request tags that created the batch.

Failed output records are excluded from the aggregate. If the batch has no output file because every record failed, LiteLLM records zero usage and zero cost.

The initial submission and the completed aggregate are recorded separately. The completed aggregate is emitted through standard spend tracking as an `aretrieve_batch` record, so it is available to the Admin UI and configured logging callbacks.

Batch cost tracking does not change the TPM or RPM counters reserved at submission. Those counters remain based on the input-file calculation described above.

## [API reference](https://docs.litellm.ai/api-reference/#tag/batch)
