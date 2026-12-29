---
title: "Fix Vertex AI 404 NOT_FOUND (Publisher Model Not Found)"
description: "Resolve Google Vertex AI HTTP 404 NOT_FOUND errors in LiteLLM caused by regional model availability, incorrect vertex_location, or wrong publisher model IDs."
sidebar_label: "404 NOT_FOUND"
slug: /errors/vertex-ai/not-found
keywords:
  [
    vertex ai 404 not_found,
    publisher model was not found,
    vertex_location model availability,
    litellm vertex ai NotFoundError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# Google Vertex AI `404 NOT_FOUND`

Google Vertex AI returns HTTP `404` (`NOT_FOUND` / `Publisher Model ... was not found or your project does not have access to it`) when the requested model is not deployed in the configured `vertex_location`, when a preview model requires `vertex_location: global`, when the model ID has been retired or misspelled, or when a partner model has not been enabled in Model Garden.

## Error payload

```json
{
  "error": {
    "message": "litellm.NotFoundError: Vertex_aiException - {\"error\":{\"code\":404,\"message\":\"Publisher Model `projects/my-gcp-project/locations/us-west1/publishers/google/models/{{gemini_pro}}` was not found or your project does not have access to it.\",\"status\":\"NOT_FOUND\"}}",
    "type": "invalid_request_error",
    "param": null,
    "code": "404"
  }
}
```

## How LiteLLM maps it

LiteLLM maps Vertex AI HTTP `404` responses to `litellm.NotFoundError` (inheriting from `openai.NotFoundError`) with `llm_provider="vertex_ai"` and `status_code=404`. LiteLLM does not retry `404` on the same deployment.

## Fix: use a supported `vertex_location` or `global` endpoint

Confirm that the model is available in the `vertex_location` you configured (many newer preview Gemini models are served on `global` or `us-central1`, while Anthropic Claude on Vertex AI is served in regions such as `us-east5` and `europe-west1`). You can also configure a secondary region or fallback model group to protect against regional deprecations.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: gemini-prod
    litellm_params:
      model: vertex_ai/{{gemini_pro}}
      vertex_project: my-gcp-project
      vertex_location: global
  - model_name: gemini-regional-backup
    litellm_params:
      model: vertex_ai/{{gemini_flash}}
      vertex_project: my-gcp-project
      vertex_location: us-central1

router_settings:
  fallbacks:
    - gemini-prod:
        - gemini-regional-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python showLineNumbers
import litellm

try:
    response = litellm.completion(
        model="vertex_ai/{{gemini_pro}}",
        vertex_project="my-gcp-project",
        vertex_location="global",
        messages=[{"role": "user", "content": "Hello from Vertex AI."}],
    )
except litellm.NotFoundError as e:
    print(f"Verify model ID, Model Garden enablement, and vertex_location: {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Vertex AI provider documentation](/docs/providers/vertex)
- [Vertex AI 403 PERMISSION_DENIED & Auth](/docs/errors/vertex-ai/permission-denied)
- [Vertex AI 429 RESOURCE_EXHAUSTED](/docs/errors/vertex-ai/resource-exhausted)
