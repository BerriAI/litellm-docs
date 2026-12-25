---
title: Audit Prompt-Cache Breaks in CI
description: Detect silent prompt-cache invalidations in LiteLLM SDK traces and proxy logs using KVBytePack and fail CI builds when prefix hit rates drop.
---

# Audit Prompt-Cache Breaks in CI

{/* keep-version-note */}

Provider prompt caches fail silently when a prefix byte changes between turns. A moving timestamp in the system prompt, a per-request ID, reordered tool schemas, scrambled JSON argument keys, or a missing `cache_control` breakpoint drops cached token hits without raising an API error. Even when LiteLLM injects breakpoints via `cache_control_injection_points` or `enable_anthropic_prompt_caching`, an unstable byte earlier in the payload invalidates the cached prefix on every turn.

You can detect these breaks in development and CI with [KVBytePack](https://github.com/mynotwo/kvbytepack), a zero-dependency Python package and GitHub Action that compares consecutive request prefixes per session and reports the byte offset of each divergence.

## Option 1: Audit LiteLLM SDK Calls with a Callback

Install `kvbytepack`:

```bash
pip install git+https://github.com/mynotwo/kvbytepack.git
```

Register `KVBytePackLiteLLMCallback` in `litellm.callbacks` to record requests and inspect the prefix audit report in-process or save a JSONL trace for offline inspection:

```python
import litellm
from litellm import completion
from kvbytepack import KVBytePackLiteLLMCallback

cb = KVBytePackLiteLLMCallback(auto_fix=False, session_id="agent-ci-check")
litellm.callbacks = [cb]

system_prompt = "You are a helpful coding assistant.\n" + ("Follow repository rules. " * 250)
messages = [
    {"role": "system", "content": system_prompt},
    {"role": "user", "content": "Summarize the open diff."},
]

response = completion(
    model="anthropic/{{anthropic}}",
    messages=messages,
    cache_control_injection_points=[{"location": "message", "role": "system"}],
)

report = cb.audit()
print(f"Observed hit rate: {report.observed_hit_rate:.2%}")
print(f"Break counts: {report.break_counts}")
cb.recorder.save("traces/litellm_session.jsonl")
```

To stabilize tool ordering, canonicalize nested JSON keys, and hoist volatile timestamp or UUID lines out of the static prefix automatically before dispatch, pass `auto_fix=True` (and `add_cache_control=True` if you want `KVBytePackLiteLLMCallback` rather than LiteLLM config to insert Anthropic breakpoints):

```python
cb = KVBytePackLiteLLMCallback(auto_fix=True, session_id="agent-prod")
litellm.callbacks = [cb]
```

## Option 2: Audit Exported LiteLLM Proxy Logs

The `kvbytepack audit` CLI parses LiteLLM proxy and spend logs (`proxy_server_request`, `call_id`, `optional_params`) directly with `--input-format litellm`. Pass `--fail-on-breaks` or `--fail-under-hit-rate` so CI exits with status code `2` when a regression is introduced:

```bash
kvbytepack audit litellm_logs.jsonl \
  --input-format litellm \
  --format markdown \
  --daily-requests 20000 \
  --fail-on-breaks \
  --fail-under-hit-rate 0.70
```

For normalized JSONL traces saved via `cb.recorder.save(...)`, you can also verify deterministic fixes offline before deploying prompt changes:

```bash
kvbytepack fix traces/litellm_session.jsonl -o traces/fixed_session.jsonl --verify
```

## Option 3: Gate Pull Requests in GitHub Actions

Add the composite action to your CI workflow to fail pull requests whenever prompt template edits or tool-catalog changes break prefix caching on recorded agent traces:

```yaml
name: Prompt Cache Audit

on:
  pull_request:

jobs:
  cache-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Check prompt-cache stability
        uses: mynotwo/kvbytepack@v0.5.0
        with:
          trace-path: traces/litellm_session.jsonl
          min-hit-rate: "0.70"
          fail-on-breaks: "true"
          daily-requests: "20000"
```

Pass `trace-path: demo` to verify the workflow against the built-in 10-turn agent trace before committing your own trace fixture.

## Related Documentation

- [Auto-Inject Prompt Caching Checkpoints](./prompt_caching.md)
- [Manual Prompt Caching](../completion/prompt_caching.md)
- [Custom Callbacks](../observability/custom_callback.md)
