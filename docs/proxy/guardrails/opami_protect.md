---
title: "Opami Protect Guardrails on LiteLLM AI Gateway"
sidebar_label: "Opami Protect"
description: "On the routes where LiteLLM runs guardrails, replace names, emails and other private details with placeholders before the LLM call with Opami Protect on the LiteLLM AI Gateway, via the Generic Guardrail API."
---

# Opami Protect

{/* keep-version-note */}

[Opami Protect](https://opami.ai) integrates with [LiteLLM Proxy](https://docs.litellm.ai) via the [Generic Guardrail API](https://docs.litellm.ai/docs/adding_provider/generic_guardrail_api). On the routes where LiteLLM runs guardrails, it replaces names, emails, tax numbers and other private details it detects with placeholders such as `[PERSON_1]` before the text reaches the model. No code is needed in LiteLLM.

New accounts get up to 1 million characters free (a €1.00 credit). [Get an API key at opami.ai](https://opami.ai).

It does not catch everything and we show exactly how much on [OpamiBench](https://bench.opami.ai/opamibench/). Placeholders are pseudonymisation, not anonymity: anything the detector misses stays in the text, and the rest of the text can still identify a person.

## Quick Start

### 1. Set your API key

```shell
export OPAMI_API_KEY="opk_..."
```

### 2. Define the guardrail in your LiteLLM config.yaml

```yaml showLineNumbers title="config.yaml"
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

If the API key is missing, LiteLLM starts anyway: chat and pass-through requests are refused, but token-counting requests send the text as typed.

### 3. Start LiteLLM Gateway

```shell
litellm --config config.yaml --detailed_debug
```

### 4. Test request

```shell
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -d '{
    "model": "gpt-4o",
    "messages": [
      {"role": "user", "content": "Draft a short reply to Ana Silva (ana.silva@example.com) about the delivery date."}
    ]
  }'
```

The model receives:

```text
Draft a short reply to [PERSON_1] ([EMAIL_1]) about the delivery date.
```

instead of:

```text
Draft a short reply to Ana Silva (ana.silva@example.com) about the delivery date.
```

On this route the answer keeps the placeholders: the Generic Guardrail API is stateless, so nothing is put back in the model's answer. Your own application can do that.

## Supported Params

Set these under `additional_provider_specific_params`:

| Param | Required | Description |
|-------|----------|-------------|
| `model` | yes | Detection model. Use `protect-v1`. |
| `exclude` | no | Types of private details to leave unchanged. |

The other `litellm_params` (`api_base`, `api_key`, `mode`, `default_on`) are the standard Generic Guardrail API ones. `api_key` is sent in the `x-api-key` header.

## Failure behaviour

On the routes where LiteLLM runs guardrails, the guardrail fails closed. If the Opami Protect API cannot be reached or returns an error, on those routes LiteLLM refuses the request and nothing reaches the model. Token-counting requests go to the provider unchecked, and so do other routes where LiteLLM runs no guardrail, and the documents LiteLLM itself finds for `file_search`.

Leave `num_retries` at `0`: a retried call is a second, billed call to Opami Protect.

## Restore the answer and keep labels across a conversation

The setup above masks the request and keeps nothing between calls. To put the real values back in the answer, and to keep the same label for the same person from the first message to the last, use the Opami Protect plugin for LiteLLM. It is a custom guardrail in one Python file:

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

It restores plain and streamed answers and tool-call arguments, sends only new text to the API, and keeps the label table in your gateway (in memory, or encrypted in your Redis). Source and guide: [opamiai/opami-protect-litellm](https://github.com/opamiai/opami-protect-litellm).
