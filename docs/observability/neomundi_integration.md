---
title: "NeoMundi token provenance for LiteLLM"
sidebar_label: "NeoMundi"
description: "Record where each token count came from on every LiteLLM chat completion, and refuse by name the counts a provider never published."
---
# NeoMundi

[NeoMundi](https://github.com/neomundi-io/neomundi-integrations) attaches behavioural measurement to the LiteLLM logging callback you already have, and records **where each token count came from** rather than only its value.

For every chat completion LiteLLM routes, the layer classifies the token count and stores the reason alongside it. A count the provider itself published is kept and marked as such. A count LiteLLM computed, summed or defaulted is refused by name instead of being stored as a number.

## Overview

| Property | Details |
|----------|---------|
| Package | [`litellm-neomundi`](https://pypi.org/project/litellm-neomundi/) |
| Surface | the Python SDK logging callback, `litellm.callbacks` |
| What it records | the served model, the provider, latency, and the token count with its provenance |
| What it refuses | a count the provider did not publish, named rather than stored as a number |
| Works without a key | yes, with `submit=False`, which opens no socket |
| Authentication | a NeoMundi API key, and only to transmit |

## Setup

```python
import litellm
from litellm_neomundi import NeoMundiLogger

litellm.callbacks = [NeoMundiLogger(submit=False)]
```

With `submit=False` nothing leaves the process and no account is needed, so you see the classification and the reason locally. The full guide, with every command executed in a clean environment before being written down, is in [GETTING_STARTED.md](https://github.com/neomundi-io/neomundi-integrations/blob/main/GETTING_STARTED.md).

## What it refuses to record

These are the layer's own declared refusals.

- the provider published no token count, so LiteLLM's zero or estimate is refused and never forwarded;
- an async stream hides the provider's payload from the logger, so the count is refused rather than trusted;
- a cache hit, a failed call or a non-chat call is not a model interaction to measure;
- if the measurement API is unreachable, the failure is reported and your call is untouched.

## A note that may save you a debugging session

Under `mock_response`, LiteLLM returns a fixed usage block, measured as `prompt=10, completion=20, total=30` regardless of input length. That is correct behaviour for a stub, and it is worth knowing if your test suite asserts on `usage`. Measured on litellm 1.112.1 on 2026-12-03, and on 1.111.1 before that, with the same result.

## What it does not do

It does not make a count correct. It says whether the count can be traced to a provider. It is not a compliance or certification feature. And while you can verify a proof NeoMundi published, offline and without an account, having your own measurement independently verified is a separate step that is not open yet.
