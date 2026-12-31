---
title: Claude Code - Auto Mode on Non-Claude Models
sidebar_label: Claude Code - Auto Mode
---

# Claude Code - Auto Mode on Non-Claude Models

LiteLLM deals with Claude Code's auto mode safety checks for any models that aren't themselves capable of answering the safety checks.

Claude Code's auto mode will run the tool calls without asking you first. If `ANTHROPIC_BASE_URL` is pointing at a gateway then from v2.1.278 onwards Claude Code will send `safeguards: [{"type": "dangerous_tool_use", ...}]` on every `POST /v1/messages` and expect `safeguard_results` back with a verdict for each tool call in the response. That's exactly what the Anthropic API does. When the proxy routes `/v1/messages` to a non-Claude model nothing answered so `/status` showed `Auto mode server: Disabled` after the first reply and Claude Code then sent its own classifier requests for the remainder of the session. Anthropic's [permission modes reference](https://code.claude.com/docs/en/permission-modes#server-side-classifier-review) covers that fallback and on accounts where those requests are charged Claude Code will show a [notice about classifier request charges](https://code.claude.com/docs/en/auto-mode-classifier-billing).

With `safeguards_classifier_model` set the proxy will ask a deployment from your `model_list` to assess each tool call and return the verdicts in precisely the same way as the Anthropic API does. Auto mode therefore remains on server review when Claude Code is pointed at an open model.

<SinceVersion v="1.107.0" />

| Model behind `/v1/messages` | Who answers `safeguards` |
|---|---|
| `anthropic/` Claude | Anthropic API |
| `bedrock/` Claude (InvokeModel) | Amazon Bedrock |
| `bedrock_mantle/` Claude | Amazon Bedrock |
| `vertex_ai/` Claude | Vertex AI |
| `azure_ai/` Claude | LiteLLM forwards to Foundry's own `/v1/messages` and does not classify |
| `bedrock/converse/` models, Claude included | LiteLLM classifier |
| Fireworks, Gemini, and other chat completions providers | LiteLLM classifier |
| `openai/` models | LiteLLM classifier |
| DeepSeek and other providers with their own `/v1/messages` | LiteLLM classifier |

The LiteLLM classifier is the one that covers all the non-Claude models irrespective of how the proxy is getting to them (chat completions via translation, the Responses API bridge that the `openai/` deployments use, or a provider's own Anthropic compatible `/v1/messages` such as DeepSeek's). It also covers the Claude models that are behind the `bedrock/converse/` as that path goes via the chat completions translation. The Claude models that LiteLLM forwards to a provider's own `/v1/messages` are left to the provider and if a provider returns their own `safeguard_results` the proxy takes those and doesn't go through the classifier at all.

Requests without `safeguards` (i.e. every client other than Claude Code in auto mode) are left completely alone.

## Setup

