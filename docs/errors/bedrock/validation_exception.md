---
title: "Fix AWS Bedrock ValidationException (400)"
description: "Fix AWS Bedrock ValidationException (HTTP 400) in LiteLLM, including context window exceeded errors, unsupported parameters, and malformed thinking or tool blocks."
sidebar_label: "ValidationException (400)"
slug: /errors/bedrock/validation-exception
keywords:
  [
    aws bedrock validationexception,
    bedrock 400 error,
    bedrock context window exceeded,
    litellm bedrock drop_params,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ValidationException` (400)

AWS Bedrock returns `ValidationException` (HTTP `400`) when a request exceeds the model's context window, includes parameters that the target Bedrock model does not support, uses an invalid model identifier for the chosen region, calls a model that the account's data retention mode does not allow, or violates strict message-ordering rules (such as Claude `thinking` blocks or `tool_use` / `tool_result` pairs).

## Error payload

```json
{
  "error": {
    "message": "litellm.BadRequestError: BedrockException - {\"message\":\"Input is too long for requested model.\"}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## How LiteLLM maps it

LiteLLM inspects the Bedrock error string before choosing the exception class. When the message matches a known context-length pattern (such as `Input is too long for requested model` or `prompt is too long`), LiteLLM raises `litellm.ContextWindowExceededError`, which triggers `context_window_fallbacks`. When Bedrock Converse returns `"The provided model identifier is invalid"` for a default Converse model, LiteLLM raises `litellm.NotFoundError` (HTTP `404`). All other `ValidationException` HTTP `400` responses map to `litellm.BadRequestError`.

## Fix: drop unsupported params and configure context window fallbacks

Two settings resolve the majority of Bedrock `ValidationException` failures in multi-provider setups. Enable `drop_params: true` so OpenAI-specific request parameters that Bedrock does not accept are stripped before the upstream call, and configure `context_window_fallbacks` so oversized prompts automatically route to a larger-context deployment.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-primary
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
  - model_name: large-context-fallback
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

litellm_settings:
  drop_params: true

router_settings:
  context_window_fallbacks:
    - bedrock-primary:
        - large-context-fallback
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import litellm
from litellm import Router

litellm.drop_params = True

router = Router(
    model_list=[
        {
            "model_name": "bedrock-primary",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
            },
        },
        {
            "model_name": "large-context-fallback",
            "litellm_params": {
                "model": "vertex_ai/{{gemini_pro}}",
                "vertex_project": "my-gcp-project",
                "vertex_location": "us-central1",
            },
        },
    ],
    context_window_fallbacks=[{"bedrock-primary": ["large-context-fallback"]}],
)

try:
    response = router.completion(
        model="bedrock-primary",
        messages=[{"role": "user", "content": "Analyze this full transcript."}],
    )
except litellm.ContextWindowExceededError as e:
    print(f"Prompt exceeded all configured context windows: {e.message}")
except litellm.BadRequestError as e:
    print(f"Bedrock rejected request shape: {e.message}")
```

</TabItem>
</Tabs>

## Fix: data retention mode 'default' is not available for this model

If the error says `data retention mode 'default' is not available for this model`, the model requires an AWS data retention mode that your account has not set. AWS lists Claude Fable 5, Fable 5.1, Fable 5.2 and Opus 5.6 as models that need it. Set the mode to `aws_review` in AWS in each region that LiteLLM calls; no LiteLLM setting changes this. See [Data retention mode for newer Claude models](/docs/providers/bedrock#data-retention-mode-for-newer-claude-models) for the command and what it means for your data.

```bash
aws bedrock put-account-data-retention --mode aws_review --region us-east-1
```

## Fix: on-demand throughput isn't supported

If the error mentions `on-demand throughput isn't supported` for a newer Bedrock model, use the cross-region inference profile ID (`bedrock/us.anthropic.<model>` or `bedrock/eu.anthropic.<model>`) rather than the bare regional foundation model ID.

## Related guides

- [AWS Bedrock provider documentation](/docs/providers/bedrock)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
- [Exception Mapping](/docs/exception_mapping)
