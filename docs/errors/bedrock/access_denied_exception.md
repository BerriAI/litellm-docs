---
title: "Fix AWS Bedrock AccessDeniedException (403)"
description: "Resolve AWS Bedrock AccessDeniedException (HTTP 403) in LiteLLM by fixing IAM invoke permissions, model access grants, and cross-region inference profile ARNs."
sidebar_label: "AccessDeniedException (403)"
slug: /errors/bedrock/access-denied-exception
keywords:
  [
    aws bedrock accessdeniedexception,
    bedrock 403 error,
    bedrock iam permissions,
    litellm bedrock permission denied,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# AWS Bedrock `AccessDeniedException` (403)

AWS Bedrock returns `AccessDeniedException` (HTTP `403`) when the IAM principal lacks `bedrock:InvokeModel` or `bedrock:InvokeModelWithResponseStream` on the target model ARN, when the model has not been enabled in the target AWS region, or when an AWS Organizations SCP or VPC endpoint policy blocks the call.

## Error payload

```json
{
  "error": {
    "message": "litellm.PermissionDeniedError: BedrockException PermissionDeniedError - {\"message\":\"You don't have access to the model with the specified model ID.\"}",
    "type": "permission_denied",
    "param": null,
    "code": "403"
  }
}
```

## How LiteLLM maps it

LiteLLM matches `AccessDeniedException` in the Bedrock response and raises `litellm.PermissionDeniedError` (HTTP `403`, inheriting from `openai.PermissionDeniedError`). If AWS credentials are missing or expired (`Unable to locate credentials` or `The security token included in the request is invalid`), LiteLLM raises `litellm.AuthenticationError` (HTTP `401`) instead.

Because `403` is a configuration or IAM permissions error, LiteLLM does not retry the same deployment by default.

## Fix: verify IAM role, region, and cross-region profile permissions

Check three common causes on the AWS side. First, confirm that your IAM policy grants `bedrock:InvokeModel` and `bedrock:InvokeModelWithResponseStream` on both the inference profile ARN and the underlying foundation model ARNs in every destination region if you use a `us.` or `eu.` cross-region inference profile. Second, verify that the model is enabled in Bedrock Model Access for the exact `aws_region_name` configured in LiteLLM. Third, if you assume a cross-account role, pass `aws_role_name` explicitly so LiteLLM assumes the role that owns Bedrock access rather than the host's default instance role.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: bedrock-claude
    litellm_params:
      model: bedrock/us.anthropic.{{anthropic}}
      aws_region_name: us-east-1
      aws_role_name: arn:aws:iam::123456789012:role/BedrockInvokeRole
      aws_session_name: litellm-gateway
  - model_name: claude-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  fallbacks:
    - bedrock-claude:
        - claude-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import litellm

try:
    response = litellm.completion(
        model="bedrock/us.anthropic.{{anthropic}}",
        messages=[{"role": "user", "content": "Hello from Bedrock."}],
        aws_region_name="us-east-1",
        aws_role_name="arn:aws:iam::123456789012:role/BedrockInvokeRole",
    )
except litellm.PermissionDeniedError as e:
    print(f"Check IAM policy and Bedrock model access in region: {e.message}")
except litellm.AuthenticationError as e:
    print(f"Check AWS credentials or STS session token: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [AWS Bedrock provider documentation](/docs/providers/bedrock)
- [Diagnosing Errors: Provider vs Gateway](/docs/proxy/error_diagnosis)
- [AWS Bedrock ThrottlingException (429)](/docs/errors/bedrock/throttling-exception)
