---
title: "Anti-Refusal API with LiteLLM"
sidebar_label: "Anti-Refusal"
description: "Connect LiteLLM to the Anti-Refusal API for DeepSeek V4.1 Flash 1214. Choose a model, stream a reply and check token usage."
---

# Anti-Refusal

{/* keep-version-note */}

[Anti-Refusal](https://antirefusal.com/en/) provides prepaid, OpenAI-compatible Chat Completions for individual developers. This guide uses LiteLLM's `openai/` prefix with a custom base URL. LiteLLM sends requests to `https://api.antirefusal.com/v1/chat/completions` with your Anti-Refusal key.

## Choose a model

| LiteLLM model | Processing |
| --- | --- |
| `openai/deepseek-v4.1-flash-uncensored` | Abliterated, tuned to reduce refusals. The AI provider can use partners at peak times and requires zero retention for this variant. Requests can still be refused. |
| `openai/deepseek-v4.1-flash-1214` | Original. A partner processes every request and may retain conversations. |

Both variants are listed as DeepSeek V4.1 Flash 1214. Version pinning is unconfirmed. Check [how the provider handles data](https://antirefusal.com/en/privacy) before sending a prompt.

## Send a chat completion

Check [eligibility and rates](https://antirefusal.com/en/pricing#regions) and [top-up availability](https://antirefusal.com/en/status). Set `ANTI_REFUSAL_API_KEY` in your environment and install the SDK with `python -m pip install litellm`. Each example sends one request and uses unexpired trial credit before purchased credit. Before your first top-up, use the first example and check the [trial conditions](https://antirefusal.com/en/trial-terms).

```python
import os

from litellm import completion

response = completion(
    model="openai/deepseek-v4.1-flash-uncensored",
    api_base="https://api.antirefusal.com/v1",
    api_key=os.environ["ANTI_REFUSAL_API_KEY"],
    messages=[{"role": "user", "content": "Reply with just OK."}],
    max_tokens=128,
    num_retries=0,
)
print(response.choices[0].message.content)
print(response.usage.prompt_tokens, response.usage.completion_tokens)
```

The `openai/` prefix selects the request format. The provider receives the bare model ID. Anti-Refusal supports Chat Completions natively. Use `completion()` for this endpoint.

## Stream the reply and read usage

The Original model below requires a top-up. Set `stream_options={"include_usage": True}` to request usage in the final chunk. That chunk can have an empty `choices` array.

```python
import os

from litellm import completion

stream = completion(
    model="openai/deepseek-v4.1-flash-1214",
    api_base="https://api.antirefusal.com/v1",
    api_key=os.environ["ANTI_REFUSAL_API_KEY"],
    messages=[{"role": "user", "content": "Reply with just OK."}],
    stream=True,
    stream_options={"include_usage": True},
    max_tokens=128,
    num_retries=0,
)
for chunk in stream:
    if chunk.choices:
        print(chunk.choices[0].delta.content or "", end="")
    if getattr(chunk, "usage", None):
        print("\nTokens:", chunk.usage.prompt_tokens, chunk.usage.completion_tokens)
```

## Check the charge

The [model catalog](https://antirefusal.com/models.json) lists $0.075 per million input tokens, including cached tokens, and $0.15 per million output tokens for Abliterated or $0.37 for Original, including reasoning. Rates effective December 26, 2026.

For 1,000 prompt tokens and 100 completion tokens, the estimate is $0.000090 for Abliterated and $0.000112 for Original. The prompt total already includes cache reads. Use the account's usage history for the actual charge, especially if the connection drops before the last chunk. See the [API reference](https://antirefusal.com/en/docs) for response fields and errors.
