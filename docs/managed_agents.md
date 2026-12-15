---
sidebar_label: /v1beta/agents (Gemini Managed Agents)
slug: /managed_agents
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Google AI Studio - Managed Agents

LiteLLM now supports the [Google AI Studio Managed Agents API](https://ai.google.dev/gemini-api/docs/gemini-agents/gemini-agents#manage-agents). Create, manage, and run custom agents through LiteLLM.

## Overview

There are two distinct steps:

1. **Create a custom agent**: /v1beta/agents defines your agent on the Gemini side (name, base model, instructions).
2. **Run the agent**: Once you have created a named agent, you can interact with it by specifying its resource name in the agent field of the /interactions request.

LiteLLM does **not** store the agent in its own database. The agent lives entirely on Google's side. LiteLLM is just the auth + routing layer.

## Quick start

<Tabs>
<TabItem value="proxy" label="Proxy">

Add your Gemini API key to the environment:

```bash
export GEMINI_API_KEY="AIzaSy..."
```

**Minimal `proxy_config.yaml`**:

```yaml
general_settings:
  master_key: "sk-<your-litellm-master-key>"

environment_variables:
  GEMINI_API_KEY: "AIzaSy..."   # or set in shell env
```

Start the proxy:

```bash
litellm --config proxy_config.yaml
```

If `GEMINI_API_KEY` is not set, all managed-agent calls will fail with an auth error from Google.

The proxy uses its own `GEMINI_API_KEY` only for requests made with the master key or another proxy admin key. Other virtual keys must send their own Gemini key in `litellm_params_template`, as shown in [Authentication](#authentication), or the proxy answers `401`.

</TabItem>
<TabItem value="sdk" label="SDK">

```python
import os
import litellm

os.environ["GEMINI_API_KEY"] = "AIzaSy..."
```

You can also pass `api_key="AIzaSy..."` to each call instead of setting the environment variable.

</TabItem>
</Tabs>

## 1. Create an agent

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl -X POST "http://localhost:4000/v1beta/agents" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-custom-slides-agent",
    "base_agent": "antigravity-preview-05-2026",
    "instructions": "You are a helpful assistant that creates slides.",
    "base_environment": {"env_id": "YOUR_ENVIRONMENT_ID"}
}'
```

**Response:**

```json
{
  "id": "my-slides-agent",
  "base_agent": "antigravity-preview-05-2026",
  "system_instruction": "You are a helpful assistant that creates slides."
}
```

</TabItem>
<TabItem value="sdk" label="SDK">

```python
response = litellm.interactions.agents.create(
    name="my-slides-agent",
    base_agent="antigravity-preview-05-2026",
    instructions="You are a helpful assistant that creates slides.",
    custom_llm_provider="gemini",
    base_environment={"env_id": "YOUR_ENVIRONMENT_ID"}
)
print(response.id)  # "my-slides-agent"
```

Async variant: `litellm.interactions.agents.acreate(...)`.

</TabItem>
</Tabs>

**Parameters:**

| Field | Required | Description |
|---|---|---|
| `name` | Yes | Unique agent identifier, used as the ID in later calls |
| `base_agent` | Yes | Base model to build on. Currently only `"antigravity-preview-05-2026"` is supported by Google |
| `instructions` | No | System-level instructions for the agent |
| `base_environment` | No | Environment config (e.g. GCS skill sources) |

> Calling create twice with the same `name` returns a `409 Conflict` from Google.

## 2. Run an agent

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl -X POST "http://localhost:4000/v1beta/interactions" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent": "my-slides-agent",
    "input": "Create a slide deck on the Fibonacci sequence",
    "environment": "remote" # required for agents
  }'
```

</TabItem>
<TabItem value="sdk" label="SDK">

```python
response = litellm.interactions.create(
    agent="my-slides-agent",
    input="Create a slide deck on the Fibonacci sequence",
    environment="remote"
)
print(response)
```

Async variant: `litellm.interactions.acreate(...)`.

</TabItem>
</Tabs>

Note: pass `agent`, **not** `model`. The agent name is not a LiteLLM model, do not put it in the `model` field.

See also: [/interactions](/docs/interactions) for the full Interactions API.

## Manage agents

### List agents

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl "http://localhost:4000/v1beta/agents" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**Response**
```json
{
    "agents": [
        {
            "id": "my-custom-slides-agent"
        },
        {
            "id": "my-custom-slides-agent-1"
        }
    ]
}
```

</TabItem>
<TabItem value="sdk" label="SDK">

```python
agents = litellm.interactions.agents.list()
```

</TabItem>
</Tabs>

### Get an agent

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl "http://localhost:4000/v1beta/agents/my-slides-agent" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

**Response**
```json
{
    "id": "my-custom-slides-agent",
    "base_agent": "antigravity-preview-05-2026",
    "system_instruction": "You are a helpful assistant that creates slides.",
    "base_environment": {
        "sources": [
            {
                "type": "gcs",
                "source": "gs://eap-templates/slides-skill",
                "target": "/.agents/skills/slides-skill"
            }
        ],
        "type": "remote"
    }
}
```

</TabItem>
<TabItem value="sdk" label="SDK">

```python
agent = litellm.interactions.agents.get(
    name="my-slides-agent"
)
```

</TabItem>
</Tabs>

### Delete an agent

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl -X DELETE "http://localhost:4000/v1beta/agents/my-slides-agent" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```

</TabItem>
<TabItem value="sdk" label="SDK">

```python
litellm.interactions.agents.delete(
    name="my-slides-agent",
    custom_llm_provider="gemini",
)
```

</TabItem>
</Tabs>

### List agent versions

<Tabs>
<TabItem value="proxy" label="Proxy">

```bash
curl "http://localhost:4000/v1beta/agents/my-slides-agent/versions" \
  -H "Authorization: Bearer $LITELLM_API_KEY"
```
**Response**
```json
{
    "agentVersions": [
        {
            "agent": "antigravity-preview-05-2026",
            "base_environment": {
                "env_id": "sdsdd"
            },
            "instructions": "You are a helpful assistant that creates slides",
            "name": "agents/my-custom-slides-agent-1/versions/a7616fd3-4e3e-48e7-aea7-9ac76b4f37ab"
        }
    ]
}
```


</TabItem>
<TabItem value="sdk" label="SDK">

```python
versions = litellm.interactions.agents.list_versions(
    name="my-slides-agent",
    custom_llm_provider="gemini",
)
```

</TabItem>
</Tabs>

## Authentication

| Method | How to provide the key |
|---|---|
| **Proxy** | Set `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) in the proxy's environment. Virtual keys (`sk-...`) authenticate users *to the proxy*; the proxy uses your Gemini key to talk to Google. |
| **SDK** | Set `GEMINI_API_KEY` in the environment, or pass `api_key="AIzaSy..."` to each call. |

