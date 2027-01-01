---
title: Provider Cost Reconciliation
description: Compare the spend LiteLLM tracked for OpenAI, Anthropic, Amazon Bedrock, Azure and Vertex AI against each provider's bill, with alerts, a Prometheus gauge, an admin endpoint and a Usage tab.
---

# Provider Cost Reconciliation

:::info[Experimental]
<SinceVersion v="1.114.2" /> Provider cost reconciliation is experimental and disabled by default. Set `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` on the proxy to turn it on. Without this flag, `GET /spend/capture_rate` returns `404`, the scheduled `spend_capture_rate_check` job skips its run and clears `litellm_spend_capture_rate` to `NaN`, and the Admin UI hides the Provider Cost Reconciliation tab. Saved config and stored bills are kept when the flag is off.
:::

Provider cost reconciliation compares the spend LiteLLM tracked for a provider against what that provider billed for
the same UTC days. The number it reports is the capture rate, the share of the bill that went through LiteLLM:

```
capture_rate = captured_spend / provider_spend
```

A rate of 1.0 means every dollar the provider billed went through LiteLLM and was priced. A rate under 1.0 means
requests are reaching the provider outside LiteLLM (direct API keys, another gateway) or LiteLLM's cost tracking is
dropping spend. A rate over 1.0 means LiteLLM is pricing above the bill

