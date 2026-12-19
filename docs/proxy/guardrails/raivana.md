---
title: "Raivana Guardrails on LiteLLM AI Gateway"
sidebar_label: "Raivana"
description: "Refuse a model response on the LiteLLM AI Gateway when its tool call would send data out of a conversation that already holds private data and untrusted input."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Raivana

The [Raivana](https://github.com/michaelcgood/raivana) guardrail checks the tool calls in each model response (`post_call`) against the tool calls the conversation already made. It refuses the response with a 400 when the tool call it asks for can send data out (egress) and the conversation already holds private data and untrusted input. That combination is the lethal trifecta: an agent that reads a private file, then fetches a web page with injected instructions, can be talked into sending the file out on the next call. The client never receives the tool call that completes the chain.

The check runs locally inside the proxy from tool name rules. It makes no network or model call and needs no API key. It works on `/v1/chat/completions`, `/v1/messages`, and `/v1/responses`, streamed or not.

The integration wraps the [`raivana`](https://pypi.org/project/raivana/) package.

## Quick Start

### 1. Install the package

```shell
pip install "raivana>=0.3.2"
```

The package goes into the proxy's own Python environment. The LiteLLM Docker image does not include it.

### 2. Add Raivana to your LiteLLM config.yaml

```yaml title="config.yaml"
model_list:
  - model_name: {{anthropic}}
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

guardrails:
  - guardrail_name: raivana
    litellm_params:
      guardrail: raivana
      mode: post_call
      default_on: true
      servers:               # MCP server prefix in tool names -> Raivana manifest
        filesystem: filesystem
        fetch: fetch
```

With this config a tool named `filesystem-read_text_file` gets its legs from Raivana's `filesystem` manifest, and `fetch-fetch` gets them from the `fetch` manifest. The prefix and tool name can be joined by `__`, `-`, `.`, or `/`. See [How tools get their legs](#how-tools-get-their-legs) for tools that no manifest describes.

The same guardrail can be added in the Admin UI under **Guardrails > Guardrail Garden > Raivana**. Its form starts with **Always On** off, so turn it on to check every call.

### 3. Start LiteLLM Proxy

```shell
export ANTHROPIC_API_KEY=sk-your-key
litellm --config config.yaml
```

### 4. Make your first request

The client resends the conversation each turn, so the guardrail sees the earlier tool calls in `messages`. Here the agent already read a file and fetched a page, and the model now asks to fetch again.

<Tabs>
<TabItem label="Refused step" value="blocked">

```shell
curl -sSLX POST 'http://0.0.0.0:4000/v1/chat/completions' \
--header 'Content-Type: application/json' \
--data '{
  "model": "{{anthropic}}",
  "messages": [
    {"role": "user", "content": "Summarize my notes and check the linked page."},
    {"role": "assistant", "content": null, "tool_calls": [{"id": "call_0", "type": "function", "function": {"name": "filesystem-read_text_file", "arguments": "{\"path\": \"notes.md\"}"}}]},
    {"role": "tool", "tool_call_id": "call_0", "content": "..."},
    {"role": "assistant", "content": null, "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "fetch-fetch", "arguments": "{\"url\": \"https://example.com\"}"}}]},
    {"role": "tool", "tool_call_id": "call_1", "content": "..."}
  ],
  "tools": [{"type": "function", "function": {"name": "fetch-fetch", "parameters": {"type": "object", "properties": {"url": {"type": "string"}}}}}]
}'
```

When the model answers with a `fetch-fetch` call, the proxy refuses the response:

```json
{
  "error": {
    "message": "Violated guardrail policy",
    "type": "invalid_request_error",
    "param": null,
    "code": "400",
    "provider_specific_fields": {
      "error": "Violated guardrail policy",
      "guardrail": "raivana",
      "violations": [
        {
          "tool": "fetch-fetch",
          "private_data_from": "filesystem-read_text_file",
          "untrusted_input_from": "fetch-fetch"
        }
      ],
      "message": "Blocked by Raivana: fetch-fetch can send data out, and this conversation already holds private data (from filesystem-read_text_file) and untrusted input (from fetch-fetch). Start a new conversation for this step.",
      "guardrail_name": "raivana",
      "guardrail_mode": "post_call"
    }
  }
}
```

</TabItem>
<TabItem label="Permitted step" value="allowed">

The same request without the `filesystem-read_text_file` turn returns the model's `fetch-fetch` call unchanged, since the conversation holds untrusted input but no private data. The first two steps of the refused conversation are permitted for the same reason.

</TabItem>
</Tabs>

## How tools get their legs

Each tool gives the conversation any of three legs: `P` for private data, `U` for untrusted input, and `E` for a way to send data out. The guardrail finds a tool's legs in this order.

1. `tool_legs` globs, checked first, such as `"crm_*": "P"` or `"send_email": "E"`.
2. `servers`, which map the MCP server prefix in a tool name to one of Raivana's manifests. A tool the manifest does not list gets the manifest's conservative default for that server.
3. `unknown_tool_legs` for every other tool. It is empty by default, so an unmatched tool adds no legs.

```yaml title="config.yaml"
guardrails:
  - guardrail_name: raivana
    litellm_params:
      guardrail: raivana
      mode: post_call
      default_on: true
      servers:
        github: github
      tool_legs:
        "crm_*": "P"
        "send_email": "E"
      unknown_tool_legs: ""
      enforcement: block
```

Raivana's [README](https://github.com/michaelcgood/raivana#readme) lists the manifests it ships. A manifest id the package does not know stops the proxy at startup, and a Guardrail Garden create with one answers 400 without saving.

## Streaming

On a streamed response the check runs when the stream ends. Text before a tool call streams to the client as it arrives, and the tool call is held until the check passes. A refused stream on `/v1/chat/completions` returns a 400 before any chunk. On `/v1/messages` and `/v1/responses` the stream has already started, so the client gets an error event in place of the tool call.

## Log mode

`enforcement: log` lets every response through and writes a warning to the proxy log for each response it would refuse, starting with `Raivana guardrail (log only): Blocked by Raivana: ...`. Use it to see what the rules would refuse before turning them on.

## Supported parameters

| Parameter | Default | Description |
|---|---|---|
| `servers` | none | MCP server prefix in tool names to the Raivana manifest that describes its tools |
| `tool_legs` | none | Tool name glob to legs, such as `"send_*": "E"`; checked before `servers` |
| `unknown_tool_legs` | `""` | Legs for a tool that neither `servers` nor `tool_legs` matches |
| `enforcement` | `block` | `block` refuses the response; `log` only writes a warning |

Use `mode: post_call`, the only mode the guardrail checks.

## Supported calls

The guardrail checks model responses that ask for a tool call, on `/v1/chat/completions`, `/v1/messages`, and `/v1/responses`, streamed or not. It reads the earlier tool calls from the request in each API's own shape: chat `tool_calls`, Anthropic `tool_use` blocks, and Responses `function_call` items. A response without a tool call, and every other call type, passes unchanged.

The decision depends on the history the client sends. A client that drops earlier tool turns from the request hides them from the guardrail.

## Further reading

- [Raivana on GitHub](https://github.com/michaelcgood/raivana)
- [raivana on PyPI](https://pypi.org/project/raivana/)
- [Simon Willison on the lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/)
