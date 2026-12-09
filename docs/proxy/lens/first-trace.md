---
title: "Send your first trace"
description: "Copy the setup instructions from Connect agent into your coding agent and open your first trace, or set up manually with a Python example."
slug: "/proxy/lens/first-trace"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Send your first trace

Connect your coding agent to Lens and open the trace of a real task. These steps work with standalone Lens and with Lens inside the LiteLLM dashboard.

You need a running Lens service. If Lens is not ready, follow [Set up Lens](./deployment.md) first. To trace your own application instead of a coding agent, [set up manually](#set-up-manually) with the Python example.

## 1. Open Connect agent {#open-lens-home}

Open Lens through the place you intend to use it:

| Your setup | Open Lens here |
| --- | --- |
| Connected to LiteLLM | Sign in to LiteLLM and select **Lens** in the sidebar. |
| Standalone | Open your Lens URL at `/ui/` and sign in with `LENS_ADMIN_TOKEN`. |

To stay in the **Executive** view, follow the [coding agent instructions](./coding-agents.md) for your agent, run one task, then [open the session](./company-usage.md#3-open-the-sessions).

The steps below use the **Developer** view. A new installation opens in the Executive view, so select **Developer** in the top bar first, and turn off **Demo data**, which hides **Connect agent**. Then open **Agents > Connect agent**. If **Traces** is empty, you can also select **Connect agent** there. Lens selects a connection path for your setup.

| Path | Use it when | Key the agent uses |
| --- | --- | --- |
| **Through the LiteLLM gateway** | Your coding agent's model calls already go through a LiteLLM gateway connected to Lens. The agent sends its telemetry to that gateway. | The LiteLLM key it already uses. No Lens tracing key is needed. |
| **Standalone Lens** | Your coding agent does not use LiteLLM. It sends its telemetry straight to Lens. | A dedicated Lens tracing key. |


## 2. Copy the instructions into your coding agent {#copy-the-instructions}

Choose **Claude Code**, **Codex**, or **OpenCode**, then select the copy button and paste the instructions into that coding agent. The instructions configure tracing for your agent and run a task using its existing model connection. To read them first, expand **View full instructions**. The setup for each agent is the one in [Coding agent sessions](./coding-agents.md).

On the gateway path the button reads **Copy setup instructions**. The instructions carry no key. In the LiteLLM dashboard they include your gateway address. In standalone Lens the agent finds the gateway address it already uses. Either way it reuses its LiteLLM key.

On the standalone path the button reads **Copy instructions with new key**. Lens creates a dedicated tracing key and copies instructions that already contain that key and your Lens address. The key stays in your coding agent's chat history, so paste the instructions only into an agent you trust. To reuse a key instead of creating one, select **Use an existing key**. If the button reads **Copy setup instructions**, the instructions carry no key and the agent uses the tracing key saved in your environment as `LITELLM_TRACING_KEY`. If you cannot create one, ask your Lens or gateway administrator for a dedicated tracing key.

The instructions name the address of this Lens or gateway, such as `http://localhost:4318` for the local quickstart. An agent in another container or on another machine needs an address it can reach, not its own `localhost`.

The integration sends your typed prompts, the agent's replies, the files it reads, and its tool arguments and output to Lens. Use it only with a Lens deployment where you intend to keep that content.

## 3. Open the trace {#view-your-first-trace}

Restart your coding agent if its setup instructions ask you to, then run a task. On the standalone path, **See your trace** shows **Waiting for your agent's trace**, then **Trace received** with **Open trace**. If you reused a key, choose it under **Select an existing tracing key** so Lens can match the run. On the gateway path, select **View agents** and open the run.

You should see the run under the agent's name, such as **claude-code**, with your prompt, the model calls, and the tool steps. **Demo data** shows samples; turn it off when checking your own trace. If nothing arrives, see [If the trace does not appear](#troubleshooting).

## Set up manually {#set-up-manually}

Use this path to trace your own application. The Python example needs Python {{python_version}} and a model key. It makes one model call, which can incur a provider charge. For an agent built on a framework, use the [framework guide](#connect-your-existing-agent). To record Claude Code, Codex, or OpenCode sessions, see [Coding agent sessions](./coding-agents.md).

### Get a tracing key and endpoint {#connect-your-agent}

In **Agents > Connect agent**, select **Standalone Lens**, then **Set up manually**, then **Create tracing key**. If the button is unavailable, ask your Lens or gateway administrator for a dedicated tracing key.


Copy the key into your local environment. Copy the full trace endpoint from `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` under **Configure your project**. It ends in `/v1/traces`. For the local quickstart, it is `http://localhost:4318/v1/traces`. An agent in another container or on another machine needs an address it can reach, not its own `localhost`.

The tracing key uploads telemetry. It does not call models or read traces. Keep it separate from your model key and admin token.

### Prepare the example {#send-your-first-trace}

In an empty working directory, create a Python environment and install the tracing dependencies:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install openai openinference-instrumentation-openai \
  opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
```

Set the endpoint and tracing key from the previous step in this terminal:

```sh
export OTEL_EXPORTER_OTLP_TRACES_ENDPOINT="YOUR_FULL_TRACE_ENDPOINT"
export LITELLM_TRACING_KEY="YOUR_LENS_TRACING_KEY"
```

Replace the placeholders. Keep an existing path prefix such as `/lens-ingest`, and include `/v1/traces` once. The Python process must be able to reach this address.

Then select your model connection:

<Tabs groupId="lens-model-connection" defaultValue="direct">
<TabItem value="direct" label="Direct provider">

This example calls OpenAI directly. Use your OpenAI API key and a model available to that key:

```sh
export OPENAI_API_KEY="YOUR_OPENAI_API_KEY"
export OPENAI_BASE_URL="https://api.openai.com/v1"
export LENS_EXAMPLE_MODEL="YOUR_OPENAI_MODEL"
```

For another OpenAI-compatible provider, use its API key, base URL, and model name. For other provider APIs, use the corresponding [framework guide](#connect-your-existing-agent).

</TabItem>
<TabItem value="gateway" label="Through LiteLLM">

Use a LiteLLM key with model access, the gateway's OpenAI-compatible base URL, and a model alias from **Model Management**:

```sh
export OPENAI_API_KEY="YOUR_LITELLM_MODEL_KEY"
export OPENAI_BASE_URL="https://gateway.example.com/v1"
export LENS_EXAMPLE_MODEL="YOUR_LITELLM_MODEL_ALIAS"
```

Replace the example host with your gateway. These values are for model calls. The separate tracing settings still send telemetry to Lens.

</TabItem>
</Tabs>

The example records prompt and response text. Use a test prompt that you can store in Lens.

### Run one traced call

Save this file as `first_trace.py`:

```python title="first_trace.py"
import os

from openai import OpenAI
from openinference.instrumentation.openai import OpenAIInstrumentor
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor

provider = TracerProvider(resource=Resource.create({"service.name": "lens-example"}))
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(
    endpoint=os.environ["OTEL_EXPORTER_OTLP_TRACES_ENDPOINT"],
    headers={"Authorization": f"Bearer {os.environ['LITELLM_TRACING_KEY']}"},
)))
trace.set_tracer_provider(provider)
OpenAIInstrumentor().instrument(tracer_provider=provider)

try:
    with trace.get_tracer("lens-example").start_as_current_span(
        "first_agent",
        attributes={"openinference.span.kind": "AGENT", "gen_ai.agent.name": "first_agent"},
    ) as span:
        prompt = "Explain an agent trace in one sentence."
        span.set_attribute("input.value", prompt)
        response = OpenAI().chat.completions.create(
            model=os.environ["LENS_EXAMPLE_MODEL"],
            messages=[{"role": "user", "content": prompt}],
            max_completion_tokens=128,
        )
        answer = response.choices[0].message.content or ""
        span.set_attribute("output.value", answer)
        print(answer)
        print(f"Trace ID: {span.get_span_context().trace_id:032x}")
finally:
    provider.shutdown()
```

Run it in the same terminal:

```sh
python first_trace.py
```

Expect a response and a trace ID. Wait for the process to exit so the exporter finishes sending the trace.

### Open the example trace {#open-the-example-trace}

Return to Lens. In the **Developer** view, choose **first_agent** in the agent dropdown, which reads **All agents** until you pick one. Lens opens its traces. If setup shows **Check for traces**, select it. Open the run with the trace ID printed by the example.

You should see the prompt, response, and a child model span. **Demo data** shows samples; turn it off when checking your own trace.

The example has no tools, so it will not contain tool-call spans. Costs appear only when Lens can match the call to a gateway spend record. A direct-provider trace does not acquire a price from this example.

## Connect your existing agent

Keep your agent's model connection and add instrumentation for its framework. If it already has an OpenTelemetry tracer provider, add or update the exporter on that provider.

| Agent or framework | Guide |
| --- | --- |
| OpenAI Agents SDK | [Connect OpenAI Agents](./imported/integrations/openai-agents.md) |
| LangChain, LangGraph, or DeepAgents | [LangChain](./imported/integrations/langchain.md), [LangGraph](./imported/integrations/langgraph.md), or [DeepAgents](./imported/integrations/deepagents.md) |
| An application with OpenTelemetry | [OpenTelemetry examples](./imported/integrations/opentelemetry.md) |
| Claude Code or Codex sessions | [Coding agent sessions](./coding-agents.md) |
| Other frameworks through LiteLLM | [Complete framework examples](./framework-examples.md) |

Run a real task, then open that trace and check its input, output, and expected steps. After traces arrive, [save a run to a dataset](./datasets.md) or [flag runs with a signal](./alerts.md).

## If the trace does not appear {#troubleshooting}

| What happens | Next action |
| --- | --- |
| The model call fails | Check the model key, base URL, and model name. These are separate from Lens. |
| The exporter returns `401` or `403` | At a Lens address, use a dedicated Lens tracing key. At a gateway address, use the LiteLLM key. Check that the key is active and belongs to this deployment. |
| The exporter cannot connect | Check the full endpoint from the machine that runs the agent. Do not use `localhost` for Lens on another machine. |
| The call works, but Lens is empty | Check exporter errors, turn off demo data, and verify the selected agent and time range. |
| SDK calls show in Traces but not Agents | Wrap the pipeline in [`litellm.trace_agent("name")`](integrations/litellm-python-sdk.md) to group its calls into one named agent run. |
| Another user cannot see the trace | Check the tracing key's user and team scope. Ask an administrator to verify access. |
| A framework trace lacks text | Enable the framework's content-capture setting if you intend to store prompt and response text. |

## Link a run to its conversation {#link-a-run-to-its-source}

When a run starts from a conversation, such as a Slack thread, a Teams chat, or your own bot, set these attributes on the run's root agent span. Lens adds a link to the top of the trace, such as **Slack thread**, and hovering it shows the title.

| Attribute | Value |
| --- | --- |
| `agent.source.type` | Where the conversation lives: `slack`, `teams`, `discord`, `linear`, `github`, `jira`, or `custom`. A missing or unknown value is treated as `custom` |
| `agent.source.url` | An `https://` link to the conversation, such as a Slack thread permalink. Other schemes are ignored |
| `agent.source.title` | Short text shown when hovering the link, such as the thread's first message. Optional |

![Lens shows a Slack link on the trace, and clicking it opens the Slack thread where the agent was asked and replied.](/img/lens/trace-source-slack.png)

When the link is on that app's own domain, the type picks the name and, for Slack, Linear, GitHub, and Jira, the logo. A `slack` source with a `slack.com` link shows **Slack thread**. Any other link shows its hostname. Use `custom` for your own bot or anything not listed. If the root span doesn't carry the attributes, Lens uses the earliest span that does.

```python
with tracer.start_as_current_span("research_agent") as span:
    span.set_attribute("agent.source.type", "slack")
    span.set_attribute("agent.source.url", "https://acme.slack.com/archives/C0123ABCD/p1759869540000100")
    span.set_attribute("agent.source.title", "Can you add me to the guestlist for the retro?")
    run_agent(task)
```

The source is returned as `summary.source`, with `type`, `url`, and `title`, from the [trace API](./api.md#list-runs).
