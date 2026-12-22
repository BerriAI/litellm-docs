---
title: "Bivia (Articul8) API with LiteLLM: Setup"
sidebar_label: "Bivia (Articul8)"
description: "Call Articul8's Bivia multimodal decision model (dec-1) through LiteLLM via /v1/decisions, /v1/systemone, Auto Router, Relevance-Based Compaction guardrail, and /bivia/* pass-through."
---

# Bivia (Articul8)

## Overview

| Property | Details |
|-------|-------|
| Description | Bivia is Articul8's multimodal decision model (`dec-1`) that evaluates text, images, documents, audio, video, and numeric signals and returns calibrated probabilities, bounding boxes, and honest abstentions with zero output-token charges. |
| Provider Route on LiteLLM | `bivia/` |
| Link to Provider Doc | [Bivia API Documentation ↗](https://docs.articul8.ai/bivia/) |
| Base URL | `https://api.articul8.ai/bivia` |
| Supported Operations | [`/v1/decisions`](/docs/decisions#v1decisions), [`/v1/systemone`](/docs/decisions#v1systemone), Auto Router classifier, Compaction Guardrail, `/bivia/*` pass-through |
| Pricing | `$0.042 / 1M` input tokens (`1,000`-token minimum per decision/question), `$0` output tokens |

## Available Models

| Model | Description | Modalities |
|-------|-------------|------------|
| `bivia/dec-1` | Bivia foundation decision model (System One compatible) | Text, Images (`box`), Audio, Documents, Video, Signals |
| `bivia/bivia` | Primary alias for `dec-1` | Text, Images (`box`), Audio, Documents, Video, Signals |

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

### Auto Router Classifier (`provider: bivia`)

Use Bivia as a fast, calibrated complexity router to direct prompts to the cheapest LLM tier:

```yaml showLineNumbers title="Auto Router with Bivia"
model_list:
  - model_name: cheap-model
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY
  - model_name: strong-model
    litellm_params:
      model: openai/o3
      api_key: os.environ/OPENAI_API_KEY
  - model_name: bivia-auto-router
    litellm_params:
      model: auto_router/complexity_router
      complexity_router_config:
        classifier_type: oss_classifier
        opensource_classifier_config:
          provider: bivia
          model: dec-1
        tiers:
          SIMPLE: cheap-model
          MEDIUM: cheap-model
          COMPLEX: strong-model
          REASONING: strong-model
```

### Relevance-Based Compaction Guardrail (`guardrail: bivia`)

Prune irrelevant completed tool outputs from long agent conversations before calling a frontier LLM:

```yaml showLineNumbers title="Bivia Compaction Guardrail"
guardrails:
  - guardrail_name: bivia-compaction
    litellm_params:
      guardrail: bivia
      mode: pre_call
      api_key: os.environ/A8_API_KEY
      model: dec-1
```

## Beyond System One: Full Bivia Capabilities (`/bivia/*` Pass-Through)

Bivia provides additional decision, evidence, grounding, and signal endpoints beyond `/v1/systemone` and `/v1/decisions`. Call them through LiteLLM's native pass-through route (`<LITELLM_PROXY_BASE_URL>/bivia/...`)—or point Articul8's official SDKs (`pip install bivia`, `npm install @articul8/bivia`) at `<LITELLM_PROXY_BASE_URL>/bivia` with your LiteLLM virtual key—to keep centralized auth, budgets, and spend tracking:

| Endpoint | What it does |
|---|---|
| `POST /bivia/decide` | Auto-detects the decision type (`boolean`, `choice`, `score`, `ground`) from the question |
| `POST /bivia/set` | Multi-select: evaluates every option independently |
| `POST /bivia/span` | Highlights exact text spans (character offsets + quotes) answering the question |
| `POST /bivia/extract` | Copies verbatim field values from text or PDF/document files |
| `POST /bivia/ground` | Image bounding boxes and **video temporal grounding** |
| `POST /bivia/audio/attribute` | Classifies speaker emotion, recording quality, and non-speech audio events |
| `POST /bivia/ds` | Decisions, insights, and event timing over raw numeric/time-series signals |
| `GET /bivia/capabilities` | Lists supported decision types, modalities, and evidence modes |

All core Bivia endpoints also support `mode: "deep"` for reasoning, independent verification, supporting evidence spans, and honest abstention (`status: "abstained"`). See the full [Bivia API Reference](https://docs.articul8.ai/bivia/) for schemas and multipart file upload examples.

### MCP Gateway

To expose Bivia's toolset to agents via LiteLLM's MCP Gateway, register Articul8's Bivia MCP server under `mcp_servers:` in `config.yaml` (see the [Bivia API Documentation](https://docs.articul8.ai/bivia/)).
