import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Bineric

<SinceVersion v="1.117.0" />

## Overview

| Property | Details |
|-------|-------|
| Description | Bineric trains its own European models, Zuse, a decision model trained on European languages, and Lynx, a European general model. Bineric also makes NorskGPT, a Norwegian AI assistant. The same EU-hosted API, with one key, also serves Borealis 2 from the National Library of Norway, Claude through Amazon Bedrock, GPT through Azure, and open models. |
| Provider Route on LiteLLM | `bineric/` |
| Link to Provider Doc | [Bineric API documentation ↗](https://bineric.com/platform/docs) |
| Base URL | `https://api.bineric.com/v1` |
| Supported Operations | [`/chat/completions`](#usage---litellm-python-sdk), [`/v1/messages`](#anthropic-v1messages-and-claude-code), [`/embeddings`](#embeddings), [`/v1/systemone`](#zuse-decision-models) for Zuse |

<br />

The `bineric` provider needs a LiteLLM build that contains [LiteLLM #60476](https://github.com/BerriAI/litellm/pull/60476).

## EU hosting

Most Bineric models run in EU data centres. A few run outside the EU, such as Gemini 3.1 Pro and GPT-5.2, which use global deployments. `GET https://api.bineric.com/v1/models` lists every model with its context length, its price per million tokens, an `euHosted` flag, and a `hosting` object that says where the model runs and who operates it. It needs no key, so check it when your data has to stay in the EU.

## Available models (selection)

Every chat model in Bineric's catalogue works with the `bineric/` prefix. The two Zuse models are the exception, since Bineric serves them for decisions only and rejects chat requests to them. Bineric's own models come first, then a few of the others:

| Model | Description | Hosting | Context window |
|-------|-------------|---------|----------------|
| `bineric/zuse-27b` | Zuse, Bineric's European decision model, larger and more accurate | EU | 64K tokens |
| `bineric/zuse-9b` | Zuse, Bineric's European decision model, faster and cheaper | EU | 64K tokens |
| `bineric/lynx-30b` | Lynx, Bineric's European general model | EU | 262K tokens |
| `bineric/borealis-2` | Norwegian model from the National Library of Norway, strong in Bokmål and Nynorsk | EU | 16K tokens |
| `bineric/claude-sonnet-5.5` | Anthropic Claude Sonnet 5.5 through Amazon Bedrock | EU | 1M tokens |
| `bineric/claude-haiku-5.5` | Anthropic Claude Haiku 5.5 through Amazon Bedrock | EU | 100K tokens |
| `bineric/gpt-5.4` | OpenAI GPT 5.4 through Azure | EU | 272K tokens |
| `bineric/qwen-3-235b` | Qwen 3 235B | EU | 262K tokens |

Zuse models answer typed questions instead of generating text, so they use `/v1/systemone`, as shown in [Zuse decision models](#zuse-decision-models).

## Required variables

```python showLineNumbers title="Environment Variables"
os.environ["BINERIC_API_KEY"] = ""  # your Bineric API key
```

Get an API key from [platform.bineric.com](https://platform.bineric.com). Set `BINERIC_API_BASE` only if you route through your own gateway, and keep the `/v1` at the end of it. The chat models and Zuse read the same two variables.

## Usage - LiteLLM Python SDK

### Non-streaming

```python showLineNumbers title="Bineric Non-streaming Completion"
import os
from litellm import completion

os.environ["BINERIC_API_KEY"] = ""  # your Bineric API key

response = completion(
    model="bineric/lynx-30b",
    messages=[{"role": "user", "content": "Hva er hovedstaden i Norge?"}],
)

print(response.choices[0].message.content)
```

### Streaming

```python showLineNumbers title="Bineric Streaming Completion"
import os
from litellm import completion

os.environ["BINERIC_API_KEY"] = ""  # your Bineric API key

response = completion(
    model="bineric/claude-haiku-5.5",
    messages=[{"role": "user", "content": "Say hello in Norwegian."}],
    stream=True,
)

for chunk in response:
    print(chunk.choices[0].delta.content or "", end="")
```

### Reasoning and verbosity

`reasoning_effort` reaches every Bineric model that reasons, and `verbosity` reaches GPT-5 and later. A model that cannot use one of them drops it when `drop_params` is on and gets a 400 otherwise, the same as other providers.

## Usage - LiteLLM Proxy

Add Bineric models to your proxy config. Zuse and the chat models go in the same `model_list`.

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: zuse-27b
    litellm_params:
      model: bineric/zuse-27b
      api_key: os.environ/BINERIC_API_KEY

  - model_name: lynx-30b
    litellm_params:
      model: bineric/lynx-30b
      api_key: os.environ/BINERIC_API_KEY

  - model_name: borealis-2
    litellm_params:
      model: bineric/borealis-2
      api_key: os.environ/BINERIC_API_KEY

  - model_name: claude-haiku-5.5
    litellm_params:
      model: bineric/claude-haiku-5.5
      api_key: os.environ/BINERIC_API_KEY
```

```bash showLineNumbers title="Start LiteLLM Proxy"
litellm --config config.yaml

# RUNNING on http://0.0.0.0:4000
```

<Tabs>
<TabItem value="openai-sdk" label="OpenAI SDK">

```python showLineNumbers title="Bineric via Proxy"
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",  # your proxy URL
    api_key="your-proxy-api-key",      # your proxy API key
)

response = client.chat.completions.create(
    model="lynx-30b",
    messages=[{"role": "user", "content": "Hva er hovedstaden i Norge?"}],
)

print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="curl" label="cURL">

```bash showLineNumbers title="Bineric via Proxy - cURL"
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-proxy-api-key" \
  -d '{
    "model": "lynx-30b",
    "messages": [{"role": "user", "content": "Hva er hovedstaden i Norge?"}]
  }'
```

</TabItem>
</Tabs>

## Anthropic `/v1/messages` and Claude Code

Bineric serves the Anthropic Messages API itself, so LiteLLM sends `/v1/messages` requests to it without translating them. Settings such as `thinking` and `cache_control` reach Bineric, and this works for every Bineric chat model, Claude or not.

```bash showLineNumbers title="Messages via Proxy - cURL"
curl http://localhost:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-haiku-5.5",
    "max_tokens": 2048,
    "thinking": {"type": "enabled", "budget_tokens": 1024},
    "messages": [{"role": "user", "content": "Hva er hovedstaden i Norge?"}]
  }'
```

To use Claude Code through the proxy, point it at LiteLLM and pick a model from your `model_list`:

```bash showLineNumbers title="Claude Code"
export ANTHROPIC_BASE_URL=http://localhost:4000
export ANTHROPIC_AUTH_TOKEN=$LITELLM_API_KEY
claude --model claude-haiku-5.5
```

## Embeddings

Bineric serves `text-embedding-3-small` and `text-embedding-3-large` through Azure and `cohere-embed-v4` through Amazon Bedrock.

```python showLineNumbers title="Bineric Embeddings"
import os
from litellm import embedding

os.environ["BINERIC_API_KEY"] = ""  # your Bineric API key

response = embedding(
    model="bineric/text-embedding-3-small",
    input=["Hva er hovedstaden i Norge?"],
)
print(len(response.data[0]["embedding"]))
```

On the proxy, a `bineric/*` deployment or one per embedding model serves `/embeddings` the same way.

## Zuse decision models

Zuse is Bineric's own European decision model. It reads a text and answers typed questions about it with probabilities instead of generated text, such as a yes/no probability or a pick from a fixed list. It is trained on European languages and hosted in the EU. Zuse takes the Jev request format, so LiteLLM serves it on [`/v1/systemone`](../decisions.md) like the other decision providers. Both `zuse-27b` and `zuse-9b` read documents up to 65,536 tokens. Both are priced per input token, with no output tokens.

<Tabs>
<TabItem value="sdk" label="SDK">

```python showLineNumbers title="Zuse with the LiteLLM SDK"
import os
import litellm

os.environ["BINERIC_API_KEY"] = ""  # your Bineric API key

response = litellm.systemone(
    model="bineric/zuse-27b",
    state="Hei, jeg ble belastet to ganger for ordre 4411 og vil ha pengene tilbake i dag.",
    questions={
        "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
        "urgency": {
            "type": "choice",
            "instructions": "How urgent is this?",
            "criteria": {"low": "can wait a week", "high": "needs an answer today"},
        },
    },
)

print(response.answers)
```

</TabItem>
<TabItem value="proxy" label="Proxy">

```bash showLineNumbers title="Zuse via Proxy - cURL"
curl http://localhost:4000/v1/systemone \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-proxy-api-key" \
  -d '{
    "model": "zuse-27b",
    "state": "Hei, jeg ble belastet to ganger for ordre 4411 og vil ha pengene tilbake i dag.",
    "questions": {
      "is_refund_request": {"type": "noul", "instructions": "Is the customer asking for a refund?"},
      "urgency": {
        "type": "choice",
        "instructions": "How urgent is this?",
        "criteria": {"low": "can wait a week", "high": "needs an answer today"}
      }
    }
  }'
```

</TabItem>
</Tabs>

The answer has one entry per question, with the probability for a yes/no question and the chosen option with its confidence for a choice question:

```json
{
  "model": "zuse-27b",
  "answers": {
    "is_refund_request": {"type": "noul", "noul": 0.9452},
    "urgency": {"type": "choice", "choice": "high", "confidence": 0.9985, "probabilities": {"low": 0.0008, "high": 0.9992}}
  }
}
```

See [Decisions](../decisions.md) for every question type and for the OpenAI-format `/v1/decisions` route, which also reaches Zuse.

## Cost tracking

LiteLLM's cost map has Bineric's per-token prices, so chat and Zuse calls report their cost in the `x-litellm-response-cost` header. When a Bineric response carries `usage.cost`, on any of the routes above, LiteLLM bills that figure instead, and a `cost_margin_config` or `cost_discount_config` entry for `bineric` applies to it. One model, `deep-research`, is priced per request instead of per token. It has no cost map row, so LiteLLM bills the `usage.cost` Bineric returns for it, and a response without `usage.cost` records $0.

## Upgrading with a custom `bineric` provider

If your proxy already registers its own handler as `bineric` in `custom_provider_map`, the built-in Bineric provider takes over every `bineric/...` model after you upgrade, and your handler stops running. Those requests, with the deployment's `api_key`, then go to Bineric. LiteLLM logs a warning at startup when a custom provider has a built-in provider's name.

Rename the custom provider before you upgrade, in `custom_provider_map` and in every `model` that uses it:

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: my-model
    litellm_params:
      model: my-bineric/my-model

litellm_settings:
  custom_provider_map:
  - {"provider": "my-bineric", "custom_handler": custom_handler.my_custom_llm}
```
