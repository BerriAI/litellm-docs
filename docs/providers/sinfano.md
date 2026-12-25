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
- `sinfano/sf-qwen4-35b-uncensored`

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

- LiteLLM converts `/v1/messages` and `/v1/responses` calls to chat completions for Sinfano.
- `max_tokens` can be at most 32768.
- Sinfano ignores the reasoning effort setting. The model picks its own effort.
- `sf-mm3.1` does not follow a JSON schema in `response_format`. The other models do.
- LiteLLM refuses fields that Sinfano ignores, such as `n` and `logprobs`. Set `drop_params: true` to drop them instead.

For model availability and pricing, see the [Sinfano models page](https://sinfano.com/models).
