---
title: "Fireworks AI Batch and Files API with LiteLLM"
sidebar_label: "Fireworks AI - Batch + Files API"
description: "Run OpenAI Batch API jobs against Fireworks AI models through the LiteLLM AI Gateway, which stores the input file, runs each line and serves the results."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Fireworks AI - Batch + Files API

<SinceVersion v="1.118.0" />

As of November 2026, Fireworks has turned off its own Batch API: new datasets and batch inference jobs are refused while Fireworks rebuilds it, and its inference server has no `/v1/files` route. LiteLLM fills that gap. For a `fireworks_ai` deployment, the proxy stores the batch input itself, runs every line through the deployment, and serves the batch status and the output files, so the OpenAI Batch API works against Fireworks unchanged.

| Feature | Supported |
|---------|-----------|
| `/v1/files` | ✅ stored by LiteLLM |
| `/v1/batches` | ✅ run by LiteLLM |
| Cost Tracking | ✅ every line is billed to the key that created the batch |

This flow runs on the proxy and needs a database (`DATABASE_URL`), because the input file, the batch status, and the result files live there.

## When LiteLLM runs the batch itself

LiteLLM runs the batch itself for every deployment whose `litellm_params.model` starts with `fireworks_ai/`, or that sets `custom_llm_provider: fireworks_ai`. Fireworks' inference server has no files API, so there is nothing to forward the file to.

Each line is a normal Fireworks request, so it is billed at the deployment's regular price. There is no batch discount, because the Fireworks batch service that gave one is turned off.

## Quick Start

### 1. Setup config.yaml

```yaml
model_list:
  - model_name: fw-deepseek-v4p1-flash
    litellm_params:
      model: fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash
      api_key: os.environ/FIREWORKS_AI_API_KEY

general_settings:
  database_url: os.environ/DATABASE_URL
```

### 2. Start LiteLLM Proxy

```bash
litellm --config /path/to/config.yaml
```

### 3. Create Batch File

Each line follows the OpenAI batch input shape. LiteLLM replaces `body.model` with the batch's model name, so what you put there does not change which model runs the line. When several deployments share that model name, the router spreads the lines across them like any other traffic.

```jsonl
{"custom_id": "request-1", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "fw-deepseek-v4p1-flash", "messages": [{"role": "user", "content": "What is the capital of France?"}]}}
{"custom_id": "request-2", "method": "POST", "url": "/v1/chat/completions", "body": {"model": "fw-deepseek-v4p1-flash", "messages": [{"role": "user", "content": "What is 2+2?"}]}}
```

Every line has to name the same `url`, and it has to match the `endpoint` you give the batch. `stream: true` lines, duplicate `custom_id`s, and unknown top-level fields are rejected when you create the batch, with a 400 that names the problem. The upload itself only checks that each line is a JSON object with `custom_id`, `method`, `url`, and `body`.

### 4. Upload File & Create Batch

:::tip[Model Routing]
The upload has to name the deployment, either with the `x-litellm-model` header, the `?model=` query parameter, or the `target_model_names` form field. Use `purpose=batch`: an upload with another purpose answers 400, because there is no Fireworks file store to keep it in. The returned file id is a long base64 id, not an OpenAI-style `file-...` id; batch operations on it route to the same deployment automatically. An upload that names only `custom_llm_provider=fireworks_ai` answers 400, because Fireworks has no file store of its own to send it to.
:::

<Tabs>
<TabItem value="curl" label="cURL">

**Upload File**

```bash
curl http://localhost:4000/v1/files \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "x-litellm-model: fw-deepseek-v4p1-flash" \
  -F purpose="batch" \
  -F file="@batch_requests.jsonl"
```

**Create Batch**

```bash
curl http://localhost:4000/v1/batches \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "input_file_id": "<file id from the upload>",
    "endpoint": "/v1/chat/completions",
    "completion_window": "24h"
  }'
```

**Check Batch Status**

```bash
curl http://localhost:4000/v1/batches/<batch id> \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**Download the results**

```bash
curl http://localhost:4000/v1/files/<output_file_id>/content \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**Delete the files**

```bash
curl -X DELETE http://localhost:4000/v1/files/<input file id> \
  -H "Authorization: Bearer $LITELLM_API_KEY"
curl -X DELETE http://localhost:4000/v1/files/<output_file_id> \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

</TabItem>
<TabItem value="python" label="OpenAI SDK">

```python
import os
import time

from openai import OpenAI

client = OpenAI(api_key=os.environ["LITELLM_API_KEY"], base_url="http://localhost:4000/v1")

