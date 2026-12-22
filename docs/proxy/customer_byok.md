# Customer BYOK (Bring Your Own Key)

{/* keep-version-note */}

Customers can use their own provider credentials on a shared LiteLLM deployment. For example, your application sends the customer's Amazon Bedrock API key with each request. A separate LiteLLM virtual key controls which models the application can call and whether it can use fallbacks. You only need one LiteLLM deployment per Bedrock model, even if many customers use it.

## Configure a shared Bedrock deployment

Give the BYOK deployment its own model name and use a nonempty, invalid placeholder for the provider key. Do not use an operator key on this deployment. Keep deployments that use operator credentials under different model names.

```yaml title="config.yaml"
model_list:
  - model_name: byok-bedrock-sonnet
    litellm_params:
      model: bedrock/us.anthropic.claude-sonnet-4-6
      aws_region_name: us-east-1
      api_key: "<NO_CUSTOMER_KEY>"
      configurable_clientside_auth_params: ["api_key"]
    model_info:
      cooldown_time: 0
```

The request-body `api_key` replaces the placeholder for that request. LiteLLM sends it to Bedrock as a bearer token. LiteLLM already accepts a body `api_key` without an opt-in, so listing it in `configurable_clientside_auth_params` records intent and does not make it required. See [Clientside LLM Credentials](./clientside_auth.md) and [Bedrock authentication](../providers/bedrock.md#authentication).

Keep the upstream endpoint under operator control. Do not add `api_base`, `base_url`, or AWS endpoint and identity settings to the client allowlist for this setup. LiteLLM clears operator-configured provider fields such as AWS credentials and region when a client redirects the upstream URL, but redirects are unnecessary here. Leave `general_settings.allow_client_side_credentials` off. It enables a broader set of overrides across the proxy, whereas a per-deployment opt-in can limit additional overrides to the deployments and fields that need them.

## Require the customer key and disable fallbacks

At your application or gateway, require a nonempty customer Bedrock API key before sending the request to LiteLLM. Forward only `api_key` as a provider credential. If the request omits it, LiteLLM sends the placeholder, and Bedrock rejects it. Omission does not trigger a missing-key check at the proxy. Reject blank values as well. An explicitly empty string can take the Bedrock SigV4 path, which can use AWS credentials available to the proxy process. For strict isolation, run the BYOK proxy without operator AWS credentials or an operator IAM role.

Issue a dedicated [LiteLLM virtual key](./virtual_keys.md) that can call only the BYOK model names. Set `"disable_fallbacks": true` in the key's metadata to enforce it on every request. Do not configure fallbacks for the BYOK aliases. An upstream error can otherwise route to a deployment that uses its own provider credentials. Disabling fallbacks on the key also covers proxy-wide default fallbacks. See [Disable fallbacks](./reliability.md#disable-fallbacks-per-requestkey).

## Send the customer key

Use the LiteLLM virtual key to authenticate to the proxy. Put the customer's Bedrock key in the JSON body as `api_key`. The examples read both values from environment variables.

```python
import os

from openai import OpenAI

customer_key = os.environ["CUSTOMER_BEDROCK_API_KEY"]
if not customer_key.strip():
    raise ValueError("Customer Bedrock API key is required")

client = OpenAI(
    base_url="https://litellm.example.com",
    api_key=os.environ["LITELLM_VIRTUAL_KEY"],
)

response = client.chat.completions.create(
    model="byok-bedrock-sonnet",
    messages=[{"role": "user", "content": "Say hello."}],
    extra_body={"api_key": customer_key},
)
print(response.choices[0].message.content)
```

```bash
payload=$(jq -ne '
  (env.CUSTOMER_BEDROCK_API_KEY // "") as $key
  | if ($key | test("\\S")) then
      {model: "byok-bedrock-sonnet",
       messages: [{role: "user", content: "Say hello."}],
       api_key: $key}
    else
      error("Customer Bedrock API key is required")
    end
') || exit 1

printf '%s' "$payload" | curl --fail-with-body https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_VIRTUAL_KEY" \
  -H "Content-Type: application/json" \
  --data-binary @-
```

## Keep customer errors from affecting other customers

When a request supplies `api_key`, LiteLLM derives a request-scoped deployment ID from the effective deployment parameters, including the key. Requests with different keys have different IDs. A failure under a customer key does not count against the shared deployment or cool it down. The `model_info.cooldown_time: 0` setting additionally disables cooldowns for requests that run on the template itself, such as a request that omits the key and receives a Bedrock auth error.

The request-body fields that trigger this deployment ID logic are `api_key`, `api_base`, and `base_url`. Raw AWS SigV4 fields such as `aws_access_key_id`, `aws_secret_access_key`, and `aws_session_token` do not trigger it on their own. Use a Bedrock API key for the shared-template setup described here.

## Store credentials by team or project

If callers should not send the provider key with every request, [Credential Routing](./credential_routing.md) can select a stored credential by team or project and model. It supports `api_key`, including a Bedrock bearer token, but does not inject raw AWS SigV4 fields. When no override resolves, LiteLLM uses the deployment's defaults. Keep the placeholder and the fallback restrictions if these deployments must never use operator credentials.