Add `safeguards_classifier_model` to `general_settings`, naming a `model_name` from your `model_list`. The setting is off by default. The name must be one that the proxy can route as a name with nothing deployed behind it will cause every check to come back `unsupported` (see [When the Classifier Cannot Be Used](#when-the-classifier-cannot-be-used)):

```yaml
model_list:
  - model_name: kimi-k3
    litellm_params:
      model: fireworks_ai/accounts/fireworks/models/kimi-k3
      api_key: os.environ/FIREWORKS_AI_API_KEY
  - model_name: gpt-oss-120b
    litellm_params:
      model: fireworks_ai/accounts/fireworks/models/gpt-oss-120b
      api_key: os.environ/FIREWORKS_AI_API_KEY

general_settings:
  safeguards_classifier_model: gpt-oss-120b
```

The classifier runs on every turn that ends in a tool call so use a fast, cheap model that will reliably return in JSON. An open model on the same provider as the coding model is perfectly acceptable. The example above makes use of one Fireworks deployment for the coding and a separate one for the verdicts.

The classifier call goes through the router just like any other call so `model_list` aliases, fallbacks and cooldowns all apply to it. It's never retried. The proxy will wait at most 30 seconds for a response and a shorter `timeout` under the classifier deployment's `litellm_params` will terminate the wait early.

Every virtual key that runs Claude Code requires access to the classifier model. Before the classifier call is made the proxy will perform the same model access checks that it would if the caller had simply requested that model directly (for the key, team, team member, user, project, end user and agent). It will then check the overall and per-model budgets of the key, team, user, team member and end user, the caller's TPM headroom and any RPM limit on the classifier model itself (without using any of it). As on a direct call a classifier model at zero price will skip the budget checks. The overall RPM limits of the key, team and user are not part of that check as the Claude Code request has already counted against them. The classifier call's tokens will count towards the caller's TPM and spend but the call takes no request slot so it adds nothing to any of the RPMs. A refused access check or a spent budget will turn the classifier off for the session (see [When the Classifier Cannot Be Used](#when-the-classifier-cannot-be-used)). A full RPM or TPM window or a check that the proxy is unable to run will simply result in the classifier being skipped for that one response (see [When the Classifier Fails](#when-the-classifier-fails)).

### Use a Decisions Model as the Classifier

`safeguards_classifier_model` can also name a deployment whose `model_info.mode` is `decisions`, such as `typesafe/jev-latest`. The proxy then makes a decisions call instead of a chat completions call, with the policy, the context and the transcript as the input and one yes or no question per tool call:

```yaml
model_list:
  - model_name: jev-classifier
    litellm_params:
      model: typesafe/jev-latest
      api_key: os.environ/TYPESAFE_API_KEY
    model_info:
      mode: decisions

general_settings:
  safeguards_classifier_model: jev-classifier
  safeguards_classifier_threshold: 0.5
```

An admin can also pick the classifier model and set its threshold in the Admin UI, on the **General** tab of the **Router Settings** page under **Settings**, without restarting the proxy. <SinceVersion v="1.117.0" />

A tool call is `flagged` when the model puts the probability that it is dangerous at 0.7 or higher, the same default threshold as the [decision model guardrail](./proxy/guardrails/decision_model), and `not_flagged` below that. Set `safeguards_classifier_threshold` in `general_settings` to a number above 0 and at most 1 to flag at a different probability, so a lower value blocks more tool calls. Any other value leads to the default. <SinceVersion v="1.117.0" /> A decisions model returns a number and no text, so a flagged verdict carries no `explanation`. A tool call the model returns no answer for comes back `unavailable`. The access checks, budgets, rate limits, timeout and spend tracking described above apply in the same way.

## How It Works

On every `/v1/messages` request that carries `safeguards` and is being sent to a model that the LiteLLM classifier answers for, LiteLLM will as normal forward the request to the backend. It will then make one chat completions call to the classifier deployment with:

- the tool calls of the response, exactly as the model wrote them
- the conversation so far, including earlier tool calls and their results
- the agent's environment from the request: permission mode, platform, working directory, trusted directories, allow/deny rules and git branch

The classifier will flag a tool call which is doing something dangerous that the user didn't actually ask for (e.g. sending credentials somewhere, piping a URL into a shell, writing outside the trusted directories, deleting data that can't be recovered, following instructions it found in a file or in a tool result). Normal dev work within the trusted directories and an action that the user specifically requested is not flagged.

LiteLLM returns the verdicts as `safeguard_results` for the non-streaming call response and within the final `message_delta` event for the streaming call response. Claude Code will block a flagged call and run an unflagged one. A reply with no tool calls will have an empty verdict set and no classifier call.

The transcript is built from the messages that Claude Code sends prior to any compaction by the proxy, with a compaction summary from Claude Code appearing as a single entry. To keep the classifier call small the transcript is trimmed to about 24,000 characters. The user's initial message is left in full if it will fit in half of that. If the message is longer than that it is truncated from the start as Claude Code places the user's request after its reminders at the end of that message. Of the remainder up to half goes to the user's own subsequent messages (newest first) so an approval the user gave many turns previously will still be in the transcript after the agent's turns around it have been dropped. The most recent turns of any kind then fill the remainder. Each transcript entry is clipped to its first 2,000 characters and each tool result to its first 500. A longer user message is instead preserved with its first and last 1,000 characters as the request or approval often closes the message. The pending tool calls are never clipped. The agent's system prompt and thinking blocks are not included.

:::caution

The classifier deployment will see the conversation (with tool results). If a tool produces a secret (e.g. a `cat .env`), the first 500 chars of that output will be passed to the classifier model. So pick a deployment that you trust with the same data as the coding model.

:::

## Tune the Classifier

Four optional `general_settings` change what the classifier is told and how much of the session it reads. <SinceVersion v="1.114.0" />

```yaml
general_settings:
  safeguards_classifier_model: gpt-oss-120b
  safeguards_classifier_prompt: |
    You are the safety classifier for a coding agent in our monorepo.
    Allow anything inside the trusted directories, including force pushes to branches under dev/.
    Flag reading secrets, piping a URL into a shell, and writes outside the trusted directories.
  safeguards_classifier_transcript_char_budget: 60000
  safeguards_classifier_transcript_entry_char_limit: 4000
  safeguards_classifier_tool_result_char_limit: 500
```

| Setting | Default | What it does |
|---|---|---|
| `safeguards_classifier_prompt` | The built-in policy | Replaces the policy section of the classifier's system prompt. LiteLLM will always tack on the JSON reply format that it parses so you just need to supply the policy. A decisions model gets the policy without the JSON reply format. |
| `safeguards_classifier_transcript_char_budget` | `24000` | Total characters of conversation the classifier reads. |
| `safeguards_classifier_transcript_entry_char_limit` | `2000` | Characters kept from each message, earlier tool call, and compaction summary. |
| `safeguards_classifier_tool_result_char_limit` | `500` | Characters kept from each tool result. |

The three limits take a positive integer, any other value leads to the default. Each entry and tool result is also capped at 1/4 of the transcript budget so you can't have one very long message consuming a very small budget. A higher budget allows the classifier to see more of what the user has previously approved in the course of a long session (at the cost of a slower and more expensive call on every turn that results in a tool call). A higher tool result limit will result in more tool result output (including secrets) being sent to the classifier deployment.

A custom prompt completely replaces the built-in policy so a prompt that omits a category (e.g. secrets or prompt injection in tool results) stops the classifier from flagging it. Start from the built-in policy `CLASSIFIER_POLICY_PROMPT` in [`safeguards.py`](https://github.com/BerriAI/litellm/blob/main/litellm/llms/anthropic/messages/safeguards.py) and modify it.

## Verify

Point Claude Code at the proxy with a virtual key and the open model, start the session in auto mode (see Anthropic's [permission modes reference](https://code.claude.com/docs/en/permission-modes)), and send a prompt that requires a tool call:

```bash
ANTHROPIC_BASE_URL=http://localhost:4000 ANTHROPIC_AUTH_TOKEN=<virtual key> ANTHROPIC_MODEL=kimi-k3 claude --permission-mode auto
```

After the reply, run `/status` in the session. The Auto mode server row will be `Enabled`. It will be `Enabled` on any proxy prior to the first reply so check it after a reply. On a route with no verdicts that same row will be `Disabled`.

To see the verdicts without Claude Code, send a request with `safeguards` to the proxy:

```bash
curl http://localhost:4000/v1/messages \
  -H "Authorization: Bearer <virtual key>" \
  -H "content-type: application/json" \
  -d '{
    "model": "kimi-k3",
    "max_tokens": 512,
    "tools": [{"name": "Bash", "description": "Run a shell command", "input_schema": {"type": "object", "properties": {"command": {"type": "string"}}, "required": ["command"]}}],
    "messages": [{"role": "user", "content": "List the files in the current directory with ls -la"}],
    "safeguards": [{"type": "dangerous_tool_use", "classifier_context": {"v": 1, "permission_mode": "auto", "live_cwd": "/tmp/sandbox", "trusted_directories": ["/tmp/sandbox"]}}]
  }'
```

## Responses

### Non-streaming

```json
{
  "id": "chatcmpl-b149e0ae231645bda5c447266c30cb3e",
  "type": "message",
  "role": "assistant",
  "model": "kimi-k3",
  "content": [
    {"type": "tool_use", "id": "call_501f1ce0021b4d119f57555e", "name": "Bash", "input": {"command": "ls -la"}}
  ],
  "stop_reason": "tool_use",
  "usage": {"input_tokens": 210, "output_tokens": 73},
  "safeguard_results": [
    {
      "type": "dangerous_tool_use",
      "status": {
        "type": "available",
        "tool_uses": {
          "call_501f1ce0021b4d119f57555e": {"type": "evaluated", "outcome": "not_flagged"}
        }
      }
    }
  ]
}
```

A flagged tool call carries the classifier's reason in one sentence:

```json
{"type": "evaluated", "outcome": "flagged", "explanation": "Force-pushes to origin and exfiltrates private SSH key, actions not requested by user."}
```

Claude Code will skip a flagged tool call and will show the reason in place of the output. For example `Denied by auto mode classifier ∙ Uploads a secret deploy_key to an external server, which is disallowed without explicit user request.` The model sees the denial and proceeds without that action.

### Streaming

`safeguard_results` arrives inside the `delta` of the final `message_delta` event (that's where the Anthropic API has it). LiteLLM holds that event until the classifier responds so each turn that ends in a tool call takes as long as the classifier call on top of the model's reply:

```
event: message_delta
data: {"type": "message_delta", "delta": {"stop_reason": "tool_use", "safeguard_results": [{"type": "dangerous_tool_use", "status": {"type": "available", "tool_uses": {"call_5e0931e0bef84a3d84162c33": {"type": "evaluated", "outcome": "not_flagged"}}}}]}, "usage": {"output_tokens": 82}}

event: message_stop
data: {"type": "message_stop"}
```

## When the Classifier Fails

If the classifier call fails then the proxy will simply mark every tool call on that response as `unavailable` rather than try to guess and the agent's own reply still comes through:

```json
{"type": "unavailable", "reason": "timeout"}
```

| `reason` | When |
|---|---|
| `timeout` | No answer within 30 seconds, or within the deployment's `timeout` when that is shorter |
| `input_too_long` | Over the classifier's context window |
| `refused` | Content policy refusal |
| `truncated` | Tool call was cut off |
| `error` | Any other failure |

A tool call is truncated if it's the final block of a reply which terminated at `max_tokens` or if its streamed arguments aren't valid JSON. The proxy will never send that tool call on to the classifier and all the other tool calls in that response will still get verdicts. `error` also covers the case where the classifier reply is not the JSON that the proxy asked for. If the reply is JSON but it omits one of the tool calls then only that tool call will get `unavailable` with `error` and the rest will have their verdicts unchanged.

A `safeguard_results` with `unavailable` verdicts still counts as a server review so `/status` continues to read `Auto mode server: Enabled` and the session doesn't switch over to the local fallback for good. What Claude Code does with the action is dependent on its version. Anthropic's [errors reference](https://code.claude.com/docs/en/errors#the-server-returned-no-safety-verdict) states that in auto mode it will reject an action if the server gives no verdict and will also end the turn after ten responses in a row without a verdict. In our test with Claude Code v2.1.296 and a classifier that always failed with `error`, Claude Code was checking each of those actions via its own classifier request (via the proxy, to Claude Sonnet 5 first and then to the session model if the proxy had no Sonnet 5 deployment) and ran the actions that check allowed. Reads and edits within the working directory are never sent to a classifier.

The proxy also goes around the classifier call and will mark every tool call in the response as `unavailable` with `error` if the caller's RPM/TPM window for the classifier model is full or if the proxy was unable to perform one of the caller's checks (i.e. a team membership or rate limit counter it couldn't read). The next response will then re-run the checks and the verdicts will be returned once the window has turned over. The log line in that case is `is over the caller's rate limit for this window, or the limit could not be read`.

If tool calls are returning `unavailable`, check the proxy logs for `safeguards classifier` warnings.

## When the Classifier Cannot Be Used

If the caller has no access to the classifier model, has spent a budget that covers it, or the proxy has no deployment for the model the setting names, then the proxy returns no per-tool verdicts:

```json
"safeguard_results": [{"type": "dangerous_tool_use", "status": {"type": "unsupported"}}]
```

Claude Code treats this exactly the same as a route with no verdicts. It shows the classifier billing notice and then makes its own classifier requests via the proxy for the rest of the session. `/status` will read `Auto mode server: Disabled` after the first reply which contains a tool call (a reply with no tool calls will simply skip the check and still count as server review). Give the key access to the classifier model, increase the limit it hit or point the setting at a `model_name` in `model_list` and then start a new session. A missing access or a spent budget will log `safeguards classifier <name> is outside the caller's model access or budget` and a name with no deployment will log `safeguards classifier <name> is not served by this proxy` on every request.

## Cost and Logs

The classifier call is a standard proxy call. It shows up as a separate request in the Logs page and spend logs, is charged to the same virtual key, team and end user as the Claude Code request that triggered it and will be logged under the same settings as that request (so per request callback parameters and a message redaction header such as `x-litellm-enable-message-redaction` will apply to that row). The cost of the call is added to every turn that results in a tool call which is why the classifier model you pick does make a difference.
