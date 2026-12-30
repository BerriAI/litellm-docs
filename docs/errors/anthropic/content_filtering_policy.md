---
title: "Fix Anthropic Content Filtering Policy Error (400)"
description: "Handle Anthropic content filtering policy rejections (HTTP 400) in LiteLLM with ContentPolicyViolationError and content_policy_fallbacks."
sidebar_label: "Content Filtering Policy (400)"
slug: /errors/anthropic/content-filtering-policy
keywords:
  [
    anthropic content filtering policy,
    claude output blocked by content filtering policy,
    litellm ContentPolicyViolationError,
    litellm content_policy_fallbacks,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic Content Filtering Policy Error (400)

Anthropic returns HTTP `400` with `Output blocked by content filtering policy` when Anthropic's safety classifier blocks a prompt or generated output. The same message also appears when calling Claude through Google Vertex AI.

## Error payload

```json
{
  "error": {
    "message": "litellm.ContentPolicyViolationError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"invalid_request_error\",\"message\":\"Output blocked by content filtering policy\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "400"
  }
}
```

## How LiteLLM maps it

LiteLLM matches `content filtering policy` in Anthropic responses (and `Output blocked by content filtering policy` in Vertex AI Claude responses) and raises `litellm.ContentPolicyViolationError` (HTTP `400`, subclass of `litellm.BadRequestError`).

## Fix: catch `ContentPolicyViolationError` or set `content_policy_fallbacks`

Catch `ContentPolicyViolationError` to return a clear refusal to your user without triggering unnecessary retries. If your workflow intentionally falls back to a different vetted model on filter false positives, configure `content_policy_fallbacks` on the LiteLLM Router.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-primary
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: fallback-model
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

router_settings:
  content_policy_fallbacks:
    - claude-primary:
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
            "model_name": "claude-primary",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "fallback-model",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
    ],
    content_policy_fallbacks=[{"claude-primary": ["fallback-model"]}],
)

try:
    response = router.completion(
        model="claude-primary",
        messages=[{"role": "user", "content": "Summarize this security advisory."}],
    )
except litellm.ContentPolicyViolationError as e:
    print(f"Blocked by Anthropic content filter: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Fallbacks: Content Policy Fallbacks](/docs/proxy/reliability)
- [Azure OpenAI Content Filter Error](/docs/errors/azure/content-filter)
- [Exception Mapping](/docs/exception_mapping)
