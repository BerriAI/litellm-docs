---
title: "Fix Vertex AI 403 PERMISSION_DENIED & 401 Auth Errors"
description: "Resolve Google Vertex AI 403 PERMISSION_DENIED, API not enabled, and 401 UNAUTHENTICATED errors in LiteLLM by fixing GCP IAM roles, ADC, and service account credentials."
sidebar_label: "403 PERMISSION_DENIED & Auth"
slug: /errors/vertex-ai/permission-denied
keywords:
  [
    vertex ai 403 permission_denied,
    vertex ai api has not been used in project,
    vertex ai roles/aiplatform.user,
    litellm vertex ai credentials,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `403 PERMISSION_DENIED` and Auth Errors

Google Vertex AI returns HTTP `403` (`PERMISSION_DENIED`) when the service account or Workload Identity principal lacks the `roles/aiplatform.user` IAM role on the target GCP project, or when the Vertex AI API (`aiplatform.googleapis.com`) is not enabled in that project. It returns HTTP `401` (`UNAUTHENTICATED` or `API key not valid`) when Application Default Credentials (ADC) are missing or expired, or when an invalid Google AI Studio key is passed to a `gemini/` model.

## Error payload

```json
{
  "error": {
    "message": "litellm.BadRequestError: Vertex_aiException BadRequestError - {\"error\":{\"code\":403,\"message\":\"Permission 'aiplatform.endpoints.predict' denied on resource\",\"status\":\"PERMISSION_DENIED\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "403"
  }
}
```

## How LiteLLM maps it

LiteLLM maps both `API key not valid.` and HTTP `401` (`UNAUTHENTICATED`) responses to `litellm.AuthenticationError`. For Vertex AI HTTP `403` responses whose error body includes `403`, LiteLLM raises `litellm.BadRequestError` with HTTP status `403` (and status `400` for `Vertex AI API has not been used in project`); HTTP `403` responses without a literal `403` in the body fall through to `litellm.PermissionDeniedError`. None of these are retried on the same deployment.

## Fix: grant `roles/aiplatform.user` and pass explicit Vertex credentials

Verify three items in GCP: enable `aiplatform.googleapis.com` in your target project (`gcloud services enable aiplatform.googleapis.com --project <project-id>`), grant the service account `roles/aiplatform.user`, and pass `vertex_project`, `vertex_location`, and `vertex_credentials` (or mount `GOOGLE_APPLICATION_CREDENTIALS` / Workload Identity) cleanly.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: vertex-gemini
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: us-central1
      vertex_credentials: os.environ/VERTEX_CREDENTIALS_JSON
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import os
import litellm

try:
    response = litellm.completion(
        model="vertex_ai/{{gemini_pro}}",
        vertex_project="my-gcp-project",
        vertex_location="us-central1",
        vertex_credentials=os.environ.get("VERTEX_CREDENTIALS_JSON"),
        messages=[{"role": "user", "content": "Health check."}],
    )
except litellm.AuthenticationError as e:
    print(f"Invalid API key or expired Google OAuth token: {e.message}")
except (litellm.BadRequestError, litellm.PermissionDeniedError) as e:
    print(f"Check Vertex AI API enablement and roles/aiplatform.user IAM grant: {e.message}")
```

</TabItem>
</Tabs>

When calling partner models on Vertex AI (such as Anthropic Claude on Vertex AI), you must also enable the partner model in the Vertex AI Model Garden for your project before requests succeed.

## Related guides

- [Vertex AI provider documentation](/docs/providers/vertex)
- [Vertex AI 404 NOT_FOUND](/docs/errors/vertex-ai/not-found)
- [Diagnosing Errors: Provider vs Gateway](/docs/proxy/error_diagnosis)
