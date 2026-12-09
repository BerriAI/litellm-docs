---
title: Prompt Management
description: Version prompts, models, and runtime settings in Lens and resolve the production version from the LiteLLM SDK.
---

# Prompt Management in Lens

Use Lens to change a prompt, model, or runtime setting without redeploying your application. Prompt Management works without traces or an agent. [Connect your LiteLLM gateway to Lens](./deployment/litellm.md) first. A proxy admin can edit, save, and promote prompts; a proxy admin viewer can inspect them. Team-scoped developer keys can edit and save prompts through the API for their own team. Promotion requires a proxy admin.

## Create a prompt

Sign in to the gateway dashboard as a proxy admin, then open **Lens → Prompt Management → New prompt**. Enter a stable name such as `card-status`. Leave **Linked agent** blank to start from scratch, or select an observed agent to use its trace context. Select the team that owns the runtime gateway key if Lens offers multiple teams.

Choose a gateway model and set any runtime parameters your application uses. Under **Prompts**, edit the `system` template. For example:

```text
Tell {{customer_name}} the current status of their {{card_tier}} card. Use one sentence.
```

Declare `customer_name` as `str` and `card_tier` as an `enum` with `gold` and `standard`. An unused declaration or undeclared variable blocks saving. Other types are `int`, `float`, and `bool`. Optional variables render as empty text when omitted. Use **Output schema** to store a JSON schema for the application to pass to its model or framework.

## Edit with the draft assistant

Select an **Assistant model** and describe what to change, for example: “Set max tokens to 384 and make the system prompt ask for the last status update. Keep both variables.” Tool calls show their before and after values beside the structured editor. If you linked an agent, you can ask the assistant to inspect recent traces and findings, or use **Import detected system prompt** on a new draft. The assistant cannot save or promote changes.

## Save, promote, and roll back

Enter a **Version message** and select **Save as v1** in the header. It creates an immutable version without changing what your applications resolve. Select **staging** and choose **Promote latest**, review the diff against the current target, then confirm. To promote a different version, choose **Promote** on its row in **Version history**. Select **production** and repeat after verification. Choose **Rollback** on an older version to move the environment label back. **Deployment history** records who moved a label, when, which versions changed, and any reason supplied.

## Resolve the version from Python

Set `LITELLM_PROXY_API_BASE` to the gateway URL and `LITELLM_PROXY_API_KEY` to a gateway key in the prompt's team. Lookup defaults to the key's team. Use `team="your-team-id"` to select a team explicitly if the key has access. Production is the default; pass `label="staging"` to test the staged version or `version=2` to pin a revision. Catch `litellm.AgentConfigError` to inspect `status_code` and `reason` when a fetch fails.

The SDK caches successful fetches for five seconds. Use `refresh=True` to resolve a label immediately after a promotion or rollback. HTTP operations time out after ten seconds by default; pass `timeout` in seconds to override this. Use `fallback=True` to opt into serving the last successful fetch on a network error or 5xx response. It remains eligible while cached, even after the five-second freshness window.

```python
import litellm

config = litellm.get_agent_config(name="card-status")
variables = {"customer_name": "Sam", "card_tier": "gold"}
system_prompt = config.prompt("system").render(**variables)
print(config.model, config.version)
```

Use `await litellm.aget_agent_config(name="card-status")` in async code. The SDK checks the declared variable types before returning rendered text. Long-running apps should resolve at a request or run boundary; the SDK briefly caches reads. Existing calls using an agent name as the positional argument still work for agent-keyed configs.

### LiteLLM completion

Set `LENS_TRACING_KEY` to the key from [Lens tracing setup](./first-trace.md). Set `LENS_URL` to the setup's OTLP traces URL without the final `/v1/traces`. Keep any `/lens-ingest` prefix. Enable the Lens callback in the process making the LiteLLM SDK call:

```python
import os

litellm.callbacks = ["lens"]
kwargs = config.completion_kwargs("system", **variables)
kwargs["messages"].append({"role": "user", "content": "Where is my card?"})
kwargs["model"] = f"openai/{kwargs['model']}"
response = litellm.completion(
    **kwargs, api_base=os.environ["LITELLM_PROXY_API_BASE"].rstrip("/") + "/v1",
    api_key=os.environ["LITELLM_PROXY_API_KEY"],
)
```

If the model is routed through the LiteLLM proxy, use the SDK's `openai/` provider prefix on the model name. The helper includes the stored output schema as `response_format` when the named prompt has one. Sending a gateway request alone does not enable tracing. The gateway can also export its own request spans when configured with the Lens callback and tracing credentials.

### LangGraph

Use the resolved model in your gateway-backed model node and place these messages before the user input. Install `langchain-core` for this conversion.

```python
system_messages = config.to_langchain_messages("system", **variables)
result = graph.invoke({"messages": [*system_messages, ("user", "Where is my card?")]})
```

The LiteLLM callback observes model requests, not graph nodes or local tool execution. Without a parent run span, each model request can start its own trace. To capture the graph and its tools together, use [LangGraph instrumentation](./imported/integrations/langgraph.md) and propagate the run's OpenTelemetry context to model calls.

### Claude Agent SDK

Configure the Claude Agent SDK to use your LiteLLM gateway. Use the resolved model and rendered system prompt when constructing options for a run.

```python
import asyncio
import os

from claude_agent_sdk import ClaudeAgentOptions, query

options = ClaudeAgentOptions(
    model=config.model,
    system_prompt=system_prompt,
    env={
        "ANTHROPIC_BASE_URL": os.environ["LITELLM_PROXY_API_BASE"],
        "ANTHROPIC_AUTH_TOKEN": os.environ["LITELLM_PROXY_API_KEY"],
        "ANTHROPIC_CUSTOM_HEADERS": (
            f"x-litellm-lens-config-id: {config.id}\n"
            f"x-litellm-lens-config-version: {config.version}"
        ),
    },
)

async def main():
    async for message in query(prompt="Where is my card?", options=options):
        print(message)

asyncio.run(main())
```

With the gateway’s Lens callback enabled, open **Lens → Traces** after the request and inspect the model span for `lens.config.id` and `lens.config.version`. For calls through the LiteLLM SDK, pass `config.metadata` as call metadata instead of sending the headers. These fields identify the configuration and revision without attaching prompt contents or variable values for linkage.

Rendered prompts sent as model messages follow the same logging settings as any other request. For regulated deployments, [enable message redaction](../logging.md#redact-messages-response-content) with `litellm_settings.turn_off_message_logging: true` and run the production gateway without `--detailed_debug`. Detailed debug logs can include full request payloads.
