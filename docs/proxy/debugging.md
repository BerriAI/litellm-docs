# Debugging

2 levels of debugging supported. 

- debug (prints info logs)
- detailed debug (prints debug logs)

The proxy also supports json logs. [See here](#json-logs)

## `debug`

**via cli**

```bash showLineNumbers
$ litellm --debug
```

**via env**

```python showLineNumbers
os.environ["LITELLM_LOG"] = "INFO"
```

## `detailed debug`

**via cli**

```bash showLineNumbers
$ litellm --detailed_debug
```

**via env**

```python showLineNumbers
os.environ["LITELLM_LOG"] = "DEBUG"
```

### Debug Logs 

Run the proxy with `--detailed_debug` to view detailed debug logs
```shell showLineNumbers
litellm --config /path/to/config.yaml --detailed_debug
```

When making requests you should see the POST request sent by LiteLLM to the LLM on the Terminal output
```shell showLineNumbers
POST Request Sent from LiteLLM:
curl -X POST \
https://api.openai.com/v1/chat/completions \
-H 'content-type: application/json' -H 'Authorization: Bearer sk-qnWGUIW9****************************************' \
-d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "this is a test request, write a short poem"}]}'
```

## Debug single request

Pass in `litellm_request_debug=True` in the request body

```bash showLineNumbers
curl -L -X POST 'http://0.0.0.0:4000/chat/completions' \
-H 'Content-Type: application/json' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-d '{ 
    "model":"fake-openai-endpoint",
    "messages": [{"role": "user","content": "How many r in the word strawberry?"}],
    "litellm_request_debug": true
}'
```

This will emit the raw request sent by LiteLLM to the API Provider and raw response received from the API Provider for **just** this request in the logs. 


```bash showLineNumbers keep-model-ids
INFO:     Uvicorn running on http://0.0.0.0:4000 (Press CTRL+C to quit)
20:14:06 - LiteLLM:WARNING: litellm_logging.py:938 - 

POST Request Sent from LiteLLM:
curl -X POST \
https://exampleopenaiendpoint-production.up.railway.app/chat/completions \
-H 'Authorization: Be****ey' -H 'Content-Type: application/json' \
-d '{'model': 'fake', 'messages': [{'role': 'user', 'content': 'How many r in the word strawberry?'}], 'stream': False}'


20:14:06 - LiteLLM:WARNING: litellm_logging.py:1015 - RAW RESPONSE:
{"id":"chatcmpl-817fc08f0d6c451485d571dab39b26a1","object":"chat.completion","created":1677652288,"model":"gpt-3.5-turbo-0301","system_fingerprint":"fp_44709d6fcb","choices":[{"index":0,"message":{"role":"assistant","content":"\n\nHello there, how may I assist you today?"},"logprobs":null,"finish_reason":"stop"}],"usage":{"prompt_tokens":9,"completion_tokens":12,"total_tokens":21}}


INFO:     127.0.0.1:56155 - "POST /chat/completions HTTP/1.1" 200 OK

```


## Anthropic stream diagnostics

For native Anthropic Messages streams, set `LITELLM_ANTHROPIC_STREAM_DIAGNOSTICS` to record bounded timing and event summaries. It defaults to `off`. This setting requires a proxy build that includes [LiteLLM PR #47549](https://github.com/BerriAI/litellm/pull/47549).

```bash showLineNumbers
export LITELLM_ANTHROPIC_STREAM_DIAGNOSTICS="slow"
export LITELLM_LOG="INFO"
```

Summaries use the `anthropic_stream_summary` log prefix at `INFO` level, including in `errors` mode. A logger configured for `WARNING` or `ERROR` hides them. Detailed debug logging is not required.

| Mode | Summaries emitted |
|------|-------------------|
| `off` | None. This is the default. Unrecognized values also disable diagnostics. |
| `errors` | Streams with an incomplete observed lifecycle, a provider error, a transport error, or consumer closure. |
| `slow` | The same streams as `errors`, plus completed streams with a content gap of at least 30 seconds or a completed ASGI body send that takes at least 1 second. |
| `all` | Every observed stream, including normal completions. |

A content gap is time without a nonempty text, thinking, or tool-input delta. It includes the wait before the first content and the wait from the last content until the stream ends. Heartbeats do not reset this timer. The thresholds are fixed.

### Compare stream stages

| `stage` | Observation point |
|---------|-------------------|
| `provider_read` | Bytes read from one upstream provider attempt. |
| `router_emit` | Bytes emitted by the routed stream, including retry and fallback handling. |
| `http_send` | Body bytes handed to the ASGI server after its `send` call completes. Also records response-header send timing, send attempts, failures, and maximum send duration. |

Each observer emits at most one summary when it ends, rather than one log per chunk or heartbeat. Retries can produce additional `provider_read` summaries. A request does not necessarily produce all three stages, for example if it fails before streaming starts.

Use `call_id`, an available `upstream_request_id`, and `message_id` to correlate summaries. Compare `first_text_ms`, `text_deltas`, `thinking_deltas`, `tool_deltas`, `max_content_gap_ms`, and send timings to identify where content was observed or delayed. `null` means the event was not observed. The `pings` counter counts JSON ping events, not SSE comment lines.

Elapsed timing fields are relative to each observer's creation, not the start of the HTTP request. They are not end-to-end time to first token. Use `started_at_unix_ms` to align records, and compare monotonic timestamps only within the same clock domain. A successful ASGI send means the server accepted the bytes. It does not prove the client received or parsed them. These summaries do not identify which downstream proxy or network hop delayed delivery.

### Log size and privacy

Summaries contain counters, timings, allowlisted event names, and validated identifiers. They exclude prompts, response text, thinking text, tool arguments, credentials, raw headers, and exception text. Diagnostics retain at most 64 KiB of an unfinished frame per observer and skip larger frames for parsing. This limit does not truncate the forwarded response.

`empty_data_frames` counts empty data-bearing SSE events, which some JSON-based SDKs cannot parse. Comment-only heartbeats do not increment it. This diagnostic does not remove empty events from the forwarded response.

`unparsed_frames` can include valid frames that exceed the diagnostic parsing limit. An incomplete diagnostic summary alone therefore does not prove malformed provider JSON. Use the summary with request logs and upstream evidence to confirm the cause. Restore `off` after troubleshooting, or use `errors` or `slow` to limit summary volume.

## JSON LOGS

Set `JSON_LOGS="True"` in your env:

```bash showLineNumbers
export JSON_LOGS="True"
```
**OR**

Set `json_logs: true` in your yaml: 

```yaml showLineNumbers
litellm_settings:
    json_logs: true
```

Start proxy 

```bash showLineNumbers
$ litellm
```

The proxy now writes all logs in JSON format.

Each line has a top-level `severity` field with the same value as `level`. Google Cloud Logging, which Cloud Run uses, reads `severity` as the entry's severity, so severity filters and log-based alerts match the log level.

```json showLineNumbers
{"message": "...", "level": "ERROR", "severity": "ERROR", "timestamp": "...", "component": "LiteLLM Proxy", "logger": "..."}
```

## Request Correlation IDs

Set `request_correlation_in_logs: true` to stamp every log line with the request's `trace_id` and `session_id`. This lets you filter your log aggregator down to every line tied to a single request, or every request in a single end-user session, without adding logging calls at each call site. Works with both plaintext and JSON logs

```yaml showLineNumbers
litellm_settings:
    request_correlation_in_logs: true
```

`trace_id` comes from the `x-litellm-trace-id` request header (or is generated per request if the header isn't set). `session_id` comes from `litellm_session_id` in the request body, or from the `x-litellm-session-id` header; see [Request Headers](./request_headers#litellm-headers) for the full resolution order. It's only added to a log line once a session id has actually been supplied

If neither of those explicit headers is present, `trace_id`/`session_id` fall back to the standard [W3C Trace Context](https://www.w3.org/TR/trace-context/) `traceparent` header and [W3C Baggage](https://www.w3.org/TR/baggage/) `baggage` header respectively: the trace-id from `traceparent` becomes `trace_id`, and a `session.id` entry in `baggage` becomes `session_id`. This lets a request already carrying real OpenTelemetry trace context correlate litellm's logs with the same trace in your existing observability backend, without needing a separate litellm-specific header. The explicit litellm headers always take precedence when present

Example log line with `json_logs: true`:

```json showLineNumbers
{"message": "...", "level": "INFO", "severity": "INFO", "timestamp": "...", "trace_id": "2a5cbcfa-ccdf-493c-858b-eb8e9b07f32c", "session_id": "user-123-session-1"}
```

Example log line without `json_logs` (plaintext):

```bash showLineNumbers
15:30:43 - LiteLLM Proxy:ERROR: common_request_processing.py:848 - some log message [trace_id=2a5cbcfa-ccdf-493c-858b-eb8e9b07f32c session_id=user-123-session-1]
```

`request_correlation_in_logs` also adds an independent `session_id` field to `StandardLoggingPayload` (sent to logging integrations like S3 and Langfuse), populated the same way. See the [StandardLoggingPayload spec](./logging_spec#standardloggingpayload)

Both `trace_id` and `session_id` are sanitized before they're stored: control characters (including `\r`/`\n`) are stripped and the value is capped at 256 characters, so a caller-supplied `litellm_session_id` can't be used to forge fake log lines or bloat log storage

The flag defaults to `false`, so existing log output is unaffected until you opt in.

This currently applies to requests handled by the proxy and to `litellm.acompletion()` calls made directly through the SDK. Synchronous SDK calls (`litellm.completion()`) don't stamp `trace_id`/`session_id` yet; support for that path is planned as a follow-up.

## Control Log Output 

Turn off fastapi's default 'INFO' logs 

1. Turn on 'json logs' 
```yaml showLineNumbers
litellm_settings:
    json_logs: true
```

2. Set `LITELLM_LOG` to 'ERROR' 

Only get logs if an error occurs. 

```bash showLineNumbers
LITELLM_LOG="ERROR"
```

3. Start proxy 


```bash showLineNumbers
$ litellm
```

Expected Output: 

```bash showLineNumbers
# no info log lines
```

Startup messages still print, since `LITELLM_LOG` does not filter them. See [Suppress Startup Output](#suppress-startup-output).

## Per-facility log levels

<SinceVersion v="1.117.0" />

Set a different log level for each part of the proxy with the top-level `logging_settings` block in `config.yaml`. `level` applies to every facility without a level of its own, and `facilities` sets one facility at a time. Levels are `DEBUG`, `INFO`, `WARNING`, `ERROR` or `CRITICAL`. A facility with no level, and no `level` to fall back on, keeps the level it has without the block.

```yaml showLineNumbers title="config.yaml"
litellm_settings:
  json_logs: true

logging_settings:
  level: WARNING
  facilities:
    access: INFO
    router: DEBUG
```

| Facility | What it logs |
|----------|--------------|
| `access` | One line per HTTP request or WebSocket connection. Off unless it gets a level |
| `database` | Database reads and writes |
| `proxy` | The proxy server, such as auth and request handling |
| `router` | Routing, retries, fallbacks and cooldowns |
| `sdk` | The LiteLLM SDK calls the proxy makes to providers |
| `server` | The web server's own loggers, such as `uvicorn` and `uvicorn.error` |

`--debug`, `--detailed_debug` and `LITELLM_LOG` can only make the `database`, `proxy`, `router` and `sdk` facilities more verbose than their configured level. They never make a facility quieter, and they leave `access` and `server` at their configured level.

With `json_logs: true`, each record from one of these facilities carries a `facility` field, so a log pipeline can filter on it.

### Structured access log

Giving `access` a level, directly or through `level`, turns on LiteLLM's own access log and turns off the web server's access line. Each request is logged once, at `INFO`, with the caller attached:

```json
{"message": "127.0.0.1 \"POST /v1/chat/completions\" 200 583.297ms user_id=default_user_id", "level": "INFO", "severity": "INFO", "timestamp": "2026-01-15T10:00:00.000000", "duration_ms": 583.297, "client_ip": "127.0.0.1", "method": "POST", "path": "/v1/chat/completions", "route": "/v1/chat/completions", "status": 200, "user_agent": "curl/7.81.0", "user_id": "default_user_id", "call_id": "7fe9c166-a639-44ae-917c-04f8fc904aa2", "facility": "access", "component": "LiteLLM Proxy.access", "logger": "access_log_middleware.py:341"}
```

A record also carries `key_alias`, `key_hash`, `end_user_id`, `team_id`, `team_alias`, `org_id`, `error_type` and `otel_trace_id` when the request has them. Paths listed in `LITELLM_DISABLE_ACCESS_LOG_PATHS` are left out.

## Suppress Startup Output

At startup the proxy prints messages outside its logger, such as the banner, the feedback box, the model list, `Setting Cache on Proxy` and the Search Tools list. `LITELLM_LOG` does not filter them. To turn them off, set `LITELLM_SUPPRESS_STARTUP_OUTPUT` in your env:

```bash showLineNumbers
export LITELLM_SUPPRESS_STARTUP_OUTPUT="true"
```
**OR**

Set `suppress_startup_output: true` in your yaml:

```yaml showLineNumbers
litellm_settings:
    suppress_startup_output: true
```

Only `true` turns it on. When the proxy loads its config from an S3 or GCS bucket, use the env var, since the CLI prints its own startup lines before it reads the yaml. The setting does not cover the plain-text `query-engine` line that Prisma prints once per worker, even with JSON logs on. Log lines still show at the level `LITELLM_LOG` sets, in plaintext or JSON. A few startup warnings that need action, such as an ignored or deprecated CLI flag, still print whatever `LITELLM_LOG` is set to. Other warnings follow `LITELLM_LOG`. With JSON logs on, those startup warnings are `WARNING` records on stdout, whether or not this setting is on. <SinceVersion v="1.109.0" />

When stdout is not a terminal, for example in a container started without a TTY, or when `NO_COLOR` is set to any non-empty value, plaintext log lines carry no ANSI color codes, so a log pipeline stores plain text. The startup messages and color codes inside a log message are plain too. <SinceVersion v="1.109.0" />

## Common Errors 

1. "No available deployments..."

```
No deployments available for selected model, Try again in 60 seconds. Passed model={{anthropic}}. pre-call-checks=False, allowed_model_region=n/a.
```

This can be caused due to all your models hitting rate limit errors, causing the cooldown to kick in. 

How to control this? 
- Adjust the cooldown time

```yaml showLineNumbers
router_settings:
    cooldown_time: 0 # KEY CHANGE
```

- Disable Cooldowns [NOT RECOMMENDED]

```yaml showLineNumbers
router_settings:
    disable_cooldowns: True
```

This is not recommended, as it will lead to requests being routed to deployments over their tpm/rpm limit.
