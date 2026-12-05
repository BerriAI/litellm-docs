import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';

# Service Accounts

Use this if you want to create Virtual Keys that are not owned by a specific user but instead created for production projects

Why use a service account key?
  - Prevent key from being deleted when user is deleted.
  - Apply team limits, not team member limits to key.

## Service Account vs Regular Keys

| Feature | Regular Key | Service Account Key |
|---------|------------|-------------------|
| `user_id` | Optional | Always `null` |
| `team_id` | Optional | Required |
| Applied limits | Depend on whether the key is personal or team scoped | Key and team limits, without personal or team-member limits |
| Key deleted when user is deleted? | Yes | No |
| `service_account_id` in metadata | Not set | Immutable once set |
| `team_member_key_duration` | Inherits | Does not inherit |

:::info Service accounts cannot hold admin roles

A service-account key has no owning user, so its `user_id` is always `null`. LiteLLM takes a key's proxy role from the user who owns it, so this key never acts as a proxy admin. In its own team it acts with the `user` team role. It can create or update keys in that team where the team's [member permissions](./access_control.md#team-member-permissions) allow it, and it never acts as a team admin.

For admin automation, create a dedicated internal user, give it the `proxy_admin` role for proxy-wide changes, `proxy_admin_viewer` for read-only jobs, or the team `admin` role for changes to one team, and generate a key owned by that user. Deleting a user also deletes its keys, so keep this account separate from any person's account. See [service accounts](./multi_tenant_architecture.md#service-accounts) for how this identity compares with the others.

:::

## Budgets & Limits

Service account keys use the team's limits and can have limits of their own. See [budget precedence](./access_management/inheritance.md#budgets) for how those caps combine.

- Set `max_budget`, `tpm_limit`, or `rpm_limit` on the key to add a key-specific limit.
- `team_member_key_duration` (an enterprise feature that controls how long team-member keys last) does **not** apply to service account keys.

## Usage

Use the `/key/service-account/generate` endpoint to generate a service account key.


```bash
curl -L -X POST 'http://localhost:4000/key/service-account/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "team_id": "my-unique-team"
}'
```

### `service_account_id` field

You can optionally provide a `service_account_id` inside `metadata` to give the key a stable, human-readable identifier:

```bash
curl -L -X POST 'http://localhost:4000/key/service-account/generate' \
-H "Authorization: Bearer $LITELLM_API_KEY" \
-H 'Content-Type: application/json' \
-d '{
    "team_id": "my-unique-team",
    "metadata": {
        "service_account_id": "my-ci-pipeline"
    }
}'
```

**Immutability rules.** Once `service_account_id` is set, it cannot be changed:

| Operation | Result |
|-----------|--------|
| Overwrite with a different value | `400` error |
| Set to `null` explicitly | `400` error |
| Send `metadata: null` (would clear it) | `400` error |
| Omit `metadata` entirely on update | Safe — existing value is preserved |
| Resend the same value | Allowed (no-op) |

## Default routes for AI API keys

To let new service account keys read their own spend and key info, select **AI APIs** in the Admin UI or send `"key_type": "llm_api"` to `POST /key/service-account/generate`. Set these routes in the proxy configuration. The spend report requires an Enterprise license.

```yaml
litellm_settings:
  default_key_generate_params:
    allowed_routes:
      - llm_api_routes
      - /key/spend/report
      - /key/info
```

The configured list must include `llm_api_routes`. The eligible extra routes are `/key/spend/report`, `/key/info`, `/key/health`, `/model/info`, `/v1/model/info`, `/v2/model/info`, and `/model_group/info`. The proxy ignores other configured entries for these keys, including management route groups and wildcards. The spend report and key info routes are scoped to the calling key, including when other keys belong to the same team.

The [default routes](./virtual_keys.md#default-keygenerate-params) apply at creation. Omit `key_type` in the API to keep the service account's ordinary route behavior, including the ability to create team keys where the team grants that permission.

## Example - require `user` param for all service account requests

For global and per-key requirements with a complete proxy setup, see [Enforced required params](./enforced_params.md).


### 1. Set settings for Service Accounts

Set `service_account_settings` if you want to create settings that only apply to service account keys

```yaml
general_settings:
    service_account_settings: 
        enforced_params: ["user"] # this means the "user" param is enforced for all requests made through any service account keys
```

### 2. Create Service Account Key on LiteLLM Proxy Admin UI

<Image img={require('../../img/create_service_account.png')} />

### 3. Test Service Account Key 

<Tabs>

<TabItem value="Unsuccessful call" label="Unsuccessful call">


```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer <sk-your-service-account>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "hello"
        }
    ]
}'
```

Expected Response

```json
{
  "error": {
    "message": "BadRequest please pass param=user in request body. This is a required param for service account",
    "type": "bad_request_error",
    "param": "user",
    "code": "400"
  }
}
```

</TabItem>

<TabItem value="Successful call" label="Successful call">


```shell
curl --location 'http://localhost:4000/chat/completions' \
    --header 'Authorization: Bearer <sk-your-service-account>' \
    --header 'Content-Type: application/json' \
    --data '{
    "model": "{{openai_small}}",
    "messages": [
        {
        "role": "user",
        "content": "hello"
        }
    ],
    "user": "test-user"
}'
```

Expected Response

```json
{
  "id": "chatcmpl-ad9595c7e3784a6783b469218d92d95c",
  "choices": [
    {
      "finish_reason": "stop",
      "index": 0,
      "message": {
        "content": "\n\nHello there, how may I assist you today?",
        "role": "assistant",
        "tool_calls": null,
        "function_call": null
      }
    }
  ],
  "created": 1677652288,
  "model": "{{openai_small}}",
  "object": "chat.completion",
  "system_fingerprint": "fp_44709d6fcb",
  "usage": {
    "completion_tokens": 12,
    "prompt_tokens": 9,
    "total_tokens": 21,
    "completion_tokens_details": null
  },
  "service_tier": null
}
```

</TabItem>

</Tabs>

