---
title: "Dash Security Guardrails on LiteLLM AI Gateway"
sidebar_label: "Dash Security"
description: "Block unsafe prompts and redact risky responses and tool calls with Dash Security on the LiteLLM AI Gateway, via the Generic Guardrail API."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Dash Security

<SinceVersion v="1.91.0" />

[Dash Security](https://www.dash.security/) integrates with [LiteLLM Proxy](https://docs.litellm.ai) via the [Generic Guardrail API](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api), providing AI gateway visibility and policy enforcement for LiteLLM traffic.

Dash centralizes LiteLLM proxy traffic for detection, session grouping, and audit, and applies the detection and response policies your organization configured in Dash. Before the model is called, it can block unsafe prompts and inspect the tool definitions in scope. After the model responds, it can redact or block the output and any tool calls the model generated. Traffic is grouped into sessions by a stable caller identity, such as a virtual key, an end user, or an email.

:::info Integration type
Dash Security integrates through LiteLLM's built-in `guardrail: generic_guardrail_api`.
:::

## Prerequisites

You need access to the [Dash dashboard](https://www.dash.security/) and a running LiteLLM proxy whose config you can edit and restart. In Dash, you create a LiteLLM integration under **Integrations → AI Gateway**; its setup wizard generates your `api_base`, an API token, and a `config.yaml` snippet to paste.

## Quick Start

### 1. Create the LiteLLM integration in Dash

In Dash, open **Integrations → AI Gateway → LiteLLM** and create an integration. Copy the generated guardrail block. Its `api_base` is the Dash guardrail endpoint URL for this integration, and its `api_key` is the integration token LiteLLM sends as `x-api-key`.

Store the token securely. Dash shows it once at creation time.

### 2. Configure LiteLLM

Paste the guardrail block under the top-level `guardrails:` list in your LiteLLM `config.yaml`, then restart the proxy.

```yaml
model_list:
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: dash-security
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call]
      api_base: os.environ/DASH_API_BASE
      api_key: os.environ/DASH_LITELLM_TOKEN
      default_on: true
      unreachable_fallback: fail_open
      fail_on_error: false
```

:::warning Important
Keep `guardrail: generic_guardrail_api` as is, since it names the LiteLLM built-in guardrail type; you can change `guardrail_name`. **`api_base` is unique per integration.** Copy it from the Dash LiteLLM integration wizard, or set `DASH_API_BASE` to that value. LiteLLM appends `/beta/litellm_basic_guardrail_api` automatically, so `api_base` does not need to include it.
:::

Set environment variables:

```bash
export DASH_API_BASE="https://<your-dash-guardrail-endpoint>"  # copy from the Dash wizard
export DASH_LITELLM_TOKEN="your-dash-litellm-integration-token"
```

### 3. Start LiteLLM Proxy

```bash
litellm --config config.yaml --port 4000
```

### 4. Test the integration

<Tabs>
<TabItem value="allowed" label="Allowed request">

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-master-key" \
  -d '{
    "model": "gpt-4o",
    "user": "user-123",
    "messages": [{"role": "user", "content": "Hello, how are you?"}]
  }'
```

The call reaches the model and returns a normal chat completion.

</TabItem>
<TabItem value="blocked" label="Blocked request">

When a request violates one of your Dash policies, the guardrail returns `BLOCKED` and LiteLLM rejects the call with HTTP 400:

```json
{
  "error": {
    "message": "Action blocked by security policy",
    "type": "None",
    "param": "None",
    "code": "400"
  }
}
```

`message` is the reason Dash returned. Prompt and model blocks use the message configured on the matching Dash policy, so it is whatever your team wrote. MCP tool blocks name the server and tool, for example `MCP blocked: github/delete_repo`.

</TabItem>
</Tabs>

On the response path Dash redacts instead of erroring: the call still returns `200`, with the offending output replaced.

## Guardrail Modes

Dash Security supports the Generic Guardrail API modes for LLM calls:

| Mode | When it runs | What Dash evaluates | Typical use |
|------|--------------|---------------------|-------------|
| **`pre_call`** | Before the LLM call | User/system input, structured messages, tool definitions, and prior assistant tool calls in conversation history on supported chat endpoints | Block unsafe prompts and disallowed tool calls already in the conversation |
| **`during_call`** | In parallel with the LLM call | Same inputs as `pre_call` | Lower added latency when you still want pre-flight inspection |
| **`post_call`** | After the LLM response | Model output text and newly generated tool calls on supported chat endpoints | Redact or block unsafe completions and tool invocations before the client executes them |

:::tip Recommended
Use `mode: [pre_call, post_call]` for complete input and output coverage of LLM calls. Each LLM call is evaluated twice (before and after the model).
:::

### Low latency with `during_call`

`during_call` runs the Dash check in parallel with the LLM call instead of before it, which lowers added latency while still inspecting the input. It does not see the model response, so it cannot redact output or block generated tool calls.

```yaml
guardrails:
  - guardrail_name: dash-security-parallel
    litellm_params:
      guardrail: generic_guardrail_api
      mode: during_call
      api_base: os.environ/DASH_API_BASE
      api_key: os.environ/DASH_LITELLM_TOKEN
      default_on: true
      unreachable_fallback: fail_open
      fail_on_error: false
```

### Tool and MCP coverage

On supported LLM endpoints (`/v1/chat/completions`, `/v1/messages`, `/v1/responses`), the Generic Guardrail API forwards tool information so Dash can enforce tool and MCP policies. With `pre_call`, Dash receives the tool definitions available to the model, so it can evaluate which tools and MCP servers are in scope before the call runs. With `post_call`, Dash receives the tool calls the model just generated, so it can block a disallowed call before your client executes it.

Because blocking a generated tool call requires the response payload, tool and MCP enforcement on LLM endpoints needs `post_call`. Use `mode: [pre_call, post_call]`; `during_call` alone does not deliver the response.

The recommended `[pre_call, post_call]` config does not cover traffic on the LiteLLM MCP gateway (`/mcp`), because those modes run only on LLM calls. To also send `/mcp` tool calls and their results to Dash, add the MCP modes to the same guardrail, as described in [MCP guardrails](https://docs.litellm.ai/docs/mcp_guardrail):

```yaml
guardrails:
  - guardrail_name: dash-security
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call, pre_mcp_call, post_mcp_call]
      api_base: os.environ/DASH_API_BASE
      api_key: os.environ/DASH_LITELLM_TOKEN
      default_on: true
      unreachable_fallback: fail_open
      fail_on_error: false
