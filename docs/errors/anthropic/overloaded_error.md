---
title: "Fix Anthropic 529 overloaded_error with Automatic Fallbacks"
description: "Handle Anthropic HTTP 529 overloaded_error in LiteLLM by failing over to AWS Bedrock or Vertex AI Claude deployments with automatic retries and cooldowns."
sidebar_label: "529 overloaded_error"
slug: /errors/anthropic/overloaded-error
keywords:
  [
    anthropic 529 overloaded_error,
    claude api overloaded,
    anthropic 529 fallback,
    litellm anthropic overloaded,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Anthropic `529 overloaded_error`

Anthropic returns HTTP `529` with `overloaded_error` when Anthropic's direct API experiences a temporary traffic spike or regional capacity crunch. Because the error is caused by upstream load rather than your request, retrying with backoff or failing over to Claude hosted on AWS Bedrock or Google Vertex AI recovers cleanly.

## Error payload

On OpenAI-shaped routes (`/v1/chat/completions`), LiteLLM wraps the error as `InternalServerError`:

```json
{
  "error": {
    "message": "litellm.InternalServerError: AnthropicError - {\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"Overloaded\"}}",
    "type": "internal_server_error",
    "param": null,
    "code": "500"
  }
}
```

On the Anthropic Messages routes (`/v1/messages`, `/claude_code_gateway/v1/messages`, and `/anthropic/`), LiteLLM preserves HTTP `529` and Anthropic's `overloaded_error` type so the Anthropic SDK and Claude Code handle it natively. See [Errors on the Anthropic Messages routes](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes).

## How LiteLLM maps it

LiteLLM matches `overloaded_error` and `Overloaded` in Anthropic's response and raises `litellm.InternalServerError` with `llm_provider="anthropic"` and `provider_status_code=529`. The LiteLLM Router treats `InternalServerError` as retryable and eligible for cooldowns and `fallbacks`.

## Fix: fail over to Claude on AWS Bedrock or Vertex AI

Because AWS Bedrock and Google Vertex AI host the same Claude model family on separate capacity pools, pairing direct Anthropic with Bedrock or Vertex AI in your fallback chain reduces `529 overloaded_error` downtime while keeping the same Claude model family.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: claude-prod
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: claude-bedrock-backup
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_access_key_id: os.environ/AWS_ACCESS_KEY_ID
      aws_secret_access_key: os.environ/AWS_SECRET_ACCESS_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - claude-prod:
        - claude-bedrock-backup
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
            "model_name": "claude-prod",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
        {
            "model_name": "claude-bedrock-backup",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "aws_access_key_id": os.environ["AWS_ACCESS_KEY_ID"],
                "aws_secret_access_key": os.environ["AWS_SECRET_ACCESS_KEY"],
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"claude-prod": ["claude-bedrock-backup"]}],
)

try:
    response = router.completion(
        model="claude-prod",
        messages=[{"role": "user", "content": "Review this pull request diff."}],
    )
except litellm.InternalServerError as e:
    print(f"Anthropic and Bedrock backup both failed: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Anthropic provider documentation](/docs/providers/anthropic)
- [AWS Bedrock ThrottlingException (429)](/docs/errors/bedrock/throttling-exception)
- [Error Reference: Anthropic Messages routes](/docs/proxy/error_reference#errors-on-the-anthropic-messages-routes)
