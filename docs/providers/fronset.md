---
title: "Fronset API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Fronset"
description: Call Fronset tasks through LiteLLM with the Python SDK or Gateway. Fronset runs each task on the cheapest model its benchmark measured as good enough for it.
---

# Fronset

[Fronset](https://fronset.ai) is a task API for the steps of an LLM pipeline. You call a task, such as summarizing a document or extracting fields, through an OpenAI-compatible chat completions endpoint, and Fronset runs it on the cheapest model its benchmark measured as good enough for that task. Use the `fronset/` prefix with a task slug.

<SinceVersion v="1.113.0" />

Provider support was added in [PR #55216](https://github.com/BerriAI/litellm/pull/55216). Use this version or a later build that includes the provider.

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `fronset/` |
| API key environment variable | `FRONSET_API_KEY` |
| Default API base | `https://api.fronset.ai/v1` |
| Optional API base override | `FRONSET_API_BASE` or the `api_base` parameter |
| Upstream endpoint | `/chat/completions` |
| Provider documentation | [Fronset quickstart](https://fronset.ai/docs/quickstart/) |

## Setup

Create an account at [fronset.ai](https://fronset.ai) and export the inference key it issues before you start the SDK or proxy:

```bash
export FRONSET_API_KEY="your-fronset-inference-key"
```

## What the model name means

The part after `fronset/` is a task slug, not an LLM name. Fronset picks the model for each call and names it in the `x-llmbench-model` response header. There are two kinds of task, and they take different requests.

Fronset's own tasks, listed by `GET https://api.fronset.ai/v1/models`, run a prompt template of their own. Send `messages=[]` and put your content in the template's variables, in `extra_body={"llmbench": {"prompt_vars": {...}}}`. `GET https://api.fronset.ai/v1/models/{task}` lists the variables, and Fronset refuses messages sent to such a task with a 400 error.

A task of your own passes your messages through. Create it once on Fronset's control plane, as the [quickstart](https://fronset.ai/docs/quickstart/#3-create-your-task) shows, and call it by the slug the create returns, which starts with your account number, for example `fronset/<account-id>.press-release-claims`.

## LiteLLM Python SDK

```python
from litellm import completion

release = "Acme Corp reported third-quarter revenue of $4.2 billion, up 12% year over year."

# One of Fronset's tasks. Its template builds the prompt from the variables.
response = completion(
    model="fronset/structured-content-summarization",
    messages=[],
    extra_body={"llmbench": {"prompt_vars": {
        "content_text": release,
        "content_title": "Acme Corp Q3 results",
        "content_type": "press release",
        "content_url": "",
        "summary_structure": "## Figures\nRevenue and growth.",
    }}},
)
print(response.choices[0].message.content)

# The model that answered, and the provider's list cost of that call
headers = response._hidden_params["additional_headers"]
print(headers.get("llm_provider-x-llmbench-model"), headers.get("llm_provider-x-llmbench-cost-usd"))
```

A task of your own takes one user message instead:

```python
from litellm import completion

response = completion(
    model="fronset/<account-id>.press-release-claims",
    messages=[{"role": "user", "content": "Acme Corp reported third-quarter revenue of $4.2 billion."}],
)
print(response.choices[0].message.content)
```

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: summarize
    litellm_params:
      model: fronset/structured-content-summarization
      api_key: os.environ/FRONSET_API_KEY
```

Start the proxy with the API key exported in its environment:

```bash
litellm --config config.yaml
```

Send a request using the configured model alias. The proxy passes the `llmbench` block through to Fronset:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "summarize",
    "messages": [],
    "llmbench": {"prompt_vars": {
      "content_text": "Acme Corp reported third-quarter revenue of $4.2 billion, up 12% year over year.",
      "content_title": "Acme Corp Q3 results",
      "content_type": "press release",
      "content_url": "",
      "summary_structure": "## Figures\nRevenue and growth."
    }}
  }'
```

Fronset's response headers come back from the proxy with the `llm_provider-` prefix, for example `llm_provider-x-llmbench-model`.

## Spend tracking

Each successful response carries `x-litellm-response-cost`, and LiteLLM records it as the call's cost. It is what Fronset bills for the call, model usage plus Fronset's per-call fee, or the fee alone when you bring your own provider keys. When Fronset cannot state the amount as the call answers, for example on an account without prepaid credit, the header is absent and LiteLLM records zero. Your invoice from Fronset is final.

In the SDK the amount is in `response._hidden_params["response_cost"]`. Fronset has no rows in LiteLLM's model price list, so `litellm.completion_cost()` raises `ModelNotMappedError` on a Fronset response.

## Limits

Fronset refuses `stream=True`, `tools` and conversations with assistant or tool turns with a 400 error. A task of your own takes one user message per call, and system messages are allowed. On Fronset's own tasks `messages` must be empty. Sampling parameters such as `temperature` and `max_tokens` are accepted and ignored because the task owns them, and their names come back in the `x-llmbench-ignored-params` response header. See [Migrating from OpenAI](https://fronset.ai/docs/migrating-from-openai/) for the full list.
