# Custom Model Cost Map

LiteLLM prices every request from its model cost map, a JSON file mapping each model to per-token rates, context limits, and capabilities. By default the proxy fetches the latest map from GitHub at startup, so pricing for new models arrives without upgrading LiteLLM. Air-gapped deployments cannot reach GitHub and need one of the setups in [Air-gapped and egress-restricted deployments](#air-gapped-and-egress-restricted-deployments). When a price is wrong or missing for your deployment (a regional price variant, a negotiated rate, a brand-new tier the default map does not carry yet), you have two ways to correct it: override pricing on the specific deployment in your config, or replace the whole map with your own hosted copy.

Prefer the per-deployment override for a bounded correction. It changes only the deployments you name, survives every upstream map update, needs no file hosting, and has no fallback failure mode. Reach for a full custom map only when the correction spans so many models that per-deployment config stops being maintainable.

## Air-gapped and egress-restricted deployments

The map lives at [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) in the LiteLLM repo, and we update it routinely with new models and prices. The proxy downloads it from `raw.githubusercontent.com` at startup, on `POST /reload/model_cost_map`, and on the reload schedule if you set one (for example `POST /schedule/model_cost_map_reload?hours=6`, see [Sync models from GitHub](./keep_prices_up_to_date)). In an air-gapped deployment that download fails, and LiteLLM falls back to the map bundled with the version you installed. That copy is frozen at release time, so models released after it are missing from the providers list and the model picker in the Admin UI, and requests to them price at $0.

Customers usually handle this in one of three ways. The simplest is to allowlist `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json` in your egress rules so the download succeeds, and then turn on a reload schedule so new models show up without a restart. If no outbound access is allowed, mirror the file from our repo into an internal repo or bucket on a schedule and point `LITELLM_MODEL_COST_MAP_URL` at the mirror, as described in [Option 2](#option-2-serve-your-own-cost-map). If you only care about a few models, subscribe to the RSS feed at [models.litellm.ai/changelog](https://models.litellm.ai/changelog) (the feed URL is `https://models.litellm.ai/changelog.xml`, and `?providers=` and `?models=` narrow it) and update your mirror or your [per-deployment pricing](#option-1-per-deployment-pricing-overrides-recommended) when a model you use is added or changes price.

Whichever way you choose, check `GET /model/cost_map/source` after the first deploy. It reports `source: "local"` and a `fallback_reason` when the proxy is still running on the bundled copy. To skip the download entirely and use the bundled copy on purpose, set `LITELLM_LOCAL_MODEL_COST_MAP=True` or turn on [offline mode](./outbound_requests).

## Option 1: per-deployment pricing overrides (recommended)

Any pricing key from the cost map can be set directly in `litellm_params` on a deployment, including the tiered long-context keys of the form `input_cost_per_token_above_{N}k_tokens`. When the input token count crosses the threshold, LiteLLM bills the whole request at the tier rate.

Example: an Azure deployment billed under a regional price variant (such as US Data Zone) whose long-context tier is missing from the default map:

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: azure/<your-deployment-name>
      api_key: os.environ/AZURE_API_KEY
      api_base: os.environ/AZURE_API_BASE
      input_cost_per_token: 0.0000022        # base rate for your price variant
      output_cost_per_token: 0.0000132
      input_cost_per_token_above_272k_tokens: 0.0000044   # long-context tier
      output_cost_per_token_above_272k_tokens: 0.0000198
      cache_read_input_token_cost: 0.00000022
      cache_read_input_token_cost_above_272k_tokens: 0.00000044
```

The full set of overridable keys includes the base per-token rates, per-second rates, cache read and cache creation rates, and the `above_128k`, `above_200k`, and `above_272k` tier variants for each, plus `_priority` service-tier variants. Numbers above are illustrative; take real rates from your provider's price sheet. See [Custom LLM Pricing](./custom_pricing) for the general override mechanism.

No code change is needed for tiered pricing to apply; the cost engine reads whatever tier keys the resolved pricing carries.

### Partial overrides do not fall back to default pricing

Setting any custom pricing field detaches the deployment from the default cost map entry: LiteLLM builds a standalone pricing entry for that deployment and bills only from it. If you override `input_cost_per_token` but leave `input_cost_per_token_above_272k_tokens` unset, that deployment has no tier boundary at all, so requests above 272k tokens bill at your custom base rate. The unset tier key does not inherit the default map's tier price, and LiteLLM never mixes your base rate with a default tier premium.

The one deliberate exception is cache pricing. When you override the base input rate, missing cache fields (`cache_read_input_token_cost`, `cache_creation_input_token_cost`, and their `above_1hr` and `above_200k` variants) are inherited from the backend model's default entry so cache reads are not silently billed at zero. Note that those inherited values are the default prices, not your price variant's, so a regional or negotiated rate card should override the cache keys as well.

Treat the override block as the complete rate card for the deployment: base input and output rates, the long-context tier keys, and the cache keys. A partial override under-bills silently on exactly the expensive requests.

## Option 2: serve your own cost map

Point the proxy at your own copy of the map with:

```bash
export LITELLM_MODEL_COST_MAP_URL="https://your-host.example.com/model_prices.json"
# or read it straight from a private S3 bucket
export LITELLM_MODEL_COST_MAP_URL="s3://my-bucket/prices/model_prices.json"
# or from a private Google Cloud Storage bucket
export LITELLM_MODEL_COST_MAP_URL="gs://my-bucket/prices/model_prices.json"
```

The map is fetched at startup with a 5 second timeout, so the variable must be set in the proxy's environment before it starts (a `.env` file, `docker run -e`, or the Kubernetes `env:` block); setting it under `environment_variables` in `config.yaml` is too late. The URL can be HTTP(S), `s3://` or `gs://`; `file://` paths are not supported. To run fully offline instead, set `LITELLM_LOCAL_MODEL_COST_MAP=True`, which skips the fetch and uses the backup map bundled with the package (`litellm/model_prices_and_context_window_backup.json`), a file you can overwrite in your own image.

### Reading the map from S3

With an `s3://bucket/key` URL the proxy reads the object with boto3 `get_object` at startup, on `POST /reload/model_cost_map`, and on the scheduled reload. This needs a LiteLLM version that includes [PR #46972](https://github.com/BerriAI/litellm/pull/46972).

LiteLLM has no setting of its own for these credentials. boto3 finds them the standard AWS way in the proxy's process: the IAM role of the pod or instance (EKS IRSA, ECS task role, EC2 instance role), `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` (plus `AWS_SESSION_TOKEN` for temporary keys), or `AWS_PROFILE` with a mounted AWS config file. AWS credentials in `config.yaml`, including the Bedrock `aws_access_key_id` and `aws_role_name` params, are not used, because the map is fetched before the config is loaded. Set `AWS_REGION_NAME` to pin the bucket's region; it is optional.

The identity needs `s3:GetObject` on the object:

```json
{
  "Effect": "Allow",
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::my-bucket/prices/model_prices.json"
}
```

If the bucket is in another AWS account, the bucket's policy must also allow the proxy's role as a principal. If the object is encrypted with a customer managed KMS key, the role also needs `kms:Decrypt` on that key. S3 compatible endpoints such as MinIO are not supported.

S3 errors are not retried. At startup a missing credential, `AccessDenied`, or `NoSuchKey` falls back to the bundled map with the error in `fallback_reason` (for example `Remote fetch failed: S3 NoCredentialsError fetching s3://my-bucket/prices/model_prices.json: Unable to locate credentials`), and a reload keeps the current map, so check `/model/cost_map/source` after the first deploy as described below.

### Reading the map from Google Cloud Storage

With a `gs://bucket/object` URL the proxy reads the object through the Cloud Storage JSON API at startup, on `POST /reload/model_cost_map`, and on the scheduled reload. This needs a LiteLLM version that includes [PR #51108](https://github.com/BerriAI/litellm/pull/51108).

The proxy authenticates with Google application default credentials, looked up in the proxy's process in this order: the service account key file named by `GOOGLE_APPLICATION_CREDENTIALS`, the gcloud application default credentials file, then the metadata server of the GKE pod or GCE instance (GKE Workload Identity, or the instance's attached service account). Like the S3 path, it does not read Vertex or GCS logging credentials from `config.yaml`, and it does not read `GCS_PATH_SERVICE_ACCOUNT`. The identity needs `storage.objects.get` on the object, for example the Storage Object Viewer role (`roles/storage.objectViewer`) granted on the bucket.

HTTP 429 and 5xx responses are retried, and so is a failure to get an access token, because a new GKE pod's metadata server can refuse requests for its first few seconds. At startup the proxy serves the bundled map while that retry runs in the background, then installs the bucket's map. A 401, 403 or 404 is not retried; startup falls back to the bundled map with the status in `fallback_reason` (for example `Remote fetch failed: HTTP 403 from gs://my-bucket/prices/model_prices.json`), and a reload keeps the current map.

When `STORAGE_EMULATOR_HOST` is set, the fetch goes to that emulator instead of `storage.googleapis.com` and sends no credentials, the same as Google's own storage clients. A value without a scheme, such as `localhost:4443`, is read as `http://localhost:4443`. The object name ends at the first `?` or `#`, so object names containing either character, and gsutil's `#generation` suffix, are not supported.

### Start from the full upstream file

Always build your custom map as a fork of the complete [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) with your corrections edited in. A small file containing only your models will be rejected: the fetched map must contain at least 50 model entries and at least half as many entries as the bundled backup, or LiteLLM discards it. Both thresholds are tunable via `MODEL_COST_MAP_MIN_MODEL_COUNT` and `MODEL_COST_MAP_MAX_SHRINK_RATIO` if you accept the risk of a corrupted map passing validation.

### Fallback semantics: monitor them

If the fetch fails, times out, or the file fails validation, the proxy does not crash. It logs a warning and silently falls back to the bundled backup map, which means requests are billed at whatever prices that backup carries. For a production deployment this is the failure mode to watch: a transient network error at pod start quietly reverts all your pricing corrections.

Verify which map actually loaded with the admin endpoint:

```bash
curl -s http://localhost:4000/model/cost_map/source \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The response reports `source` ("remote" or "local"), the attempted `url`, a human-readable `fallback_reason` (null on success), and `model_count`. Alert when `source` is not `remote` or `fallback_reason` is non-null.

### Production checklist

1. Host the file as a versioned artifact on infrastructure you control (an S3 object read through `s3://`, object storage behind a CDN, or an internal endpoint), reachable within 5 seconds from every proxy pod.
2. Alert on `/model/cost_map/source` reporting a fallback.
3. Set a re-sync cadence with the upstream map so pricing for newly released models is not frozen at fork time.
4. Treat the custom map as temporary where possible: upstream your correction to the default map, then drop the fork.

## Which option to choose

A custom map replaces the entire pricing database. You take ownership of every entry and stop receiving upstream pricing updates until you re-sync, and its failure mode (silent fallback) reverts your corrections without failing a health check. Per-deployment overrides carry none of those risks but scale linearly with the number of deployments you must correct. Fix a handful of deployments in config; fix a fleet with a forked map plus monitoring; in both cases, contribute the correction upstream so the workaround can be retired.