input_file = client.files.create(
    file=open("batch_requests.jsonl", "rb"),
    purpose="batch",
    extra_headers={"x-litellm-model": "fw-deepseek-v4p1-flash"},
)

batch = client.batches.create(
    input_file_id=input_file.id,
    endpoint="/v1/chat/completions",
    completion_window="24h",
)

while batch.status not in ("completed", "failed", "cancelled", "expired"):
    time.sleep(5)
    batch = client.batches.retrieve(batch.id)

if batch.output_file_id:
    print(client.files.content(batch.output_file_id).text)
    client.files.delete(batch.output_file_id)
if batch.error_file_id:
    print(client.files.content(batch.error_file_id).text)
client.files.delete(input_file.id)
```

</TabItem>
</Tabs>

Use `/v1/files` and `/v1/batches` with any virtual key that may call the model, and name the model on the upload. The provider-prefixed `/fireworks_ai/v1/files` and `/fireworks_ai/v1/batches` routes answer only the proxy admin key.

## Where requests run (placement)

The region is set in the deployment's config. Every line of a batch runs on the deployment its model names, so the lines run wherever that deployment runs.

For US-only serverless inference, point the model at Fireworks' US router on the US host. Its lines bill at the US router's own price:

```yaml
model_list:
  - model_name: fw-deepseek-v4p1-flash-us
    litellm_params:
      model: fireworks_ai/accounts/fireworks/routers/deepseek-v4p1-flash-us
      api_base: https://us.api.fireworks.ai/inference/v1
      api_key: os.environ/FIREWORKS_AI_API_KEY
```

For another region, or a model Fireworks does not serve US-only, create a Fireworks [on-demand deployment](https://docs.fireworks.ai/guides/ondemand-deployments) placed in that region and point the model at it. Fireworks sets the region when the deployment is created, through its `placement` field, and the region needs GPU quota on your Fireworks account (see [Fireworks regions](https://docs.fireworks.ai/deployments/regions)). LiteLLM has no price for your deployment id, so set its prices in config, or its lines are billed $0:

```yaml
model_list:
  - model_name: fw-deepseek-v4p1-flash-eu
    litellm_params:
      model: fireworks_ai/accounts/fireworks/models/deepseek-v4p1-flash#accounts/<your-account>/deployments/<deployment-id>
      api_key: os.environ/FIREWORKS_AI_API_KEY
      input_cost_per_token: <your price per input token>
      output_cost_per_token: <your price per output token>
```

A batch can also ask for the US itself. Fireworks applies a region to a single request only as `inference_geo: "us"`, which serves the request from Fireworks' US capacity for that model, or answers 404 when the model has none there. The router pauses a deployment over that 404 only when the region is the one the deployment's own `litellm_params` set, as `inference_geo` or as a US `placement`, the same as for any failing deployment, so a region that only a request asks for never takes the deployment away from other requests. That holds for live requests and for a `/v1/responses` line, which carries the region inside `extra_body`. It also means a model name whose deployments serve different regions keeps sending some US requests to the deployment with no US capacity, so give each region's deployments their own model name. A 404 for any other reason, such as a model Fireworks does not have, pauses the deployment whatever region the request sent. Set `inference_geo: "us"` in the deployment's `litellm_params`, or send it in the batch create body, and LiteLLM sends it with every line. `placement: {multiRegion: US}`, or the shape Fireworks' deployment API reports, which adds `region: REGION_UNSPECIFIED` and an empty `regions` list, works the same way in either place for a batch, and LiteLLM sends its lines `inference_geo: "us"` instead of the `placement` itself, which Fireworks inference rejects. Live requests send a `placement` from `litellm_params` to Fireworks unchanged, so use `inference_geo` on a model that also serves live traffic. When the create body sends a region field, it wins over the deployment's. When a model name or wildcard route has more than one deployment and they set different regions, a create with no region field answers 400, so send the region in the create body or give every deployment the same one. A line that sets a different `inference_geo`, `null` included, makes the create answer 400 naming that line, so no line runs outside the region the batch asked for. When neither the create body nor the deployment sets a region, each line runs in the region the line asks for, as `inference_geo` or a US `placement` in its body or its `extra_body`, and a line that asks for another `placement`, an empty `inference_geo`, or two different regions makes the create answer 400 naming that line.

```yaml
model_list:
  - model_name: fw-deepseek-v4p1-flash-us
    litellm_params:
      model: fireworks_ai/accounts/fireworks/routers/deepseek-v4p1-flash-us
      api_base: https://us.api.fireworks.ai/inference/v1
      api_key: os.environ/FIREWORKS_AI_API_KEY
      inference_geo: us
