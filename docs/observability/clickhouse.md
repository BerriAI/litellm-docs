---
title: "ClickHouse Spend Logs and Metrics for the LiteLLM Proxy"
sidebar_label: "ClickHouse"
description: "Write one spend log row per LiteLLM request to your own ClickHouse with the clickhouse callback, and push the proxy's litellm_ metrics there over OTLP."
---

# ClickHouse

The `clickhouse` callback writes one row per proxy request to a `spend_logs` table in a ClickHouse server you run <SinceVersion v="1.107.0" />. It logs successes and failures, with the same spend, tokens, key, team, and model as the Postgres spend logs, so you can query a large request volume in ClickHouse while Postgres keeps serving keys, teams, and budgets. The proxy's `litellm_` metrics can land in the same ClickHouse through an OpenTelemetry Collector, which is covered in [Metrics](#metrics).

This callback is separate from [LiteLLM Lens](../proxy/lens/index.md), which runs its own ClickHouse.

## Spend logs

### 1. Create the table

The proxy does not create the database or the table, and until they exist every insert fails with HTTP 404 and the rows are dropped. Run this once in ClickHouse, changing `litellm` if you use another database name

```sql title="spend_logs.sql"
CREATE DATABASE IF NOT EXISTS litellm;

CREATE TABLE IF NOT EXISTS litellm.spend_logs
(
    request_id            String,
    response_id           String,
    provider_request_id   String DEFAULT '',
    litellm_call_id       String DEFAULT '',
    call_type             LowCardinality(String),
    api_key               String,
    key_alias             String,
    team_id               LowCardinality(String),
    team_alias            String,
    organization_id       String,
    user                  String,
    end_user              String,
    model                 LowCardinality(String),
    model_group           LowCardinality(String),
    model_id              String,
    custom_llm_provider   LowCardinality(String),
    api_base              String,
    spend                 Nullable(Float64) DEFAULT NULL,
    prompt_tokens         UInt32,
    completion_tokens     UInt32,
    total_tokens          UInt32,
    cache_read_tokens     UInt32,
    cache_write_tokens    UInt32,
    start_time            DateTime64(3),
    end_time              DateTime64(3),
    completion_start_time Nullable(DateTime64(3)),
    status                LowCardinality(String),
    error_str             String,
    cache_hit             Bool,
    session_id            String,
    trace_id              String,
    span_id               String,
    request_tags          Array(String),
    metadata              String CODEC(ZSTD(3)),
    messages              String CODEC(ZSTD(3)),
    response              String CODEC(ZSTD(3)),
    EngineReceivedMs      UInt64 DEFAULT 0,
    INDEX idx_response_id         response_id         TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_trace_id            trace_id            TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_litellm_call_id     litellm_call_id     TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_request_id          request_id          TYPE bloom_filter(0.001) GRANULARITY 1,
    INDEX idx_provider_request_id provider_request_id TYPE bloom_filter(0.001) GRANULARITY 1
)
ENGINE = ReplacingMergeTree(end_time)
PARTITION BY toYYYYMM(start_time)
ORDER BY (team_id, start_time, request_id);
```

The table keeps rows until you delete them. To expire old rows, add a TTL such as `ALTER TABLE litellm.spend_logs MODIFY TTL toDateTime(start_time) + INTERVAL 365 DAY`. Inserts are rejected when the table lacks a column the proxy sends, so create it with every column above.

### 2. Turn on the callback

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["clickhouse"]
```

```shell title=".env"
CLICKHOUSE_URL="https://<user>:<password>@<host>:8443"
CLICKHOUSE_DATABASE="litellm"
```

`callbacks` logs successes and failures. `success_callback: ["clickhouse"]` logs only successes. The proxy talks to ClickHouse over its HTTP interface, so `CLICKHOUSE_URL` is an `http` or `https` URL, with the user and password in it. Rows are buffered per worker and inserted in batches

| Variable | Default | Meaning |
|---|---|---|
| `CLICKHOUSE_URL` | none, required | ClickHouse HTTP endpoint, such as `https://<user>:<password>@<host>:8443` |
| `CLICKHOUSE_DATABASE` | `litellm` | Database that holds `spend_logs`. Letters, digits, and `_` only |
| `CLICKHOUSE_BATCH_SIZE` | `10000` | Rows per insert. A full batch is sent before the flush interval |
| `CLICKHOUSE_FLUSH_INTERVAL_SECONDS` | `1.0` | Seconds between inserts |
| `CLICKHOUSE_MAX_RETRIES` | `3` | Consecutive failed inserts of a batch before it is dropped |

