---
title: QuickRouter API with LiteLLM
sidebar_label: QuickRouter
description: Call QuickRouter models from the LiteLLM Python SDK or Proxy. Set QUICKROUTER_API_KEY and use the quickrouter/ model prefix.
---

# QuickRouter

<SinceVersion v="1.113.0" />

[QuickRouter](https://quickrouter.ai) provides an OpenAI-compatible Chat Completions endpoint at `https://api.quickrouter.ai/v1`. LiteLLM sends the part after `quickrouter/` as the upstream model ID.

## Python SDK

Create a key in the [QuickRouter console](https://api.quickrouter.ai/console/token) and set `QUICKROUTER_API_KEY` in the environment where your code runs.

```bash
export QUICKROUTER_API_KEY="your-quickrouter-api-key"
```

```python keep-model-ids
import litellm

response = litellm.completion(
    model="quickrouter/claude-sonnet-5-5",
    messages=[{"role": "user", "content": "Say hello in one sentence."}],
)
print(response.choices[0].message.content)
```

Use `stream=True` to iterate over chunks. Send image content parts, `tools`, or `response_format` with a model route that accepts those inputs. GPT-6.2 Astra, GPT-6.2 Sol, and GPT-6.1 Terra require OpenAI's Responses protocol for tool calls. For tool calls through this Chat Completions integration, choose a compatible route such as Claude Sonnet 5.5. [OpenAI tool-calling requirements](https://developers.openai.com/api/docs/guides/deployment-checklist)

## LiteLLM Proxy

Save this as `config.yaml`. The Proxy reads the upstream key from its environment.

```yaml keep-model-ids
model_list:
  - model_name: quickrouter-sonnet
    litellm_params:
      model: quickrouter/claude-sonnet-5-5
      api_key: os.environ/QUICKROUTER_API_KEY
```

Start the Proxy and call the configured alias.

```bash
litellm --config config.yaml
```

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"quickrouter-sonnet","messages":[{"role":"user","content":"Say hello."}]}'
```

If your Proxy requires authentication, add an `Authorization: Bearer` header with your LiteLLM Proxy key.

## Example model IDs

Use the exact ID enabled for your QuickRouter key. The examples below are upstream IDs. In the SDK or Proxy configuration, prefix them with `quickrouter/`.

| Family | Upstream model IDs |
| --- | --- |
| GPT | `gpt-6.2-astra`, `gpt-6.2-sol`, `gpt-6.1-terra` |
| Claude | `claude-opus-5-5`, `claude-fable-5-2`, `claude-sonnet-5-5`, `claude-haiku-5-5` |
| Gemini | `gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-4-neon` |
| DeepSeek | `deepseek-v4.1-flash`, `deepseek-v4-pro` |
| Grok | `grok-4.7` |

Model access and billing depend on your QuickRouter route and key. For current rates, see [QuickRouter pricing](https://quickrouter.ai/pricing).
