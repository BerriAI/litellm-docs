---
title: "Claude on Google Cloud (Anthropic managed) with LiteLLM"
sidebar_label: "Claude on Google Cloud (Anthropic managed)"
description: "Call Anthropic-managed Claude on Google Cloud (claude.googleapis.com) from the LiteLLM Python SDK or AI Gateway on /chat/completions, /messages and /responses, billed through your Google Cloud account."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Claude on Google Cloud (Anthropic managed)

<SinceVersion v="1.114.0" />

[Claude on Google Cloud, Anthropic managed](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed) is the Claude API operated by Anthropic and is accessed via Google Cloud. Requests are routed to `claude.googleapis.com` and are authenticated using Google credentials. The request bodies, streaming and model names are all identical to the Claude API and LiteLLM tracks the spend at the Claude API rates.

This is a different product from [Claude on Vertex AI](./vertex_partner.md) (which Google runs on `aiplatform.googleapis.com`). `anthropic_google_cloud/` is the prefix for the Anthropic managed product and `vertex_ai/` is the prefix for the Google managed product.

| Property | Details |
|---|---|
| Provider route | `anthropic_google_cloud/` |
| Supported endpoints | `/chat/completions`, `/messages`, `/responses` |
| Auth | Google Cloud credentials (service account key or application default credentials) |
| Cost tracking | Yes, at the Claude API prices |

## Prerequisites

1. In your GCP project, go to the Google Cloud Marketplace and subscribe to **Claude Models on Google Cloud (Anthropic managed)**. Enable the `claude.googleapis.com` and `anthropic-managed-claude.cloudpartnerservices.goog` APIS on every project that is going to use the API and turn on the Anthropic organization in the console. Anthropic's [setup guide](https://platform.claude.com/docs/en/build-with-claude/claude-models-on-google-cloud/anthropic-managed) walks you through each of those steps.
2. Grant LiteLLM the `roles/claude.user` role on the project.
3. Copy your workspace ID from the Claude Console under **Settings > Workspaces** (it starts with `wrkspc_`).

## Parameters

| Parameter | Environment variable | Description |
|---|---|---|
| `vertex_credentials` | `GOOGLE_APPLICATION_CREDENTIALS` | Path to a service account key file, or the key in JSON format. Application default credentials are used if neither of the above is set. |
| `vertex_project` | `ANTHROPIC_GOOGLE_CLOUD_PROJECT` | Google Cloud project ID.  Defaults to the project of the credentials.  With application default credentials Google's `GOOGLE_CLOUD_PROJECT` is used first if it is set. |
| `workspace_id` | `ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID` | Claude workspace ID. Required unless `api_base` is set. |
| `api_base` | `ANTHROPIC_GOOGLE_CLOUD_BASE_URL` | Full `.../invoke` base URL. Overrides the URL LiteLLM builds from the project and workspace. The environment variable only applies to deployments that set neither `vertex_project` nor `workspace_id`. |
| `api_key` | | A ready Google access token.  LiteLLM passes it through unaltered so it will expire when the token itself expires. Set `vertex_project`, `ANTHROPIC_GOOGLE_CLOUD_PROJECT` or `api_base` with it.  If none of `vertex_project`, `ANTHROPIC_GOOGLE_CLOUD_PROJECT` or `api_base` are set then LiteLLM will load the application default credentials to determine the project so on a GCP VM the request will go to the VM's own project. |

This route doesn't read `VERTEXAI_PROJECT`, `VERTEXAI_LOCATION` or `VERTEXAI_CREDENTIALS` (those being the only routes that use `vertex_ai/`).

LiteLLM mints and refreshes the Google access token on each deployment so long running gateways will never be sending an expired token.

## Usage

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import os
import litellm

os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = "/path/to/service-account.json"
os.environ["ANTHROPIC_GOOGLE_CLOUD_PROJECT"] = "my-gcp-project"
os.environ["ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID"] = "wrkspc_01..."

response = litellm.completion(
    model="anthropic_google_cloud/{{anthropic_large}}",
    messages=[{"role": "user", "content": "Write a haiku about the sea."}],
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="ai-gateway" label="AI Gateway">

**1. Add to config.yaml**

```yaml
model_list:
  - model_name: claude-opus-gcp
    litellm_params:
      model: anthropic_google_cloud/{{anthropic_large}}
      vertex_credentials: os.environ/GOOGLE_APPLICATION_CREDENTIALS
      vertex_project: my-gcp-project
      workspace_id: os.environ/ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID
```

**2. Start LiteLLM AI Gateway**

```shell
litellm --config /path/to/config.yaml
```

**3. Call it on any of the three endpoints**

```bash
curl http://0.0.0.0:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "messages": [{"role": "user", "content": "Write a haiku about the sea."}]
  }'
```

```bash
curl http://0.0.0.0:4000/v1/messages \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "max_tokens": 1024,
    "messages": [{"role": "user", "content": "Write a haiku about the sea."}]
  }'
```

```bash
curl http://0.0.0.0:4000/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "claude-opus-gcp",
    "input": "Write a haiku about the sea."
  }'
```

</TabItem>
</Tabs>

Streaming, tool calls and prompt caching work exactly as on the [Anthropic provider](./anthropic.md). The `/v1/messages/count_tokens` responds with LiteLLM's local token estimate on that route rather than Anthropic's exact count.

The [advisor tool](../completion/anthropic_advisor_tool.md) is sent to Google as is and Google runs it. LiteLLM sends fast mode (`speed: "fast"`) to Google for Claude Opus 5.5, Claude Fable 5.2 and Claude Mythos 5.2, the models [Anthropic lists for fast mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode) and tracks the cost at 2x. The 1.108.x LTS line doesn't bundle in the Claude Fable 5.2 or Claude Mythos 5.2 entries. It gets their prices and fast mode from the cost map it downloads at startup so a proxy that sets `LITELLM_LOCAL_MODEL_COST_MAP=True` has neither. On the other models LiteLLM will drop `speed` when `drop_params` is set and will answer 400 when it isn't.

## US-only inference

Pass `inference_geo: "us"` to keep inference in the US. LiteLLM's cost tracking will apply the Claude API's [1.1x price for US-only inference](https://platform.claude.com/docs/en/about-claude/pricing). Only Claude 4.6 and above will accept it. The older models (e.g. Claude Haiku 4.5) will answer 400.

```yaml
model_list:
  - model_name: claude-opus-gcp-us
    litellm_params:
      model: anthropic_google_cloud/{{anthropic_large}}
      vertex_project: my-gcp-project
      workspace_id: os.environ/ANTHROPIC_GOOGLE_CLOUD_WORKSPACE_ID
      inference_geo: us
```

## Errors

| Status | Meaning |
|---|---|
| 400 `too many total text bytes` | The request's text is larger than 32 MB. |
| 401 | No workspace is set and LiteLLM answers before even making a call to Google. Google will also return a 401 `UNAUTHENTICATED` if the token is invalid or expired (e.g. an `api_key` older than an hour). |
| 403 `has not been used in project ... or it is disabled` | The `claude.googleapis.com` API is not enabled on the project 'LiteLLM' as referenced in the message. Check that `vertex_project`, `api_base` and their environment variables point to the project you've subscribed to. |
| 403, other messages | The identity lacks `roles/claude.user` on the project. |
| 404 `not_found_error` | The model is not available to your Anthropic organization. |
