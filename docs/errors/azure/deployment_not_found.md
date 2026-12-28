---
title: "Fix Azure OpenAI 404 DeploymentNotFound Error"
description: "Resolve Azure OpenAI 404 DeploymentNotFound (NotFoundError) in LiteLLM by matching your Azure deployment name, api_base URL, and api_version."
sidebar_label: "404 DeploymentNotFound"
slug: /errors/azure/deployment-not-found
keywords:
  [
    azure openai DeploymentNotFound,
    azure 404 resource not found,
    litellm azure NotFoundError,
    azure api_version mismatch,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `404 DeploymentNotFound`

Azure OpenAI returns HTTP `404` with `DeploymentNotFound` when the deployment name passed after `azure/` does not exist in the target Azure OpenAI resource, when `api_base` points at the wrong resource or includes a trailing `/openai/deployments/...` path segment that LiteLLM already appends, or when `api_version` does not support the endpoint being called.

## Error payload

```json
{
  "error": {
    "message": "litellm.NotFoundError: AzureException NotFoundError - The API deployment for this resource does not exist.",
    "type": "invalid_request_error",
    "param": null,
    "code": "404"
  }
}
```

## How LiteLLM maps it

LiteLLM matches `DeploymentNotFound` (and HTTP `404` responses from Azure) and raises `litellm.NotFoundError` (inheriting from `openai.NotFoundError`) with `llm_provider="azure"` and `status_code=404`.

## Fix: match deployment name, base URL, and API version

Verify three fields in your deployment config. First, `model` must use `azure/<your-azure-deployment-name>`, where `<your-azure-deployment-name>` is the deployment name you created in Azure AI Foundry, not necessarily the underlying base model name. Second, set `api_base` to the resource root (`https://<your-resource>.openai.azure.com/`). Third, use an `api_version` that supports the endpoint you are calling (for example, `2024-10-21` or newer for structured outputs and newer models).

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: openai-prod
    litellm_params:
      model: azure/my-prod-deployment
      api_base: https://your-resource.openai.azure.com/
      api_key: os.environ/AZURE_API_KEY
      api_version: "2024-10-21"
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="azure/my-prod-deployment",
        api_base="https://your-resource.openai.azure.com/",
        api_key=os.environ["AZURE_API_KEY"],
        api_version="2024-10-21",
        messages=[{"role": "user", "content": "Hello from Azure OpenAI."}],
    )
except litellm.NotFoundError as e:
    print(f"Verify Azure deployment name, api_base, and api_version: {e.message}")
```

</TabItem>
</Tabs>

Note that a newly created Azure OpenAI deployment can return `DeploymentNotFound` for up to 5 minutes while Azure finishes provisioning it.

## Related guides

- [Azure OpenAI provider documentation](/docs/providers/azure/)
- [Azure OpenAI 401 & 403 Auth Errors](/docs/errors/azure/authentication-error)
- [Error Reference](/docs/proxy/error_reference)
