---
title: "Agnost AI Tracing for LiteLLM: Conversation Analytics over OTLP"
sidebar_label: "Agnost AI"
description: "Send LiteLLM AI Gateway and SDK traces to Agnost AI over OTLP to group model calls into users and conversations and see where agents fail."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Agnost AI

{/* keep-version-note */}

Send LiteLLM traces to [Agnost AI](https://agnost.ai) over OTLP with the generic `otel` callback. Agnost AI groups model calls into users and conversations and shows where agents fail in production, such as failed tool calls, frustrated users, and slow responses. For the Agnost side of the setup, see the [Agnost AI LiteLLM guide](https://docs.agnost.ai/litellm).

## Prerequisites

- An [Agnost AI](https://app.agnost.ai) project. Copy the **Project ID** from **Settings > General**.
- `LITELLM_OTEL_V2=true`. Agnost AI reads the session, user, messages, token usage, and cost from the v2 model call spans. See [OpenTelemetry v2](./opentelemetry_v2).

## Setup

Point the OTLP exporter at Agnost AI. The project ID header routes the traces to your project:

```shell title=".env"
LITELLM_OTEL_V2=true
OTEL_EXPORTER="otlp_http"
OTEL_ENDPOINT="https://otel.agnost.ai"
OTEL_HEADERS="X-Agnost-Project-ID=<your-agnost-project-id>"
OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT="span_only"
```

LiteLLM appends `/v1/traces` to `OTEL_ENDPOINT`. `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=span_only` puts the prompt and reply on each model call span; without it, Agnost AI still receives token counts and cost but no input or output.

<Tabs>
<TabItem value="proxy" label="AI Gateway" default>

Add the callback to the proxy config:

```yaml title="config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["otel"]
```

Start the proxy with the environment above, then send requests with the end user in the standard `user` field and the conversation in `litellm_session_id`:

```shell
curl -X POST 'http://localhost:4000/v1/chat/completions' \
  -H "Authorization: Bearer $LITELLM_API_KEY" -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "Where is my order 8812?"}],
    "user": "user-42",
    "litellm_session_id": "sess-123"
  }'
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

Enable the callback and pass the session and end user in `metadata`. Use `acompletion()`, since with `LITELLM_OTEL_V2=true` the synchronous `completion()` sends no spans:

```python
import asyncio

import litellm
from litellm import acompletion

litellm.callbacks = ["otel"]


async def main():
    response = await acompletion(
        model="openai/{{openai_small}}",
        messages=[{"role": "user", "content": "Where is my order 8812?"}],
        metadata={
            "session_id": "sess-123",
            "user_api_key_end_user_id": "user-42",
        },
    )
    print(response.choices[0].message.content)
    # Spans are exported in batches every 5 seconds, so let a short script finish exporting
    await asyncio.sleep(6)


asyncio.run(main())
```

</TabItem>
</Tabs>

## What appears in Agnost AI

| LiteLLM value | In Agnost AI |
| --- | --- |
| `litellm_session_id` (gateway) or `metadata["session_id"]` (SDK) | The conversation. Send the same value on every request of a conversation. |
| `user` (gateway) or `metadata["user_api_key_end_user_id"]` (SDK) | The user the conversation belongs to. |
| Each model call span | One event with the messages as input, the reply or requested tool calls as output, the model, token counts, latency, and LiteLLM's cost estimate. |
| Virtual key and team aliases | Kept on each event, so you can filter by key or team. |

Agnost AI turns only model calls into events. The gateway's spans for the HTTP request, auth, routing, caching, Postgres, and Redis are left out, so a request with three model calls shows as three events.

## Related

- [Agnost AI LiteLLM guide](https://docs.agnost.ai/litellm)
- [OpenTelemetry v2](./opentelemetry_v2)
- [OpenTelemetry integration](./opentelemetry_integration)
