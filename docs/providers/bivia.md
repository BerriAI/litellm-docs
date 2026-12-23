---
title: "Bivia (Articul8) API with LiteLLM: Setup"
sidebar_label: "Bivia (Articul8)"
description: "Call Articul8's Bivia multimodal decision model (dec-1) through LiteLLM via /v1/decisions and /v1/systemone."
---

# Bivia (Articul8)

## Overview

| Property | Details |
|-------|-------|
| Description | Bivia is Articul8's multimodal decision model (`dec-1`) that evaluates text, images, and audio clips and returns calibrated probabilities, bounding boxes, and honest abstentions with zero output-token charges. |
| Provider Route on LiteLLM | `bivia/` |
| Link to Provider Doc | [Bivia API Documentation ↗](https://docs.articul8.ai/bivia/) |
| Base URL | `https://api.articul8.ai/bivia` |
| Supported Operations | [`/v1/decisions`](/docs/decisions#v1decisions), [`/v1/systemone`](/docs/decisions#v1systemone) |
| Pricing | `$0.042 / 1M` input tokens (`1,000`-token minimum per decision/question), `$0` output tokens |

## Available Models

| Model | Description | Modalities |
|-------|-------------|------------|
| `bivia/dec-1` | Bivia foundation decision model (System One compatible) | Text, Images (`box`), Audio |
| `bivia/bivia` | Primary alias for `dec-1` | Text, Images (`box`), Audio |

## Required Variables

```bash showLineNumbers title="Environment Variables"
export A8_API_KEY="your-bivia-api-key"
# Also accepts BIVIA_API_KEY as an alias.
# Optional custom endpoint override:
# export BIVIA_API_BASE="https://api.articul8.ai/bivia"
```

Create an API key at [app.articul8.ai](https://app.articul8.ai/registration?source=bivia&code=bivia).

## Usage — LiteLLM Python SDK

### System One Format (`litellm.systemone`)

```python showLineNumbers title="Bivia System One Decision"
import os
import litellm

os.environ["A8_API_KEY"] = "your-bivia-api-key"

response = litellm.systemone(
    model="bivia/dec-1",
    state="I was double-charged and support never replied.",
    questions={
        "urgent": {"type": "noul", "instructions": "Is this urgent?"},
        "team": {
            "type": "choice",
            "instructions": "Which team should handle this?",
            "criteria": {
                "billing": "Billing disputes and invoices",
                "tech": "Product defects",
                "sales": "New purchases",
            },
        },
        "risk": {
            "type": "score",
            "instructions": "Churn risk",
            "criteria": ["low", "normal", "elevated", "high", "critical"],
        },
    },
)

print(response.answers["team"].choice, response.answers["urgent"].noul)
```

### OpenAI Decisions Format (`litellm.decisions`)

```python showLineNumbers title="Bivia OpenAI Decisions Format"
import litellm

response = litellm.decisions(
    model="bivia/dec-1",
    input="I was double-charged and support never replied.",
    questions=[
        {"type": "predicate", "name": "urgent", "instructions": "Is this urgent?"},
    ],
)

print(response.answers[0])
```

### Visual Grounding (`box`) & Audio Input

Bivia natively supports `box` questions (normalized `[0, 1]` bounding boxes) and audio clips on `/v1/systemone` and `/v1/decisions`—no opt-in header required:

```python showLineNumbers title="Bivia Visual Grounding"
response = litellm.systemone(
    model="bivia/dec-1",
    state="",
    images=["https://example.com/product-photo.jpg"],
    questions={
        "defect": {"type": "box", "instructions": "Locate the scratch on the panel"},
    },
)
```

## Usage — LiteLLM Proxy

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: bivia
    litellm_params:
      model: bivia/dec-1
      api_key: os.environ/A8_API_KEY
```