```

Any other `placement`, from the create body or the deployment, makes the create answer 400, because Fireworks cannot apply it to a single request. Send `"drop_params": true` in the create body, set `drop_params: true` in the deployment's `litellm_params`, or set `litellm_settings.drop_params: true`, to ignore that `placement` instead. When the ignored `placement` came from the create body, the batch runs in the region from the deployment's config, if it sets one. A create body that sends `"drop_params": false` keeps the 400 even when the deployment drops params, but `litellm_settings.drop_params: true` still ignores the `placement`, as it does for every other request. `drop_params` never drops `inference_geo`.

## Data retention

Nothing is uploaded to Fireworks as a file or dataset. Each line reaches Fireworks as a normal inference request, under the same data policy as any other request to that model. The input file, the batch status, and the result files live in the proxy's database. `DELETE /v1/files/{file_id}` removes a file and its content, after which the content answers 404. The batch record itself stays, and each line is logged like any other request, so whatever your logging setup keeps stays after the files are deleted.

## Supported Operations

| Operation | Endpoint | Method |
|-----------|----------|--------|
| Upload file | `/v1/files` | POST |
| Retrieve file | `/v1/files/{file_id}` | GET |
| Delete file | `/v1/files/{file_id}` | DELETE |
| Get file content | `/v1/files/{file_id}/content` | GET |
| Create batch | `/v1/batches` | POST |
| List batches | `/v1/batches` | GET |
| Retrieve batch | `/v1/batches/{batch_id}` | GET |
| Cancel batch | `/v1/batches/{batch_id}/cancel` | POST |

Batch `endpoint` can be `/v1/chat/completions`, `/v1/completions`, `/v1/embeddings`, or `/v1/responses`.

## How a batch runs

The batch is created as `validating`, moves to `in_progress` while the proxy replica that received the create runs the lines, then `finalizing` while the result files are written, and ends `completed`. Lines Fireworks rejects land in the error file with Fireworks' status code, and the batch still completes. Cancelling marks the batch `cancelling`, lets the lines in flight finish, and ends it `cancelled`, keeping the output of the lines that already finished. The 24 hour `completion_window` is enforced the same way: a line still unfinished when it closes is cut off and lands in the error file as `batch_expired`, and the batch ends `expired`, keeping the output of the lines that finished in time.

Results come back in OpenAI's batch output shape: `output_file_id` holds one line per successful request and `error_file_id` one line per failed request. Both are served to the key that created the batch, other keys of the same user or team, and proxy admins.

Each line is billed through the router as its own request, with the creating key, team, and tags on the spend log, at the deployment's price.

When the proxy or the worker running a batch shuts down, as in a deploy, a scale-in, or a worker restart from `--max_requests_before_restart`, it starts no new lines, gives the lines in flight up to 7 seconds to finish, then cuts off the rest. The batch ends `expired`, keeping the output of the lines that finished. The lines that did not finish are written to the error file with code `proxy_shutdown`, so you can send only those again. Fireworks may still bill a line that was cut off mid-request. The batch does not resume on another replica. If the replica stops without shutting down, as in a crash or an out-of-memory kill, the batch is marked `failed` with a `runner_lost` error the next time it is retrieved more than three minutes after its last progress write, and the lines it finished are lost. Resubmit it.

## Throughput

A batch runs on the replica that received the create, `LITELLM_EXECUTED_BATCH_CONCURRENCY` lines at a time, 4 by default. At 4 lines at a time, 50,000 lines that take about 10 seconds each need roughly 35 hours, past the 24 hour `completion_window`, and the lines still unrun when it closes end in the error file as `batch_expired`. For a large batch, raise the setting within your Fireworks rate limit, or split the input into several batches, which run in parallel. A deploy or a worker restart from `--max_requests_before_restart` also ends a running batch, so plan large batches between deploys.

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `LITELLM_EXECUTED_BATCH_CONCURRENCY` | `4` | How many lines of one batch run in parallel |
| `general_settings.allow_client_side_credentials` | `false` | Batch lines follow the same rule as live requests: a line whose body carries `api_base`, `api_key`, or another client-side credential field is rejected when the batch is created unless this is `true` or the deployment lists the field in `configurable_clientside_auth_params` |

The proxy's pre-call guardrails run over every line when the file is uploaded and can rewrite or drop lines, or refuse the upload, there. They do not run again as each line executes.

## Related

- [Fireworks AI Provider Overview](./fireworks_ai)
- [vLLM batches](./vllm_batches), which LiteLLM runs the same way
- [Batch API Overview](../batches)
- [Files API](../files_endpoints)
