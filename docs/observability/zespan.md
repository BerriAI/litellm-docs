---
title: "Zespan Tracing and Guardrails for LiteLLM"
sidebar_label: "Zespan"
description: "Record LiteLLM SDK calls and AI Gateway requests in Zespan, group failures into issues, score runs with evaluations and check tool calls with guardrails."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Zespan

[Zespan](https://zespan.com) is a hosted reliability platform for AI agents. There are two ways to send LiteLLM calls to it. The Zespan Python SDK records the calls your application makes with the LiteLLM SDK and can check them with guardrails. The LiteLLM AI Gateway sends its requests to Zespan over OpenTelemetry with the `otel` callback.

## What you get

Zespan groups repeated and silent failures into [issues](https://docs.zespan.com/dashboard/issues), each with the step where it happened, the likely reason and a suggested fix for you to review. [Evaluations](https://docs.zespan.com/dashboard/evaluations) score runs with an AI judge, from a built-in template or your own rubric. [Alerts](https://docs.zespan.com/dashboard/alerts) tell you by email when a problem starts. With the Zespan SDK, [guardrails](https://docs.zespan.com/sdk/guardrails) check the tool calls your model asks for before your code gets them.

## Set up

Create a project at [zespan.com](https://zespan.com) and copy its API key.

<Tabs>
<TabItem value="sdk" label="LiteLLM SDK" default>

```bash
pip install zespan litellm
```

`zespan.init()` patches LiteLLM, so call it before you import names from `litellm`, or call `litellm.completion()` through the module as below.

```python
import os

import litellm
import zespan

zespan.init(api_key=os.environ["ZESPAN_API_KEY"])

response = litellm.completion(
    model="openai/{{openai_small}}",
    messages=[{"role": "user", "content": "What is observability?"}],
)
print(response.choices[0].message.content)
zespan.get_client().flush()
```

`completion()`, `acompletion()` and `Router` calls are recorded with model, input and output tokens, latency, prompt, reply, tool calls and errors. `embedding()` and `responses()` calls are not recorded. For a streamed call pass `stream_options={"include_usage": True}`, or the call is recorded with no token counts.

### Group an agent run into one trace

A call on its own is one trace. Wrap an agent run in `with_agent` and run each tool through `trace_tool` to get one trace for the whole run.

```python
import json
import os

import litellm
import zespan
from zespan import with_agent

zespan.init(api_key=os.environ["ZESPAN_API_KEY"])


def lookup_order(order_id: str) -> str:
    return "shipped"


tools = [
    {
        "type": "function",
        "function": {
            "name": "lookup_order",
            "description": "Return the status of an order",
            "parameters": {
                "type": "object",
                "properties": {"order_id": {"type": "string"}},
                "required": ["order_id"],
            },
        },
    }
]
messages = [{"role": "user", "content": "Where is order DEMO-1?"}]

with with_agent(name="order_status") as agent:
    for _ in range(5):
        reply = litellm.completion(model="openai/{{openai_small}}", messages=messages, tools=tools)
        message = reply.choices[0].message
        if not message.tool_calls:
            break
        messages.append(message.model_dump())
        for call in message.tool_calls:
            args = json.loads(call.function.arguments)
            result = agent.trace_tool(call.function.name, args, lambda: lookup_order(**args))
            messages.append({"role": "tool", "tool_call_id": call.id, "content": result})

print(message.content)
zespan.get_client().flush()
```

### Guardrails

Tool rules set in Zespan apply with no extra code, to streamed calls too, and a blocked tool call raises `GuardrailBlockedError`. To check prompts and replies as well, add `zespan.patch_litellm(guardrails=True)` after `zespan.init()`. The reply text of a streamed call is not checked. A check that fails or times out lets the call through unless you set `fail_closed`.

</TabItem>
<TabItem value="gateway" label="LiteLLM AI Gateway">

```bash
pip install 'litellm[proxy]' opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp
```

Add the `otel` callback to `config.yaml`.

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  callbacks: ["otel"]

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

Point the exporter at Zespan and start the gateway.

```bash
export LITELLM_MASTER_KEY="sk-your-key"  # use a long random key
export OTEL_EXPORTER="otlp_http"
export OTEL_ENDPOINT="https://api.zespan.com/v1/traces"
export OTEL_HEADERS="x-api-key=$ZESPAN_API_KEY"

litellm --config config.yaml
```

Each request is exported with its model, provider, token counts and finish reason. This route needs no change in the applications that call the gateway, and it does not run Zespan guardrails.

</TabItem>
</Tabs>

## Data and plans

Traces are sent to Zespan's cloud and include prompts and replies by default. In the SDK, `zespan.init(store_prompts=False, store_tool_io=False)` leaves their text out of traces; guardrail checks still send what they check. On the gateway, set `turn_off_message_logging: true` under `litellm_settings`. See the [privacy policy](https://zespan.com/privacy-policy).

Zespan has a free plan with no time limit and no card, with 10,000 traces a month. Automatic evaluations and your own guardrails need a paid plan; see [pricing](https://zespan.com/pricing).

See the [Zespan LiteLLM guide](https://docs.zespan.com/sdk/integrations/litellm) for TypeScript and more settings.
