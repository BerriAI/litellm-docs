---
title: "FOCUS Cost Export for LiteLLM: S3 and GCS"
sidebar_label: "Focus Export (Experimental)"
description: "Export LiteLLM AI Gateway usage in the FinOps FOCUS format to an S3 or GCS bucket, set up with environment variables and config.yaml (experimental)."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Focus Export (Experimental)

:::warning[Experimental feature]
Focus Format export is under active development and currently considered experimental.
Interfaces, schema mappings, and configuration options may change as we iterate based on user feedback.
Please treat this integration as a preview and report any issues or suggestions to help us stabilize and improve the workflow.
:::

LiteLLM can emit usage data in the [FinOps FOCUS format](https://focus.finops.org/) and push artifacts (for example Parquet files) to destinations such as Amazon S3 or Google Cloud Storage. This enables downstream cost-analysis tooling to ingest a standardised dataset directly from LiteLLM.

The experimental export follows the [FOCUS 1.5 Cost and Usage dataset](https://github.com/FinOps-Open-Cost-and-Usage-Spec/FOCUS_Spec/tree/v1.5/specification/datasets/cost_and_usage).

## Export columns and request meter

`ServiceProviderName` and `HostProviderName` replace `ProviderName` and `PublisherName`. Both contain the LiteLLM provider name. `InvoiceIssuerName` remains available.

`PrincipalId` identifies the user. `CredentialId` contains the stored hashed API key, not an authenticating key. `RequesterDetails` is a JSON array with a Principal entry when a user ID exists and a Credential entry when a credential ID exists. Known user emails and key aliases supply descriptive attributes; unknown attributes are omitted. The column is null when neither ID exists.

By default, each row represents one daily per-key/model request meter; the opt-in [per-request source](#per-request-source) splits rows by token meter instead. Default rows are not split by token direction or cache action, because the daily spend aggregate combines their costs. `PricingQuantity` and `ConsumedQuantity` both contain the request count; `PricingUnit` and `ConsumedUnit` are `Requests`.

`SkuId` is a LiteLLM-defined stable identifier formed as `provider/model`. `SkuPriceId` adds `/requests` to identify the combined request meter, not an individual token price. These IDs do not include account identifiers or price amounts and are null if the provider or model is unknown. `SkuPriceDetails` is a JSON object with the FOCUS-defined `ModelId` property, set to the model. It is null when `SkuPriceId` is null and does not include `TokenDirection` or `TokenCacheAction`.

The Vantage destination removes columns outside its supported allowlist, including the SKU and requester details columns, before upload.

## Overview

| Property | Details |
|----------|---------|
| Destination | Export LiteLLM usage data in FOCUS format to managed storage (S3, GCS) |
| Callback name | `focus` |
| Supported operations | Automatic scheduled export; admin [preview and backfill endpoints](#preview-and-backfill) |
| Data format | FOCUS Normalised Dataset (Parquet or CSV) |

## Environment Variables

### Common settings

| Variable | Required | Description |
|----------|----------|-------------|
| `FOCUS_PROVIDER` | No | Destination provider. One of `s3`, `gcs`, `vantage`. Defaults to `s3`. |
| `FOCUS_FORMAT` | No | Output format. One of `parquet`, `csv`. Defaults to `parquet`. |
| `FOCUS_FREQUENCY` | No | Export cadence. Prefer `hourly` or `daily` for production; `interval` is intended for short test loops. Defaults to `hourly`. |
| `FOCUS_CRON_OFFSET` | No | Minute offset used for hourly/daily cron triggers. Defaults to `5`. |
| `FOCUS_INTERVAL_SECONDS` | No | Interval (seconds) when `FOCUS_FREQUENCY="interval"`. |
| `FOCUS_PREFIX` | No | Object key prefix/folder. Defaults to `focus_exports`. |

### S3 destination

| Variable | Required | Description |
|----------|----------|-------------|
| `FOCUS_S3_BUCKET_NAME` | Yes | Destination bucket for exported files. |
| `FOCUS_S3_REGION_NAME` | No | AWS region for the bucket. |
| `FOCUS_S3_ENDPOINT_URL` | No | Custom endpoint (useful for S3-compatible storage). |
| `FOCUS_S3_ACCESS_KEY` | Yes | AWS access key for uploads. |
| `FOCUS_S3_SECRET_KEY` | Yes | AWS secret key for uploads. |
| `FOCUS_S3_SESSION_TOKEN` | No | AWS session token if using temporary credentials. |

### GCS destination

| Variable | Required | Description |
|----------|----------|-------------|
| `FOCUS_GCS_BUCKET_NAME` | Yes | Destination GCS bucket for exported files. |
| `FOCUS_GCS_PATH_SERVICE_ACCOUNT` | No | Path to a service account JSON key file. Falls back to Application Default Credentials (ADC) if unset. |

## Setup via Config

### Configure environment variables

<Tabs>
<TabItem value="s3" label="S3">

```bash
export FOCUS_PROVIDER="s3"
export FOCUS_PREFIX="focus_exports"
export FOCUS_S3_BUCKET_NAME="my-litellm-focus-bucket"
export FOCUS_S3_REGION_NAME="us-east-1"
export FOCUS_S3_ACCESS_KEY="AKIA..."
export FOCUS_S3_SECRET_KEY="..."
```

</TabItem>
<TabItem value="gcs" label="GCS">

```bash
export FOCUS_PROVIDER="gcs"
export FOCUS_PREFIX="focus_exports"
export FOCUS_GCS_BUCKET_NAME="my-litellm-focus-bucket"

# Optional: path to service account JSON. Omit to use Application Default Credentials.
export FOCUS_GCS_PATH_SERVICE_ACCOUNT="/path/to/service-account.json"
```

The service account (or ADC principal) needs the `storage.objects.create` permission on the destination bucket (`roles/storage.objectCreator` or broader).

</TabItem>
</Tabs>

### Update LiteLLM config

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: sk-your-key

litellm_settings:
  callbacks: ["focus"]
```

### Start the proxy

```bash
litellm --config /path/to/config.yaml
```

During boot LiteLLM registers the Focus logger and a background job that runs according to the configured frequency.

## Enhanced export (opt-in)

<SinceVersion v="1.115.0" />

The settings in this section are off by default, and with none of them set the export is the same as described above. They apply only to the `focus` callback; the Vantage, Ternary, and Mavvrik integrations ignore them. Set them in a `callback_settings.focus` block in `config.yaml`. The three switches in the first table can also come from environment variables, and a value in the config block wins over its environment variable. An unknown key or an invalid combination in the block stops the Focus export from starting, and the proxy logs the validation error.

| Setting | Environment variable | Values | Description |
|---------|----------------------|--------|-------------|
| `source` | `FOCUS_SOURCE` | `daily_spend` (default), `spend_logs` | Usage table to export. `spend_logs` enables the [per-request source](#per-request-source). |
| `data_granularity` | `FOCUS_DATA_GRANULARITY` | `daily` (default), `hourly` | Length of each charge period. `hourly` requires `source: spend_logs`. |
| `provider_entity_names` | `FOCUS_PROVIDER_ENTITY_NAMES` | `false` (default), `true` | Write company and product names in the provider columns instead of LiteLLM provider slugs. See [provider names](#provider-names). |
| `billing_account_id`, `billing_account_name` | config only | string | Operator billing account written on every row. See [billing identity](#billing-identity). |
| `sub_account_id`, `sub_account_name` | config only | string | Operator sub-account written on every row. |
| `billed_by` | config only | `operator` (default), `vendor` | Who invoices the usage. |
| `invoice_issuer_name` | config only | string | Fixed `InvoiceIssuerName`. |
| `region_id`, `region_name` | config only | string | Region written on every row. Set both or neither. |

```yaml
litellm_settings:
  callbacks: ["focus"]

callback_settings:
  focus:
    source: spend_logs
    data_granularity: hourly
    provider_entity_names: true
    billing_account_id: "ai-platform"
    billing_account_name: "Example AI Platform"
    sub_account_id: "research"
    sub_account_name: "Research Gateway"
```

### Per-request source

With `source: spend_logs`, the export reads `LiteLLM_SpendLogs` instead of the daily spend table, so it fails with an error when `disable_spend_logs` is on. Requests are grouped into daily or hourly charge periods by the time they finished, so a request that starts just before the hour and ends after it lands in the later period, and each group is split into one row per meter: `Input Tokens`, `Cached Input Tokens`, `Cache Write Tokens`, `Output Tokens`, `Requests`, and `Other Usage` for cost that no token meter explains, such as tool calls. The new `SkuMeter` column names the meter, and `SkuId` is `provider/model/meter`, for example `openai/{{openai_small}}/input-tokens`, with any provider prefix on the model removed. `SkuPriceId` adds the service tier. `SkuPriceDetails` carries `ModelId`, the model without its provider prefix, `x_ServiceTier`, and the FOCUS 1.5 token properties: `TokenDirection` is `Input` or `Output` on the token meters, and `TokenCacheAction` is `Read` on cached input and `Write` on cache writes. `Input Tokens` carries `Uncached` only when the LiteLLM model price map gives the model a separate, nonzero cache write price; otherwise the provider bills cache writes as ordinary input, so the row carries `TokenDirection` alone. The `Requests` and `Other Usage` meters carry neither, because they do not meter tokens. `Tags` carries the same team, organization, user, key, and model keys as the default export. FOCUS never allows a null `ServiceName`, `ServiceProviderName`, `InvoiceIssuerName`, or `BillingAccountId`, so a request with no model group exports the model as its `ServiceName`, one with no provider exports `unknown-provider`, and one with no API key or `billing_account_id` exports `unknown-billing-account` with `BillingAccountType` set to `Unknown`.

Each meter's `ListCost` comes from the request's cost breakdown, `ContractedCost` applies any discount, and `BilledCost` is the request's spend split in proportion to list cost, so the billed cost of all rows reconciles to the spend in the logs. Unit prices are cost divided by quantity. Costs are written with 10 decimal places and unit prices with 18, since a per-token price is too small for the 6 places of the default export. Timestamps are UTC datetimes, `BillingPeriodStart` and `BillingPeriodEnd` cover the calendar month, and `ResourceId` is the deployment's `model_info.id`, with `ResourceName` set to the model group.

The export writes one file per charge period, so `FOCUS_FREQUENCY` must be unset or equal to `data_granularity`; any other value fails at startup. Background health checks that log no spend are left out, because a self-hosted model would otherwise add a row per meter every minute. Health checks that log spend, such as pings to a paid provider, stay in so the export still matches the provider's invoice; they carry the `litellm-internal-health-check` tag and credential.

### Billing identity

LiteLLM usage data does not record who pays for it, so by default `BillingAccountId` is the API key and `SubAccountId` is the team. Set `billing_account_id` to write your own billing account on every row instead, with `BillingAccountType` set to `LiteLLM Billing Account`. `billing_account_name` defaults to the ID. A `sub_account_id` replaces the team in the same way, with `SubAccountType` set to `LiteLLM Account`, and its name also defaults to the ID. Every other billing key requires `billing_account_id`.

With `billed_by: operator`, the default, `InvoiceIssuerName` is the billing account name. With `billed_by: vendor`, the provider invoices the usage directly: `InvoiceIssuerName` is the provider, and `BilledCost`, `EffectiveCost`, and `PricingCurrencyEffectiveCost` are 0 while `ListCost` and `ContractedCost` keep the value of the usage. `invoice_issuer_name` overrides both.

### Provider names

With `provider_entity_names` on, known providers get company and product names; for example `openai` becomes `OpenAI` in `ServiceProviderName` and `HostProviderName` and `OpenAI API` in `ServiceName`. Self-hosted backends such as `hosted_vllm`, `vllm`, and `ollama` are credited to the operator: both provider columns show the billing account name, or `LiteLLM` without one, and `ServiceName` stays the model group. Providers missing from the table keep their slug.

### Per-deployment overrides

A deployment can set columns of its own under `model_info.focus`. This requires `source: spend_logs`, because only the spend logs record which deployment served a request. Only deployments without a `team_id` can set columns, because team admins can edit their own team's deployments and could otherwise move that team's spend to another account. LiteLLM logs a warning and ignores a block on a team deployment, a block with an unknown key or an incomplete region, and every block while the source is not `spend_logs`, so one deployment can't stop the proxy or the export.

```yaml
model_list:
  - model_name: local-llm
    litellm_params:
      model: hosted_vllm/my-model
      api_base: http://10.0.0.5:8000/v1
    model_info:
      id: local-llm-1
      focus:
        region_id: on-prem
        region_name: Home Lab
        service_name: Local LLM
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      id: openai-1
      focus:
        region_id: us
        region_name: United States
        billed_by: vendor
```

A deployment value wins over the `callback_settings.focus` block, which wins over provider names. The table lists every column that configuration can set.

| Column | `callback_settings.focus` | `model_info.focus` |
|--------|---------------------------|--------------------|
| `BillingAccountId`, `BillingAccountName` | `billing_account_id`, `billing_account_name` | same keys |
| `SubAccountId`, `SubAccountName` | `sub_account_id`, `sub_account_name` | same keys |
| `RegionId`, `RegionName` | `region_id`, `region_name` | same keys |
| `InvoiceIssuerName` | `invoice_issuer_name` | same key |
| `ServiceProviderName` | through `provider_entity_names` | `service_provider_name` |
| `HostProviderName` | through `provider_entity_names` | `host_provider_name` |
| `ServiceName` | through `provider_entity_names` | `service_name` |
| `BilledCost`, `EffectiveCost`, `PricingCurrencyEffectiveCost` | set to 0 by `billed_by: vendor` | `billed_by` |

All other columns come from usage data and cannot be overridden, so costs and quantities always reconcile to the logs.

### Preview and backfill

Two endpoints, open to proxy admins only, work with either source. `POST /focus/dry-run` returns the rows an export would upload without uploading them. With an empty body it previews the last closed export window; `start_time_utc` and `end_time_utc` select another range, and `limit` (default 500, at most 5000) caps the rows returned while the totals cover every row.

```bash
curl -X POST http://localhost:4000/focus/dry-run \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

`POST /focus/export` uploads a range of up to 31 days, one file per export window, for example to backfill history. Both endpoints widen the range to whole windows and stop before the window still in progress, so running a range again overwrites the same files. The response reports the rows each window uploaded. A window without usage writes no file and reports `"uploaded": false`, and any file from an earlier run of that window stays in place. On the default `daily_spend` source, a range selects daily rows by the time they were last updated rather than by usage date.

```bash
curl -X POST http://localhost:4000/focus/export \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"start_time_utc": "2026-12-08T06:00:00Z", "end_time_utc": "2026-12-08T08:00:00Z"}'
```

```json
{
  "source": "spend_logs",
  "data_granularity": "hourly",
  "windows": [
    {"start_time_utc": "2026-12-08T06:00:00Z", "end_time_utc": "2026-12-08T07:00:00Z", "rows": 12, "uploaded": true},
    {"start_time_utc": "2026-12-08T07:00:00Z", "end_time_utc": "2026-12-08T08:00:00Z", "rows": 0, "uploaded": false}
  ],
  "total_rows": 12
}
```

## Planned Enhancements
- Add "Setup on UI" flow alongside the current configuration-based setup.
- Add Azure Blob to the Destination options.

## Related Links

- [Focus](https://focus.finops.org/)
