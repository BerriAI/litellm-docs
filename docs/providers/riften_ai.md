---
title: "Riften API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Riften"
description: Call Riften's OpenAI-compatible API through LiteLLM with the Python SDK or Gateway. Configure your API key, model name, and optional API base.
---

# Riften

[Riften](https://riften.ai) is a US inference provider with an OpenAI-compatible API and zero data retention: prompts and completions are not logged. Use the `riften_ai/` prefix with a model ID from Riften's model list.

<SinceVersion v="1.113.0" />

Provider support was added in [PR #55044](https://github.com/BerriAI/litellm/pull/55044). Use this version or a later build that includes the provider.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `riften_ai/` |
| API key environment variable | `RIFTEN_API_KEY` |
| Default API base | `https://api.riften.ai/v1` |
| Optional API base override | `RIFTEN_API_BASE` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions` |
| Model list and prices | `GET https://api.riften.ai/v1/models` |
| Status | [status.riften.ai](https://status.riften.ai) |

## Setup

```bash
export RIFTEN_API_KEY="your-riften-api-key"
```

Riften model IDs keep their vendor prefix, so a LiteLLM model name has two slashes, for example `riften_ai/riften/riften-coder`. LiteLLM removes the `riften_ai/` prefix and sends `riften/riften-coder` to Riften.

## Models with prices in LiteLLM

| LiteLLM model name | Context | Notes |
|---|---|---|
| `riften_ai/riften/riften-coder` | 128K | Riften's own coding model, US-only |
| `riften_ai/openai/gpt-6-luna` | 1M | images in |
| `riften_ai/openai/gpt-6-astra` | 1M | images in |
| `riften_ai/openai/gpt-6.1-sol` | 1M | images in |
| `riften_ai/openai/gpt-6.1-terra` | 1M | images in |
| `riften_ai/openai/gpt-6.2-sol` | 1M | images in |
| `riften_ai/openai/gpt-6.2-astra` | 1M | images in |
| `riften_ai/openai/gpt-5.4-mini` | 400K | images in |

All models support tool calls, structured outputs and reasoning. `reasoning_effort` is passed through; `reasoning_effort="none"` turns reasoning off on `riften/riften-coder`.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="riften_ai/riften/riften-coder",
    messages=[{"role": "user", "content": "Write a Python function that reverses a string"}],
)

print(response.choices[0].message.content)
```

## LiteLLM Gateway

```yaml
model_list:
  - model_name: riften-coder
    litellm_params:
      model: riften_ai/riften/riften-coder
      api_key: os.environ/RIFTEN_API_KEY
```

```bash
litellm --config config.yaml
```