```

## Failure controls

Two LiteLLM settings control behavior when the Dash guardrail endpoint is unreachable or returns an error. They compose with the Generic Guardrail API defaults documented in the Generic Guardrail API's [error handling section](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api#error-handling-unreachable_fallback-and-fail_on_error).

| Setting | Fail-open (Dash default) | Fail-closed |
|---------|--------------------------|-------------|
| `unreachable_fallback` | `fail_open`: proceed if the Dash endpoint is unreachable (network error, timeout, or upstream 502/503/504) | `fail_closed`: block when the Dash endpoint cannot be reached |
| `fail_on_error` | `false`: proceed on any guardrail error (malformed body, non-2xx, serialization errors, etc.) | `true`: block on any guardrail error |

**Fail-open (recommended for availability):** Dash's generated configuration defaults to `unreachable_fallback: fail_open` and `fail_on_error: false` so temporary unavailability of the Dash guardrail endpoint does not interrupt LiteLLM Proxy traffic. LiteLLM still logs these errors at critical level when fail-open applies.

**Fail-closed (recommended for strict security):** Enable **Fail closed** when creating the LiteLLM integration in Dash, or set `unreachable_fallback: fail_closed` and `fail_on_error: true` manually. Use this when Dash is a hard security boundary and you prefer blocking traffic over bypassing the guardrail.

:::danger
With `fail_on_error: false`, any guardrail failure is bypassed for that request. A valid `BLOCKED` response from Dash still blocks. Choose fail-closed only if you would rather reject LiteLLM traffic than let a request through unevaluated.
:::

<Tabs>
<TabItem value="fail-open" label="Fail-open (default)">

```yaml
guardrails:
  - guardrail_name: dash-security
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call]
      api_base: os.environ/DASH_API_BASE
      api_key: os.environ/DASH_LITELLM_TOKEN
      default_on: true
      unreachable_fallback: fail_open
      fail_on_error: false
```

</TabItem>
<TabItem value="fail-closed" label="Fail-closed">

```yaml
guardrails:
  - guardrail_name: dash-security
    litellm_params:
      guardrail: generic_guardrail_api
      mode: [pre_call, post_call]
      api_base: os.environ/DASH_API_BASE
      api_key: os.environ/DASH_LITELLM_TOKEN
      default_on: true
      unreachable_fallback: fail_closed
      fail_on_error: true
```

</TabItem>
</Tabs>

## Identity and session tracking

Dash groups requests from the same caller identity within a rolling 30-minute window into one session. Identity therefore determines how accurate sessions, user attribution, and dashboards are, so provide a stable one on every request.

Pass an end-user identifier in the `user` field on `/v1/chat/completions` and other supported endpoints. Without it, LiteLLM may send a placeholder user id, which limits user-level visibility in Dash. To forward identity even when clients omit `user`, set `user_id`, email, team, or org metadata on the virtual key that clients use as their bearer token.

Example:

```bash
curl -X POST "http://localhost:4000/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-virtual-key" \
  -d '{
    "model": "gpt-4o",
    "user": "alice@example.com",
    "messages": [{"role": "user", "content": "Summarize our Q3 roadmap"}]
  }'
```

## Configuration reference

| Parameter | Description |
|-----------|-------------|
| `guardrail` | Must be `generic_guardrail_api` |
| `api_base` | Dash guardrail endpoint URL from the integration wizard (for example via `DASH_API_BASE`). LiteLLM appends `/beta/litellm_basic_guardrail_api`. |
| `api_key` | Integration token from Dash (sent as `x-api-key`) |
| `mode` | `pre_call`, `post_call`, `during_call`, or an array such as `[pre_call, post_call]`. Add `pre_mcp_call` and `post_mcp_call` to cover the MCP gateway (`/mcp`) |
| `default_on` | When `true`, apply to all requests unless overridden per call |
| `unreachable_fallback` | `fail_open` or `fail_closed` when the Dash endpoint is unreachable |
| `fail_on_error` | `true` (fail closed on any error) or `false` (fail open on errors) |

## Support and resources

- [Dash Security](https://www.dash.security/)
- LiteLLM integration setup: create a LiteLLM integration under **Integrations → AI Gateway** in the Dash dashboard
- [LiteLLM Generic Guardrail API](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api)
- [LiteLLM Proxy documentation](https://docs.litellm.ai/docs/proxy/quick_start)
