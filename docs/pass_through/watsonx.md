# IBM watsonx.ai

Pass-through endpoint for the [IBM watsonx.ai REST API](https://cloud.ibm.com/apidocs/watsonx-ai), in native format (no translation). The proxy swaps the IBM API key for an IAM token and adds the `version` query parameter when the request has none.

Just replace `https://<region>.ml.cloud.ibm.com` with `LITELLM_PROXY_BASE_URL/watsonx`.

## Quick Start

### 1. Give the proxy watsonx credentials

Add a deployment with `use_in_pass_through: true` for each IBM project and model you call. Each one carries the API key and region URL that can reach its project. A request for a model and project that no deployment matches gets 400, so with the config below a call for any model other than granite gets 400. Picking the deployment by project works <SinceVersion v="1.114.0" />. Before that, in v1.108.1 and later v1.108.x releases and from v1.109.0, every request goes to the first flagged deployment that has an `api_key`.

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

When any watsonx deployment has `use_in_pass_through: true`, the proxy picks one for each request. A deployments path such as `ml/v1/deployments/<id>/text/generation`, `ml/v4/deployments/<id>/predictions` or a bare `ml/v4/deployments/<id>` names the model first, and it matches a deployment whose model is `watsonx/deployment/<id>`. Otherwise the proxy reads the model from `model_id`, `model` or `base_model_id` in the body or the query string, and from a tuning job's base model in `parameters.base_model.model_id` or `prompt_tuning.base_model.model_id`. It reads `project_id` and `space_id` from the body and the query string too. It never adds the deployment's `project_id` or `space_id` to the request, so keep sending them yourself. A request whose fields name more than one model, or that sends a field in both the body and the query string with different values, gets 400.

A deployment matches when its model is the requested one or a wildcard like `watsonx/*` that covers the whole model id. Its `project_id` or `space_id` must be the requested one, unless it sets neither. A deployment with a project also matches a request that names no project or space. If several match, a deployment set to the requested project or space wins over one that sets neither, then an exact model wins over a wildcard, then the first in `model_list` wins. Deployments added in the Admin UI have no fixed order among themselves, so give each one its own model, project or space instead of relying on order. Deployments added to a team are never used on `/watsonx`.

The proxy then runs the usual [model access check](../proxy/model_access.md) for the key and its team against the picked deployment's `model_name`. When the picked deployment's `model_name` is itself a wildcard such as `watsonx/*`, the check uses the name a chat call would use for the requested model, such as `watsonx/meta-llama/llama-3-3-70b-instruct`. Any other `model_name` is checked as written, even when its model is a wildcard. With `enable_tag_filtering` on, the key's or team's tags must also allow that deployment, the same way [tag routing](../proxy/tag_routing.md) picks deployments. The request goes out to the picked deployment's `api_base` with its credentials, subject to the `WATSONX_TOKEN` and `WATSONX_ZENAPIKEY` note in step 1.

A request that names no model, project or space, such as a model catalog `GET`, uses the first flagged deployment in `model_list`, so the key must be allowed that one. Add `project_id` to its query string to have that project's deployment serve it instead. When a request that names no model picks a deployment whose `model_name` is a wildcard such as `watsonx/*`, the check uses that wildcard, since the request may reach any model, so a key allowed only `watsonx/<model>` names gets 403.

| Request | Response |
|-------|-------|
| Matches no flagged deployment | 400 `No watsonx deployment with use_in_pass_through matches this request` |
| Names more than one model | 400 `Invalid watsonx pass-through request` |
| Sends `model_id`, `model`, `base_model_id`, `project_id` or `space_id` in the body and the query string with different values | 400 `Invalid watsonx pass-through request` |
| Sends `model_id`, `model`, `base_model_id`, `project_id`, `space_id` or a tuning job's base model empty, or as something other than a string or `null` | 400 `Invalid watsonx pass-through request` |
| Sends `custom_body` or `query_params` as a top-level JSON body field or in the query string | 400 `Invalid watsonx pass-through request` |
| Key or team not allowed the picked deployment | 403 |
| Key or team tags do not allow the picked deployment | 403 |
| Path with a `.` or `..` segment or a `//` inside it, percent-encoded or not | 400 |

The four `Invalid watsonx pass-through request` rows apply whether or not a deployment is flagged. No IBM API takes `custom_body` or `query_params`, so send the IBM request body and query string themselves. A body field sent as `null` names nothing, though it still conflicts with a value for that field in the query string.

### No flagged deployment

With no flagged deployment, the proxy uses `WATSONX_URL` and `WATSONX_APIKEY` (or `WATSONX_TOKEN`, or `WATSONX_ZENAPIKEY`) and checks the key against `watsonx/<model>`, the same name a chat call would be checked against. A key whose `models` list does not allow that name gets 403. A request that names no model, such as a model catalog `GET`, has no name to check, so any key with the `/watsonx` grant can send it.

### Upgrading from an earlier version

In v1.108.1 and later v1.108.x releases, and from v1.109.0 until v1.114.0, every `/watsonx` request used the first flagged deployment with an `api_key`, whatever model, project or space it named, and the key's `models` list was not checked against the deployment it used. To keep that reach, add a flagged deployment with a `watsonx/*` model, no `project_id` or `space_id`, and the same `api_key` and `api_base` as that first deployment. With the Quick Start config, that is `wx-project-a`'s.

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

With `enable_tag_filtering` on, `/watsonx` now checks the key's and team's tags too, so a tagged key gets 403 from the new deployment until you give it those tags, the same as for a chat call.

Flagged deployments with no `api_key` were skipped before, so a proxy whose flagged deployments all lack one used its `WATSONX_*` env credentials for every request. Those deployments are now picked like any other flagged deployment, so requests they do not match get 400 and keys need their `model_name`. To keep the env behavior, remove `use_in_pass_through` from them.

Since v1.113.0, keys also need `/watsonx` in `allowed_passthrough_routes`, as step 2 shows.

The four `Invalid watsonx pass-through request` cases in the table above get 400 from the proxy even with no flagged deployment. Earlier versions sent them to IBM.

A `watsonx/*` deployment's `model_name` also serves `/chat/completions` for any watsonx model to keys allowed `watsonx/*`, all models, or that model's `watsonx/<model>` name. So a key you give `watsonx/<model>` names for `/watsonx` can call those models on `/chat/completions` with the `watsonx/*` deployment's IBM key. To keep `/chat/completions` closed, give the deployment a plain `model_name` such as `wx-all` instead. Keys then need `wx-all`, since only a wildcard `model_name` is checked by the requested model's chat name.

With `block_requests_for_models_without_pricing` on, a `/watsonx` request now gets 403 when the picked deployment has no price, such as one for `watsonx/deployment/<id>`, or when a `watsonx/*` deployment serves a model the cost map has no price for, such as an IBM slate embedding model. To allow it, add a flagged deployment for that model with `input_cost_per_token` and `output_cost_per_token` set. Prices set on the `watsonx/*` deployment itself would apply to every model it serves, `/chat/completions` calls included. Earlier versions skipped this check for requests that name the model in `model_id`.
