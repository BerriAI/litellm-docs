---
title: "Anthropic Inference Hooks on LiteLLM"
sidebar_label: "Anthropic Inference Hooks"
description: "Use LiteLLM guardrails to allow or deny Claude Enterprise prompts and tool calls through Anthropic Inference hooks."
---
# Anthropic Inference Hooks

<SinceVersion v="1.117.0" />

Apply the guardrails on your LiteLLM proxy to Claude Enterprise prompts and tool calls, so the same rules decide what your team sends to Claude in claude.ai, Claude Code and Cowork.

## How it works

[Inference hooks](https://platform.claude.com/docs/en/manage-claude/inference-hooks) is a Claude Enterprise feature. Before a prompt reaches the model, Anthropic sends the conversation to a server you choose and waits for an allow or deny verdict. LiteLLM can be that server.

1. A Claude Enterprise user sends a prompt.
2. Anthropic sends a signed `POST /guardrails/anthropic_inference_hooks` request with the conversation to the LiteLLM proxy.
3. The proxy runs your guardrails and answers `200 {"action": "allow"}` or `200 {"action": "deny", ...}`.
4. On allow, the prompt goes to Claude. On deny, the user sees the deny reason.

These requests do not carry a LiteLLM key. Anthropic signs each one with the signing secret of your organization, and the proxy rejects any request whose signature does not match.

## Setup

### 1. Add the setting

Add `anthropic_inference_hooks` under `general_settings` in `config.yaml`. The route exists only while this setting is present.

```yaml
guardrails:
  - guardrail_name: pii-guard
    litellm_params:
      guardrail: presidio
      mode: pre_call
      default_on: true
  - guardrail_name: secrets-guard
    litellm_params:
      guardrail: litellm_content_filter
      mode: pre_call

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  anthropic_inference_hooks:
    signing_secret: os.environ/ANTHROPIC_HOOK_SECRET
    guardrails: [secrets-guard]
```

`signing_secret` is the `whsec_` value Anthropic shows when you connect an endpoint. Every `default_on` guardrail runs on each request, and `guardrails` names more guardrails to run with them.

The proxy reads this setting when it starts. Restart the proxy after you change it. A config reload keeps the value the proxy started with.

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `signing_secret` | string | required | The `whsec_` signing secret from Anthropic. Use `os.environ/NAME` to read it from the environment. |
| `previous_signing_secret` | string | `null` | The secret that `signing_secret` replaced. The proxy accepts both, so requests signed before a rotation still pass. |
| `guardrails` | list of strings | `[]` | Names of guardrails to run in addition to the `default_on` ones. A listed guardrail runs whatever its `mode` is. |
| `block_on_redaction` | boolean | `true` | Deny a request when a guardrail would redact part of it. See [Redaction](#redaction). |
| `max_request_size_mb` | number | `16` | The largest request body the route reads. A larger body gets a `413`. |

### 2. Connect the endpoint in Claude

An Owner or Primary owner of the Claude Enterprise organization opens **Data and privacy / Inference hooks** in claude.ai, clicks **Configure**, and enters the proxy URL followed by `/guardrails/anthropic_inference_hooks` as the **Endpoint URL**, for example `https://litellm.example.com/guardrails/anthropic_inference_hooks`. Claude then shows the signing secret once. Store it where the proxy reads `signing_secret` from, restart the proxy, and click **Test connection**. Anthropic's [configuration guide](https://platform.claude.com/docs/en/manage-claude/inference-hooks-configuration) has every step.

Anthropic must be able to reach the URL over public HTTPS on port 443, on an IPv4 host, with no redirect. It does not support tunnel services such as ngrok. Requests come from `160.79.104.0/21` and `153.61.216.0/21`.

### 3. Start in shadow mode

Under **Failure handling** in Claude, set **Mode** to **Shadow mode** and turn on **Enforce verdicts**. In shadow mode Anthropic sends every request to the proxy and the proxy answers as usual, but a deny or a failure does not stop the prompt. Look at the verdicts in the [logs](#logging) for a few days and tune your guardrails.

### 4. Enforce with "Block the request"

When the verdicts look right, change **Mode** to **Block the request**. Anthropic treats any answer other than a `200` with a verdict as a failure, and **Mode** decides what happens then. With **Allow the request**, which is Anthropic's default, a prompt reaches Claude without a check each time the proxy is down or a guardrail cannot run.

Repeated failures trip a circuit breaker on Anthropic's side, which applies **Mode** to every request until the proxy answers again. With **Block the request**, a guardrail outage therefore blocks every prompt of the organization until the guardrail is back. This is the safe result, but plan for it: keep the guardrails on this route reliable and fast. With **Allow the request**, the same outage lets every prompt through, also a prompt that a healthy guardrail would deny.

## Which guardrails run

A `default_on` guardrail runs when its `mode` includes `pre_call` or `during_call`. A `default_on` guardrail that only runs `post_call` or `logging_only` does not run, because there is no model response to check. This also holds for tool call requests, which the proxy checks as requests. A guardrail listed in `guardrails` runs whatever its `mode` is, so list a `post_call` guardrail there to run it on prompts and tool calls. The proxy always gives a guardrail the request as its input. A guardrail that acts only on model responses, such as Tool Policy, therefore passes every request here, also when it is listed.

These requests have no LiteLLM key, team or tags. A guardrail set only on a key or team does not run by default. If you explicitly list a team guardrail in `anthropic_inference_hooks.guardrails`, it checks requests from the whole Claude organization. A guardrail that a [guardrail policy](./guardrail_policies) attaches does not run either, also when the policy applies to every request. List such a guardrail in `guardrails` to run it here. A `default_on` guardrail with a [tag-based mode](./quick_start#-tag-based-guardrail-modes) runs only when its `default` mode includes `pre_call` or `during_call`. Prompt compression guardrails do not run.

Every guardrail checks the original request. A guardrail that masks text cannot hide it from another guardrail.

### Guardrails that cannot run

Three guardrail problems can exist when the proxy starts. A name in `guardrails` is not loaded. A guardrail that would run here cannot check content outside a model call, which is the case for a guardrail class with no `apply_guardrail` method. Or a `default_on` guardrail raises an error when the proxy asks whether it runs on a prompt, for example a tag-based mode without an enterprise license. What the proxy does then follows [`fail_startup_on_invalid_guardrail`](./quick_start#refuse-to-start-when-a-guardrail-fails-to-load).

| `fail_startup_on_invalid_guardrail` | What the proxy does |
| --- | --- |
| `true` | It refuses to start and names the guardrail. |
| `false` (default) | It logs an error, starts, and answers `503` on this route until the guardrail can run. |

The route never skips such a guardrail, so no prompt passes with that check missing. A request that another guardrail blocks still gets a deny.

Guardrails stored in the database load after this startup check, and only when `store_model_in_db: true` is set under `general_settings`. With `fail_startup_on_invalid_guardrail: true`, list only guardrails from the `guardrails` list of the config file.

The proxy always refuses to start when the setting itself is invalid, for example an unknown field or a signing secret that is too short.

A `default_on` guardrail that fails to load is skipped by default, on this route and on gateway traffic. Set [`fail_startup_on_invalid_guardrail: true`](./quick_start#refuse-to-start-when-a-guardrail-fails-to-load) under `general_settings` so that the proxy does not start with a guardrail missing.

If the setting is on and no guardrail would run, the proxy logs a warning at startup and allows every request.

## Verdicts

| What happened | Answer to Anthropic |
| --- | --- |
| Every guardrail passes | `200 {"action": "allow"}` |
| A guardrail blocks | `200 {"action": "deny", "deny_reason": "...", "reference_id": "..."}` |
| A guardrail would redact, `block_on_redaction: true` | `200` deny |
| A guardrail would redact, `block_on_redaction: false` | `200` allow |
| A guardrail fails or its service is down | `503` |
| The signature is missing or wrong, or the timestamp is more than 5 minutes off | `401` |
| The body is larger than `max_request_size_mb` | `413` |
| The body is not an Inference hooks request | `400` |

The user sees `deny_reason` in Claude. It names the guardrail, for example `Blocked by your organization's content policy (guardrail 'secrets-guard').`, and never repeats the text that the guardrail matched. `reference_id` is the request ID of the verdict in the LiteLLM logs.

A guardrail that raises an error which is not a block gets a `503`, and so does a guardrail that reports that its service did not respond. This also holds for a guardrail you set to let gateway traffic through when its service is down, with `unreachable_fallback: fail_open`, `fail_on_error: false` or `block_on_error: false`. The guardrail keeps that setting for gateway traffic. Anthropic then applies your failure handling **Mode**.

:::warning

The proxy can only answer `503` for a failure that the guardrail reports. Some guardrails treat an error from their own service as no findings and return normally. Examples are Presidio without `pii_entities_config`, which reads an analyzer error as no PII, Onyx and Rubrik, which catch every error from their service, and LLM-as-a-judge, which allows a request when the judge call fails or returns no score. Such a request is allowed here, as it is on gateway traffic. Before you enforce verdicts, stop the service of each guardrail on this route and check that the proxy answers `503`.

:::

### Blocks from a custom guardrail

The proxy reads an error from a guardrail as a block only when the guardrail says that it judged the content. Every other error is a failure and gets a `503`. In a [custom guardrail](./custom_guardrail), raise one of these to deny a request:

```python
from fastapi import HTTPException
from litellm.exceptions import GuardrailRaisedException

raise GuardrailRaisedException(guardrail_name=self.guardrail_name, message="Policy violation", blocked_content=True)
# or
raise HTTPException(status_code=400, detail="Policy violation")
```

A custom guardrail that raises a plain `Exception` or `ValueError` to block gets a `503` on this route. Anthropic counts each `503` as a failure, and repeated failures trip its circuit breaker.

### Redaction

Anthropic's protocol has no way to return a changed prompt, so a guardrail cannot mask text here as it does on `/chat/completions`. With `block_on_redaction: true`, the default, a request that a guardrail would redact is denied, and the deny reason names the guardrail and the kind of data it found, such as `EMAIL_ADDRESS`. With `block_on_redaction: false`, the request is allowed with its original text, and the log records which guardrail wanted to redact it.

Anthropic sends the whole conversation with each request, including tool results and Claude's earlier replies. With `block_on_redaction: true`, one value that a guardrail would redact therefore denies every later prompt of that conversation. The user cannot remove a value from a tool result, so they have to start a new conversation.

## What is checked

The proxy checks prompt requests and, when **Validate tool calls** is on in Claude, tool call requests. In a prompt request it checks the text of every message, tool call arguments, tool results, and the file name and extracted text of attachments. In a tool call request it checks the arguments of each tool call.

Each guardrail gets the request the way it gets a `/v1/messages` request on the gateway, so a guardrail that reads only part of a `/v1/messages` request reads the same part here. A guardrail that checks only the last user message, such as Bedrock Guardrails with `experimental_use_latest_role_message_only`, does not check a tool call request, because that request has no user message. Zscaler AI Guard reads the last user message in the same way. Such a guardrail passes every tool call request, so pair it with a guardrail that reads tool calls.

A guardrail gets the messages and the tool calls of a request. It does not get the user, the calling application or Anthropic's `tool_info` for a tool call, so a rule on a user or on an MCP server address cannot work here.

File requests are allowed without a scan. Anthropic sends them when **Check files** is on, and a failed file request counts toward the same circuit breaker as prompt requests, so leave **Check files** off. The proxy also allows a request type it does not know, as Anthropic's protocol asks.

## Logging

Open **Logs** in the Admin UI to see the spend log row for each verdict. If the proxy cannot start logging, it still returns the verdict without a log row or reference ID. The row holds the verdict, the guardrails that checked the request, the guardrails that blocked, redacted or failed, the request type, the user's ID and email address from Anthropic, the calling application, and Anthropic's `webhook-id`. The hook leaves prompt text out of this row even when `store_prompts_in_spend_logs` is on.

Keep debug logging off when you process private conversations. The message translator can print prompt text to the proxy’s debug log.

## Request size and latency

Anthropic sends the whole conversation with each request. Bodies are normally under about 10 MB and the protocol allows up to 64 MiB. Anthropic waits 5 seconds for a verdict by default, and a slow answer is a failure. The proxy waits for every guardrail before it answers, also when one has already blocked, so the slowest guardrail sets the time of every verdict. Keep slow guardrails, such as a judge model, off this route or raise the verdict timeout in Claude. A large body also takes CPU time on the worker that reads it, so raise `max_request_size_mb` only when your conversations need it. If `general_settings.max_request_size_mb` is set to a lower value, that lower value applies.

## Rotate the signing secret

When you click **Rotate secret** in Claude, Anthropic signs with the new secret at once. Move the old value to `previous_signing_secret`, put the new value in `signing_secret`, and restart the proxy. Until the proxy restarts, it answers `401` to requests signed with the new secret, and Anthropic counts each one as a failure. Rotate at a quiet time and restart the proxy immediately. Remove `previous_signing_secret` after the restart.
