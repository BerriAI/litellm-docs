---
title: Keep Model Prices Up to Date
description: The recommended setup for keeping LiteLLM model prices current, with scheduled cost map reloads, change feeds, verification, and overrides for prices the map does not have yet.
keywords: [up to date prices, model prices, reload price data, model cost map, pricing updates, sync models github, auto sync new models, day-0 models, custom model cost map, air-gapped, LITELLM_MODEL_COST_MAP_URL]
---

# Keep Model Prices Up to Date

{/* keep-version-note */}

LiteLLM prices every request from its [model cost map](./model_cost_map), which is maintained on GitHub and changes whenever providers ship models or change rates. A proxy only knows the copy it last loaded, so a long-running proxy bills at old prices unless it reloads. This page is the recommended setup and points to the page that covers each piece in depth.

## The recommended setup

Leave the cost map source at its default, schedule a periodic reload, subscribe to the change feed for the models you run, and correct individual prices with per-deployment overrides instead of forking the map. Most deployments need nothing else.

The default source already gives you current prices at startup: every LiteLLM process fetches `model_prices_and_context_window.json` from the `main` branch of BerriAI/litellm when it starts, and uses the copy bundled with the installed package only if that fetch fails or fails validation. Upgrading LiteLLM is therefore not required to get a new price. What the default does not do is refresh a running proxy, so schedule that once:

```bash
curl -X POST "http://localhost:4000/schedule/model_cost_map_reload?hours=6" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

The schedule is stored in the proxy database, so it survives restarts and applies to every replica. Six hours is a reasonable interval; a shorter one costs a single small HTTP request per reload. To pull a change immediately, for example right after a provider announcement, call `POST /reload/model_cost_map` or use the **Price Data Reload** tab under **Models + Endpoints** in the Admin UI, where an admin can also set or cancel the schedule. The same reload also brings in context windows and capabilities for models released since the proxy started, so a day-0 model becomes usable without a restart.

A reload that fails leaves the map that is already loaded in place and tries again at the next interval, so a GitHub outage does not move a running proxy back to older prices. Only the startup fetch falls back to the bundled copy.

### Reload endpoints

All of these require an admin role or the master key. The `POST` and `DELETE` endpoints also require a connected proxy database and return HTTP `500` without one; a proxy with no database picks up a new map only when it restarts. The two `GET` endpoints work without a database.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/reload/model_cost_map` | POST | Reload now |
| `/schedule/model_cost_map_reload?hours={hours}` | POST | Schedule a periodic reload |
| `/schedule/model_cost_map_reload` | DELETE | Cancel the schedule |
| `/schedule/model_cost_map_reload/status` | GET | Whether a schedule is set, and when it last ran |
| `/model/cost_map/source` | GET | Where the loaded map came from and which revision it is |

