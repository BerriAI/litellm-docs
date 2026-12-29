---
title: "Opami Protect Guardrail on LiteLLM AI Gateway"
sidebar_label: "Opami Protect"
description: "Hide names, emails and other private details behind labels before the LLM call and put them back in the reply with the Opami Protect guardrail on LiteLLM."
---

# Opami Protect

<SinceVersion v="1.117.0" />

[Opami Protect](https://opami.ai) replaces private details in each request with labels such as `[PERSON_1]` before it reaches the model, then puts the real values back in the reply. **The text of each request is sent to the Opami Protect API for detection, and so is the label table, which holds the real values, on every call after the first one of a request.** Opami keeps no text of a request and nothing of the table, only facts about the request such as its time, size and status. Your proxy holds the table in memory and deletes it after the reply.

[Get an API key at opami.ai](https://opami.ai).

## Quick start

Set your API key.

```shell
export OPAMI_API_KEY="opk_..."
```

Add the guardrail to your `config.yaml`, or pick Opami Protect in the Guardrail Garden of the Admin UI. Both modes are needed: `pre_call` hides and `post_call` restores. With `pre_call` alone the caller gets the labels back.

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "opami-protect"
    litellm_params:
      guardrail: opami_protect
      mode: [pre_call, post_call]
      api_key: os.environ/OPAMI_API_KEY
      default_on: true

general_settings:
  fail_startup_on_invalid_guardrail: true
```

A setting that this guardrail cannot run with, in `config.yaml`, stops the proxy from starting: a missing API key, an `api_base` without https, a value of the wrong type, or a `mode` without `pre_call`. In a [mode by tag](./quick_start.md#-tag-based-guardrail-modes), a tag whose mode lacks `pre_call`, an empty one included, stops the start too, because a caller could switch hiding off by choosing that tag. A mode by tag without a `default` starts with a warning, and the requests it gives no mode are not protected. Keep `fail_startup_on_invalid_guardrail` too. Without it, LiteLLM skips a guardrail whose `guardrail:` name is mistyped, and requests reach the model as typed. As with every guardrail, one saved through the Admin UI that cannot start is skipped with a log line. No error from this guardrail repeats a setting's value, but LiteLLM's own check prints an `api_key` that is given as a list.

Start the proxy.

```shell
litellm --config config.yaml
```

Send a request.

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "Draft a short reply to Ana Silva (ana.silva@example.com) about the delivery date."}
    ]
  }'
```

The model receives this text.

```text
Draft a short reply to [PERSON_1] ([EMAIL_1]) about the delivery date.
```

The model writes its answer with the labels, and you get it with `Ana Silva` and `ana.silva@example.com` in their place. Add `"stream": true` and the same happens piece by piece: the proxy holds back only a label that is not complete yet, so a piece never shows half a label.

If the request cannot be checked, LiteLLM refuses it and the model gets nothing. The error names the reason and never holds your text.

```text
Opami Protect: the API answered with status 401, so the request was not sent to the model.
```

## What is hidden and restored

The guardrail treats the text values of a request that go on to the model provider as text to check: messages, system and developer prompts, input items, prompts, tool definitions, tool arguments and tool results, `stop`, metadata, `user`, `safety_identifier`, `extra_body` and fields it does not know. The model provider gets labels in place of what the detector finds. A text with `\u` escapes is checked with those characters written out. The model gets it as typed when nothing is hidden in it, and written out, with labels, when something is. A JSON text that contains `\u` is the exception: it is always rewritten, which keeps only the last value of a repeated key and can round long decimals.

These stay as they are and are not checked:

- Roles, types, IDs, model names and function names.
- Numbers, `true`, `false` and `null` in the JSON objects of a request. A card or phone number that is sent as a number, for example in `tool_use.input`, reaches the model as typed. A number inside a text, a JSON text included, is checked.
- Images, audio and PDF files sent as base64 in their usual places, and binary content the model returned.
- The names of JSON fields, for example the property names of a tool schema or the keys of a tool argument.
- The provider credential fields that LiteLLM knows, LiteLLM's own settings, request headers, and the addresses and credentials of tool servers (`server_url`, `headers`, `authorization`, `authorization_token`). A key that you put anywhere else, for example in `metadata`, is text like any other and goes to the Opami Protect API.
- Signed thinking blocks in assistant messages. The provider wrote and signed them, so they go back unchanged, and LiteLLM logs them as they are. The guardrail cannot verify a signature: a block that a client makes up, or replays from a provider that did not write it, passes unchecked.

It restores the answer text and tool call arguments on `/v1/chat/completions`, `/v1/messages`, `/v1/responses` and `/v1/completions`, streamed or not. A label gets the spelling from your user messages. Without one it gets the spelling from the replies and tool results you can see. A detail that only the system prompt or a tool definition holds is also put back by default, so it can appear in an answer, as it can without Opami Protect. Set `restore_system_values: false` to leave its label instead. Values that only `user`, `safety_identifier` or metadata hold never come back. A label that the user typed stays as typed. Reasoning and thinking blocks keep their labels.

Restoring happens in the proxy. When you call LiteLLM as a Python SDK with this guardrail set on a model, the reply keeps its labels.

## Routes that are not protected

LiteLLM never calls guardrails on these routes, so their text reaches the model provider as typed.

- `/v1/messages/count_tokens`, which Claude Code and other Anthropic clients call often, and `/claude_code_gateway/v1/messages/count_tokens`.
- `/utils/token_counter`, when called with `call_endpoint=true`.
- `/v1/responses/input_tokens`, `/responses/input_tokens` and `/openai/v1/responses/input_tokens`.
- The Gemini token count routes `/v1beta/models/{model}:countTokens`, `/v1/models/{model}:countTokens` and `/models/{model}:countTokens`.

To close them on LiteLLM Enterprise, set [`general_settings.allowed_routes`](../public_routes.md#limit-available-routes). It is an exact list, so name every route that must stay reachable, management routes included.

```yaml
general_settings:
  allowed_routes: ["/v1/chat/completions", "/v1/messages", "/v1/responses", "/v1/completions"]
```

Without Enterprise, block these paths in the reverse proxy in front of LiteLLM. The `allowed_routes` of a [virtual key](../virtual_keys.md) is not enough: a key that may call `/v1/messages` or `/v1/responses` may also call every route under it, `count_tokens` and `input_tokens` included.

## What is refused

Where a request cannot be checked safely, the guardrail refuses it with an error that names the reason, and the model gets nothing.

- Any other route on which LiteLLM calls guardrails, for example embeddings, rerank, images, audio, moderations, files, batches, vector stores, evals, the Gemini `generateContent` route, pass-through routes and Responses compaction.
- The WebSocket form of `/v1/responses`. Use HTTP.
- `previous_response_id` and `conversation`, because the earlier turns are not in the request. Send the whole history, or use [the plugin](#the-plugin).
- `fallbacks`, `context_window_fallbacks` and `content_policy_fallbacks` sent by the caller. Set fallbacks in the proxy configuration.
- Tools that the proxy runs itself, because their results would reach the model unchecked:
  - the `file_search` tool, on every route and with every provider,
  - web search when `websearch_interception` is configured,
  - `code_interpreter` when `code_interpreter_interception` is configured,
  - LiteLLM skills (`litellm_skill_...`),
  - MCP tools with `server_url: litellm_proxy`.

  Web search, code tools, skills and MCP servers that the model provider runs are not affected.
- A [vector store](../../completion/knowledgebase.md) search. What it finds would get labels of its own, so one label could stand for two people and an answer could carry the wrong name. The guardrail refuses `vector_store_ids` on the request, in `extra_body` and on any tool.
- `data_sources` that carry a key or a password, and `domain_secrets`.
- An `extra_body` that is not an object, or one that holds `headers`, `default_headers`, `extra_headers`, `extra_query`, `provider_specific_header`, `proxy_server_request`, `secret_fields`, server-side sign-in credentials such as workload identity fields, or a second `extra_body`.
- A request that nests text too deep, or a JSON text that hiding a value would break.

A vector store or a tool that this proxy would run is refused also when the request does not name it: when `litellm_params` of the model, `default_litellm_params` of the router or a fallback adds it. Do not set them on a model that this guardrail protects. Where the model or router settings add it, the request is checked first, so its text is billed and the log holds it with labels. A LiteLLM health check of such a model is refused too, so the model shows as unhealthy.

Only prompt templates that LiteLLM applies before the check are covered. The text and tools of a later one, such as a template set on the model in `litellm_params`, are not checked.

With `default_on: true` the first of these applies to all traffic. Only five route types can be opted out, in `unprotected_route_types`: `embeddings`, `images`, `audio`, `rerank` and `moderations`. Files, batches, vector stores, evals, pass-through routes, Responses compaction and `generateContent` stay refused.

```yaml
guardrails:
  - guardrail_name: "opami-protect"
    litellm_params:
      guardrail: opami_protect
      mode: [pre_call, post_call]
      api_key: os.environ/OPAMI_API_KEY
      default_on: true
      unprotected_route_types: [embeddings]
```

:::warning

Requests of a named type go to the model provider as typed. Nothing is checked, hidden or refused on them.

:::

## Settings

| Param | Default | Description |
|-------|---------|-------------|
| `api_key` | `OPAMI_API_KEY` | Your Opami API key. The proxy does not start from `config.yaml` without one. |
| `api_base` | `OPAMI_BASE_URL`, then `https://api-protect.opami.ai` | Address of the Opami Protect API. It must use https, except on `localhost`. |
| `opami_model` | `protect-v1` | Detection model. |
| `timeout` | `30` | Seconds allowed for the check of one request. |
| `restore_system_values` | `true` | Put values that only the system prompt or a tool definition holds back into the answer. |
| `unprotected_route_types` | none | Route types that pass without any check, see [What is refused](#what-is-refused). |

This guardrail needs the hosted API. The self-hosted Opami Protect package does not accept the label table that the guardrail sends, so it refuses those requests.

## Errors and time limits

The guardrail fails closed, and there is no setting to fail open. A rejected key, a spent credit, a request over the API limits, a server error, a timeout or a lost connection all refuse the request.

One request has 30 seconds in total, with 3 seconds to connect. A long text is sent in parts of up to 18,000 characters, and one person keeps one label across the parts. Before each cut a short, billed call checks the text around it, so that no value is split. A proxy process makes at most 4 calls at once. When the API is busy, the guardrail waits as long as the API asks, up to 5 seconds, and tries again until the time is up.

## Long conversations and billing

The guardrail keeps nothing between requests. Each request sends its whole visible history to the API again, and every character is billed each time. For long chats, the [Opami Protect plugin](#the-plugin) sends only new text.

## Logs, spend records and caching

The model provider, the response cache and the stored request body get labels in place of what the detector found. A refused request is logged with what the caller sent emptied or replaced by `[withheld by Opami Protect]`, except one refused for what the model or router settings add, which is logged with labels.

**The reply is different.** LiteLLM records the answer that the caller received, so the restored values are in your spend records, logging callbacks and traces when those store responses. If they must hold no private details, turn message logging off.

```yaml
litellm_settings:
  turn_off_message_logging: true
```

Guardrails run in the order you list them, both before and after the model. A guardrail listed after Opami Protect gets labels in the request and the real values in the reply, and LiteLLM records what it returns. A guardrail listed before it gets the real values in the request and labels in the reply. A compression guardrail (Headroom, Compresr) listed before it keeps the original text and can hand it to the model later, so list Opami Protect first. LiteLLM reads the end user ID from `user`, `safety_identifier` or `metadata.user_id` before any guardrail runs and stores it in spend records as sent. A request that LiteLLM rejects before guardrails, for example for an unknown model, is also logged as sent. LiteLLM's debug log prints each request as it arrives, before any guardrail runs, and it prints streamed replies as restored, so do not run with debug logging on real data.

## It does not catch everything

On [OpamiBench](https://bench.opami.ai/opamibench/) Multi, `protect-v1` fully hides 91.7% of the labelled private details, with a character precision of 81.4%. Placeholders are pseudonymisation, not anonymity: anything the detector misses stays in the text, and the rest of the text can still identify a person.

## Hide only, with the Generic Guardrail API

If your LiteLLM version has no `opami_protect` guardrail, or your application puts the values back itself, use the [Generic Guardrail API](../../adding_provider/generic_guardrail_api.md). It hides the request and leaves the labels in the answer.

```yaml
guardrails:
  - guardrail_name: "opami-protect"
    litellm_params:
      guardrail: generic_guardrail_api
      mode: pre_call
      api_base: https://api-protect.opami.ai/v1/integrations/litellm
      api_key: os.environ/OPAMI_API_KEY
      default_on: true
      additional_provider_specific_params:
        model: protect-v1
```

`model` is required and `exclude` can list types of private details to leave unchanged. This route also fails closed. Leave `num_retries` at `0`, because a retried call is a second, billed call.

## The plugin

The Opami Protect plugin for LiteLLM is a custom guardrail in one Python file. It restores answers, keeps the same label for the same person across a conversation, sends only new text to the API, and keeps the label table in your gateway, in memory or encrypted in your Redis.

```shell
pip install opami-protect-litellm
```

```yaml
guardrails:
  - guardrail_name: "opami-protect"
    litellm_params:
      guardrail: opami_guardrail.OpamiProtect
      mode: [pre_call, post_call]
      api_key: os.environ/OPAMI_API_KEY
      default_on: true
```

Source and guide: [opamiai/opami-protect-litellm](https://github.com/opamiai/opami-protect-litellm).
