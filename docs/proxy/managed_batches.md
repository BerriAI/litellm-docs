# [BETA] LiteLLM Managed Files with Batches

<EnterpriseFeature free />

| Feature | Supported | Comments |
| --- | --- | --- |
| Proxy | ✅ |  |
| SDK | ❌ | Requires a Postgres DB for storing file ids |
| Available across all [Batch providers](../batches#supported-providers) | ✅ |  |

## Overview

Use this to:

- Load balance across multiple Azure Batch deployments
- Control batch model access by key/user/team (same as chat completion models)

## (Proxy Admin) Usage

Give developers access to the Batch models.

### 1. Setup config.yaml

- `mode: batch` for each model so the developers can see that this is a batch model.
- Optionally skip the pre-read of the batch input files for certain batch providers or models (can be useful in the case of large files on a custom vLLM batch deployment).

The batch models below are using gpt-5.4-mini. That's a model which both OpenAI and Azure Global Batch support.

```yaml showLineNumbers title="litellm-config.yaml" keep-model-ids
model_list:
  - model_name: "gpt-5.4-mini-batch"
    litellm_params:
      model: azure/gpt-5.4-mini-general-deployment
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
    model_info:
      mode: batch # metadata, tells developers this is a batch model

  - model_name: "gpt-5.4-mini-batch"
    litellm_params:
      model: openai/gpt-5.4-mini
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      mode: batch # metadata, tells developers this is a batch model

  - model_name: vertex-batch
    litellm_params:
      model: vertex_ai/gemini-3.5-flash
      vertex_project: <vertex-project>
      vertex_location: global
      vertex_credentials: /path/to/credentials
      gcs_bucket_name: litellm-batch-api-bucket # required param for vertexai to store files
    model_info:
      mode: batch


general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY

  # Optional: do not charge batch input files against TPM/RPM
  # disable_batch_input_file_rate_limiting: true

  # Optional: apply this behavior only to selected providers
  skip_batch_input_file_rate_limiting_for_providers:
    - hosted_vllm

litellm_settings:
  # Optional: require target_model_names on POST /v1/files (blocks classic file uploads)
  # require_managed_files: true
```

By default LiteLLM will read each batch input file prior to submission and will charge the tokens and record count against the callers TPM and RPM limits. This can introduce latency for large files. Use the settings described above only when you don't need the batch submissions to count against the TPM, RPM, enqueued-token limits or per-model pools. They will never apply to API keys with a model allowlist. To have batch submissions governed by outstanding batch work rather than by per-minute windows see [Enqueued-token limits](../batches#enqueued-token-limits). For details and limitations see [How rate limiting works for the Batches API](../batches#how-rate-limiting-for-batches-api-works).

### 2. Create Virtual Key

```bash keep-model-ids
curl -L -X POST 'https://${PROXY_BASE_URL}/key/generate' \
-H 'Authorization: Bearer ${PROXY_API_KEY}' \
-H 'Content-Type: application/json' \
-d '{"models": ["gpt-5.4-mini-batch"]}'
```

The returned virtual key gives access to the batch models (see [Developer Usage](#developer-usage)).

## (Developer) Usage

Create a LiteLLM managed file and run batch operations against it. The steps below show the raw HTTP calls using curl. For the same workflow using the OpenAI Python SDK, see [Batch Lifecycle](#batch-lifecycle).

### 1. Create request.jsonl

The `model` in each line has to be a model name from the `/model_group/info` with the `mode: batch`.

```json showLineNumbers title="request.jsonl" keep-model-ids
{"custom_id": "request-1", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "gpt-5.4-mini-batch", "messages": [{"role": "system", "content": "You are a helpful assistant."},{"role": "user", "content": "Hello world!"}],"max_completion_tokens": 1000}}
{"custom_id": "request-2", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "gpt-5.4-mini-batch", "messages": [{"role": "system", "content": "You are an unhelpful assistant."},{"role": "user", "content": "Hello world!"}],"max_completion_tokens": 1000}}
```

LiteLLM takes the model name and maps that to the Azure deployment specific value (e.g. `gpt-5.4-mini-general-deployment`).

### 2. Upload File

`target_model_names` enables LiteLLM managed files and request validation. It must match the `model` in the request.jsonl. The upload returns a file object; the `id` of that file is the `input_file_id` for Step 3.

```bash showLineNumbers keep-model-ids
export LITELLM_BASE_URL="http://0.0.0.0:4000"
export LITELLM_API_KEY="sk-<your-litellm-api-key>"

curl -s "${LITELLM_BASE_URL}/v1/files" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}" \
  -F purpose="batch" \
  -F file="@./request.jsonl" \
  -F target_model_names="gpt-5.4-mini-batch"
```

**Where is the file written?**

The file is written to every deployment that matches `target_model_names` (in this case the Azure `gpt-5.4-mini-general-deployment` and the OpenAI `gpt-5.4-mini`). This enables load balancing across those deployments in step 3.

### 3. Create + Retrieve the batch

`input_file_id` is the file `id` from Step 2. The create call returns a batch object; its `status` goes through the states as described in [Batch Lifecycle](#batch-lifecycle).

```bash showLineNumbers
# Create the batch
curl -s "${LITELLM_BASE_URL}/v1/batches" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "file-abc123",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h",
    "metadata": {"description": "Test batch job"}
  }'

# Retrieve the batch, using the id the create call returned
export BATCH_ID="batch_abc123"

curl -s "${LITELLM_BASE_URL}/v1/batches/${BATCH_ID}" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}"
```

### 4. Retrieve Batch Content

`output_file_id` is set on the batch once `status` is `completed`. The content is one JSON result per line, keyed by the `custom_id` from request.jsonl.

```bash showLineNumbers
OUTPUT_FILE_ID=$(curl -s "${LITELLM_BASE_URL}/v1/batches/${BATCH_ID}" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}" | jq -r '.output_file_id')

curl -s "${LITELLM_BASE_URL}/v1/files/${OUTPUT_FILE_ID}/content" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}"
```

### 5. List batches

Returns the managed batches owned by the calling key, user, or team, newest first. `limit` must be between 0 and 100 and defaults to 20; page with `after`. Pass `provider`, or call `/{provider}/v1/batches`, to list only the batches that ran on that provider's deployments <SinceVersion v="1.118.0" />. A batch created from a provider's own file id with no model lists under the provider the create went to. A batch like that from an older proxy, or a batch whose model is gone from the config or now spans several providers, lists only without `provider`. The `target_model_names` filter is not supported for managed batches and returns `400`.

```bash showLineNumbers
curl -s "${LITELLM_BASE_URL}/v1/batches?limit=10" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}"
```

### 6. Cancel a batch

The cancel call returns the batch with `status: "cancelling"`.

```bash showLineNumbers
curl -s -X POST "${LITELLM_BASE_URL}/v1/batches/${BATCH_ID}/cancel" \
  -H "Authorization: Bearer ${LITELLM_API_KEY}"
```

## Access control

Every managed batch and file belongs to the user/team/key that created it and LiteLLM checks ownership on every batch and file endpoint. Tenants sharing a proxy cannot see or interact with each other's batch jobs or results.

| Caller | Can retrieve, cancel, list, and download |
|--------|------------------------------------------|
| Proxy admin | Every batch and file |
| The user that created the batch | Yes |
| Another key or user on the same team | Yes |
| A key or user on a different team | No |

A caller with no access gets a `403` from `GET /v1/batches/{batch_id}`, `POST /v1/batches/{batch_id}/cancel`, `GET /v1/files/{file_id}` and `GET /v1/files/{file_id}/content` and from `POST /v1/batches` if the `input_file_id` is owned by someone else. `GET /v1/batches` only returns the batches that the caller has access to so a key on a different team will get an empty list. The output and error files for a batch take on the same owner and team as the batch itself so the same rules apply to the results (see [Output and error files](#output-and-error-files)).

A key with a team but no user gets to every batch of that team. A key with neither a user nor a team only gets to the batches it itself created.

To also have each team's batch data in its own storage, list each team's buckets in its metadata as `allowed_s3_buckets` and have the callers name their bucket on upload and batch create, or have each team with its own batch model and its own bucket. See [Bedrock Batches](../providers/bedrock_batches#how-do-i-keep-each-teams-batch-data-in-its-own-bucket) for both approaches.

## Batch Lifecycle

A batch's `status` goes through to `validating` → `in_progress` → `finalizing` → `completed`. The other terminal states are `failed` (validation failed), `expired` (completion window elapsed) and `cancelled` (after a cancel call which first reports `cancelling`).

The script below runs the entire lifecycle via the OpenAI Python SDK: upload the input file, create the batch, poll until it reaches a terminal state and then download the output file (or the error file if there's no output).

```python showLineNumbers title="create_batch.py" keep-model-ids
import json
import time
from openai import OpenAI

client = OpenAI(
    base_url="http://0.0.0.0:4000",       # your LiteLLM proxy URL
    api_key="sk-<your-litellm-api-key>",  # your LiteLLM virtual key
)

# 1. Upload the input file (request.jsonl from Developer Usage Step 1)
batch_input_file = client.files.create(
    file=open("./request.jsonl", "rb"),
    purpose="batch",
    extra_body={"target_model_names": "gpt-5.4-mini-batch"},
)
print(f"file id: {batch_input_file.id}")

# 2. Create the batch
batch = client.batches.create(
    input_file_id=batch_input_file.id,
    endpoint="/v1/chat/completions",
    completion_window="24h",
    metadata={"description": "Test batch job"},
)
print(f"batch id: {batch.id}, status: {batch.status}")

# 3. Poll until the batch reaches a terminal status
terminal_statuses = {"completed", "failed", "expired", "cancelled"}
while batch.status not in terminal_statuses:
    time.sleep(30)
    batch = client.batches.retrieve(batch.id)
    print(f"status: {batch.status}")

# 4. Download the results: output file, or error file when there is no output
result_file_id = batch.output_file_id or batch.error_file_id

if result_file_id:
    file_response = client.files.content(result_file_id)
    with open("batch_output.jsonl", "w") as output_file:
        for line in file_response.text.strip().split("\n"):
            json.dump(json.loads(line), output_file)
            output_file.write("\n")
    print(f"results written to batch_output.jsonl")
```

To cancel a batch prior to it finishing, call `client.batches.cancel(batch.id)`. Its status will then become `cancelling` and then `cancelled`.

## Output and error files

When a managed batch finishes the provider creates an output file and an error file (if any requests failed). LiteLLM saves a managed file row for each one with the same owner and team as the batch so they appear in the files endpoints as an uploaded file and are subject to the same access rules.

- `GET /v1/files` lists the input, output and error files.
- `GET /v1/files?purpose=batch` lists only the input files.
- `GET /v1/files?purpose=batch_output` lists the output and error files.

### File details

When LiteLLM first saves an output or error file row it will ask the provider for the file details (such as size and creation time). Each lookup will retry timeouts, connection errors, 429s and 5xxs up to 3 times and will give up after 10 seconds in total.

If the provider still doesn't respond then LiteLLM just saves a basic entry (`purpose: "batch_output"`, `status: "processed"` and `bytes: 0` (or the actual size if the background poller has already downloaded the file to work out the cost)). The file is then listed and downloadable immediately.

LiteLLM will replace the basic entry with the provider details on the next `GET /v1/files/{file_id}` call, or on the next batch retrieve/cancel/poller run once the entry is at least 60 seconds old. The only thing that changes in the row is the file details. The owner, team and provider mapping remain the same. A file that's been deleted whilst its details are being fetched will remain deleted. Rows that already have the provider details in them will never be fetched again.

### Which endpoints call the provider

| Endpoint | Asks the provider for the file details | Saves or updates the file row | If the provider lookup fails |
| --- | --- | --- | --- |
| `GET /v1/files` | No | No | Not applicable |
| `GET /v1/files/{file_id}` | For a basic entry or an older row with no saved details | Updates a basic entry with the provider's details | Returns the basic entry. An older row with no saved details will return an error. |
| `GET /v1/files/{file_id}/content` | No, it downloads the content | No | Returns an error |
| `DELETE /v1/files/{file_id}` | No, it asks the provider to delete the file | Deletes the row | Returns an error and keeps the row |
| `GET /v1/batches` | No | Saves a basic entry for an output or error file which has no row at all | Not applicable |
| `GET /v1/batches/{batch_id}` | For output or error files with no row, or with a basic entry at least 60 seconds old | Saves the row or updates the basic entry | Saves/keeps the basic entry and still returns the batch |
| `POST /v1/batches/{batch_id}/cancel` | Same as batch retrieve | Same as batch retrieve | Same as batch retrieve |

The background poller that tracks batch cost is essentially the same as batch retrieve. If `GET /v1/files` or `GET /v1/batches` is called with a provider or model then the list comes directly from that provider rather than from the database.

## Observability

Once a managed batch has reached `completed` the proxy's batch cost poller will download the output file, price every line and write a single spend log row for the whole batch. That's the row that `/spend/logs` and the Logs page see and it's that row which contains the per request outcome counts, the reasoning token totals and the batch cost.

The poller is timer driven so the row appears some time after the batch has finished rather than immediately upon completion. `proxy_batch_polling_interval` in `general_settings` (or the `PROXY_BATCH_POLLING_INTERVAL` env var) is the base interval in seconds (defaults to `3600`) and the poller then adds up to 30s of jitter on top. Set it to something small like `30` when you're testing.

### Spend log fields

The batch's cost row has `call_type: "aretrieve_batch"` and a `request_id` of `<batch id>_batch_cost`, where `<batch id>` is the id `POST /v1/batches` returned:

```bash showLineNumbers
curl -s "http://0.0.0.0:4000/spend/logs?request_id=${BATCH_ID}_batch_cost" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

```json showLineNumbers title="batch cost row (trimmed)"
{
  "request_id": "bGl0ZWxsbV9wcm94eTttb2RlbF9pZDo3YjJl..._batch_cost",
  "session_id": "bGl0ZWxsbV9wcm94eTttb2RlbF9pZDo3YjJl...",
  "call_type": "aretrieve_batch",
  "model": "gemini-2.5-flash",
  "model_group": "gemini-batch",
  "spend": 0.0003221,
  "prompt_tokens": 14,
  "completion_tokens": 256,
  "total_tokens": 270,
  "status": "success",
  "metadata": {
    "batch_models": ["gemini-2.5-flash"],
    "batch_successful_requests": 2,
    "batch_failed_requests": 1,
    "cost_breakdown": {
      "input_cost": 0.0000021,
      "output_cost": 0.00032,
      "total_cost": 0.0003221,
      "tool_usage_cost": 0.0
    },
    "usage_object": {
      "prompt_tokens": 14,
      "completion_tokens": 256,
      "total_tokens": 270,
      "completion_tokens_details": {"text_tokens": 32, "reasoning_tokens": 224}
    }
  }
}
```

| Field | What it holds |
| --- | --- |
| `request_id` | The batch id with `_batch_cost` appended |
| `session_id` | The batch id, shared with the create row so both group into one trace |
| `spend` | The whole batch's cost, counting the successful lines only |
| `prompt_tokens`, `completion_tokens`, `total_tokens` | Summed across every successful line |
| `metadata.batch_successful_requests` | Requests the provider answered successfully |
| `metadata.batch_failed_requests` | Requests it rejected, from the output file and the error file |
| `metadata.batch_models` | The model the batch ran on |
| `metadata.usage_object.completion_tokens_details.reasoning_tokens` | Reasoning tokens summed across the successful lines |
| `metadata.cost_breakdown` | The input and output cost split behind `spend` |

`/spend/logs/v2` returns the same fields with pagination and is the endpoint to use if you're doing anything beyond a single lookup. It wants `start_date` and `end_date` even if you pass it `request_id` so the plain `/spend/logs?request_id=` call above remains the shorter way to get one batch's row.

### On the Logs page

Open [http://localhost:4000/ui/?page=logs](http://localhost:4000/ui/?page=logs) once the poller has run. The create row and cost row for the batch share a session so they appear as a single grouped row in the page with the batch total cost and tokens. The row will have a **Batch** badge in the Type column rather than the usual LLM badge. The Status column is where the outcome appears: a green **Success** badge if all requests succeeded and an amber **N/M succeeded** badge if some of them failed. In the latter case `N` is the number of successful requests and `M` is the total so `2/3 succeeded` would indicate one of three requests failed. The Request ID column will show the batch id itself under a small `batch cost` label rather than the raw `<batch id>_batch_cost` string so it matches the id you got back from `POST /v1/batches`.

Click the row to open the drawer. A **Batch Results** card lists the batch id, the successful and failed request counts (the failed count is highlighted in red if it's not zero) and the models the batch ran on. **Metrics** will pick up a **Reasoning Tokens** row if the batch aggregated any and **Cost Breakdown** shows the input/output split behind the row's cost.

### Reading a partially failed batch

A batch gets to `completed` at the provider as soon as it's finished running (regardless of whether all its requests were successful), so the status of the batch itself tells you nothing about failures. The figures on the cost row are what tell you and they match up with `request_counts` on the batch.

```bash showLineNumbers
# what the provider reports
curl -s "http://0.0.0.0:4000/v1/batches/${BATCH_ID}" \
  -H "Authorization: Bearer $LITELLM_API_KEY" | jq '.status, .request_counts'
# "completed"
# {"completed": 2, "failed": 1, "total": 3}

# what the spend log recorded
curl -s "http://0.0.0.0:4000/spend/logs?request_id=${BATCH_ID}_batch_cost" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  | jq '.[0].metadata | {batch_successful_requests, batch_failed_requests}'
# {"batch_successful_requests": 2, "batch_failed_requests": 1}
```

To see why the failed requests failed, download the batch error file. That has one line per failed request, keyed by the `custom_id` you specified in the input file:

```bash showLineNumbers
ERROR_FILE_ID=$(curl -s "http://0.0.0.0:4000/v1/batches/${BATCH_ID}" \
  -H "Authorization: Bearer $LITELLM_API_KEY" | jq -r '.error_file_id')

curl -s "http://0.0.0.0:4000/v1/files/${ERROR_FILE_ID}/content" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

Failed requests cost nothing so `spend` only covers the successful lines and a batch that half failed will cost approximately half of what you budgeted for. A request that the provider accepted but LiteLLM couldn't price is still a successful request and is billed at `$0` (this keeps the counts in line with the provider's own numbers). A batch in which all of the requests have failed will have no output file at all and its cost row will record `$0`, zero successful requests and the failure count taken from the error file. Anthropic and Bedrock extended thinking batches don't report reasoning tokens per line so `reasoning_tokens` is absent for them even though the model was in fact thinking. The one instance where the two counts don't add up to the provider's total is where you have an output line which is not valid JSON. That line is skipped with a warning and ends up in neither count.

### Storing every line's request and response

The cost row totals the whole batch and providers will delete the batch files after a while. To keep each request and its response you list a bucket under `batch_line_item_callbacks`. Once the poller has billed a batch it writes the batch's records to each of the buckets listed there as JSONL part objects (one record per line).

```yaml showLineNumbers title="config.yaml"
litellm_settings:
  batch_line_item_callbacks: ["s3_v2", "gcs_bucket"]
  s3_callback_params:          # read by s3_v2, same keys as the s3 logging callback
    s3_bucket_name: my-batch-logs
    s3_region_name: us-east-2
    s3_path: litellm           # optional prefix
```

`gcs_bucket` reads `GCS_BUCKET_NAME` and `GCS_PATH_SERVICE_ACCOUNT` from the environment just like the [GCS logging callback](./logging#google-cloud-storage-buckets) does, and like that callback it requires an enterprise license. Listing a bucket here does not turn on request logging for that bucket and `success_callback` does not turn on batch line items. The two are independent.

A batch's parts are under the day the batch finished (in UTC) and the batch id you received back from `POST /v1/batches` with any `/` in that id replaced by `_`. For a Vertex AI batch the finish time is the job's `endTime`, or its `updateTime` when Vertex AI leaves `endTime` out.

| Bucket | Part objects |
| --- | --- |
| S3 | `<s3_path>/batch_line_items/<YYYY-MM-DD>/<batch id>/part-00000.jsonl`, `part-00001.jsonl`, ... |
| GCS | `batch_line_items/<YYYY-MM-DD>/<batch id>/part-00000.jsonl`, `part-00001.jsonl`, ... |

A part closes once the raw request and result lines in it have reached 16MB (`BATCH_LINE_ITEMS_MAX_PART_BYTES` changes this) and a new part is started with the next record. Most batches will fit in `part-00000.jsonl`. Records are in the order of the provider's output file, then its error file so reading the parts in order will give you the batch in that order.

Each line of a part is one record:

```json showLineNumbers title="one record (pretty-printed, trimmed)"
{
  "batch_id": "bGl0ZWxsbV9wcm94eTttb2RlbF9pZDpjZDky...",
  "custom_id": "request-1",
  "status": "success",
  "request": {
    "custom_id": "request-1",
    "method": "POST",
    "url": "/v1/chat/completions",
    "body": {
      "model": "gpt-5.4-nano",
      "messages": [
        {"role": "system", "content": "Answer in one word"},
        {"role": "user", "content": "Is the sky blue?"}
      ]
    }
  },
  "response": {
    "id": "batch_req_6acdfc86d8548190b47c54904f2f5727",
    "custom_id": "request-1",
    "response": {
      "status_code": 200,
      "body": {
        "id": "chatcmpl-EYTHQP5vBYthXQpZJLgGTmNbLjwdq",
        "object": "chat.completion",
        "choices": [
          {"index": 0, "message": {"role": "assistant", "content": "Yes"}, "finish_reason": "stop"}
        ],
        "usage": {"prompt_tokens": 19, "completion_tokens": 5, "total_tokens": 24}
      }
    },
    "error": null
  },
  "usage": {"prompt_tokens": 19, "completion_tokens": 5, "total_tokens": 24},
  "response_cost": 5.025e-06,
  "model": "gpt-5.4-nano",
  "custom_llm_provider": "openai",
  "metadata": {
    "user_api_key_hash": "d6f6bc353e745199f3f1aa285952f2dc...",
    "user_api_key_alias": "batch-jobs",
    "user_api_key_team_id": null,
    "user_api_key_team_alias": null,
    "user_api_key_user_id": "key:d6f6bc353e745199f3f1aa285952f2dc...",
    "user_api_key_org_id": null
  }
}
```

| Field | What it holds |
| --- | --- |
| `batch_id` | The batch id you got back from `POST /v1/batches` |
| `custom_id` | The `custom_id` from your input file, or the `recordId` for Bedrock |
| `status` | `success` when the provider answered the request, `failure` when it rejected it |
| `request` | Your input line as the provider holds it: the line you uploaded for OpenAI, Azure and Mistral; the converted line with `recordId` and `modelInput` for Bedrock; and the converted line with `request` for Vertex AI which carries your `custom_id` in its labels |
| `response` | The provider's output or error line, exactly as the provider wrote it |
| `usage` | That line's tokens, `null` for a failed line |
| `response_cost` | That line's cost at the deployment's batch rates, `0` for a failed line. The batch records will add up to the cost row's `spend` |
| `model`, `custom_llm_provider` | The deployment the batch ran on |
| `metadata` | The key, team, user and organization that created the batch. `user_api_key_hash` is a SHA-256 hash: it's the hash of the virtual key (or if the batch was created without a virtual key- for example using an OAuth2 token- the hash of what was saved in its place) so the bucket will never contain a usable credential. |

A few things to know:

- Only the batches that are actually managed get records, so it's only the batches created from a file uploaded via `target_model_names` that will get records as the poller only bills the managed batches.
- A batch where every line failed still gets its parts, holding its error lines
- `request` is `null` for Anthropic (no input file), for a Vertex AI embeddings line where the `input` list was split into one row per item, and when the input file is unreadable.
- A Vertex AI line which has no `custom_id` in its row will have `unknown` (as per the output file of the batch) or no `custom_id` at all (if the batch was uploaded in Vertex AI's own row format), and will have `request` `null`. So if you gave a Vertex AI line a `custom_id` `unknown` it will also get a `request` `null`.
- If the error file can no longer be read then the lines that failed are simply omitted and a warning is logged. So a batch where every line had failed will end up with no parts at all.
- `request` and `response` are both `null` with every other field remaining the same, when the key or team which created the batch has message logging turned off in its logging settings, when `litellm.turn_off_message_logging` is on or when that key/team no longer exists.
- A batch created without a virtual key (e.g. a JWT, a built-in OAuth2 token or the master key) will follow the team's logging settings and `litellm.turn_off_message_logging`
- A batch created from an Admin UI session, or using an `sk-` credential via custom auth (the master key is included when custom auth is on) or on a proxy with no master key, will get `request` and `response` `null` as litellm can't find the key or team that it records. Same applies to a batch created with an OAuth2 token that is precisely 64 hex characters in length (which looks like the hash of a virtual key).
- A batch's parts are written in the background once the poller run that billed the batch and marked it done has finished with every other batch it found (one batch at a time on each proxy worker and one part at a time within a batch), so neither pricing the lines nor a slow or unreachable bucket holds up billing. A billed batch's output file is downloaded again when its turn comes, so a batch waiting for its turn holds none of its files in memory. If the output file can no longer be read by then or the batch's model has been removed from the proxy then no part is written and an error naming the batch is logged. `s3_v2` will attempt a write up to 3 times if the bucket returns 403, 429, 500 or 503 or if the connection fails or times out (same as for request logs) with each attempt being cut off after `S3_UPLOAD_ATTEMPT_TIMEOUT_SECONDS` (30 by default) and `gcs_bucket` will attempt once. If the bucket closes the connection without answering the shared HTTP client will re-send the part immediately (same as for request logs). A part write that still fails is logged as an error naming the batch and the part and is never retried again at a later stage, the batch's other parts are still written and the batch remains billed. `s3_v2` writes the parts through the same S3 logger as your request logs so a failed part write will count in the `S3Logger` callback failure metric, a part's retries will count in its per-flush retry warning and with `s3_adaptive_concurrency` on a throttled part write will reduce the shared upload limit (never below `s3_max_concurrent_uploads`). A part write does not wait for that limit so a worker can have one PUT above it.
- Parts are UTF-8 with non-ASCII text left as is. A line from the provider containing an unpaired surrogate escape (e.g. a lone `\ud83d`) has no UTF-8 equivalent so that line is simply written out with its non-ASCII characters escaped.
- With multiple proxy instances the various parts of an expired, cancelled or all-failed batch can be written by more than one instance. The names are the same so the bucket ends up with one copy of each part.
- Any batches still waiting to be written when the proxy goes down will not be written and a batch in the process of being written at the time of shutdown may be left with just its first few parts. When 50 batches (`MAX_OBJECTS_PER_POLL_CYCLE`) are sitting on one worker waiting to be written or in the process of being written, the records for the next batch are simply skipped and an error is logged.
- Writing a batch's parts will read the output and error files from the provider a second time (after the cost row reads) and its input file (unless the bodies are dropped). Those are file content reads so your request logging callbacks will log them just as they would any other.
- Writing out the parts prices every line again (the cost row already priced each line once), so that anything that pricing does per line is done again per line. This would be things like a secret manager lookup when `key_management_system` reads secrets, or an INFO log line per line for a Vertex AI batch. Checking the creating key's or team's logging settings also looks up their secret references once per batch.
- `s3_use_team_prefix`, `s3_use_key_prefix`, `s3_log_prompts_only` and `s3_strip_base64_files` do not apply to these parts
- Whilst a batch is being written the worker will be holding on to the input, output and error files for that batch plus the records of the part being built and sent. You therefore need to plan your memory allowance to be the size of your largest batch's files plus a few times the part size. Encrypting a part for an HTTPS bucket happens on the worker's event loop so a large part will cause a brief slowdown of the requests that worker is serving. A part still in the pricing phase when the proxy shuts down will cause the shutdown to take a few seconds longer.

## FAQ

### Where are my files written?

When `target_model_names` is specified the file is written to all deployments that match it. No further infrastructure is required.

### Could the batch be created on one deployment (e.g. eastus-01) but a subsequent retrieve be routed to a different deployment (e.g. eastus2-01)?

No. LiteLLM load balances between deployments for the initial batch create. The returned batch id encodes the deployment that was used, so retrieve, cancel and file content calls are sticky to that deployment.