Two environment variables apply to the startup fetch and to every reload. `LITELLM_MODEL_COST_MAP_URL` changes the file the proxy fetches, and `LITELLM_LOCAL_MODEL_COST_MAP=True` disables the remote fetch so the bundled copy is always used. Both are covered under [When the map does not have the price you need](#when-the-map-does-not-have-the-price-you-need).

## Check which prices a proxy is running

`GET /model/cost_map/source` reports where the loaded map came from, when it was loaded, and which revision of the file it is:

```bash
curl -s http://localhost:4000/model/cost_map/source \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "source": "remote",
  "url": "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json",
  "is_env_forced": false,
  "fallback_reason": null,
  "loaded_at": "2026-12-17T02:49:04.839070+00:00",
  "source_revision": "cb22c37d65d65a746182c1d134b9ba839525e75d",
  "etag": "W/\"a503143305cc2696996c88dbbd3fbfad726249765682b966ef3b41b8a6b62f65\"",
  "model_count": 7586
}
```

Alert on `source` being anything other than `remote`, or on `fallback_reason` being set: both mean the proxy started on the bundled copy, whose prices are as old as the installed release. Call the endpoint a few times through your load balancer to confirm every replica reports the same `source_revision`. `GET /schedule/model_cost_map_reload/status` shows whether a schedule is set and when it last ran, and the Admin UI shows the same values on the **Price Data Reload** tab under **Models + Endpoints**. To read the price LiteLLM holds for one deployment, call `GET /model/info` and look at `input_cost_per_token` and `output_cost_per_token` in its `model_info`.

### Compare the loaded revision with `main`

`source_revision` is the git blob id of the bytes the proxy parsed, the same id `git rev-parse <commit>:model_prices_and_context_window.json` prints in a litellm checkout. It is also returned by `POST /reload/model_cost_map` and `GET /schedule/model_cost_map_reload/status`. Two proxies that report the same value serve byte-identical maps, whatever URL each fetched from.

To check a proxy against `main`, run `git rev-parse origin/main:model_prices_and_context_window.json`; a match means the proxy is on the current file. Without a checkout, `gh api 'repos/BerriAI/litellm/contents/model_prices_and_context_window.json?ref=main' --jq .sha` prints the id `main` serves right now. To see when `main` shipped the revision a proxy is on, run `git log --first-parent --find-object=<source_revision> --format='%h %cs %s' origin/main -- model_prices_and_context_window.json`. The older line is the merge that shipped it and the newer line, when there is one, is the merge that replaced it. `--first-parent` matters because most revisions reach `main` through merges from `litellm_internal_staging`, which plain `git log` leaves out.

`etag` is the value GitHub served for the fetch. It is `null` when the map came from the bundled copy, and `source_revision` is then the bundled file's id. Nothing is stamped into the JSON itself, so the file has no `_metadata` entry and no `generated_at`.

## Hear about price changes

Reloading applies changes; it does not tell you they happened. [models.litellm.ai](https://models.litellm.ai/) publishes RSS feeds of new models, price changes, and deprecations that can be filtered to the providers and models you run and delivered to a Slack channel or any RSS reader. Subscribe the channel that owns your budgets so a price increase on a model you route to is seen the day it lands. See [Subscribe to Model and Price Updates](./model_updates_feed).

## When the map does not have the price you need

The map can be missing a model that launched today, can lag a provider's price change, or can simply not apply to you because you pay a negotiated rate. Pick the narrowest fix that covers the case.

| Situation | What to do | Details |
|---|---|---|
| One or a few deployments need a different price (negotiated rate, regional variant, model not in the map yet) | Set the price on the deployment in `model_info` or `litellm_params` | [Custom LLM Pricing](./custom_pricing) |
| An Azure or other deployment name does not identify the underlying model | Set `base_model` so the deployment uses the map entry for that model and keeps receiving its updates | [Custom LLM Pricing](./custom_pricing#set-base_model-for-cost-tracking-eg-azure-deployments) |
| SDK usage without the proxy | Call `litellm.register_model()` at startup | [Token usage and cost](../completion/token_usage#9-register_model) |
| The proxy cannot reach GitHub | Mirror the upstream file to a URL, S3, or GCS location it can reach and set `LITELLM_MODEL_COST_MAP_URL` | [Air-gapped and egress-restricted deployments](#air-gapped-and-egress-restricted-deployments) |
| Corrections span so many models that per-deployment config is unmaintainable | Host your own full copy of the map | [Serve your own cost map](#serve-your-own-cost-map) |

Per-deployment prices are the default recommendation because they survive every reload and upstream update, and need no hosting. Keep in mind that an overridden deployment no longer follows upstream changes for the fields you set, so review overrides when the provider changes its rates. Treat an override as the complete rate card for the deployment: a deployment with any custom price is billed only from the fields you set, so a long-context tier key such as `input_cost_per_token_above_272k_tokens` that you leave out is not taken from the map, and requests above that threshold bill at your base rate. [Custom LLM Pricing](./custom_pricing) explains how a deployment price, a provider-reported cost, and the map interact when more than one applies to a request.

A custom map replaces the whole pricing database. From then on, prices only move when you update your copy, so automate a regular sync from upstream and monitor `/model/cost_map/source`, because a failed fetch of your URL at startup silently puts the proxy on the bundled copy and drops your corrections. Setting `LITELLM_LOCAL_MODEL_COST_MAP=True` goes further and disables remote fetching entirely: prices then change only when you upgrade LiteLLM. Use it only for fully air-gapped deployments, and upgrade on a regular cadence.

If the upstream price is wrong or missing, also fix it at the source so the override can be removed. Open a pull request against [`model_prices_and_context_window.json`](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) following [Add Model Pricing & Context Window](../provider_registration/add_model_pricing), with a link to the provider's pricing page. Once it reaches `main`, every proxy on the default source picks it up at its next reload.

## Air-gapped and egress-restricted deployments

The map lives at [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) in the LiteLLM repo, and we update it routinely with new models and prices. The proxy downloads it from `raw.githubusercontent.com` at startup, on `POST /reload/model_cost_map`, and on the reload schedule if you set one (for example `POST /schedule/model_cost_map_reload?hours=6`, see [Schedule a reload](#the-recommended-setup)). In an air-gapped deployment that download fails, and LiteLLM falls back to the map bundled with the version you installed. That copy is frozen at release time, so models released after it are missing from the providers list and the model picker in the Admin UI, and requests to them price at $0.

Customers generally deal with this in one of three ways. The simplest is to allowlist `https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json` in your egress rules so the download works and then turn on a reload schedule so new models get in without a restart. If you have no outbound access then mirror the file from our repo into an internal repo or bucket on a schedule and point `LITELLM_MODEL_COST_MAP_URL` at the mirror as per [Serve your own cost map](#serve-your-own-cost-map) or ship a reviewed copy with the proxy and point the variable at it with a [`file://` URL](#reading-the-map-from-a-local-file). If you only care about a handful of models then subscribe to the RSS feed at [models.litellm.ai/changelog](https://models.litellm.ai/changelog) (the feed URL is `https://models.litellm.ai/changelog.xml` and `?providers=` and `?models=` filter it) and update your mirror or your [per-deployment pricing](./custom_pricing) when a model you use is added or changes price.

Whichever way you choose, check `GET /model/cost_map/source` after the first deploy. It reports `source: "local"` and a `fallback_reason` when the proxy is still running on the bundled copy. To skip the download entirely and use the bundled copy on purpose, set `LITELLM_LOCAL_MODEL_COST_MAP=True` or turn on [offline mode](./outbound_requests).

## Serve your own cost map

Point the proxy at your own copy of the map with:

```bash
export LITELLM_MODEL_COST_MAP_URL="https://your-host.example.com/model_prices.json"
# or read it straight from a private S3 bucket
export LITELLM_MODEL_COST_MAP_URL="s3://my-bucket/prices/model_prices.json"
# or from a private Google Cloud Storage bucket
export LITELLM_MODEL_COST_MAP_URL="gs://my-bucket/prices/model_prices.json"
# or from a file on the proxy's own host
export LITELLM_MODEL_COST_MAP_URL="file:///etc/litellm/model_prices.json"
```

The map is pulled at startup with a 5 second timeout so the variable must be set in the proxy's environment prior to it starting (in a `.env` file, `docker run -e` or the Kubernetes `env:` block); setting it under `environment_variables` in `config.yaml` is too late. The URL can be HTTP(S), `s3://`, `gs://` or `file://` <SinceVersion v="1.117.0" />. To run fully offline instead set `LITELLM_LOCAL_MODEL_COST_MAP=True` which will skip the fetch and use the backup map that's bundled with the package (`litellm/model_prices_and_context_window_backup.json`) which you can of course overwrite in your own image.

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

S3 errors are not retried. At startup a missing credential, `AccessDenied`, or `NoSuchKey` falls back to the bundled map with the error in `fallback_reason` (for example `Remote fetch failed: S3 NoCredentialsError fetching s3://my-bucket/prices/model_prices.json: Unable to locate credentials`), and a reload keeps the current map, so check `/model/cost_map/source` after the first deploy as described in [Check which prices a proxy is running](#check-which-prices-a-proxy-is-running).

### Reading the map from Google Cloud Storage

With a `gs://bucket/object` URL the proxy reads the object through the Cloud Storage JSON API at startup, on `POST /reload/model_cost_map`, and on the scheduled reload. This needs a LiteLLM version that includes [PR #51108](https://github.com/BerriAI/litellm/pull/51108).

The proxy authenticates with Google application default credentials, looked up in the proxy's process in this order: the service account key file named by `GOOGLE_APPLICATION_CREDENTIALS`, the gcloud application default credentials file, then the metadata server of the GKE pod or GCE instance (GKE Workload Identity, or the instance's attached service account). Like the S3 path, it does not read Vertex or GCS logging credentials from `config.yaml`, and it does not read `GCS_PATH_SERVICE_ACCOUNT`. The identity needs `storage.objects.get` on the object, for example the Storage Object Viewer role (`roles/storage.objectViewer`) granted on the bucket.

HTTP 429 and 5xx responses are retried, and so is a failure to get an access token, because a new GKE pod's metadata server can refuse requests for its first few seconds. At startup the proxy serves the bundled map while that retry runs in the background, then installs the bucket's map. A 401, 403 or 404 is not retried; startup falls back to the bundled map with the status in `fallback_reason` (for example `Remote fetch failed: HTTP 403 from gs://my-bucket/prices/model_prices.json`), and a reload keeps the current map.

When `STORAGE_EMULATOR_HOST` is set, the fetch goes to that emulator instead of `storage.googleapis.com` and sends no credentials, the same as Google's own storage clients. A value without a scheme, such as `localhost:4443`, is read as `http://localhost:4443`. The object name ends at the first `?` or `#`, so object names containing either character, and gsutil's `#generation` suffix, are not supported.

### Reading the map from a local file

<SinceVersion v="1.117.0" />

A `file://` URL reads the map from the proxy's own filesystem so an air-gapped proxy can serve up a reviewed copy with no network access at all. The path must be absolute (e.g. `file:///etc/litellm/model_prices.json`). `file://localhost/etc/litellm/model_prices.json` will work too and `%20` in the path is read as a space. Relative paths (e.g. `file:model_prices.json`) and a URL which names another host are rejected.

LiteLLM reads the file prior to the proxy serving its first request (rather than in the background as it does with a remote URL). Each uvicorn worker will wait at most 1 second for the file at startup and will serve the bundled map if the file hasn't been read by that time. `POST /reload/model_cost_map`, the scheduled reload, and the Rust gateway all wait up to the 5 second fetch timeout. Every reload will re-read the file so you can edit it in place and then reload to change the prices without a restart.

The file goes through the same checks as a downloaded map (see [Start from the full upstream file](#start-from-the-full-upstream-file)) and any file over 100 MiB is refused. A missing, unreadable or rejected file will leave the proxy on the bundled map at startup (or on its current map after a reload) and `GET /model/cost_map/source` will contain the reason in `fallback_reason`. Once the file has loaded, the same endpoint reports `"source": "remote"` along with the `file://` URL and the git blob id of the file as `source_revision`.

Set the URL in the proxy's process environment. A `file://` URL saved under `environment_variables` in `config.yaml` or in the database is ignored so access to the Admin UI or the config API alone won't point the proxy at a file on its host. [Offline mode](./outbound_requests) still reads a `file://` URL as it doesn't require any network to do so, while `LITELLM_LOCAL_MODEL_COST_MAP=True` still takes precedence and serves the bundled copy. `litellm.register_model()` takes a `file://` URL as well (offline mode included).

### Start from the full upstream file

Always build your custom map as a fork of the complete [model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) with your corrections edited in. A small file containing only your models will be rejected: the fetched map must contain at least 50 model entries and at least half as many entries as the bundled backup, or LiteLLM discards it. Both thresholds are tunable via `MODEL_COST_MAP_MIN_MODEL_COUNT` and `MODEL_COST_MAP_MAX_SHRINK_RATIO` if you accept the risk of a corrupted map passing validation.

### When the fetch of your map fails

If the fetch fails, times out, or the file fails validation at startup, the proxy does not crash. It logs a warning and falls back to the bundled copy, so requests are billed at whatever prices that copy carries. For a production deployment this is the failure mode to watch: a transient network error at pod start quietly reverts all your pricing corrections without failing a health check. A failed reload on a running proxy keeps the map that is already loaded. Alert on `GET /model/cost_map/source` reporting a `source` other than `remote` or a non-null `fallback_reason`, as in [Check which prices a proxy is running](#check-which-prices-a-proxy-is-running).

### Production checklist

1. Host the file as a versioned artifact on infrastructure you control (an S3 object read through `s3://`, object storage behind a CDN, or an internal endpoint), reachable within 5 seconds from every proxy pod.
2. Alert on `/model/cost_map/source` reporting a fallback.
3. Set a re-sync cadence with the upstream map so pricing for newly released models is not frozen at fork time.
4. Treat the custom map as temporary where possible: upstream your correction to the default map, then drop the fork.

## Price changes announced in advance

When a provider announces a price that takes effect on a future date, the map entry carries it as `scheduled_pricing`, and LiteLLM switches to the new rate at that time without a reload landing at exactly the right moment. A proxy still has to have loaded a map that contains the schedule, which is one more reason to keep the periodic reload on. The same field works in a custom map and in `register_model()`; see [Scheduled pricing](../provider_registration/add_model_pricing#scheduled-pricing).

## Troubleshooting

If a model or price you expect is still missing after a reload, the usual cause is that the entry has not reached `main` yet or that replicas hold different revisions. [Model missing after Reload Price Data](../troubleshoot/missing_model) walks through both. For a request that was billed `$0` or at an unexpected rate, see [When a request costs $0](./model_cost_map#when-a-request-costs-0).
