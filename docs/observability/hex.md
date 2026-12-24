---
title: "Hex Cost Dashboards for LiteLLM Spend Data"
sidebar_label: Hex
description: Connect Hex to LiteLLM’s existing Postgres reporting tables, import the cost dashboard, and act on findings in the LiteLLM UI.
---

# Analyze LiteLLM costs with Hex

LiteLLM stores daily spend totals in Postgres. Hex reads those totals through a read-only connection. Review the [three-step guide](/blog/hex-litellm-roi), or open the [public Hex demo](https://app.hex.tech/01a18e4b-6e94-7328-831c-e5ab0e2e00e7/app/LiteLLM-AI-cost-and-ROI-demo-034p688gOAllaldLw72Oat/latest). The demo uses synthetic records and works without a login.

## Connect Postgres

In **Hex Settings → Data sources → + Connection → Postgres**, add your LiteLLM Postgres database. Configure network access and TLS with your database administrator. You can use an existing reader; a replica is optional.

| Existing table | Reporting fields |
| --- | --- |
| `LiteLLM_DailyTeamSpend` | `date`, `team_id`, `model`, `model_group`, `spend`, request/status counts, prompt and completion token counts. |
| `LiteLLM_TeamTable` | `team_id`, `team_alias`. The join supplies a team display name. |

The query does not select `api_key` or read the credential table. Scope the Hex role to the columns above. It reads 60 complete UTC days and defaults the board to 30. Confirm that daily aggregation is populated and retained for your reporting period.

Example grants for a reader your administrator has created:

```sql
GRANT SELECT (date, team_id, model, model_group, spend, api_requests,
  successful_requests, failed_requests, prompt_tokens, completion_tokens)
ON public."LiteLLM_DailyTeamSpend" TO hex_reader;
GRANT SELECT (team_id, team_alias)
ON public."LiteLLM_TeamTable" TO hex_reader;
```

## Import the team cost template

Download [the Postgres template](/hex/litellm_team_cost_postgres.hex.yaml). In **Hex Home**, click the **+** next to Project and Thread, then **Upload project**. In the upload dialog, click **Upload** and select the file. You need a Hex role that can create projects.

![Hex Upload project dialog](/img/hex/import-project.png)

Open **Source**, select your Postgres connection, then **Run all**. Leave the two team filters blank for all permitted teams or enter one team ID. Publish the App to your chosen audience and add a scheduled run to refresh it.

Template version: **2.0.0**. {/* keep-version-note: Hex template version, not a LiteLLM release */} Imported copies do not update themselves. Review the [source and changelog](https://github.com/BerriAI/litellm-docs/tree/main/static/hex) before replacing a board.

The daily source includes costs, requests, tokens and known success/failure counts. Latency, TTFT and response-cache hit rate stay unknown. The demo can show those metrics because it generates synthetic request-level measurements.

## Complete the loop in LiteLLM

Use **Teams → your team → Settings → Edit Settings** to change a team model alias or set its budget. Use **Models + Endpoints → Auto Router** to configure tier-based routing. Confirm that applications call the configured alias or router, then compare the next complete reporting window in Hex.

See the [UI walkthrough](/blog/hex-litellm-roi#3-take-an-action-in-litellm), [Auto Router setup](/docs/auto_router/setup) and [team budget guide](/docs/proxy/team_budgets).

## Other templates

The [team demo YAML](/hex/litellm_team_cost_demo.hex.yaml) works without a database. The live public app remains the fastest way to inspect the dashboard.

The optional project ROI templates below use request-log metadata for project attribution. They need the aggregate view described below and keep business value separate from recorded LLM cost.

## Restricted-view option

Use this optional request-log source for timing metrics and project attribution from request metadata. Its restricted reader must not read the raw spend-log table. The steps below install the aggregate view, then connect the restricted reader.

### Prepare the spend view

Ask your database administrator to run [setup-postgres.sql](/hex/setup-postgres.sql) in the database that contains `public."LiteLLM_SpendLogs"`. Have them provision a dedicated reader named `hex_reader` first, or change the two grants to match the reader they provide. Keep credentials in Hex's connection settings.

The SQL creates `litellm_analytics.spend_daily_v1`. Hex can read daily aggregates for the past 60 complete UTC days. The view exposes project and team identifiers, model names, spend, usage, timing and cache counts. It excludes request content, responses, IP addresses, key hashes and raw metadata. Give the Hex login access to this view; grant no access to the source table.

Consider a read replica if analytics queries add too much load. Confirm that your deployment logs requests to Postgres and retains enough history for the comparison you need. The view cannot recover expired or unlogged requests. Earlier LiteLLM schemas may lack a field; ask your administrator to map that metric to unknown rather than inventing a value.

The view reads `metadata.user_api_key_project_id`, then `metadata.project_id`, for project attribution. It preserves team ownership in a separate `team_id` column. Review your records and adapt this mapping to your deployment. Missing project attribution appears as `(unassigned)`.

### Add the connection in Hex

In Hex, open **Settings → Data sources → + Connection → Postgres**. Enter your reader's host, port, database and authentication details. Use the network and TLS settings your administrator requires. Follow [Hex's Postgres guide](https://learn.hex.tech/docs/connect-to-data/data-connections/setup-guides/connect-to-postgres) for firewall or SSH setup.

![Hex Postgres connection form with empty credential fields](/img/hex/postgres-connection.png)

Refresh the connection schema. Include `litellm_analytics` in schema browsing and confirm that you can query `spend_daily_v1`.

```sql
SELECT *
FROM litellm_analytics.spend_daily_v1
ORDER BY day DESC
LIMIT 20;
```

### Import and run the board

Download the [restricted-view Postgres project](/hex/litellm_roi_postgres.hex.yaml). From Hex Home, use **+ → Upload project → Upload** and select the `.hex.yaml` file. Open the **Source** SQL cell and select your Postgres connection. Run all cells.

In **Settings**, choose your report dates. The default covers the last 30 complete UTC days; the end date is exclusive. Use the Project and Entity inputs to inspect one scope. Leave the inputs blank to inspect all data your connection can read.

![Hex project cost board with synthetic demo records](/img/hex/roi-overview.png)

The board includes a ranked project and entity table, spend share, daily spend, model mix and a cost-change review queue. It compares the last seven complete days with the preceding seven and flags cost increases above 25% and $10 when both windows contain records on all seven days. Review cost per request alongside total spend to distinguish higher traffic from higher unit cost.

## Add business value for ROI

Open **Settings** and fill `value_data` with Finance-approved values for the selected report window:

```python
value_data = pd.DataFrame([{
    "project_id": "support-assistant",
    "value_usd": 5000,
    "other_cost_usd": 1000,
    "coverage_start": report_start,
    "coverage_end": report_end,
}])
```

These figures illustrate the input shape. Replace them with validated project data. Include infrastructure, automation, licensing and labor in other costs. Choose realized revenue or an approved avoided-cost estimate as business value, and avoid counting the same benefit twice.

The board computes `(business value - LLM spend - other costs) / (LLM spend + other costs)`. It leaves ROI unknown until you supply a matching project and report window with recorded spend on each day and no flagged unknown costs. ROI requires the full project scope, so an Entity filter leaves it unknown. Verify log completeness and include costs outside LiteLLM before using the result for financial reporting.

![Hex model mix and cost-change review with synthetic records](/img/hex/roi-cost-changes.png)

## Publish and keep it current

Publish the App to your intended audience. Configure a [Hex scheduled run](https://learn.hex.tech/docs/share-insights/scheduled-runs) to update published results. Assign a board owner to check failed runs, source retention and attribution changes. Configure notifications in Hex if you need alerts; the template's review queue does not send messages.

Enforce department access through database permissions and Hex sharing. A viewer who can edit an input can change its scope; the Project and Entity filters do not provide access control. Create separate restricted connections and boards when departments must see different data.

## Read the metrics

| Metric | Definition and limit |
| --- | --- |
| Spend | Sum of recorded LiteLLM spend. Confirm the currency; the template labels it USD. Some deployments record unavailable costs as zero, so reconcile with provider billing. |
| Failure rate | Failures divided by requests with a known success/failure status. The quality table counts requests with unknown status. |
| Cache hit rate | Unknown on the daily-aggregate source. On the request-log source, LiteLLM response-cache hits divided by requests with a known cache flag. Provider prompt caching uses different fields. |
| Latency and TTFT | Unknown on the daily-aggregate source. On the request-log source, weighted means over requests with valid timestamps. TTFT coverage depends on completion-start logging. |
| Missing days | Gaps in the daily chart. A missing row can mean no traffic or a logging gap. |
| Cache savings | Requires provider cache-token usage and a price baseline. This template does not estimate it. |

## Template maintenance

We version the template files and SQL contract in the docs repository. The Hex templates check validates Hex's file schema, executes the demo, tests missing values and filters, and checks the SQL and reader grants against a disposable Postgres database. See the [template README](https://github.com/BerriAI/litellm-docs/blob/main/static/hex/README.md) for checks and the changelog.
