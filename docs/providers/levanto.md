---
title: "Levanto API with LiteLLM: Python SDK and Gateway"
sidebar_label: "Levanto"
description: Call Levanto's open-weight models, its auto router and its Sage decision model through LiteLLM with the Python SDK or Gateway.
---

# Levanto

[Levanto](https://levanto.ai) serves open-weight models (DeepSeek, Kimi, GLM, gpt-oss and others) behind an OpenAI-compatible API, and Sage, a decision model that answers yes/no, choice and score questions and extracts typed fields from text. Model `auto` lets Levanto's router pick a model for each request.

<SinceVersion v="1.113.0" />

## Overview

| Property | Details |
|----------|---------|
| Provider prefix | `levanto/` |
| API key environment variable | `LEVANTO_API_KEY` |
| Default API base | `https://api.levanto.ai/v1` |
| Optional API base override | `LEVANTO_BASE_URL` or the `api_base` parameter |
| Upstream endpoints | `/chat/completions`, and `/v1/systemone`, `/v1/decisions` and `/api/alpha/extractions` for Sage |
| Provider documentation | [Levanto LLMs](https://docs.levanto.ai/llms/introduction), [Sage in System One format](https://docs.levanto.ai/systemone), [Sage extraction](https://docs.levanto.ai/extract) |

## Setup

Create a key in the [Levanto dashboard](https://platform.levanto.ai) and export it:

```bash
export LEVANTO_API_KEY="lv_live_..."
```

The same key works for the LLMs and for Sage. Use `levanto/auto` or a model id from `GET https://api.levanto.ai/v1/models`. Model ids contain a slash, so the full name has two, for example `levanto/deepseek/deepseek-v4-flash`. LiteLLM removes the `levanto/` prefix before it sends the model to Levanto.

## LiteLLM Python SDK

```python
from litellm import completion

response = completion(
    model="levanto/auto",
    messages=[{"role": "user", "content": "Reply with the word ok."}],
)

print(response.choices[0].message.content)
print(response.model)
```

With `auto`, `response.model` names the model the router picked, and LiteLLM records the cost at that model's price.

`auto` uses the `balanced` spending target unless the key's router sets another. To change it for one call, pass `target` with `economy`, `balanced` or `quality`:

```python
from litellm import completion

response = completion(
    model="levanto/auto",
    messages=[{"role": "user", "content": "Prove that the sum of two even integers is even."}],
    target="quality",
)
```

`stream=True`, `acompletion`, tools and `response_format` with a JSON schema work as they do for OpenAI.

## LiteLLM Gateway

Save this configuration as `config.yaml`:

```yaml
model_list:
  - model_name: levanto-auto
    litellm_params:
      model: levanto/auto
      api_key: os.environ/LEVANTO_API_KEY
```

Start the proxy with the key exported in its environment:

```bash
litellm --config config.yaml
```

Send a request using the configured model name:

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-litellm-key>" \
  -d '{
    "model": "levanto-auto",
    "messages": [{"role": "user", "content": "Reply with the word ok."}],
    "target": "economy"
  }'
```

The proxy also accepts [Anthropic Messages](/docs/anthropic_unified) and [Responses API](/docs/response_api) requests for Levanto models. LiteLLM sends them to Levanto's chat completions endpoint.

## Sage decisions

Sage answers questions about content with probabilities instead of text. Call it through LiteLLM's [decision routes](/docs/decisions) with `levanto/levanto-sage-2` or `levanto/sage-latest`:

```python
import litellm

response = litellm.systemone(
    model="levanto/levanto-sage-2",
    state={"subject": "Duplicate charge", "message": "I was charged twice. Please help."},
    questions={
        "billing": {"type": "noul", "instructions": "Is this message about billing?"},
        "tone": {"type": "choice", "criteria": {"angry": "Upset or hostile", "calm": "Neutral or polite"}},
        "urgency": {"type": "score", "criteria": ["Can wait", "This week", "Today"]},
    },
)

print(response.answers["billing"].noul)
```

`noul` is the probability of yes. The proxy serves this format on `/v1/systemone`.

`litellm.decisions` and the proxy's `/v1/decisions` take OpenAI's Decisions format and send it to Sage's own `/v1/decisions`. That format also carries system and developer messages, `input_json` parts and one image per request, as a base64 data URL in PNG, JPEG or WebP:

```python
import base64
import litellm

with open("receipt.png", "rb") as f:
    image = "data:image/png;base64," + base64.b64encode(f.read()).decode()

response = litellm.decisions(
    model="levanto/levanto-sage-2",
    input=[
        {"role": "system", "content": "Refunds need a photo of the receipt."},
        {
            "role": "user",
            "content": [
                {"type": "input_text", "text": "Please refund order 4411, receipt attached."},
                {"type": "input_image", "image_url": image},
            ],
        },
    ],
    questions=[{"type": "predicate", "name": "has_receipt", "instructions": "Does the image show a receipt?"}],
)

print(response.answers[0].probability)
```

LiteLLM answers 400 before calling Sage for a second image, another image type, or more than 64 questions in one request.

Sage's own options (reasoning, grounding, tags and sort) are not sent through LiteLLM. LiteLLM drops them without an error, also when they are inside `extra_body`, so a call that passes them gets an answer without them.

The cost map uses the standard plan's 32K context for Sage. Growth plans allow 128K.

## Sage extraction

Sage also fills typed fields from a text through LiteLLM's [extraction route](/docs/extraction):

```python
import litellm

response = litellm.extraction(
    model="levanto/levanto-sage-2",
    state="Invoice INV-2291 issued 2026-09-02, net 30. Total $1080.",
    fields={
        "invoice_number": {"type": "text"},
        "issue_date": {"type": "date"},
        "total": {"type": "number", "decimals": 2, "unit": "USD"},
    },
)

print(response.answers["total"].value)
```

LiteLLM sends the request to Sage's `/api/alpha/extractions`. Sage reads text only, so LiteLLM answers 400 for a request with images. The `estimate` and `forecast` field types are not available on Sage, and Sage answers 400 for them. `options.return_state_text` works, and `options.include_quantiles` is not sent. One request reads up to 16K tokens of text and field definitions. The cost includes input and output tokens, since Sage bills extraction output.

### Sage as a guardrail

The [Decision Model guardrail](/docs/proxy/guardrails/decision_model) can use Sage to screen requests or responses. This config blocks a chat request when Sage puts the probability of yes at 0.5 or more:

```yaml
model_list:
  - model_name: levanto-auto
    litellm_params:
      model: levanto/auto
      api_key: os.environ/LEVANTO_API_KEY
  - model_name: sage
    litellm_params:
      model: levanto/levanto-sage-2
      api_key: os.environ/LEVANTO_API_KEY

guardrails:
  - guardrail_name: sage-policy
    litellm_params:
      guardrail: decision_model
      mode: pre_call
      default_on: true
      decision_model: sage
      checks:
        - name: credential_request
          instructions: Does the user ask for someone else's password or login credentials?
          threshold: 0.5
```

A blocked request returns `400` with `Violated decision model guardrail policy`.
