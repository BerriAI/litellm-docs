---
title: Prefix Block Hash IDs
description: Record keyed prompt-prefix block IDs in spend logs for synthetic traffic replay without retaining prompt text.
---

# Prefix Block Hash IDs

<SinceVersion v="1.111.0" />

The opt-in `prefix_block_hashes` callback records which requests share a prompt prefix (without storing that prompt in the hash metadata). You can then use these IDs in conjunction with the input/output token counts that are already in the spend logs to generate Mooncake style traces for production traffic replay (e.g. benchmarks with AIPerf, or a trace conversion workflow for GuideLLM). The callback does not itself export a trace or replay traffic.

Each ID represents a block of tokens and all blocks prior to it. Requests which share the same tokenized prefix will share the same leading IDs and diverge once their inputs differ. The callback uses chained HMAC-SHA256 digests, truncated to 16 hex chars per ID, and includes the final partial block.

## Enable the callback

Set a dedicated, high-entropy secret in the proxy's process environment. For example, generate one before starting the proxy:

```bash
export LITELLM_PREFIX_BLOCK_HASHES_SECRET="$(openssl rand -hex 32)"
```

Keep that value in your secret manager and re-use it across workers and restarts when you want comparable IDs. There's no fallback to `LITELLM_SALT_KEY` or the master key. If you change the secret you change the IDs.

Add the callback to your existing proxy configuration and restart the proxy:

```yaml
litellm_settings:
  callbacks: ["prefix_block_hashes"]
```

Use a database backed proxy with [spend tracking](./cost_tracking.md) enabled in order to keep the IDs in `LiteLLM_SpendLogs`. The callback doesn't enable prompt storage, doesn't disable other logging callbacks and doesn't alter your existing prompt retention settings. You'll need to look at your prompt retention settings separately if you require prompts not to be retained.

The default block size is 512 tokens. To use a different size, set `LITELLM_PREFIX_BLOCK_HASHES_BLOCK_SIZE` before startup, then restart:

```bash
export LITELLM_PREFIX_BLOCK_HASHES_BLOCK_SIZE=64
```

