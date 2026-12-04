# IBM watsonx.ai

Pass-through endpoint for the [IBM watsonx.ai REST API](https://cloud.ibm.com/apidocs/watsonx-ai), in native format (no translation). The proxy swaps the IBM API key for an IAM token and adds the `version` query parameter when the request has none.

Just replace `https://<region>.ml.cloud.ibm.com` with `LITELLM_PROXY_BASE_URL/watsonx`.

## Quick Start

### 1. Give the proxy watsonx credentials

Add one deployment per IBM project with `use_in_pass_through: true`. Each one carries the API key and region URL that can reach its project.

```yaml
model_list:
  - model_name: wx-project-a
    litellm_params:
      model: watsonx/ibm/granite-4-h-small
      api_key: os.environ/WX_KEY_A
      api_base: https://eu-de.ml.cloud.ibm.com
      project_id: os.environ/WX_PROJECT_A
      use_in_pass_through: true
  - model_name: wx-project-b
    litellm_params:
      model: watsonx/ibm/granite-4-h-small
      api_key: os.environ/WX_KEY_B
      api_base: https://us-south.ml.cloud.ibm.com
      project_id: os.environ/WX_PROJECT_B
      use_in_pass_through: true
```

With a single IBM account you can skip the deployments and set `WATSONX_URL` and `WATSONX_APIKEY` on the proxy instead.

### 2. Create a key for the route

Pass-through routes need an explicit grant, so list `/watsonx` in `allowed_passthrough_routes`. The `models` list names the deployments the key may use.

```bash
curl -X POST "$LITELLM_PROXY_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"models": ["wx-project-b"], "allowed_passthrough_routes": ["/watsonx"]}'
```

### 3. Call watsonx

```bash
curl -X POST "$LITELLM_PROXY_BASE_URL/watsonx/ml/v1/text/chat" \
  -H "Authorization: Bearer $LITELLM_VIRTUAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model_id": "ibm/granite-4-h-small",
    "project_id": "<project B id>",
    "messages": [{"role": "user", "content": "Say hi"}],
    "max_tokens": 10
  }'
```

The proxy sends this request to us-south with `WX_KEY_B`, since `wx-project-b` is the deployment for that project.

## Which deployment serves a request

<SinceVersion v="1.114.0" />

When any watsonx deployment has `use_in_pass_through: true`, the proxy picks one for each request. It reads the model from the body's `model_id`, then `model`, then from an `ml/v1/deployments/<id>/...` path, which matches a deployment whose model is `watsonx/deployment/<id>`. It reads `project_id` and `space_id` from the body, then from the query string.

A deployment matches when its model is the requested one or a wildcard like `watsonx/*` that covers the whole model id, and when its `project_id` or `space_id` is the requested one or it sets neither. If several match, a deployment set to the requested project or space wins over one that sets neither, then an exact model wins over a wildcard, then the first in `model_list` wins. Deployments added to a team are never used on `/watsonx`.

The proxy then runs the usual [model access check](../proxy/model_access.md) for the key and its team against the picked deployment's `model_name`. With `enable_tag_filtering` on, the key's or team's tags must also allow that deployment, the same way [tag routing](../proxy/tag_routing.md) picks deployments. The request goes out with the picked deployment's `api_base` and credentials.

A request that names no model, project or space, such as a model catalog `GET`, uses the first flagged deployment in `model_list`, so the key must be allowed that one.

| Request | Response |
|-------|-------|
| Matches no flagged deployment | 400 `No watsonx deployment with use_in_pass_through matches this request` |
| Key or team not allowed the picked deployment | 403 |
| Key or team tags do not allow the picked deployment | 403 |
| Path with a `.`, `..` or empty segment | 400 |

### No flagged deployment

With no flagged deployment, the proxy uses `WATSONX_URL` and `WATSONX_APIKEY` (or `WATSONX_TOKEN`, or `WATSONX_ZENAPIKEY`) and checks the key against `watsonx/<model>`, the same name a chat call would be checked against. A key whose `models` list does not allow that name gets 403.

### Upgrading from an earlier version

Before v1.114.0 every `/watsonx` request used the first flagged deployment with an `api_key`, whatever model, project or space it named, and the key's `models` list was not checked. To keep that reach, add a flagged deployment with a `watsonx/*` model and no `project_id` or `space_id`, and allow keys its `model_name`.

```yaml
model_list:
  - model_name: watsonx/*
    litellm_params:
      model: watsonx/*
      api_key: os.environ/WATSONX_APIKEY
      api_base: https://us-south.ml.cloud.ibm.com
      use_in_pass_through: true
```
