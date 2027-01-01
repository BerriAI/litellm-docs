# IBM watsonx.ai

Pass-through endpoints for IBM watsonx.ai - call provider-specific endpoint, in native format (no translation).

| Feature | Supported | Notes |
|-------|-------|-------|
| Logging | ✅ | works across all integrations |
| Streaming | ✅ | send `"stream": true` in the request body |
| Deployment selection | ✅ | by model, `project_id` and `space_id` |
| Key and team model access | ✅ | checked against the selected deployment |

Just replace your watsonx.ai URL, for example `https://us-south.ml.cloud.ibm.com`, with `LITELLM_PROXY_BASE_URL/watsonx`. LiteLLM adds the IBM credentials and a `version` query parameter (`2024-03-13` unless the request sends its own).

## Quick Start

### 1. Add a watsonx deployment for pass-through

Set `use_in_pass_through: true` on each watsonx deployment that `/watsonx` requests may use.

```yaml title="config.yaml"
model_list:
  - model_name: granite-prod
    litellm_params:
      model: watsonx/ibm/granite-3-8b-instruct
      api_base: https://us-south.ml.cloud.ibm.com
      api_key: os.environ/WATSONX_APIKEY
      project_id: os.environ/WATSONX_PROJECT_ID
      use_in_pass_through: true

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

### 2. Start the proxy

```bash
litellm --config config.yaml
```

### 3. Create a key that can call the route

A virtual key needs the `/watsonx` route in `allowed_passthrough_routes` and access to the deployment's `model_name`. The master key needs neither.

```bash
curl http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "models": ["granite-prod"],
    "metadata": {"allowed_passthrough_routes": ["/watsonx"]}
  }'
```

### 4. Call watsonx.ai through the proxy

Send the IBM request body as is.

```bash
curl http://localhost:4000/watsonx/ml/v1/text/generation \
  -H "Authorization: Bearer sk-your-key" \
  -H "Content-Type: application/json" \
  -d '{
    "model_id": "ibm/granite-3-8b-instruct",
    "project_id": "your-project-id",
    "input": "Hello"
  }'
```

## How LiteLLM picks the deployment

<SinceVersion v="1.118.0" />

Only deployments with `use_in_pass_through: true` and a `watsonx/` model are considered. Team-scoped deployments (those with a `team_id` in `model_info`) are never used.

LiteLLM reads these fields from the JSON body and the query string:

| Request field | Compared with |
|-------|-------|
| `model_id`, `model` or `base_model_id` | The deployment's model without the `watsonx/` prefix. A wildcard such as `watsonx/*` matches any model |
| `project_id` | The deployment's `project_id` (or `watsonx_project`) |
| `space_id` | The deployment's `space_id` |

For a call to `/watsonx/ml/v1/deployments/<id>/...`, the model is `deployment/<id>`.

A deployment with neither `project_id` nor `space_id` accepts any project or space. A deployment that sets one is skipped when the request sends a different value. When several deployments match, one whose project or space equals the request wins over one with no scope, and an exact model wins over a wildcard. A request with no model, such as `GET /watsonx/ml/v1/foundation_model_specs`, can match several deployments equally. LiteLLM then uses the first of them, in config order, that the key and its team can both access. If they can access none, the first matching deployment stays selected and the request gets a 403.

The request then goes to the selected deployment's `api_base` with its `api_key`, `token` or `zen_api_key`.

## Access checks

<SinceVersion v="1.118.0" />

The key and its team must have access to the selected deployment's `model_name`, the same way as on `/chat/completions`. If the key or team uses [tag based routing](../proxy/tag_routing.md) and its tags do not allow the selected deployment, the request is rejected.

Per-model budgets are checked on the selected deployment's `model_name` too, so a request with no model is counted against the deployment that serves it.

| Status | When |
|-------|-------|
| 400 | No flagged deployment matches the model, project and space in the request |
| 400 | The query string and the body send different values for the same field, a field is empty or not a string, or the request names more than one model |
| 400 | The body or query string contains `custom_body` or `query_params` |
| 400 | The path contains `.`, `..` or empty segments |
| 403 | The key is not granted the route in `allowed_passthrough_routes` |
| 403 | The key or team cannot access the selected deployment's `model_name`, or its tags do not allow it |

## Without a flagged deployment

When no watsonx deployment sets `use_in_pass_through: true`, LiteLLM uses the watsonx environment variables instead: `WATSONX_URL` (or `WATSONX_API_BASE`) for the base URL and `WATSONX_APIKEY`, `WATSONX_TOKEN` or `WATSONX_ZENAPIKEY` for credentials.

:::info

Once any watsonx deployment sets `use_in_pass_through: true`, a request that matches none of them gets a 400 and does not fall back to the environment variables. Check that each project and space your clients call has a flagged deployment before you add the first one.

:::