The optional `LITELLM_PREFIX_BLOCK_HASHES_MAX_CHARS` setting caps the serialized prompt length prior to tokenization. The default is 65,536 characters (`TOKEN_COUNTER_MAX_EXACT_CHARS` if that's lower). It takes positive integers up to `TOKEN_COUNTER_MAX_EXACT_CHARS` (a character budget not a token budget). Set it prior to startup and then restart the proxy:

```bash
export LITELLM_PREFIX_BLOCK_HASHES_MAX_CHARS=32768
```

## Read the IDs from spend logs

Both streaming and non-streaming chat requests write to `metadata.spend_logs_metadata.prefix_block_hashes` in the spend log row. The existing `spend_logs_metadata` entries are of course preserved. A sample row (with all the irrelevant fields omitted) would look like this:

```json
{
  "startTime": "2026-11-17T00:00:00.000Z",
  "prompt_tokens": 655,
  "completion_tokens": 52,
  "metadata": {
    "spend_logs_metadata": {
      "prefix_block_hashes": {
        "block_size": 512,
        "hash_ids": ["a1b2c3d4e5f60718", "b2c3d4e5f6071829"]
      }
    }
  }
}
```

These are content derived fingerprints and not in any way a guarantee of anonymity. A reader could compare the prefixes within the same secret and tokenization setup. Protect the secret and ensure the logs are not accessible to anyone who shouldn't be.

## When hashing is skipped

Hashing is optional and fails open. If the secret is missing or empty, if the serialized prompt is too long (i.e. over the character budget), if there's a serialization error or a tokenizer error then hashing simply gets skipped and the request is left unchanged. The request doesn't fail. Skip and error details are logged at debug level.

The callback also bypasses hashing when the logging path is configured to redact messages (including global `litellm_settings.turn_off_message_logging: true` and any applicable per-request redaction controls). For client supplied `turn_off_message_logging` the deployment must explicitly allow that field through `litellm_params.configurable_clientside_auth_params` e.g.

```yaml
model_list:
  - model_name: replay-model
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY
      configurable_clientside_auth_params: ["turn_off_message_logging"]
```

A client can then send `"turn_off_message_logging": true` in the request body. If the client doesn't have the requisite client side permission then proxy auth can reject the override prior to the callback even running. The callback's fail-open behavior does not circumvent authentication. See [message logging controls](./logging.md#redact-messages-response-content) for the global setting and header controls.

Worker admission is capped by `TOKEN_COUNTER_MAX_CONCURRENT_COUNTS` (defaults to 4 per process). If all the hash slots are full then the request just bypasses hashing rather than queuing for a slot. Non-chat call types and requests which don't have a non-empty `messages` list are also left as they are. The call types that are supported are `completion` and `acompletion`.

## Convert rows to a Mooncake trace

[AIPerf's Mooncake trace format](https://docs.nvidia.com/aiperf/dev/benchmark-modes/trace-replay-with-mooncake-traces) uses `timestamp` for the arrival time in milliseconds, `input_length` and `output_length` for the token counts and optional integer `hash_ids`. Convert the hex IDs to integers rather than passing the strings through.

The script below reads a JSON array of exported spend log rows from stdin and outputs JSONL. It skips any rows that don't have an ID or billed prompt tokens. It can handle metadata being exported as either an object or as a JSON string. It makes the timestamps relative to the first request that it keeps. LiteLLM's tokenizer can count more or fewer blocks than the provider billed and AIPerf will reject a trace if a request has more hash IDs than its `input_length` reaches or if one of the hash IDs has different block sizes across different requests. The script therefore sets `input_length` to the billed count and only keeps as many IDs as the billed tokens reach. It then keeps each ID at one block size (a full block if any request has it as one, otherwise the size that the most requests give it with the larger size winning in the case of a tie) and drops it as the last ID of any request that would need another size. A dropped block will replay as fresh text so requests that share a prompt (e.g. the next turn in a conversation or an identical request sent twice) can replay sharing up to one block less than their spend rows would suggest. A trace that AIPerf already accepts comes out unaltered. Export rows from one model/tokenizer setup, secret and block size for a comparable trace.

```python
import json
import math
import sys
from collections import Counter, defaultdict
from datetime import datetime

records = []
for row in json.load(sys.stdin):
    metadata = row["metadata"]
    if isinstance(metadata, str):
        metadata = json.loads(metadata)
    hashes = (metadata or {}).get("spend_logs_metadata", {}).get("prefix_block_hashes")
    if hashes and hashes["hash_ids"] and row["prompt_tokens"]:
        started = datetime.fromisoformat(row["startTime"].replace("Z", "+00:00"))
        block_size = hashes["block_size"]
        hash_ids = hashes["hash_ids"][:math.ceil(row["prompt_tokens"] / block_size)]
        last_block = min(row["prompt_tokens"] - (len(hash_ids) - 1) * block_size, block_size)
        records.append((started, row, hash_ids, block_size, last_block))

block_sizes = defaultdict(Counter)
for _, _, hash_ids, block_size, last_block in records:
    for hash_id in hash_ids[:-1]:
        block_sizes[hash_id][block_size] += 1
    block_sizes[hash_ids[-1]][last_block] += 1


def kept_size(hash_id, block_size):
    sizes = block_sizes[hash_id]
    if block_size in sizes:
        return block_size
    return max(sizes, key=lambda size: (sizes[size], size))


records.sort(key=lambda record: record[0])
for started, row, hash_ids, block_size, last_block in records:
    if last_block != kept_size(hash_ids[-1], block_size):
        hash_ids = hash_ids[:-1]
    print(json.dumps({
        "timestamp": (started - records[0][0]).total_seconds() * 1000,
        "input_length": row["prompt_tokens"],
        "output_length": row["completion_tokens"],
        "hash_ids": [int(value, 16) for value in hash_ids],
    }))
```

Save it as `spend_to_mooncake.py` and run `python3 spend_to_mooncake.py < spend_rows.json > mooncake.jsonl`. If you have an empty input array or an export with no hash bearing rows then you will generate no trace entries. You need to use the successful rows with the recorded token usage. Make sure your replay tool's synthetic block config matches the stored `block_size` (the four field trace above does not contain it). Other tools (e.g. GuideLLM) may require their own import or conversion step.

## Tokenizer and replay limits

The callback serializes the tools first as sorted key JSON, then the role and text of each message (with `tool_calls`, `tool_call_id` and `name` if present). It takes the text portions from the list of content and omits any non-text portions (e.g. images, files, audio). Requests that have the same text but different non-text parts will end up with the same IDs so a replay can treat them as sharing a full block even if only a few tokens of text are in common. Tokenization uses LiteLLM's model based `encode` selection with its default encoding fallback.

This is a deterministic representation rather than the provider's actual chat template. The provider's input token count may differ from the serialized token count so `len(hash_ids)` does not necessarily have to be `prompt_tokens` divided into blocks. Use the spend row's actual token counts for trace lengths and treat the prefix IDs as an approximation of sharing rather than a prediction of cache hits. Replay produces content rather than recovering the original prompts. When comparing IDs you must keep the tokenizer, the serialization, the block size and the secret the same.
