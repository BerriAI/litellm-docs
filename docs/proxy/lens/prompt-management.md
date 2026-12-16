---
title: Prompt Management
description: Publish typed prompts in Lens and use the active version through LiteLLM without redeploying your application.
---

# Prompt Management in Lens

Use Lens to version prompts and change which revision your application uses without redeploying it. Your application must resolve and use the prompt or settings at runtime.

:::note Preview
Prompt Management has not shipped in a LiteLLM or Lens release. To try it, use a LiteLLM Gateway and Python SDK built from [LiteLLM PR #57389](https://github.com/BerriAI/litellm/pull/57389) with Lens built from [Lens PR #352](https://github.com/BerriAI/lens/pull/352). {/* keep-version-note: No released versions include Prompt Management yet. */}
:::

[Connect your LiteLLM gateway to Lens](./deployment/litellm.md) first. You do not need traces or a linked agent. A proxy admin can edit, save, and promote prompts. A proxy admin viewer can inspect them. Team-scoped developer keys can edit and save prompts through the API for their own team. Select a gateway model your application's key can use.

## Create a prompt

Sign in to the gateway dashboard as a proxy admin. Open Lens in **Developer** view, select **Prompt Management**, and choose **New prompt**. Enter `card-status` as the prompt name for this guide. Leave **Linked agent** blank to start from scratch, or select an observed agent to use its trace context. Select the team that owns the runtime gateway key, then choose **Open editor**.

Choose a gateway model and set any runtime parameters your application uses. Under **Prompts**, edit the `system` template. For example:

```text
Tell {{customer_name}} the current status of their {{card_tier}} card. Use one sentence.
```

Declare `customer_name` as `str` and `card_tier` as an `enum` with `gold` and `standard`. Leave both variables required for this guide. An unused declaration or undeclared variable blocks saving. Other types are `int`, `float`, and `bool`. Optional variables render as empty text when omitted. Under **Prompt settings**, use **Output JSON schema** to store a schema for a compatible model or framework.

## Edit with the draft assistant

Select an **Assistant model** and describe what to change, for example: “Set max tokens to 384 and make the system prompt ask for the last status update. Keep both variables.” Tool calls show their before and after values beside the structured editor. If you linked an agent, you can ask the assistant to inspect recent traces and findings, or use **Import detected system prompt** on a new draft. The assistant cannot save or promote changes.

## Save, promote, and roll back

Enter a **Version message** and select **Save as v1**. Saving creates an immutable version without moving either label. Select **staging**, choose **Promote latest**, review the diff, enter a **Deployment reason**, and select **Confirm deployment**. If the prompt requires approval, select **Request approval** instead. Another proxy admin who neither requested the release nor authored the version selects **Approve release**.

Verify the staging version from Python before repeating the promotion for **production**. To promote a different revision, select it under **Versions** and choose the action in the revision header. For example, after promoting v2, select v1 and choose **Roll back to v1**. Review the diff and enter a reason again. **Deployment history** records who moved the label, when, which versions changed, and why.

## Verify the staging version from Python

Install the preview LiteLLM Python SDK described above. Set `LITELLM_PROXY_API_BASE` to the gateway URL without `/v1` and `LITELLM_PROXY_API_KEY` to a gateway key in the prompt's team. Save this example as `verify_prompt.py` and run `python verify_prompt.py`:

```python
import litellm

config = litellm.get_agent_config(name="card-status", label="staging", refresh=True)
variables = {"customer_name": "Sam", "card_tier": "gold"}
print(f"v{config.version}: {config.prompt('system').render(**variables)}")
```

After promoting the example to staging, expect `v1: Tell Sam the current status of their gold card. Use one sentence.` if you left the template unchanged. This fetch renders locally without a model call. If you get HTTP 404, check the key's team, the prompt name, and whether the staging label is active.

## Use the production prompt through your gateway

After promoting to production, open **Use in code** for examples with your prompt name and typed variables. Keep the same gateway URL and key. Install the OpenAI SDK with `pip install openai`. This example makes one billable model request and prints its reply.

```python
import os

from openai import OpenAI

client = OpenAI(
    base_url=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
    api_key=os.environ["LITELLM_PROXY_API_KEY"],
)
response = client.chat.completions.create(
    model="<GATEWAY_MODEL_ALIAS>",
    messages=[{"role": "user", "content": "Where is my card?"}],
    extra_body={
        "metadata": {
            "lens_prompt": "card-status",
            "lens_prompt_variables": {"customer_name": "Sam", "card_tier": "gold"},
        },
    },
)
print(response.choices[0].message.content)
```

Replace `<GATEWAY_MODEL_ALIAS>` with a model alias from your gateway. For `POST /v1/chat/completions`, LiteLLM resolves the prompt's production revision for the authenticated team. It replaces the request's model with the saved model, prepends the rendered system message, and applies any saved parameters and output schema. The key must be authorized to use the saved model. Do not combine `metadata.lens_prompt` with `prompt_id`. This path does not use the Python SDK fetch or its cache.

### Gateway cache and release pickup

To enable Gateway caching for team-scoped requests, set `LENS_PROMPT_REDIS_URL` on Lens and every gateway worker to the same private Redis database. Each managed request checks the Redis generation marker, then reads the resolved config from memory or Redis. Payloads cache for five seconds before a refresh is required. Concurrent cold requests for the same prompt and generation share a Lens fetch within each worker.

Lens writes a new marker after a promotion or rollback commits. If the marker write succeeds, the next request on any connected worker sees the new generation. If the write fails, existing fresh entries expire within five seconds. If Lens is unreachable or returns a server error, the gateway can use a cached revision for the current generation for up to 60 seconds from the original fetch. It never falls back on a missing prompt or an authorization failure. If Redis is not configured or the gateway cannot read the marker, the gateway reads Lens directly.

## Resolve a version from Python

Use the SDK to select staging, pin a version, or render the prompt for an integration outside the gateway's chat-completions path.

Lookup defaults to the gateway key's team. Use `team="your-team-id"` to select a team explicitly if the key has access. Omitting `label` selects production. Pass `label="staging"` to test a staged version or `version=2` to pin a saved revision. Catch `litellm.AgentConfigError` to inspect `status_code` and `reason` after an HTTP or transport failure.

The SDK caches successful fetches in the application process for five seconds, independently of the Gateway cache. Use `refresh=True` to bypass a fresh SDK cache entry after a promotion or rollback. The default HTTP timeout is ten seconds. Pass `timeout` in seconds to override it. Use `fallback=True` to opt into serving the last successful fetch on a network error or 5xx response. It remains eligible while cached, even after the five-second freshness window.

```python
import litellm

config = litellm.get_agent_config(name="card-status")
variables = {"customer_name": "Sam", "card_tier": "gold"}
system_prompt = config.prompt("system").render(**variables)
print(config.model, config.version)
```

Use `await litellm.aget_agent_config(name="card-status")` in async code. The SDK checks the declared variable types before returning rendered text. Resolve at a request or run boundary to pick up label changes. For an agent-keyed config, pass the agent name as the positional argument instead of `name`.

### LiteLLM completion

Add this to the preceding production SDK example. It applies the saved prompt, model, and completion settings in one billable model request:

```python
import os

kwargs = config.completion_kwargs("system", **variables)
kwargs["messages"].append({"role": "user", "content": "Where is my card?"})
kwargs["model"] = f"openai/{kwargs['model']}"
response = litellm.completion(
    **kwargs, api_base=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
    api_key=os.environ["LITELLM_PROXY_API_KEY"],
)
print(response.choices[0].message.content)
```

The `openai/` prefix tells the SDK to use the gateway's OpenAI-compatible endpoint. The helper includes the stored output schema as `response_format` when the prompt has one. Use a model that supports your saved settings and schema.

### LangGraph

With the same gateway environment variables and preview LiteLLM SDK, install `langgraph`, `langchain-core`, and `langchain-openai`. This standalone example builds a one-node graph and prints the reply. It applies the saved model and system prompt only:

```python
import os

import litellm
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, MessagesState, StateGraph


def answer(state: MessagesState):
    config = litellm.get_agent_config(name="card-status")
    system_messages = config.to_langchain_messages("system", customer_name="Sam", card_tier="gold")
    model = ChatOpenAI(
        model=config.model,
        base_url=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
        api_key=os.environ["LITELLM_PROXY_API_KEY"],
    )
    return {"messages": [model.invoke([*system_messages, *state["messages"]])]}


builder = StateGraph(MessagesState)
builder.add_node("answer", answer)
builder.add_edge(START, "answer")
builder.add_edge("answer", END)
graph = builder.compile()
result = graph.invoke({"messages": [("user", "Where is my card?")]})
print(result["messages"][-1].content)
```

This example sends the model request through the gateway, not through the LiteLLM completion SDK in your process. A Gateway callback observes the model request. To capture the graph and its tools together, use [LangGraph instrumentation](./imported/integrations/langgraph.md) and propagate the run's OpenTelemetry context to model calls.

### Claude Agent SDK

With the same gateway environment variables and preview LiteLLM SDK, install `claude-agent-sdk`. Use a saved gateway model that supports the Anthropic Messages endpoint. This standalone example resolves the model and system prompt for each run. It does not apply other saved settings or the output schema:

```python
import asyncio
import os

import litellm
from claude_agent_sdk import ClaudeAgentOptions, query


async def main():
    config = await litellm.aget_agent_config(name="card-status")
    options = ClaudeAgentOptions(
        model=config.model,
        system_prompt=config.prompt("system").render(customer_name="Sam", card_tier="gold"),
        env={
            "ANTHROPIC_BASE_URL": os.environ["LITELLM_PROXY_API_BASE"],
            "ANTHROPIC_AUTH_TOKEN": os.environ["LITELLM_PROXY_API_KEY"],
            "ANTHROPIC_CUSTOM_HEADERS": (
                f"x-litellm-lens-config-id: {config.id}\n"
                f"x-litellm-lens-config-version: {config.version}"
            ),
        },
    )
    async for message in query(prompt="Where is my card?", options=options):
        print(message)


asyncio.run(main())
```

## Check which revision served a request

Sending a gateway request alone does not enable tracing. For Gateway apply or the Claude Agent SDK example, enable the Lens callback on the gateway. After the request, open **Traces** in Lens and inspect the model span for `lens.config.id` and `lens.config.version`. For Gateway apply, the prompt page also shows when the active revision was last seen.

To trace from the process that calls `litellm.completion()`, set `LENS_TRACING_KEY` to the dedicated key from [Lens tracing setup](./first-trace.md). Set `LENS_URL` to the OTLP traces URL without the final `/v1/traces`, keeping any `/lens-ingest` prefix. Set `litellm.callbacks = ["lens"]` before the completion call. The helper already includes `config.metadata`, so you don't need the custom headers. The linkage fields identify the configuration and revision without carrying prompt contents or variable values.

Rendered prompts sent as model messages follow the same logging settings as any other request. For regulated deployments, [enable message redaction](../logging.md#redact-messages-response-content) with `litellm_settings.turn_off_message_logging: true` and run the production gateway without `--detailed_debug`. Detailed debug logs can include full request payloads.
