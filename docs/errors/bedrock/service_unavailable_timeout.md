---
title: "Fix AWS Bedrock ServiceUnavailableException (503) & Timeouts"
description: "Recover from AWS Bedrock ServiceUnavailableException (503), InternalServerException (500), and ModelTimeoutException (408) using LiteLLM timeouts, retries, and failover."
sidebar_label: "ServiceUnavailable & Timeouts"
slug: /errors/bedrock/service-unavailable-timeout
keywords:
  [
    aws bedrock serviceunavailableexception,
    bedrock modeltimeoutexception,
    bedrock 503 error,
    litellm bedrock timeout,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `ServiceUnavailableException` (503) and Timeouts

AWS Bedrock returns `ServiceUnavailableException` (HTTP `503`), `InternalServerException` (HTTP `500`), or `ModelTimeoutException` / read timeouts (HTTP `408`) during transient regional capacity issues or when long reasoning and large-context prompts take longer than your configured request timeout.

## Error payload

```json
{
  "error": {
    "message": "litellm.Timeout: BedrockException: Timeout Error - Read timeout on endpoint URL",
    "type": "timeout_error",
    "param": null,
    "code": "408"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Bedrock connection and read timeouts (`Connect timeout on endpoint URL` or `timed out`) to `litellm.Timeout` (HTTP `408`, inheriting from `openai.APITimeoutError`). Standard Bedrock HTTP `500` (`InternalServerException`) and `503` (`ServiceUnavailableException`) failures both map to `litellm.ServiceUnavailableError`; `litellm.InternalServerError` is only raised for HTTP `500` responses whose message contains `"Could not process image"`. All of these are retryable by the LiteLLM Router and eligible for deployment cooldowns and fallback routing.

## Fix: tune timeouts, retries, and failover deployments

Set a realistic per-deployment `timeout` (and `stream_timeout` for streaming calls) so slow completions do not hang worker threads indefinitely, and pair `num_retries` with a secondary Bedrock region or provider fallback.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      timeout: 60
      stream_timeout: 30
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-west-2
      timeout: 60
      stream_timeout: 30
  - model_name: anthropic-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
      timeout: 60

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - bedrock-claude:
        - anthropic-backup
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
            "model_name": "bedrock-claude",
            "litellm_params": {
                "model": "bedrock/us.anthropic.{{anthropic}}",
                "aws_region_name": "us-east-1",
                "timeout": 60,
            },
        },
        {
            "model_name": "anthropic-backup",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
                "timeout": 60,
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"bedrock-claude": ["anthropic-backup"]}],
)

try:
    response = router.completion(
        model="bedrock-claude",
        messages=[{"role": "user", "content": "Generate a release checklist."}],
    )
except (litellm.Timeout, litellm.ServiceUnavailableError) as e:
    print(f"Bedrock and fallback unavailable: {e.status_code} {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [AWS Bedrock provider documentation](/docs/providers/bedrock)
- [Timeout settings in LiteLLM Proxy](/docs/proxy/timeout)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
