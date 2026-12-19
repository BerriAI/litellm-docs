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
After the upgrade, an existing Guardrails AI guardrail also validates tool outputs, with no config change. A tool output can fail your guard, such as a file that holds a secret your guard rejects. That request and every later request in the conversation then get a 400. To keep tool outputs unvalidated, set `skip_tool_message_in_guardrail: true` on the guardrail before you upgrade.
:::

On `pre_call`, the guard also validates each tool output a `/v1/chat/completions` request sends after the model's last reply, meaning its `role: tool` and `role: function` messages. Each text part of a tool output is one more call to your Guardrails AI server. These calls go out together once the user's message passes, so a request with both waits for two rounds of calls, and a user message that fails sends no tool output to the server. Like the user's message, tool outputs on `/v1/messages` and `/v1/responses` are not validated.

Only the current turn is validated. Tool outputs that come before the last `assistant` message are not sent to Guardrails AI, even when the guardrail did not see them on an earlier request. A trailing `assistant` message that prefills the model's reply does not count, so the tool outputs before it are still validated. The user's message is validated only when the request ends with it, so a request that ends with tool outputs validates only those, and one that ends with an `assistant` prefill sends no user text to Guardrails AI.

A tool output that fails the guard gets the same 400 as a user message, and the model is not called. The tool output stays in the conversation the client sends back, so later requests in that conversation get the same 400 until the client removes that tool output. When the guard passes a tool output but returns changed text, such as a masked secret, LiteLLM sends that text to the model in place of that part. The changed text goes to the model on that request only. The client keeps the original tool output and sends it back on later requests, where it comes before the model's last reply, so the guard does not validate it again and the model gets the original text. Image parts of a tool output are not validated.

A guardrail in `logging_only` mode validates the same tool outputs, one more call per text part, and logs the changed text in place of each part. A tool output that fails the guard is logged as the client sent it, and the user's message and the other tool outputs are still masked. When the user's message fails the guard, LiteLLM logs the whole request as the client sent it, tool outputs included.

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

To stop validating tool outputs, set `skip_tool_message_in_guardrail: true` on the guardrail. The guard then validates nothing on a request that ends with a tool output, so the request above reaches the model unvalidated.

Since 1.116.0, a user message that passes the guard unchanged reaches the model as the client sent it, images included, and a changed one keeps its images in order with the changed text where its first text part was. Before, LiteLLM replaced the user's message with its text, so images never reached the model. Now the model provider receives and bills them. `skip_tool_message_in_guardrail` does not change this.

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

To turn it off for every guardrail, set `skip_tool_message_in_guardrail: true` under `litellm_settings`, as described in [Skip tool messages in guardrail evaluation](./quick_start#skip-tool-messages-in-guardrail-evaluation).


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



