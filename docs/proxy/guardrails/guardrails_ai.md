---
title: "Guardrails AI Checks on LiteLLM AI Gateway"
sidebar_label: "Guardrails AI"
description: "Run Guardrails AI guards on LLM calls through the LiteLLM AI Gateway: point config.yaml at your Guardrails AI server and control guards per key."
---
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Guardrails AI

Use Guardrails AI ([guardrailsai.com](https://www.guardrailsai.com/)) to add checks to LLM output.

## Pre-requisites

- Setup Guardrails AI Server. [quick start](https://www.guardrailsai.com/docs/getting_started/guardrails_server)

## Usage

1. Setup config.yaml 

```yaml
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: {{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

guardrails:
  - guardrail_name: "guardrails_ai-guard"
    litellm_params:
      guardrail: guardrails_ai
      guard_name: "detect-secrets-guard"            # Guardrail AI guard name
      mode: "pre_call"
      guardrails_ai_api_input_format: "llmOutput"   # This is the only option that currently works (and it is a default), use it for both pre_call and post_call hooks
      api_base: os.environ/GUARDRAILS_AI_API_BASE   # Guardrails AI API Base. Defaults to "http://0.0.0.0:8000"
```

2. Start LiteLLM Gateway 

```shell
litellm --config config.yaml --detailed_debug
```

3. Test request 

**[Langchain, OpenAI SDK Usage Examples](/docs/proxy/user_keys#request-format)**

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-your-key" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "hi my email is bob@example.com"}
    ],
    "guardrails": ["guardrails_ai-guard"]
  }'
```

## Tool Outputs

<SinceVersion v="1.116.0" />

:::warning Existing guardrails start validating tool outputs
After the upgrade an existing Guardrails AI guardrail will also validate tool outputs (no config change required). A tool output can fail your guard (e.g. a file that contains a secret that your guard doesn't permit). That request and all subsequent requests in the conversation will then receive a 400. To keep tool outputs from being validated, set `skip_tool_message_in_guardrail: true` on the guardrail prior to the upgrade.
:::

On `pre_call` the guard also validates each tool output that a `/v1/chat/completions` request sends following the model's last reply (i.e. its `role: tool` and `role: function` messages). Each text piece in a tool output is one further call to your Guardrails AI server. These calls are made in one batch once the user message has passed. A request with both waits for two rounds of calls, and a user message that fails will result in no tool output being sent to the server. As with the user message, the tool outputs on `/v1/messages` and `/v1/responses` are not validated.

Only the current turn is validated. Any tool output that comes prior to the final `assistant` message is not sent to Guardrails AI even if the guardrail didn't see it on an earlier request. A trailing `assistant` message which pre-fills the model's response is not counted, so the tool outputs prior to it are still validated. The user's message is only validated when the request terminates with it. A request which terminates with tool outputs will only validate those tool outputs, and a request which terminates with an `assistant` prefill will send no user text to Guardrails AI.

A tool output which fails the guard receives the same 400 as a user message, and the model is not invoked. The tool output remains in the conversation as the client sends it back and all subsequent requests in that conversation will get the same 400 until the client removes that tool output. If the guard passes a tool output but returns altered text (e.g. a masked secret), LiteLLM will send that altered text to the model in lieu of that portion. The altered text is only sent to the model on that one request. The client retains the original tool output and sends it back on all subsequent requests, where it will appear prior to the model's final reply. The guard will therefore not re-validate it, and the model will receive the original text. Image portions of a tool output are not validated.

A guardrail in `logging_only` mode validates the same tool outputs (one more call per text part) and logs the changed text in place of each part. A tool output that fails the guard is logged as the client sent it, and the user's message and the other tool outputs are still masked. If the user's message fails the guard then LiteLLM logs the entire request as the client sent it (including tool outputs).

For example, an agent sends back the file its `read_file` tool returned:

```shell
curl -i http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "{{openai_small}}",
    "messages": [
      {"role": "user", "content": "What does config.env set?"},
      {"role": "assistant", "content": null, "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "read_file", "arguments": "{\"path\": \"config.env\"}"}}]},
      {"role": "tool", "tool_call_id": "call_1", "content": "<file text that fails your guard>"}
    ],
    "tools": [{"type": "function", "function": {"name": "read_file", "parameters": {"type": "object", "properties": {"path": {"type": "string"}}}}}],
    "guardrails": ["guardrails_ai-guard"]
  }'
```

When the file fails the guard, the proxy answers with the Guardrails AI validation result in `guardrails_ai_response`:

```json
{
  "error": {
    "message": "Violated guardrail policy",
    "type": "invalid_request_error",
    "param": null,
    "code": "400",
    "provider_specific_fields": {
      "error": "Violated guardrail policy",
      "guardrails_ai_response": {"callId": "<call id>", "rawLlmOutput": "<file text that fails your guard>", "validationPassed": false},
      "guardrail_name": "guardrails_ai-guard",
      "guardrail_mode": "pre_call"
    }
  }
}
```

To stop the guardrail validating tool outputs, set `skip_tool_message_in_guardrail: true` on it. The guard then will validate nothing on a request that terminates in a tool output, so the request in the example above will get to the model unvalidated.

Since 1.116.0 a user message that passes the guard unchanged gets to the model as the client sent it (with images as well). A message that is altered has its images preserved in their original order with the altered text in the place of its first text part. Previously LiteLLM would replace the user's message with just its text, so images never made it to the model. Now the model provider receives and bills for them. `skip_tool_message_in_guardrail` doesn't do anything to this.

```yaml
guardrails:
  - guardrail_name: "guardrails_ai-guard"
    litellm_params:
      guardrail: guardrails_ai
      guard_name: "detect-secrets-guard"
      mode: "pre_call"
      api_base: os.environ/GUARDRAILS_AI_API_BASE
      skip_tool_message_in_guardrail: true
```

To turn it off for every guardrail, set `skip_tool_message_in_guardrail: true` under `litellm_settings` as per [Skip tool messages in guardrail evaluation](./quick_start#skip-tool-messages-in-guardrail-evaluation).


## Control Guardrails per Project (API Key)

<EnterpriseFeature />

Use this to control what guardrails run per project. In this tutorial we only want the following guardrails to run for 1 project (API Key)
- `guardrails`: ["aporia-pre-guard", "aporia-post-guard"]

**Step 1** Create Key with guardrail settings

<Tabs>
<TabItem value="/key/generate" label="/key/generate">

```shell
curl -X POST 'http://0.0.0.0:4000/key/generate' \
    -H "Authorization: Bearer $LITELLM_API_KEY" \
    -H 'Content-Type: application/json' \
    -d '{
            "guardrails": ["guardrails_ai-guard"]
        }
    }'
```

</TabItem>
<TabItem value="/key/update" label="/key/update">

```shell
curl --location 'http://0.0.0.0:4000/key/update' \
    --header "Authorization: Bearer $LITELLM_API_KEY" \
    --header 'Content-Type: application/json' \
    --data '{
        "key": "sk-your-key",
        "guardrails": ["guardrails_ai-guard"]
        }
}'
```

</TabItem>
</Tabs>

**Step 2** Test it with new key

```shell
curl --location 'http://0.0.0.0:4000/chat/completions' \
    --header 'Authorization: Bearer sk-your-key' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "my email is bob@example.com"
        }
    ]
}'
```



