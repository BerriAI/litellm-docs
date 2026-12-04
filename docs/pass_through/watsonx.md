# IBM watsonx.ai

Pass-through endpoint for the [IBM watsonx.ai REST API](https://cloud.ibm.com/apidocs/watsonx-ai), in native format (no translation). The proxy swaps the IBM API key for an IAM token and adds the `version` query parameter when the request has none.

Just replace `https://<region>.ml.cloud.ibm.com` with `LITELLM_PROXY_BASE_URL/watsonx`.

## Quick Start

### 1. Give the proxy watsonx credentials

Add one deployment per IBM project with `use_in_pass_through: true`. Each one carries the API key and region URL that can reach its project. Picking the deployment by project works <SinceVersion v="1.114.0" />. From v1.109.0 until then, every request goes to the first flagged deployment.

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

Leave `WATSONX_TOKEN` and `WATSONX_ZENAPIKEY` unset on the proxy when your deployments carry their own `api_key`, since either one outranks a deployment's `api_key`.

### 2. Create a key for the route

The `/watsonx` route needs an explicit grant, so list it in `allowed_passthrough_routes`. The `models` list names the deployments the key may use. With no flagged deployment, list `watsonx/<model>` names instead, such as `watsonx/ibm/granite-4-h-small`.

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

Spend logs record `/watsonx` calls with zero spend, since the proxy does not price them.

## Which deployment serves a request

<SinceVersion v="1.114.0" />

When any watsonx deployment has `use_in_pass_through: true`, the proxy picks one for each request. A deployments path such as `ml/v1/deployments/<id>/text/generation`, `ml/v4/deployments/<id>/predictions` or a bare `ml/v4/deployments/<id>` names the model first, and it matches a deployment whose model is `watsonx/deployment/<id>`. Otherwise the proxy reads `model_id`, then `model`. It reads these fields and `project_id` and `space_id` from the body and the query string, and the body wins when both carry one.

A deployment matches when its model is the requested one or a wildcard like `watsonx/*` that covers the whole model id. Its `project_id` or `space_id` must be the requested one, unless it sets neither. A deployment with a project also matches a request that names no project or space. If several match, a deployment set to the requested project or space wins over one that sets neither, then an exact model wins over a wildcard, then the first in `model_list` wins. Deployments added to a team are never used on `/watsonx`.

The proxy then runs the usual [model access check](../proxy/model_access.md) for the key and its team against the picked deployment's `model_name`. When a wildcard deployment such as `watsonx/*` is picked, the check uses the name a chat call would use for the requested model, such as `watsonx/meta-llama/llama-3-3-70b-instruct`. With `enable_tag_filtering` on, the key's or team's tags must also allow that deployment, the same way [tag routing](../proxy/tag_routing.md) picks deployments. The request goes out to the picked deployment's `api_base` with its credentials, subject to the `WATSONX_TOKEN` and `WATSONX_ZENAPIKEY` note in step 1.

A request that names no model, project or space, such as a model catalog `GET`, uses the first flagged deployment in `model_list`, so the key must be allowed that one. Add `project_id` to its query string to have that project's deployment serve it instead.

| Request | Response |
|-------|-------|
| Matches no flagged deployment | 400 `No watsonx deployment with use_in_pass_through matches this request` |
| Key or team not allowed the picked deployment | 403 |
| Key or team tags do not allow the picked deployment | 403 |
| Path with a `.` or `..` segment or `//`, percent-encoded or not | 400 |

### No flagged deployment

With no flagged deployment, the proxy uses `WATSONX_URL` and `WATSONX_APIKEY` (or `WATSONX_TOKEN`, or `WATSONX_ZENAPIKEY`) and checks the key against `watsonx/<model>`, the same name a chat call would be checked against. A key whose `models` list does not allow that name gets 403. A request that names no model, such as a model catalog `GET`, has no name to check, so any key with the `/watsonx` grant can send it.

### Upgrading from an earlier version

From v1.109.0 until v1.114.0 every `/watsonx` request used the first flagged deployment with an `api_key`, whatever model, project or space it named, and the key's `models` list was not checked against the deployment it used. To keep that reach, add a flagged deployment with a `watsonx/*` model, no `project_id` or `space_id`, and the same `api_key` and `api_base` as that first deployment. With the Quick Start config, that is `wx-project-a`'s.

```yaml
model_list:
  - model_name: watsonx/*
    litellm_params:
      model: watsonx/*
      api_key: os.environ/WX_KEY_A
      api_base: https://eu-de.ml.cloud.ibm.com
      use_in_pass_through: true
```

A request that matches one of your existing flagged deployments still goes there, so give keys the `model_name` of every flagged deployment they should reach. For requests the new `watsonx/*` deployment serves, keys need `watsonx/*` or the `watsonx/<model>` names they call, the same names a chat call needs. Proxies with no flagged deployment now check keys against `watsonx/<model>`, so give those keys `watsonx/*` or the `watsonx/<model>` names they call.

A `watsonx/*` deployment's `model_name` also serves `/chat/completions` for any watsonx model to keys allowed `watsonx/*` or all models.

With `block_requests_for_models_without_pricing` on, a `/watsonx` request that picks a deployment with no price, such as one for `watsonx/deployment/<id>`, now gets 403. Set `input_cost_per_token` and `output_cost_per_token` on that deployment to allow it. Earlier versions skipped this check for requests that name the model in `model_id`.
