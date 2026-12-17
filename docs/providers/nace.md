---
title: "Nace Drex decision models with LiteLLM"
sidebar_label: "Nace Drex"
description: "Ask Nace Drex models typed decision questions about text and images through the LiteLLM Python SDK or the AI Gateway /v1/decisions and /v1/systemone routes."
---

# Nace Drex

<SinceVersion v="1.109.0-rc.1" />

[Nace](https://nace.ai) serves the Drex decision models behind a hosted API at `console.nace.ai`. A Drex model does not generate text. It answers typed questions about an input, such as a yes or no question, a pick from a fixed list of options, or a level on a scale, and gives every answer a calibrated probability. The Drex Max models also read images. LiteLLM serves the Drex models on the [decision routes](../decisions.md), `/v1/decisions` for the OpenAI Decisions format and `/v1/systemone` for the System One format.

| Property | Details |
|----------|---------|
| Provider route on LiteLLM | `nace/` |
| Models | `nace/drex-max-v1.2` (recommended), `nace/drex-max-finance`, `nace/drex-latest` (points to `drex-max-v1.2`). The retired ids `nace/drex-max-v1.1`, `nace/drex-max`, `nace/drex-v2.0`, `nace/drex-v1.5`, `nace/drex-v1.1` and `nace/drex-v1.0` still work, and Nace answers them with `drex-max-v1.2` |
| LiteLLM endpoints | `/v1/decisions`, `/v1/systemone` |
| Question types | `predicate` or `noul`, `choice`, `score` |
| Image input | Every model id except `drex-v2.0`, up to 8 PNG, JPEG or WebP images per request |
| Price | Nace bills $0.04 per million input tokens for `drex-max-v1.2` and the retired ids, and $0.03 for `drex-max-finance`. Output tokens are not billed. See [cost tracking](#cost-tracking) for the LiteLLM cost map |

The provider first ships in [v1.109.0-dev.1](https://github.com/BerriAI/litellm/releases/tag/v1.109.0-dev.1) through [PR #46523](https://github.com/BerriAI/litellm/pull/46523). Image input first ships in v1.111.0-dev.2 through [PR #48426](https://github.com/BerriAI/litellm/pull/48426) and is included <SinceVersion v="1.111.0-rc.1" />. Nace retired the earlier ids between 2026-09-28 and 2026-11-25 and forwards them to `drex-max-v1.2`, which needs no LiteLLM upgrade. Nace documents the models, prices and limits in the [Drex Max guide](https://console.nace.ai/docs/drex/guides/drex-max) and the [models reference](https://console.nace.ai/docs/drex/reference/models).

## Environment variables

| Variable | Required | Value |
|----------|----------|-------|
| `NACE_API_KEY` | Yes | API key from the [Nace console](https://console.nace.ai) |
| `NACE_API_BASE` | No | Defaults to `https://console.nace.ai`. `NACE_BASE_URL` is read as well |

LiteLLM removes a trailing `/` or `/v1` from the base and adds `/v1/systemone`, so `https://console.nace.ai/v1` reaches the same route. Releases from v1.111.0-dev.2 on send an `X-Nace-Client: litellm/<version>` header with every Drex request. Pass `api_key` and `api_base` on the deployment to override the environment.

## Proxy setup

Add the model to `config.yaml`. `input_cost_per_token` sets the Nace price for spend tracking, since the LiteLLM cost map has no `drex-max-v1.2` entry yet.

```yaml showLineNumbers
model_list:
  - model_name: drex-max-v1.2
    litellm_params:
      model: nace/drex-max-v1.2
      api_key: os.environ/NACE_API_KEY
      input_cost_per_token: 0.00000004
    model_info:
      mode: evaluation
```

Start the proxy.

```bash showLineNumbers
export NACE_API_KEY="your-nace-key"
litellm --config config.yaml
```

## /v1/decisions

Ask one question of each type in the OpenAI Decisions format.

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/decisions' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "input": "Help! My payouts have been failing for 3 days!",
  "questions": [
    {"type": "predicate", "name": "is_urgent", "instructions": "Does this convey urgency?"},
    {
      "type": "choice",
      "name": "team",
      "instructions": "Which team should handle this?",
      "choices": [
        {"value": "billing", "description": "payments, payouts and invoices"},
        {"value": "sales", "description": "new plans and upgrades"},
        {"value": "retail", "description": "in-store orders"}
      ]
    },
    {
      "type": "score",
      "name": "frustration",
      "instructions": "How frustrated is the writer?",
      "levels": [{"label": "calm"}, {"label": "frustrated"}, {"label": "angry"}]
    }
  ]
}'
```

Response, with the probabilities rounded.

```json
{
  "model": "drex-max-v1.2",
  "answers": [
    {"type": "predicate", "name": "is_urgent", "probability": 0.9644},
    {
      "type": "choice",
      "name": "team",
      "choice": "billing",
      "probabilities": [
        {"value": "billing", "probability": 0.9943},
        {"value": "sales", "probability": 0.0037},
        {"value": "retail", "probability": 0.0019}
      ],
      "confidence": 0.9915
    },
    {
      "type": "score",
      "name": "frustration",
      "score": 1.1415,
      "probabilities": [
        {"value": 0, "label": "calm", "probability": 0.0356},
        {"value": 1, "label": "frustrated", "probability": 0.7873},
        {"value": 2, "label": "angry", "probability": 0.1771}
      ],
      "confidence": 0.681
    }
  ],
  "usage": {
    "input_tokens": 166,
    "input_tokens_details": {"cached_tokens": 0, "cache_write_tokens": 0},
    "output_tokens": 307,
    "output_tokens_details": {"reasoning_tokens": 0},
    "total_tokens": 473
  }
}
```

## /v1/systemone

Ask questions in the System One format. Nace takes `noul`, `choice` and `score` questions. LiteLLM refuses a `box` question with a 400 before Nace is called, or drops it under `drop_params` when other questions remain.

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "state": "A customer writes: my parcel arrived crushed and the mug inside is in pieces.",
  "questions": {
    "damaged": {"type": "noul", "instructions": "Does the customer report damaged goods?"},
    "urgency": {"type": "score", "instructions": "How urgent is this?", "criteria": ["low", "medium", "high"]}
  }
}'
```

Response, with the probabilities rounded.

```json
{
  "model": "drex-max-v1.2",
  "answers": {
    "damaged": {"type": "noul", "noul": 0.995, "confidence": 0.995},
    "urgency": {
      "type": "score",
      "score": 1.3417,
      "confidence": 0.341,
      "legend": {"0": "low", "1": "medium", "2": "high"},
      "probabilities": {"0": 0.0488, "1": 0.5607, "2": 0.3905}
    }
  },
  "usage": {"input_tokens": 127, "output_tokens": 187},
  "evaluation_time_ms": 224.8,
  "request_id": "req_dc634820e96312f1aa4404507cdbb0b4"
}
```

Nace returns the score `legend` as an array and LiteLLM normalises it to the map the other providers return. `evaluation_time_ms` and `request_id` come from Nace and pass through on `/v1/systemone`.

## Images

<SinceVersion v="1.111.0-rc.1" />

Every model id except `drex-v2.0` reads up to 8 images per request. Send them in the `images` array of a System One request, or as `input_image` parts of a `/v1/decisions` message, and refer to them in the text as `Image 1`, `Image 2` and so on in array order. LiteLLM sends every image inline as a data URL and converts `{"content_type": ..., "base64": ...}` entries to that form. A remote `http(s)` image URL is rejected before Nace is called with `Nace requires inline base64 images or data URLs, not remote image URLs`, since LiteLLM does not fetch it. Inline images count toward Nace's 4 MiB request body limit. LiteLLM refuses a `drex-v2.0` request with images even though Nace now answers that id with `drex-max-v1.2`. Under `drop_params` it sends the request without the images, unless they are the only input, which still gets a 400. Send `drex-max-v1.2` for images.

```bash showLineNumbers
curl -X POST 'http://0.0.0.0:4000/v1/systemone' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
  "model": "drex-max-v1.2",
  "state": "Image 1 is a small colour swatch.",
  "questions": {
    "red": {"type": "noul", "instructions": "Is Image 1 mostly red?"},
    "colour": {"type": "choice", "instructions": "Which colour dominates Image 1?", "criteria": {"red": null, "green": null, "blue": null}}
  },
  "images": ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGO4IycHRwzEcQDTIxGBFNCZswAAAABJRU5ErkJggg=="]
}'
```

Response for that 4 by 4 red PNG, with the probabilities rounded.

```json
{
  "model": "drex-max-v1.2",
  "answers": {
    "red": {"type": "noul", "noul": 0.9945, "confidence": 0.9945},
    "colour": {
      "type": "choice",
      "choice": "red",
      "confidence": 0.9977,
      "probabilities": {"red": 0.9984, "green": 0.001, "blue": 0.0006}
    }
  },
  "usage": {"input_tokens": 189, "output_tokens": 151, "image_tokens": 64},
  "evaluation_time_ms": 237.1,
  "request_id": "req_75ce3d0510cd6c9db481f0f3f8356291"
}
```

Image tokens are part of `input_tokens` and are billed at the input price.

## SDK

Call Nace from Python with `litellm.decisions` for the OpenAI Decisions format or `litellm.systemone` for the System One format. [SDK usage](../decisions.md#sdk-usage) covers the async versions and the other arguments.

```python showLineNumbers title="OpenAI Decisions format"
import os
import litellm

os.environ["NACE_API_KEY"] = "<your-key>"

response = litellm.decisions(
    model="nace/drex-max-v1.2",
    input="Help! My payouts have been failing for 3 days!",
    questions=[
        {"type": "predicate", "name": "is_urgent", "instructions": "Does this convey urgency?"},
    ],
)
print(response.answers[0].probability)
```

```python showLineNumbers title="System One format with an image"
import os
import litellm

os.environ["NACE_API_KEY"] = "<your-key>"

response = litellm.systemone(
    model="nace/drex-max-v1.2",
    state="Image 1 is a small colour swatch.",
    questions={
        "red": {"type": "noul", "instructions": "Is Image 1 mostly red?"},
    },
    images=["data:image/png;base64,<base64-png-bytes>"],
)
print(response.answers["red"].noul)
```

## Cost tracking

The LiteLLM cost map prices `nace/drex-max`, `nace/drex-max-v1.1`, `nace/drex-latest`, `nace/drex-v1.0`, `nace/drex-v1.5` and `nace/drex-v2.0` at $0.03 per million input tokens with no output price. LiteLLM downloads the current cost map when it starts, so older releases use these prices too. A release uses [the copy bundled with it](../proxy/keep_prices_up_to_date.md#air-gapped-and-egress-restricted-deployments) instead when `LITELLM_LOCAL_MODEL_COST_MAP=True` or `LITELLM_OFFLINE_MODE=true` is set or the download fails, and `LITELLM_MODEL_COST_MAP_URL` loads the map from another URL. Releases up to v1.111.0-dev.1 bundle $0.04 for `nace/drex-v1.0`, $0.05 for `nace/drex-v1.5`, and $0.06 for `nace/drex-v2.0` and `nace/drex-latest`. LiteLLM prices a call by the model Nace reports in the response when the cost map has that model, and otherwise by the requested model. The cost map has no `drex-max-v1.2`, `drex-max-finance` or `drex-v1.1` entry, so a call to `drex-latest` or a retired id other than `drex-v1.1` is recorded at $0.03 while Nace bills $0.04, and a call to `nace/drex-max-v1.2`, `nace/drex-max-finance` or `nace/drex-v1.1` is recorded with no cost. Set `input_cost_per_token` in the deployment's `litellm_params`, as in [proxy setup](#proxy-setup), to record the Nace price: `0.00000004` for `drex-max-v1.2`, `drex-latest` and the retired ids, `0.00000003` for `drex-max-finance`. When LiteLLM has a price, the proxy returns the cost in the `x-litellm-response-cost` header and writes it to spend logs. Without one, the header is left out.

## Use it as the Auto Router classifier

Drex can pick the model tier for each request in LiteLLM Auto Router. Add the deployment above to `model_list` and set `deployment_name` in the router's `opensource_classifier_config` to its `model_name`, as shown in [Use a deployed decision model](../auto_router/decision_classifiers.md#use-a-deployed-decision-model). The classifier call goes through that deployment and uses its credentials and price.
