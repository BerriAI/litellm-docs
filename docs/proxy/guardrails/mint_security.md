---
title: "Mint Security Guardrails on LiteLLM AI Gateway"
sidebar_label: "Mint Security"
description: "Check prompts, replies, and tool calls against your Mint policies on the LiteLLM AI Gateway, and record or block secrets and personal data."
---

# Mint Security

<SinceVersion v="1.117.0" />

[Mint](https://www.mint.security) checks the text of prompts, replies, and tool calls that go through LiteLLM Proxy against the policies you set in Mint. A policy can record a match or block the call.

## Quick start

### 1. Create a gateway in Mint

In Mint, open **Integrations**, select **LiteLLM**, and enter a name for your gateway. Copy the access key that Mint generates and the **Guardrail API Base** shown next to it.

### 2. Add Mint to your LiteLLM config.yaml

```yaml title="config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: mint
    litellm_params:
      guardrail: mint-security
      mode: [pre_call, post_call]
      default_on: true
      api_base: os.environ/MINT_GUARDRAIL_API_BASE
      api_key: os.environ/MINT_GATEWAY_KEY
```

`pre_call` checks the prompt before the model gets it. `post_call` checks the reply before the caller gets it.

MCP tool calls are checked only if you ask for it. Add `pre_mcp_call` to check the arguments and `post_mcp_call` to check the result:

```yaml
      mode: [pre_call, post_call, pre_mcp_call, post_mcp_call]
```

To add Mint from the Admin UI instead, open the Guardrails page and select the Mint Security card.

### 3. Start LiteLLM Proxy

```shell
export OPENAI_API_KEY=sk-your-key
export MINT_GUARDRAIL_API_BASE=your-guardrail-api-base
export MINT_GATEWAY_KEY=your-mint-gateway-key
litellm --config config.yaml
```

Set both Mint values. If either one is missing, the proxy logs an error and starts without the guardrail, so calls are not checked. To stop the proxy from starting instead, set [`fail_startup_on_invalid_guardrail: true`](/docs/proxy/guardrails/quick_start#refuse-to-start-when-a-guardrail-fails-to-load).

### 4. Make your first request

```shell
curl -sS http://0.0.0.0:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [{"role": "user", "content": "What is the capital of Japan?"}]
  }'
```

The LiteLLM page in Mint shows the gateway as connected after the first call.

When a policy blocks a call, the caller gets a 400 with the reason from Mint:

```json
{
  "error": {
    "message": "Mint blocked this call because it matched a sensitive data policy.",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## Streaming

By default Mint checks a streamed reply once, when the model has finished. LiteLLM holds the reply until then, so nothing that Mint blocks reaches the caller. The caller waits longer for the first token.

| Policy action | Prompt | Reply, not streamed | Streamed reply |
|---|---|---|---|
| Record | Recorded | Recorded | Recorded |
| Block | Blocked | Blocked | Blocked |

A block on a streamed `/v1/responses` reply arrives as an error event in a stream that already returned status 200.

Set `streaming_buffer_until_moderated: false` to send text to the caller as the model writes it. Mint then checks the reply at the end, so a block comes after the caller has seen the text. Tool calls are still held.

## When Mint is unavailable

By default a call fails when Mint cannot check it. Two settings change that:

| Setting | Lets calls through unchecked when |
|---|---|
| `unreachable_fallback: fail_open` | Mint cannot be reached, times out, or answers 502, 503, or 504 |
| `fail_on_error: false` | Any check fails, including a rejected access key or an answer LiteLLM cannot read |

The proxy logs a critical error for every call it lets through this way.

To keep traffic moving during a Mint outage, use `unreachable_fallback: fail_open`. Any other error from Mint still fails the call. Examples are

- 401 or 403, when the access key is wrong or revoked, so a bad key cannot turn checks off unnoticed
- 413, when the text to check is over 10 MB
- 429 and 500

The setup guide in Mint starts with `unreachable_fallback: fail_open` and `fail_on_error: false`, so a failed check cannot stop your traffic while you only record. Remove both once a policy blocks. Otherwise calls go through unchecked when Mint is down or rejects the key.

## Supported parameters

| Parameter | Default | Description |
|---|---|---|
| `api_key` | `MINT_GATEWAY_KEY` env var | Access key that Mint generates for the gateway. The guardrail does not load without it |
| `api_base` | `MINT_GUARDRAIL_API_BASE` env var | Guardrail API Base that Mint shows for the gateway. The guardrail does not load without it |
| `unreachable_fallback` | `fail_closed` | What to do when Mint cannot be reached, `fail_closed` or `fail_open` |
| `fail_on_error` | `true` | Set to `false` to let calls through on any failed check |
| `timeout` | 10 seconds | Time to wait for Mint on each check |
| `default_on` | `false` | Check every request |
| `extra_headers` | None | More client header names whose values Mint receives |

## What Mint checks

On `/v1/chat/completions`, `/v1/responses`, and `/v1/messages`, Mint checks the text of

- the system prompt and messages, including results from function tools
- earlier tool calls, including custom tool calls and the legacy `function_call`
- the reply and the function calls in it

It also checks `/v1/completions` prompts and embeddings inputs sent as text.

Some content is not checked, so a policy cannot block it. Examples are

- attached files, such as PDFs and text documents
- images and audio
- custom tool calls and the legacy `function_call` in `/v1/chat/completions` replies
- embeddings inputs sent as token IDs
- the model's reasoning text on `/v1/chat/completions`, in replies and in earlier messages
- tool descriptions
- pass-through endpoints that do not have guardrails turned on
- keys and teams that an admin has opted out of the guardrail

## What Mint receives

LiteLLM sends Mint the text and tool calls to check, plus the virtual key alias, user, and team when they are set.

It also sends the tool definitions. Images, audio, and attached files stay in LiteLLM.

Mint receives the values of the session and client headers that Claude Code, Codex, and OpenCode send, such as `x-claude-code-session-id`, `x-claude-code-agent-id`, `session-id`, and `originator`. Apart from standard headers such as `user-agent`, other headers arrive as `[present]`, without their value. The proxy removes the caller's `Authorization` header first.

## Related

- [Generic Guardrail API](/docs/adding_provider/generic_guardrail_api)
- [Guardrails quick start](/docs/proxy/guardrails/quick_start)
