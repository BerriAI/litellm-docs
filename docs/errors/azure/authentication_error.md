---
title: "Fix Azure OpenAI 401 & 403 Authentication Errors"
description: "Resolve Azure OpenAI 401 Unauthorized and 403 PermissionDenied errors in LiteLLM for API keys, Microsoft Entra ID tokens, and RBAC role assignments."
sidebar_label: "401 & 403 Auth Errors"
slug: /errors/azure/authentication-error
keywords:
  [
    azure openai 401 unauthorized,
    azure openai 403 permission denied,
    azure entra id cognitive services openai user,
    litellm azure authenticationerror,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Azure OpenAI `401` and `403` Authentication Errors

Azure OpenAI returns HTTP `401` (`Unauthorized` / `Access denied due to invalid subscription key`) when the `api_key` does not belong to the resource in `api_base`, when local API key authentication has been disabled on the Azure resource in favor of Microsoft Entra ID, or when an Entra ID principal lacks the `Cognitive Services OpenAI User` RBAC role. It returns HTTP `403` when RBAC permissions fail on certain endpoints, when an Azure Private Endpoint or firewall rule blocks the gateway's egress IP, or when the resource is suspended.

## Error payload

```json
{
  "error": {
    "message": "litellm.AuthenticationError: AzureException AuthenticationError - Access denied due to invalid subscription key or wrong API endpoint.",
    "type": "invalid_request_error",
    "param": null,
    "code": "401"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Azure HTTP `401` and missing-key errors to `litellm.AuthenticationError` (`status_code=401`, `llm_provider="azure"`). Azure HTTP `403` responses fall through to `litellm.APIError` with `status_code=403` (`llm_provider="azure"`). Neither is retried on the same deployment.

## Fix: align credentials with resource auth mode (API key vs Entra ID)

Confirm whether your Azure OpenAI resource has `disableLocalAuth: true`. If local auth is enabled, pass the resource's matching `AZURE_API_KEY` via `os.environ/AZURE_API_KEY`. If local auth is disabled (standard in enterprise Azure subscriptions), authenticate with Microsoft Entra ID (`azure_ad_token` or `DefaultAzureCredential` via `azure_ad_token_provider`) and assign the principal the **Cognitive Services OpenAI User** role on that Azure resource.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: azure-prod
    litellm_params:
      model: azure/{{openai_large}}
      api_base: https://your-resource.openai.azure.com/
      api_version: "2024-10-21"
      # Use api_key when local auth is enabled, or configure Entra ID:
      api_key: os.environ/AZURE_API_KEY
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Entra ID)">

```python showLineNumbers
import litellm
from azure.identity import DefaultAzureCredential, get_bearer_token_provider

token_provider = get_bearer_token_provider(
    DefaultAzureCredential(),
    # Use "https://ai.azure.com/.default" for Azure AI Foundry resources,
    # or "https://cognitiveservices.azure.com/.default" for classic *.openai.azure.com resources.
    "https://cognitiveservices.azure.com/.default",
)

try:
    response = litellm.completion(
        model="azure/{{openai_large}}",
        api_base="https://your-resource.openai.azure.com/",
        api_version="2024-10-21",
        azure_ad_token_provider=token_provider,
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Azure rejected the API key or Entra ID token: {e.message}")
except litellm.APIError as e:
    if e.status_code == 403:
        print(f"Check Cognitive Services OpenAI User RBAC role and firewall rules: {e.message}")
    else:
        raise
```

</TabItem>
</Tabs>

If your Azure OpenAI deployment uses the Responses API across multiple Azure resources with different keys and returns `400 invalid_encrypted_content`, enable `encrypted_content_affinity` under `router_settings.optional_pre_call_checks` so follow-up turns stay pinned to the resource that created the encrypted item.

## Related guides

- [Azure OpenAI provider documentation](/docs/providers/azure/)
- [Azure OpenAI 404 DeploymentNotFound](/docs/errors/azure/deployment-not-found)
- [Diagnosing Errors: Provider vs Gateway](/docs/proxy/error_diagnosis)
