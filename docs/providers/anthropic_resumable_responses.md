---
title: "Claude Resumable Responses in LiteLLM"
sidebar_label: "Anthropic Resumable Responses"
description: "Let Claude pause a long answer at a server timeout and resume it with a token through LiteLLM on Anthropic, Bedrock, Mantle, Vertex AI, and Azure Foundry."
---

# Claude Resumable Responses

<SinceVersion v="1.118.0" />

Claude can stop a long answer when it reaches a server-side time limit and hand back a token that continues it, so a client never loses an hour of output to a dropped connection. Anthropic ships this as the `resumption-2026-10-08` beta, described in [Anthropic's resumption guide](https://platform.claude.com/docs/en/build-with-claude/resumption). You turn it on with `"resumption": {"type": "enabled"}` and choose the limit with `server_timeout_minutes` (15 to 60, 60 by default). Claude on Google Cloud ends a request at 30 minutes, so set 15 to 29 there. LiteLLM adds the beta header itself whenever either field is set, so clients do not need to send it.

## Where it works

| Route | `/v1/messages` | `/v1/chat/completions` |
|---|---|---|
| Anthropic (`anthropic/...`) | Yes | Yes |
| Bedrock InvokeModel | `bedrock/<model>` | `bedrock/invoke/<model>` |
| Bedrock Mantle (`bedrock_mantle/...`) | Yes | Yes |
| Vertex AI (`vertex_ai/claude-...`) | Yes | Yes |
| Azure Foundry (`azure_ai/claude-...`) | Yes | Yes |
| Bedrock Converse (`bedrock/<model>` on chat) | n/a | Not yet |
| AWS GovCloud | No | No |
| Databricks | No | No |
| Claude Platform on AWS (`bedrock/claude_platform/...`) | Not yet | Not yet |
| Claude on Google Cloud (`anthropic_google_cloud/...`) | Yes | Not yet |

On Bedrock InvokeModel, LiteLLM forwards resumption only for the models the cost map marks with `bedrock_supports_resumption`, since Bedrock rejects the beta on newer models before it serves them. A deployment can override that with `bedrock_supports_resumption` in its `model_info`. Bedrock and Mantle in AWS GovCloud never get the beta, because Anthropic does not serve it there. For GovCloud and unmarked models, LiteLLM drops the fields on `/v1/messages`. On Chat Completions it drops them under `drop_params` unless `allowed_openai_params` lists them, and otherwise the host answers a 400.

A Chat Completions deployment written as `bedrock/<claude model>` runs on Bedrock Converse, where LiteLLM does not send resumption yet. LiteLLM answers it with a 400 that names the `bedrock/invoke/<model>` form to switch to, or drops the fields with a warning when `drop_params` is on. When the client sends the `resumption-2026-10-08` beta itself in the request body's `anthropic_beta` list, LiteLLM passes the fields to Converse as before, but the reply carries no resumption token. Databricks returns its own 400. Anthropic serves the beta on Claude Platform on AWS and Claude on Google Cloud, but LiteLLM's Chat Completions route does not add it there yet, so the host rejects the fields. On Claude on Google Cloud, `/v1/messages` already resumes. `/v1/responses` refuses both fields with a 400 on Claude routes, or drops them under `drop_params`, because the Responses API has no field for the token and resuming through it is not supported yet. When the client sends the beta itself, LiteLLM passes the fields on as before, and the reply's `provider_specific_fields` holds `stop_details` with the token.

## Quick start

```yaml title="config.yaml"
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-5-5
      aws_region_name: us-east-1
```

```python
from anthropic import Anthropic

client = Anthropic(base_url="http://localhost:4000", api_key="sk-your-key")

with client.beta.messages.stream(
    model="claude-sonnet",
    max_tokens=64000,
    messages=[{"role": "user", "content": "Translate this book into French."}],
    resumption={"type": "enabled"},
    server_timeout_minutes=15,
) as stream:
    first = stream.get_final_message()

resumption = first.stop_details.resumption if first.stop_details else None
if resumption is not None and resumption.type == "available":
    token = resumption.token
```

When the server stops the answer, `stop_reason` is `server_timeout` and `stop_details.resumption.token` holds the token. An answer that stops at `max_tokens` or with `pause_turn` can carry a token too, so check `stop_details.resumption` rather than the stop reason. To continue, send the same request again with the paused answer's finished blocks as the last assistant message and the token inside `resumption`. Leave out the cut-off block that came back in `incomplete_content`, since the server replays it.

```python
with client.beta.messages.stream(
    model="claude-sonnet",
    max_tokens=64000,
    messages=[
        {"role": "user", "content": "Translate this book into French."},
        {"role": "assistant", "content": first.content},
    ],
    resumption={"type": "enabled", "token": token},
) as stream:
    second = stream.get_final_message()
```

## Chat Completions

A `server_timeout` stop comes back as `finish_reason: "length"`, because the answer is unfinished. The raw stop reason, `stop_details` with the token, and the cut-off blocks (`incomplete_content`) are in the choice's `provider_specific_fields`. The message's `content`, `thinking_blocks`, and `tool_calls` hold only the finished blocks, which are what the resume sends back as the last assistant message, with `"resumption": {"type": "enabled", "token": ...}` in the request.

When streaming, the cut-off text still arrives as ordinary content, and the resume streams it again with `provider_specific_fields.replayed` set on those chunks. Build the assistant message for the resume from the finished blocks only, and skip the replayed chunks when showing both turns.

Send the assistant message back as LiteLLM returned it. A non-streamed answer cut off in its first text block has `content: null`, and sending `content: ""` instead makes LiteLLM add a placeholder text block to an answer without web searches or other server tools, so the resume no longer matches the paused answer. Chat Completions also returns several finished text blocks, such as an answer with citations, as one string, which goes back as a single block without its citations, so resume those answers through `/v1/messages`, which keeps each block. A paused answer with web searches or other server tools goes back in the order Claude wrote it, thinking included, except a streamed answer that also calls one of your own tools, since the stream doesn't say where that call sat. Resume that one through `/v1/messages` too. Do the same for an answer that paused on a tool search that had not run yet, since Chat Completions drops an unfinished tool search call. LiteLLM puts the text back between the searches at the lengths the answer recorded, so an answer whose text was edited before it goes back has its text in one piece after the searches, which a resume rejects.

Every post-call hook that reads the reply itself, rather than through a guardrail's `apply_guardrail`, gets a non-streamed paused answer as an ordinary cut-off answer. That covers the proxy's post-call hooks and the deployment-level hooks, which also run in the SDK, such as a guardrail set in a model's `litellm_params.guardrails` or passed as `guardrails` to an SDK call. Its cut-off text, thinking, and client tool calls are in `content`, `reasoning_content`, and `tool_calls`, in `output` items on `/v1/responses`, and on `/v1/messages` its cut-off text and tool calls are `text`, `tool_use`, and `server_tool_use` blocks in `content`. On every endpoint a cut-off tool call's partial input is parsed as far as it goes, so its arguments are valid JSON. Cut-off blocks with no ordinary place, such as server tool calls on Chat Completions and `/v1/responses` and cut-off thinking on `/v1/messages`, stay in `incomplete_content`. If no hook changes any of that, the client gets the paused answer and its token back, along with any other fields the hooks added, and on Chat Completions and `/v1/responses` any headers they added. If a hook changes it, or a guardrail changes text the answer had finished, the client gets the changed answer with `stop_details.resumption` set to `unavailable`, so it cannot be resumed. That includes an answer that stopped between blocks, whose `incomplete_content` is empty. A guardrail that changes only the cut-off text keeps the token. On a streamed answer, a hook that changes finished text does not clear the token, and resuming with the changed text fails with `resumption_request_changed`.

With `modify_params` on, LiteLLM normally adds a placeholder result for a tool call that has none. It leaves a resuming request's trailing tool call alone, because Anthropic requires the paused messages unchanged.

## Timeouts

Stream resumable requests. A non-streamed request holds an idle connection until the whole answer is ready, which for a resumable request can take up to `server_timeout_minutes`. LiteLLM's default provider timeout of 600 seconds, the proxy router's timeout, and NAT gateways that drop idle connections all tend to end it first, and the router retries a timed-out call, so a long non-streamed request can be billed more than once without returning a token. Streamed requests keep the connection busy and reach the server timeout on every route above.

## Load balancing

A resumption token works only in the Anthropic workspace, AWS account, or Google Cloud project that issued it. If one model group spreads a model across several of those, send the resume to the same deployment, for example with the router's deployment affinity, or keep one deployment per group for resumable traffic.

## Logging

With `turn_off_message_logging` on, or for a callback that opts out of message logging, LiteLLM replaces resumption tokens in requests and responses with a redaction marker and keeps the rest of `stop_details`, the usage, and the cost. The raw provider reply and a streamed Chat Completions call's raw request, which callbacks also receive, still hold the token, as they hold the prompt and the answer.