Five providers are supported: OpenAI, [Anthropic](#anthropic), [Amazon Bedrock](#amazon-bedrock), [Azure](#azure)
and [Google Vertex AI](#google-vertex-ai). LiteLLM's side is always the `LiteLLM_DailyUserSpend` table, summed over the
provider's `custom_llm_provider` values (`openai` and `text-completion-openai` for OpenAI). OpenAI's side is the
[Organization Costs API](https://platform.openai.com/docs/api-reference/usage/costs)
(`GET https://api.openai.com/v1/organization/costs` with `bucket_width=1d`), read with an OpenAI Admin API key.
For every other provider the manual comparison in [Debugging a cost discrepancy](../troubleshoot/cost_discrepancy)
is still the recipe

There is no form in the Admin UI for billing sources. You turn a provider on in the proxy config and give the proxy
read access to that provider's bill through its environment or cloud identity, as each section below describes.
LiteLLM never writes a billing credential to its database

## Setup

<SinceVersion v="1.114.2" /> Turn on the experimental feature flag on the proxy:

```bash
export LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true
```

This flag is read from the process environment or a configured hosted secret manager (polled at most once a minute) and cannot be toggled from the Admin UI, so most deployments need a proxy restart after changing it.

Create an Admin API key at
[platform.openai.com/settings/organization/admin-keys](https://platform.openai.com/settings/organization/admin-keys).
A read-only admin key is enough. Set it on the proxy as `OPENAI_ADMIN_KEY`:

```bash
export OPENAI_ADMIN_KEY="sk-admin-..."
```

This key is separate from the `OPENAI_API_KEY` your deployments use. It only reads billing data and never serves a
request. The check also needs the proxy database, since captured spend comes from `LiteLLM_DailyUserSpend`

An organization on a separate OpenAI environment, such as a FedRAMP or government endpoint, sets
`OPENAI_ADMIN_API_BASE` to that environment's API base. LiteLLM then reads the bill from
`$OPENAI_ADMIN_API_BASE/organization/costs`. Unset, it reads `https://api.openai.com/v1/organization/costs`

```bash
export OPENAI_ADMIN_API_BASE="https://<your-openai-environment>/v1"
```

## Anthropic

With `anthropic` in `providers`, the bill is Anthropic's Admin API cost endpoint
(`GET https://api.anthropic.com/v1/organizations/analytics/cost` with `time_bucket_width=1d`) and captured spend is
everything LiteLLM tracked under `custom_llm_provider` `anthropic` and `anthropic_text`. That is traffic sent to
Anthropic's own API. Claude called through Amazon Bedrock, Vertex AI, Azure or any other provider stays on that
provider's row.

Create an Admin API key in the Claude Console under the organization's settings and set it on the proxy as
`ANTHROPIC_ADMIN_KEY`. Anthropic rejects a regular API key on this endpoint, so the `ANTHROPIC_API_KEY` your
deployments use does not work here. The admin key only reads billing data and never serves a request.

```bash
export ANTHROPIC_ADMIN_KEY="<your-anthropic-admin-key>"
```

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["anthropic"]
    anthropic_workspace_ids: []
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `anthropic_workspace_ids` | `[]` | Anthropic workspace ids to scope the bill to. Empty means the whole organization. Captured spend is never scoped, so list every workspace LiteLLM's Anthropic keys belong to |

| Environment variable | Meaning |
| --- | --- |
| `ANTHROPIC_ADMIN_KEY` | Required. Anthropic Admin API key used to read the bill |
| `ANTHROPIC_ADMIN_API_BASE` | Admin API base. Unset, it is `https://api.anthropic.com/v1`, and the bill is read from `$ANTHROPIC_ADMIN_API_BASE/organizations/analytics/cost` |

Anthropic reports amounts in cents, which LiteLLM converts to USD, and each day is a UTC day. Anthropic accepts at
most 31 days per request, so LiteLLM splits a longer range into several requests.

Four limits apply. The endpoint is in beta and LiteLLM sends a pinned `anthropic-beta` header
(`analytics-usage-cost-2026-08-24`); if Anthropic retires that version, the Anthropic bill cannot be read until
LiteLLM is upgraded. Priority Tier spend is not in this cost data, so an organization that uses Priority Tier has a
bill that reads low and a rate that reads high. The bill covers every cost type and every key in the organization or
the listed workspaces, so Anthropic usage outside LiteLLM lowers the rate. Workspaces are set in the config only:
`GET /spend/capture_rate` has no workspace parameter and ignores `project_ids` for Anthropic.

## Amazon Bedrock

With `bedrock` in `providers`, the bill is AWS Cost Explorer's `GetCostAndUsage` (daily `UnblendedCost` in USD) and
captured spend is everything LiteLLM tracked under `custom_llm_provider` `bedrock` and `bedrock_mantle`. The proxy
signs the request with the same AWS credential chain it uses for Bedrock calls, so the only new requirement is the
`ce:GetCostAndUsage` permission on that identity. Cost Explorer must be enabled on the account, and AWS charges per
Cost Explorer API request.

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["bedrock"]
    settle_days: 3
    bedrock_cost_explorer_services: ["Amazon Bedrock"]
    bedrock_linked_account_ids: []
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `bedrock_cost_explorer_services` | `["Amazon Bedrock"]` | Cost Explorer `SERVICE` names summed as the Bedrock bill. AWS bills models sold through AWS Marketplace under their own service name, so list each one LiteLLM calls or the rate reads high |
| `bedrock_linked_account_ids` | `[]` | AWS account ids to scope the bill to. Empty means every account the billing identity can see. Captured spend is never scoped, so list every account LiteLLM's Bedrock traffic uses |

| Environment variable | Meaning |
| --- | --- |
| `AWS_COST_EXPLORER_ROLE_ARN` | Role to assume for the billing read, for when the bill lives in a management account |
| `AWS_COST_EXPLORER_ENDPOINT` | Cost Explorer endpoint. Unset, it is `https://ce.us-east-1.amazonaws.com` |

Bedrock charges reach Cost Explorer two to three days late, so keep `settle_days` at its default of `3` or higher; a shorter value
compares full LiteLLM spend against a partial bill and reads high. `settle_days` applies to every provider in
`providers`. The bill covers all Bedrock usage on the scoped accounts, so traffic that reaches Bedrock outside LiteLLM
lowers the rate.

## Azure

With `azure` in `providers`, the bill is Azure Cost Management's
[Query - Usage](https://learn.microsoft.com/en-us/rest/api/cost-management/query/usage) API (daily actual cost in USD)
and captured spend is everything LiteLLM tracked under `custom_llm_provider` `azure`, `azure_text` and `azure_ai`.
The proxy authenticates with the same Azure identity settings it uses for Entra ID auth to Azure OpenAI
(`AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_CLIENT_SECRET`, a managed identity, or `AZURE_CREDENTIAL`). That
identity needs the Cost Management Reader role on every scope listed.

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["azure"]
    azure_cost_management_scopes: ["/subscriptions/<subscription-id>/resourceGroups/<resource-group>"]
    azure_cost_service_names: []
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `azure_cost_management_scopes` | `[]` | Required. Cost Management scopes summed as the Azure bill, such as `/subscriptions/<id>` or `/subscriptions/<id>/resourceGroups/<name>` |
| `azure_cost_service_names` | `[]` | Cost Management `ServiceName` values to keep. Empty counts every charge in the scopes, which fits a subscription or resource group that holds only model deployments. For a shared scope, copy the service names of your model charges from Cost analysis in the Azure portal |

Set `AZURE_COST_MANAGEMENT_ENDPOINT` for a sovereign cloud, for example `https://management.usgovcloudapi.net` for
Azure Government. Unset, it is `https://management.azure.com`. The token is requested for the same host.

## Google Vertex AI

Google Cloud has no cost query API, so with `vertex_ai` in `providers` the bill is read from the Cloud Billing
[standard usage cost export](https://cloud.google.com/billing/docs/how-to/export-data-bigquery-tables/standard-usage)
in BigQuery (the daily sum of `cost` net of `credits` in USD, which is the amount billed), and captured spend is everything
LiteLLM tracked under `custom_llm_provider` `vertex_ai` and `vertex_ai_beta`. Turn the export on for the billing
account first; Google does not backfill days from before it was enabled. The proxy authenticates with its Google
application default credentials, the same ones Vertex AI calls use when a model sets no credentials of its own. The
query runs in the export table's project, so that identity needs `bigquery.jobs.create` on the project and
`bigquery.tables.getData` on the table.

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["vertex_ai"]
    gcp_billing_export_table: "<project>.<dataset>.gcp_billing_export_v1_<billing-account-id>"
    gcp_billing_service_names: ["Vertex AI"]
    gcp_billing_project_ids: []
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `gcp_billing_export_table` | unset | Required. The export table as `<project>.<dataset>.<table>` |
| `gcp_billing_service_names` | `["Vertex AI"]` | `service.description` values summed as the Vertex AI bill. Add the service name of every partner model LiteLLM calls that is billed under its own name; copy the names from the Reports page of Cloud Billing |
| `gcp_billing_project_ids` | `[]` | Project ids to scope the bill to. Empty means every project in the export. Captured spend is never scoped, so list every project LiteLLM's Vertex AI traffic uses |

Set `GCP_BILLING_BIGQUERY_ENDPOINT` to override the BigQuery endpoint. Unset, it is `https://bigquery.googleapis.com`.
Each read is one BigQuery query over the export table, billed to the table's project. Export rows can arrive a day or
more late, which the default `settle_days` of `3` covers.

## Scheduled check

Enable the daily check under `general_settings`:

```yaml
general_settings:
  spend_capture_rate_check:
    providers: ["openai"]        # default ["openai"]; "anthropic", "bedrock", "azure" and "vertex_ai" are also supported
    threshold: 0.9               # default 0.9, alert when the rate over the window is under it
    upper_threshold: 1.1         # default 1.1, also alert when the rate is over it; null never alerts on a rate above 1.0
    lookback_days: 7             # default 7, days in the window, 1 to 180
    settle_days: 3               # default 3, most recent UTC days left out of the window, today included, 1 to 30
    openai_project_ids: []       # optional, scope the OpenAI bill to these project ids; default is the whole organization
```

| Key | Default | What it does |
| --- | --- | --- |
| `providers` | `["openai"]` | Providers to check: `openai`, `anthropic`, `bedrock`, `azure`, `vertex_ai` |
| `threshold` | `0.9` | Alert when the rate over the window is under this. Over 0 and at most 1 |
| `upper_threshold` | `1.1` | Also alert when the rate over the window is over this. Over 1. Set it to `null` to never alert on a rate above 1.0 |
| `lookback_days` | `7` | UTC days to compare, ending at the last settled day. 1 to 180 |
| `settle_days` | `3` | Most recent UTC days left out of the window, today included. `1` ends the window at yesterday, `3` ends it three days ago. Raise it when the provider's bill lags. 1 to 30 |
| `openai_project_ids` | `[]` | OpenAI project ids to scope the bill to. Empty means the whole organization. Captured spend is never scoped, so list every project LiteLLM's OpenAI keys belong to |

An unknown key or an out-of-range value fails proxy boot with a validation error, so a typo never runs as a silent
default. The section is read again right before every run, so a change that arrives through a config reload from the
database applies at the next run without a restart, and an invalid value that arrives that way fails that run with the
same validation error in the proxy log

The job runs every day at 01:15 UTC, and once about two minutes after the proxy boots so that enabling it gives you a
first reading right away. It runs in every worker process of every replica, so each process sets its own Prometheus
gauge. When Redis is configured, a replica whose finished check has something to alert on claims a cross-replica lock
held for 15 minutes, and only the replica that claimed it sends the alert, so a window under the threshold produces
one alert rather than one per worker. A replica whose check failed part way never claims the lock, so it cannot
silence a replica that got through. Without Redis, or when the lock cannot be read, every replica alerts, since a
missed alert costs more than a duplicate

The check publishes the rate to Prometheus and alerts through the proxy's configured [alerting](./alerting) (alert
type `failed_tracking_spend`, level High) when the rate over the window is under `threshold` or over
`upper_threshold`, when a provider's billing credential or required setting is missing on the proxy, or when a
provider's bill cannot be read. The alert names the rate, the
threshold, the captured and billed dollars, and the date range, and links back to this page

A window where the provider billed nothing has no rate: the gauge is set to `NaN` and nothing alerts. A rate above
1.0 is published, and alerts only when it is over `upper_threshold`

## Stored bills

Every scheduled run saves the bill it read to the `LiteLLM_ProviderDailyBilledSpend` table, one row per provider per
UTC day: the billed USD, when it was fetched, and a hash of the billing filters and endpoint it was read with. The
endpoint and the Admin UI read those rows and call the provider only for the days that are not stored, so a range the
scheduled check already covered costs no provider call. Only the scheduled check writes; an on-demand read never does

A stored day is reused only when the read asks for the same slice of the bill: the same OpenAI project ids, Anthropic
workspace ids, Bedrock services, linked accounts and role, Azure scopes and service names, export table, service names and project ids, and
the same endpoint override. A read with different filters goes to the provider. The table holds one row per provider
per day, so the scheduled check's filters are the ones kept, and a day read again takes the provider's latest figure.
The hash does not cover the credential itself, so after you swap a key or identity behind the same endpoint, stored
days stay in use until the scheduled check overwrites them

The table is created by a migration when the proxy starts on a version that has it. It holds amounts only

## Prometheus gauge

With `litellm_settings.callbacks: ["prometheus"]` set (see [Prometheus metrics](./prometheus)), the scheduled check
publishes one gauge:

| Metric | Labels | Value |
| --- | --- | --- |
| `litellm_spend_capture_rate` | `api_provider` | The rate over the check's window. `NaN` when the last check produced no rate |

Only the scheduled check sets the gauge. The on-demand endpoint below never touches it. A check that produced no rate
(the provider billed nothing, its billing credential is not set, or its bill could not be read) sets it to `NaN` rather than
leaving the last good value in place, so a stale rate never reads as current. `NaN` compares false in PromQL, so the
rule below stays quiet on it; the missing-key and unreadable-bill cases reach you through the proxy's own alert
instead

The gauge exists on every proxy that has a database and the Prometheus callback, even when `spend_capture_rate_check`
is not configured or `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION` is not set to `true`: the job then sets it to `NaN` for every supported provider, so a dashboard or rule keyed on the
metric name finds the series before the check is turned on. With `prometheus_metrics_config` set, list
`litellm_spend_capture_rate` under a group or it is not emitted. Excluding `api_provider` through
`prometheus_exclude_labels` leaves the gauge with no labels

A Prometheus alerting rule that fires when the rate stays under 0.9 for an hour:

```yaml
groups:
  - name: litellm-spend-capture-rate
    rules:
      - alert: LiteLLMSpendCaptureRateLow
        expr: litellm_spend_capture_rate < 0.9
        for: 1h
        labels:
          severity: warning
        annotations:
          summary: "LiteLLM is capturing under 90% of the OpenAI bill"
          description: "Spend is reaching OpenAI outside LiteLLM, or cost tracking is dropping it. See https://docs.litellm.ai/docs/proxy/spend_capture_rate"
```

## Check on demand

`GET /spend/capture_rate` runs the same comparison for any date range and returns the per-day breakdown. It needs a
proxy admin key (`PROXY_ADMIN` or `PROXY_ADMIN_VIEW_ONLY`, see [Role-based access](./access_control)). Days the
scheduled check [stored](#stored-bills) come from the database; every other day is read from the provider live, so the
provider's billing credential must be set on the proxy

```bash
curl "http://localhost:4000/spend/capture_rate?provider=openai&start_date=2026-09-17&end_date=2026-09-23&threshold=0.9&project_ids=proj_a&project_ids=proj_b" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

| Query parameter | Required | Default | Meaning |
| --- | --- | --- | --- |
| `start_date` | yes | | First UTC day, `YYYY-MM-DD`, inclusive |
| `end_date` | yes | | Last UTC day, `YYYY-MM-DD`, inclusive |
| `provider` | no | `openai` | Provider to compare: `openai`, `anthropic`, `bedrock`, `azure` or `vertex_ai` |
| `threshold` | no | `0.9` | Ratio under which `below_threshold` is true. Over 0 and at most 1 |
| `upper_threshold` | no | `1.1` | Ratio over which `above_threshold` is true. Over 1 |
| `project_ids` | no | | OpenAI project ids to scope the bill to. Repeat it for several. Omitted, it uses `spend_capture_rate_check.openai_project_ids`, or the whole organization when that is unset. Captured spend is never scoped |

Response:

```json
{
  "provider": "openai",
  "start_date": "2026-09-17",
  "end_date": "2026-09-23",
  "captured_spend": 812.4,
  "provider_spend": 903.1,
  "capture_rate": 0.8996,
  "threshold": 0.9,
  "below_threshold": true,
  "upper_threshold": 1.1,
  "above_threshold": false,
  "days": [
    {"date": "2026-09-17", "captured_spend": 120.1, "provider_spend": 130.0, "capture_rate": 0.9238},
    {"date": "2026-09-18", "captured_spend": 0.0, "provider_spend": 0.0, "capture_rate": null}
  ]
}
```

`capture_rate` is `null` for a day with no bill, and for the whole range when the provider billed nothing across it, in which
case `below_threshold` is `false`. Values are returned as computed, without rounding

| Status | When |
| --- | --- |
| `400` | `end_date` is before `start_date`, or the range is over 180 days |
| `401` | The key is not a proxy admin |
| `404` | `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION` is not set to `true` <SinceVersion v="1.114.2" /> |
| `422` | A query parameter fails validation, such as a malformed date or a `threshold` outside (0, 1] |
| `500` | The proxy has no database |
| `502` | The provider's bill could not be read. The detail carries the provider's status and message |
| `503` | The provider's billing credential or required setting is not set on the proxy, such as `OPENAI_ADMIN_KEY`, `ANTHROPIC_ADMIN_KEY`, the Azure scopes or the export table |

## Admin UI

When `LITELLM_ENABLE_EXPERIMENTAL_SPEND_RECONCILIATION=true` is set on the proxy (<SinceVersion v="1.114.2" />; exposed read-only via `GET /get/ui_settings` as `enable_spend_reconciliation`), proxy admins see the same comparison in the dashboard under Usage, in the Provider Cost Reconciliation tab next to Errors, which carries a Beta badge. When the flag is off, the tab is hidden and `?tab=reconciliation` falls back to the default tab. It reads
every provider at once and defaults to the 30 UTC days that end today. Days newer than the settle days field (3 by
default) are shown faded and left out of the totals, since the bill for them is not final. Three cards give the billed
dollars, the dollars LiteLLM tracked and the difference, each split per provider; a provider whose bill cannot be read
is marked not connected and its row in the table shows the proxy's error. A chart plots tracked spend per day against
the bill with the daily difference underneath, and each provider row expands to a row per day marked under or over the
bounds. The lower and upper bounds default to 0.9 and 1.1. The view calls `GET /spend/capture_rate` once per
provider, so it reuses the [stored bills](#stored-bills) and each provider needs its billing credential on the proxy
for the days that are not stored. A provider with no credential or required setting is listed as not connected, with
what is missing

## Reading the number

The comparison is per closed UTC day. The scheduled check never includes today, and an endpoint range that includes
today is partial on both sides, so read today's row as in progress rather than as a gap

The OpenAI bill is organization-wide unless `openai_project_ids` (or `project_ids` on the endpoint) scopes it, while
captured spend is always everything LiteLLM tracked for OpenAI. An organization with any traffic outside LiteLLM reads
under 1.0 for that reason alone. Scope the check to every project LiteLLM's keys belong to (leaving one out makes the
rate read high, since its captured spend still counts), or treat the gap as a measure of the direct traffic and raise
it with the teams sending it

Every deployment configured with `custom_llm_provider: openai` counts as captured spend, including one whose
`api_base` points at an OpenAI-compatible server such as a vLLM box or another gateway. That spend never shows up on
the OpenAI bill, so it inflates the rate. If you want the rate to mean OpenAI only, give those deployments a provider
of their own, such as `hosted_vllm`

LiteLLM prices from its own
[cost map](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json), so a price change on
either side moves the rate until the map catches up. A rate above 1.0 with no direct traffic usually means a cost map
entry is higher than what OpenAI now charges

OpenAI's costs API can lag a few hours behind usage, so the most recent day can read low until it settles. That is one
more reason the scheduled window stops three days ago by default. Set `settle_days` higher when a bill takes longer to settle

Other providers are not wired yet. For those, follow
[Debugging a cost discrepancy](../troubleshoot/cost_discrepancy)

## See also

- [Spend tracking](./cost_tracking)
- [Alerting / Webhooks](./alerting)
- [Prometheus metrics](./prometheus)
- [Debugging a cost discrepancy](../troubleshoot/cost_discrepancy)
