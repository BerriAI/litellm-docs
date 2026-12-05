---
sidebar_label: "Wildcard Routing"
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Provider specific Wildcard routing 

**Proxy all models from a provider**

Use this if you want to **proxy all models from a specific provider without defining them on the config.yaml**

For a new bare model ID such as `claude-newfamily-5`, [fallback generalizations](./fallback_generalizations.md) can infer the provider used in a virtual key's `provider/*` access check. Routing rules do not add pricing or bypass key permissions.

## Step 1. Define provider specific routing 

<Tabs>
<TabItem value="sdk" label="SDK">

```python
import os
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "anthropic/*",
            "litellm_params": {
                "model": "anthropic/*",
                "api_key": os.environ["ANTHROPIC_API_KEY"]
            }
        }, 
        {
            "model_name": "groq/*",
            "litellm_params": {
                "model": "groq/*",
                "api_key": os.environ["GROQ_API_KEY"]
            }
        }, 
        {
            "model_name": "fo::*:static::*", # all requests matching this pattern will be routed to this deployment, example: model="fo::hi::static::hi" will be routed to deployment: "openai/fo::*:static::*"
            "litellm_params": {
                "model": "openai/fo::*:static::*",
                "api_key": os.environ["OPENAI_API_KEY"]
            }
        }
    ]
)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

**Step 1** - define provider specific routing on config.yaml
```yaml
model_list:
  # provider specific wildcard routing
  - model_name: "anthropic/*"
    litellm_params:
      model: "anthropic/*"
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: "groq/*"
    litellm_params:
      model: "groq/*"
      api_key: os.environ/GROQ_API_KEY
  - model_name: "fo::*:static::*" # all requests matching this pattern will be routed to this deployment, example: model="fo::hi::static::hi" will be routed to deployment: "openai/fo::*:static::*"
    litellm_params:
      model: "openai/fo::*:static::*"
      api_key: os.environ/OPENAI_API_KEY
```
</TabItem>
</Tabs>

## [PROXY-Only] Step 2 - Run litellm proxy 

```shell
$ litellm --config /path/to/config.yaml
```

## Step 3 - Test it 

<Tabs>  
<TabItem value="sdk" label="SDK">

```python
from litellm import Router

router = Router(model_list=...)

# Test with `anthropic/` - all models with `anthropic/` prefix will get routed to `anthropic/*`
resp = router.completion(model="anthropic/{{anthropic}}", messages=[{"role": "user", "content": "Hello, Claude!"}])
print(resp)

# Test with `groq/` - all models with `groq/` prefix will get routed to `groq/*`
resp = router.completion(model="groq/llama3-8b-8192", messages=[{"role": "user", "content": "Hello, Groq!"}])
print(resp)

# Test with `fo::*::static::*` - all requests matching this pattern will be routed to `openai/fo::*:static::*`
resp = router.completion(model="fo::hi::static::hi", messages=[{"role": "user", "content": "Hello, Claude!"}])
print(resp)
```

</TabItem>
<TabItem value="proxy" label="PROXY">

Test with `anthropic/` - all models with `anthropic/` prefix will get routed to `anthropic/*`
```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "anthropic/{{anthropic}}",
    "messages": [
      {"role": "user", "content": "Hello, Claude!"}
    ]
  }'
```

Test with `groq/` - all models with `groq/` prefix will get routed to `groq/*`
```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "groq/llama3-8b-8192",
    "messages": [
      {"role": "user", "content": "Hello, Claude!"}
    ]
  }'
```

Test with `fo::*::static::*` - all requests matching this pattern will be routed to `openai/fo::*:static::*`
```shell
curl http://localhost:4000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -d '{
    "model": "fo::hi::static::hi",
    "messages": [
      {"role": "user", "content": "Hello, Claude!"}
    ]
  }'
```

</TabItem>
</Tabs>


## [PROXY-Only] Team-scoped and proxy-wide wildcards

A team can [add its own wildcard deployment](/docs/proxy/team_model_add) with its own credentials, so that team's keys use the team's provider account. When a request matches both a team wildcard and a proxy-wide wildcard, the team's deployment serves the request by default. A key without a matching team wildcard uses the proxy-wide deployment.

```yaml
model_list:
  # Proxy-wide: serves keys that have no team-scoped openrouter/* deployment
  - model_name: openrouter/*
    litellm_params:
      model: openrouter/*
      api_key: os.environ/SHARED_OPENROUTER_API_KEY
```

```bash
# Team-scoped: serves keys that belong to this team, with the team's own credentials
curl -X POST 'http://0.0.0.0:4000/model/new' \
  -H 'Authorization: Bearer $LITELLM_MASTER_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "model_name": "openrouter/*",
    "litellm_params": {"model": "openrouter/*", "api_key": "<team-openrouter-key>"},
    "model_info": {"team_id": "<team-id>"}
  }'
```

The `x-litellm-model-id` response header names the deployment that served a request, so a call with one of the team's keys returns the team deployment's id and a call with any other key returns the proxy-wide deployment's id.

To give a matching proxy-wide wildcard priority, set `model_info.wildcard_order` on its deployment. Lower numbers have higher priority. A route with an explicit number takes precedence over one with no number. If the numbers are equal, or both routes omit the field, the team's route wins. When several deployments serve one matching pattern, LiteLLM compares the lowest explicit rank among the deployments eligible for that route. The deployment `order` setting still controls priority within the selected group.

For example, a team has an `openrouter/*` deployment with its own provider key and no `wildcard_order`. The proxy admin adds this deployment:

```yaml
model_list:
  - model_name: openrouter/google/*
    litellm_params:
      model: openrouter/google/*
      api_key: os.environ/OPENROUTER_API_KEY
    model_info:
      wildcard_order: 1
```

A team key calling `openrouter/google/...` now uses the shared provider key. Requests for `openrouter/openai/...` still use the team's key. Removing `wildcard_order` restores team-first routing for Google models.

For a deployment managed through the API, send `{"model_info": {"wildcard_order": null}}` to `PATCH /model/{model_id}/update` to clear its saved priority. Omitting the field preserves the current priority. Sending an integer replaces it.

## [[PROXY-Only] Control Wildcard Model Access](/docs/proxy/model_access#advanced-model-access-groups)