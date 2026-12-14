---
title: "Sinfano with LiteLLM"
sidebar_label: "Sinfano"
description: "Call Sinfano's OpenAI-compatible chat completions API from the LiteLLM Python SDK or AI Gateway with the sinfano/ model prefix."
---

# Sinfano

Use [Sinfano](https://sinfano.com) through LiteLLM with the `sinfano/` model prefix. Sinfano exposes an OpenAI-compatible API. LiteLLM reads `SINFANO_API_KEY` and sends requests to `https://sinfano.com/v1`.

| Property | Details |
| --- | --- |
| Provider route on LiteLLM | `sinfano/` |
| Base URL | `https://sinfano.com/v1` |
| API key | `SINFANO_API_KEY` |
| Supported endpoint | `/chat/completions` |
| Provider docs | [sinfano.com/docs](https://sinfano.com/docs) |

## Get started

```bash
export SINFANO_API_KEY="YOUR_SINFANO_API_KEY"
pip install litellm
```

```python
from litellm import completion

response = completion(
    model="sinfano/sf-glm5.3-uncensored",
    messages=[{"role": "user", "content": "Reply with hello."}],
)
print(response.choices[0].message.content)
```

You do not need to set `api_base`.

## Models

Prefix each model ID with `sinfano/` in LiteLLM. These IDs are listed on the [Sinfano models page](https://sinfano.com/models). That page is the source of truth for the current catalog.

- `sinfano/sf-ds4.1-ft`
- `sinfano/sf-ds4.1-ft-uncensored`
- `sinfano/sf-ds4.1-uncensored`
- `sinfano/sf-glm5.3-fl-uncensored`
- `sinfano/sf-glm5.3-uncensored`
- `sinfano/sf-kimi3.1`
- `sinfano/sf-kimi3.1-uncensored`
- `sinfano/sf-mm3.1`

## AI Gateway

Add a deployment to your `config.yaml`.

```yaml
model_list:
  - model_name: sinfano-chat
    litellm_params:
      model: sinfano/sf-glm5.3-uncensored
      api_key: os.environ/SINFANO_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

```bash
litellm --config config.yaml --port 4000
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "sinfano-chat",
    "messages": [{"role": "user", "content": "Reply with hello."}]
  }'
```

## Notes

This page covers chat completions only. For model availability, limits and pricing, see the [Sinfano documentation](https://sinfano.com/docs).
