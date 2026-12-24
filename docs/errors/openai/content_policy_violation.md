---
title: "Fix OpenAI 400 content_policy_violation Error"
description: "Handle OpenAI content_policy_violation (HTTP 400) in LiteLLM with ContentPolicyViolationError, content_policy_fallbacks, and pre-call guardrails."
sidebar_label: "content_policy_violation (400)"
slug: /errors/openai/content-policy-violation
keywords:
  [
    openai content_policy_violation,
    litellm ContentPolicyViolationError,
    litellm content_policy_fallbacks,
    openai safety rejection,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `content_policy_violation` (400)

OpenAI returns HTTP `400` with `content_policy_violation` when a prompt, image, or cyber-safety check triggers OpenAI's usage policies and the API refuses to generate a response.

## Error payload

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: OpenAIException - Your request was rejected as a result of our safety system.",
    "type": "invalid_request_error",
    "param": null,
    "code": "content_policy_violation"
  }
}
```

## How LiteLLM maps it

LiteLLM maps OpenAI content-policy and cyber-policy rejections to `litellm.ContentPolicyViolationError` (a subclass of `litellm.BadRequestError` and `openai.BadRequestError`) with `status_code=400`.

Because `ContentPolicyViolationError` is distinct from generic `BadRequestError`, you can handle safety rejections separately from malformed-JSON errors, either by returning a controlled refusal to the caller or by routing false positives through `content_policy_fallbacks` to a secondary model group.

## Fix: handle `ContentPolicyViolationError` or configure `content_policy_fallbacks`

Use `content_policy_fallbacks` only when your application intentionally falls back to another vetted model (for example, when security-research or red-teaming prompts hit false positives on a stricter filter). Otherwise, catch `ContentPolicyViolationError` and return a user-friendly message without retrying the same deployment.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-primary
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: fallback-model
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  content_policy_fallbacks:
    - openai-primary:
        - fallback-model
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "openai-primary",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "fallback-model",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    content_policy_fallbacks=[{"openai-primary": ["fallback-model"]}],
)

try:
    response = router.completion(
        model="openai-primary",
        messages=[{"role": "user", "content": "Explain how SQL injection scanners work."}],
    )
except litellm.ContentPolicyViolationError as e:
    print(f"Request blocked by provider safety policy: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Fallbacks: Content Policy Fallbacks](/docs/proxy/reliability)
- [Azure OpenAI Content Filter Error](/docs/errors/azure/content-filter)
- [Exception Mapping](/docs/exception_mapping)