A batch that fails `CLICKHOUSE_MAX_RETRIES` times in a row is dropped and logged as `ClickHouse: dropped <n> rows for spend_logs`. Watch the proxy logs for that line, since the drop does not count in `litellm_callback_logging_failures_metric`. A request never fails because of a ClickHouse error.

### What a row holds

`request_id`, `call_type`, `model_group`, `status`, `spend`, and the token counts match the Postgres spend log row of the same request, and `key_alias`, `team_id`, and `team_alias` name the key and team that made it. `spend` is `NULL` when the cost of a successful call is unknown. `error_str` holds the error of a failed call, `cache_hit` is `true` for an answer served from the proxy cache, and `request_tags` holds the request's tags. `metadata` is the request's logging metadata as a JSON string.

`messages` and `response` hold the request messages and the model's answer as JSON strings, even though the Postgres spend log leaves them empty unless `store_prompts_in_spend_logs` is on. To keep prompts and answers out of ClickHouse, set `litellm_settings.turn_off_message_logging: true`, which leaves both empty and keeps the spend and token counts. [Redact Messages, Response Content](../proxy/logging#redact-messages-response-content) covers the per-request settings.

### Keep spend logs out of Postgres

To stop writing spend log rows to Postgres and keep them only in ClickHouse, set `disable_spend_logs`

```yaml title="config.yaml"
general_settings:
  disable_spend_logs: true

litellm_settings:
  callbacks: ["clickhouse"]
```

ClickHouse rows still land, and key spend, budgets, and the daily spend tables behind the Usage page are still updated. The Admin UI Logs page reads the Postgres spend logs, so it shows no new requests.

## Metrics

With `prometheus_metrics_export_mode: otlp` <SinceVersion v="1.116.0" />, each proxy worker pushes the `litellm_` metrics over OTLP instead of serving `/metrics`, and an OpenTelemetry Collector with the [`clickhouse` exporter](https://github.com/open-telemetry/opentelemetry-collector-contrib/tree/main/exporter/clickhouseexporter) writes them to ClickHouse. The metric and label names are the ones on the [Prometheus page](../proxy/prometheus), and [Push metrics over OTLP](../proxy/prometheus#push-metrics-over-otlp-instead-of-scraping) describes the mode in full

```yaml title="config.yaml"
litellm_settings:
  callbacks: ["clickhouse", "prometheus"]
  prometheus_metrics_export_mode: otlp
```

```shell title=".env"
OTEL_EXPORTER_OTLP_ENDPOINT="http://otel-collector:4318"
```

The Collector needs the contrib distribution, which ships the `clickhouse` exporter. This config receives the proxy's push and creates its tables in a `litellm_metrics` database, connecting to ClickHouse over its native protocol on port `9000`

```yaml title="otel-collector.yaml"
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318

exporters:
  clickhouse:
    endpoint: tcp://<clickhouse-host>:9000
    database: litellm_metrics
    username: <user>
    password: ${env:CLICKHOUSE_PASSWORD}
    create_schema: true

service:
  pipelines:
    metrics:
      receivers: [otlp]
      exporters: [clickhouse]
```

Counters such as `litellm_spend_metric` and `litellm_total_tokens_metric` land in `otel_metrics_sum`, latencies in `otel_metrics_histogram`, and gauges such as `litellm_remaining_team_budget_metric` in `otel_metrics_gauge`. Labels are in the `Attributes` map, and each worker's `service.instance.id` is in `ResourceAttributes`. Counters and histograms arrive as deltas, so `sum(Value)` over a time range gives the total for that range. A gauge is reported by every worker that has seen it, so read it with `max` or the latest value per instance.

## Example queries

Spend and requests per team per day, from the spend logs

```sql
SELECT toDate(start_time) AS day, team_alias, round(sum(spend), 4) AS spend, count() AS requests
FROM litellm.spend_logs FINAL
GROUP BY day, team_alias
ORDER BY day, spend DESC;
```

Spend per model over the last day, from the metrics

```sql
SELECT Attributes['model'] AS model, round(sum(Value), 4) AS spend
FROM litellm_metrics.otel_metrics_sum
WHERE MetricName = 'litellm_spend_metric' AND TimeUnix > now() - INTERVAL 1 DAY
GROUP BY model
ORDER BY spend DESC;
```

`FINAL` counts each request once even before ClickHouse merges rows that share a team, start time, and request id, which `ReplacingMergeTree` otherwise does only in the background.