On the proxy, the `GEMINI_API_KEY` / `GOOGLE_API_KEY` fallback applies only to proxy admins (the master key or a key with the `proxy_admin` role). Any other virtual key gets a `401` unless the request carries its own Gemini key in `litellm_params_template`. On `POST /v1beta/agents`, put it in the JSON body:

```bash
curl -X POST "http://localhost:4000/v1beta/agents" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-custom-slides-agent",
    "base_agent": "antigravity-preview-05-2026",
    "litellm_params_template": {"api_key": "'"$GEMINI_API_KEY"'"}
}'
```

On the `GET` and `DELETE` routes, send the same object as a URL-encoded JSON `litellm_params_template` query parameter. Don't send `api_key` as a plain query parameter. Either way the key is in the URL, and URL encoding doesn't hide it, so it shows up in any access log that records query strings, on the proxy (Uvicorn's access log does by default) and on any load balancer or reverse proxy in front of it. Turn off or redact query strings in those logs before using these routes with a caller-supplied key.

```bash
curl -G "http://localhost:4000/v1beta/agents" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  --data-urlencode 'litellm_params_template={"api_key": "'"$GEMINI_API_KEY"'"}'
```

### Custom Gemini endpoint

<SinceVersion v="1.112.2" />

To send managed-agent calls to an endpoint other than `https://generativelanguage.googleapis.com`, set `GEMINI_API_BASE` in the proxy's environment. The proxy now answers `400` when a request to any `/v1beta/agents` route sets `api_base`, `base_url`, `vertex_project` or another endpoint or credential-routing parameter in the body or in `litellm_params_template`. This applies to every caller, including proxy admins, and even when `allow_client_side_credentials` is on; `api_key` stays allowed. Earlier versions accepted a per-request `api_base` together with an explicit `api_key`. See [PR #56311](https://github.com/BerriAI/litellm/pull/56311).

There is no way to use managed agents with any provider other than Google AI Studio. Other providers are not supported by this API.


## Limitations

- `base_agent` only accepts `"antigravity-preview-05-2026"` (Google's current restriction).
- Agents are stored on Google's side only. LiteLLM does not persist them in its database. If you delete an agent via Google's API directly, the proxy will not know.
- Custom agents created through `/v1beta/agents` live on Google AI Studio (`gemini`) only. The Interactions API `agent` param works on both `gemini` and `vertex_ai`, for example Google's Deep Research agent on Vertex AI, see [Deep Research on Vertex AI](./interactions.md#deep-research-on-vertex-ai). Use the `model` param to call other providers' models.
- On the proxy, only proxy admins can use the `GEMINI_API_KEY` / `GOOGLE_API_KEY` from the proxy environment. Other virtual keys pass their own key in `litellm_params_template`, see [Authentication](#authentication).

## Tags

`gemini` `managed-agents` `interactions` `google-ai-studio` `agents` `litellm-proxy`