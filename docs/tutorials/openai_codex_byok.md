---
keywords: [codex subscription, codex subscription through litellm]
title: Use your ChatGPT subscription with Codex
sidebar_label: ChatGPT subscription
description: Connect Codex to LiteLLM with your ChatGPT subscription. Configure a model, create a virtual key, and start using the CLI or desktop app.
---

# Use your ChatGPT subscription with Codex

Send Codex requests through LiteLLM using your own ChatGPT login. LiteLLM controls model access and records token usage; Codex keeps your login and refreshes it.

## Prerequisites

- Codex CLI or desktop app installed, with a ChatGPT account that can use your chosen model.
- A running [LiteLLM proxy](../proxy/docker_quick_start.md) <SinceVersion v="1.109.0" /> with PostgreSQL for virtual keys and logs.

## Step 1: Configure the proxy

Add both entries to your proxy's `model_list` and restart the proxy. Skip this step if your administrator has already configured them.

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
    model_info:
      mode: responses

  - model_name: "codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      mode: responses
```

`gpt-*` routes GPT models through ChatGPT, including `gpt-image-2` for Codex's image generation tool. `codex-*` also routes Codex requests such as `codex-auto-review`, which runs approval checks. You do not need an entry per model, an OpenAI API key, or a ChatGPT auth file on the proxy. Your subscription determines which models you can use.

If the proxy has its own ChatGPT login (e.g. one set up via the [ChatGPT provider guide](../providers/chatgpt.md)), then a `/v1` request for a ChatGPT model with no ChatGPT login will use that. Any key that is permitted to use ChatGPT models (via the [`chatgpt-native` access group](#restrict-a-key-with-an-access-group) etc.) can then use that shared account with just its LiteLLM key. So if your users have their own subscriptions, leave the proxy's ChatGPT login unset.

## Step 2: Create and save a virtual key

In your proxy dashboard, open **Virtual Keys → + Create New Key**. Enter a name, select both `gpt-*` and `codex-*` under **Models**, and create the key. If you already have a key, allow both patterns before using it below.

Save your key in `~/.codex/.env`. Both the app and CLI read this file. Create it if needed; replace the key if it already exists.

```dotenv title="~/.codex/.env"
LITELLM_API_KEY=sk-<your-litellm-virtual-key>
```

Replace the placeholder with your key. Run `chmod 600 ~/.codex/.env` to keep the file private.

## Step 3: Connect Codex

Open `~/.codex/config.toml` or use **Settings → Configuration → Open config.toml** in the app. Keep your model and reasoning settings. Update `model_provider` above any `[table]` headings, then add this provider:

```toml title="~/.codex/config.toml"
model_provider = "litellm_subscription"

[model_providers.litellm_subscription]
name = "LiteLLM subscription"
base_url = "http://localhost:4000/v1"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = true
env_http_headers = { "x-litellm-api-key" = "LITELLM_API_KEY" }
```

Replace `http://localhost:4000` with your proxy URL. Keep `env_key` unset so Codex uses your ChatGPT login.

Save the file and **restart Codex**. Sign in with ChatGPT if needed, then start a new chat and choose your model.

### Or launch the CLI with `lite` {#lite-cli}

The [`lite` CLI](../proxy/management_cli.md) can set up this provider each time it starts the Codex CLI <SinceVersion v="1.109.0" />, so you can skip `~/.codex/.env` and the `config.toml` edit above. Use the virtual key from Step 2:

```bash
export LITELLM_PROXY_URL=http://localhost:4000
export LITELLM_PROXY_API_KEY=sk-<your-litellm-virtual-key>
lite codex --subscription -m gpt-<model>
```

`lite` prints `(keeping your ChatGPT login)` and starts Codex, which keeps your ChatGPT login and sends your LiteLLM key in the `x-litellm-api-key` header.

To make this the default, run `lite config set codex_subscription true`. Pass `--no-subscription` to send your LiteLLM key as Codex's API key for one session instead.

## Step 4: Verify a request

Send: **Reply with exactly Hello. Do not use tools.**

You should receive `Hello`. In the LiteLLM dashboard, open **Logs** and find the successful request with your model, virtual key, and input/output token counts.

To let LiteLLM pick the ChatGPT model for each turn, see [Auto Router with Codex and your ChatGPT subscription](./codex_chatgpt_auto_router.md).

## Step 5: Add a paid fallback (optional)

To keep working when your subscription reaches its limit, add an API-backed deployment as a fallback. **API usage is billed separately.** Fallbacks can also trigger on other request failures, not only quota errors.

Use the same `gpt-*` wildcard for both deployments. `order: 1` tries ChatGPT first; `order: 2` uses the same model through the OpenAI API. Merge this into your proxy's `config.yaml`, preserving your other models and settings:

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
      order: 1
    model_info:
      mode: responses

  - model_name: "gpt-*"
    litellm_params:
      model: "openai/gpt-*"
      api_key: os.environ/OPENAI_API_KEY
      order: 2
    model_info:
      mode: responses

  - model_name: "codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      mode: responses
```

Set `OPENAI_API_KEY` in the **proxy's environment** and restart the proxy. Keep your Codex config, `codex-*` deployment, and virtual key's access to both patterns unchanged.

Luna falls back to API Luna; Astra falls back to API Astra. The model must be available to both your subscription and API account. Check **Logs** to see which deployment served the request and its API cost. See [deployment ordering](../proxy/load_balancing.md#deployment-ordering-priority) for more options.

## Pick other LiteLLM models in Codex (optional) {#native-mixed-models}

On the LiteLLM native Codex route the Codex CLI `/model` picker will list the other LiteLLM models that your key can use alongside ChatGPT's <SinceVersion v="1.110.0" />. In the `[model_providers.litellm_subscription]` block from Step 3, change `base_url` to the native route and leave the rest of the block as is. `lite codex --subscription` always has Codex pointing at `/v1`, so use this `config.toml` block to get the picker with your key in `~/.codex/.env` as in [Step 2](#step-2-create-and-save-a-virtual-key):

```toml title="~/.codex/config.toml"
model_provider = "litellm_subscription"

[model_providers.litellm_subscription]
name = "LiteLLM subscription"
base_url = "http://localhost:4000/backend-api/codex"
wire_api = "responses"
supports_websockets = false
requires_openai_auth = true
env_http_headers = { "x-litellm-api-key" = "LITELLM_API_KEY" }
```

Add each of the other models to the proxy under their exact name. Merge this into your proxy's `config.yaml`, leaving all your other models and settings as they are:

```yaml title="config.yaml"
model_list:
  - model_name: "{{anthropic}}"
    litellm_params:
      model: "anthropic/{{anthropic}}"
      api_key: os.environ/ANTHROPIC_API_KEY
```

Set `ANTHROPIC_API_KEY` in the **proxy's environment** and restart the proxy. Then allow `{{anthropic}}` on your virtual key next to `gpt-*` and `codex-*`.

Restart the Codex CLI. `/model` shows the ChatGPT models first, then the other chat models your key can use (e.g. `{{anthropic}}`). A ChatGPT model is still running on your subscription, but on this route it bypasses the router aliases and fallbacks, so Step 5's paid fallback doesn't come into play for it. A LiteLLM model will go through LiteLLM's `/v1/responses` on your LiteLLM key, so the key's routing, budgets, guardrails, and logs all apply. The proxy strips out your ChatGPT login and account header before the request gets to the other provider.

A name goes to LiteLLM only if it's being served by a non-ChatGPT deployment under that exact `model_name` and your ChatGPT account doesn't have it listed. A `model_group_alias` or a team's public model name that points to such a deployment also qualifies. A name that Codex ships in its own catalog, a name that appears in LiteLLM's model cost map under `chatgpt/`, a name that will only be matched by a wildcard such as `gpt-*`, and a name that ChatGPT has listed for your account all remain on the subscription, so a model that OpenAI adds later will still use your subscription. The proxy pulls your account's list from the catalog that Codex fetches (or from OpenAI via your login) at most 5 times a minute per key. Each proxy worker counts those reads against itself unless the proxy is using a Redis cache. If it can't get the list because OpenAI is down, the client isn't Codex, or the key has used up its 5 reads, then the request stays on the subscription. The proxy will remember a failed read for 60 seconds.

Keep the [Auto Router](./codex_chatgpt_auto_router.md) and any LiteLLM model whose router fallback is a ChatGPT model on `/v1`. They show up in `/model` on this route, but LiteLLM serves them without your ChatGPT login. A ChatGPT tier will fail with a 400 that says you need a login, and a request that falls back to a ChatGPT model will also fail (which Codex can present as a 429 retry-limit error). Both will run on the proxy's own ChatGPT login if the proxy has one.

Only a key that may call `/v1/responses` will get access to the LiteLLM models. If the key's `allowed_routes` covers only the native routes (or the proxy's `general_settings.allowed_routes` or `admin_only_routes` keeps `/v1/responses` from the key), then Codex will see ChatGPT's catalog as unchanged and every request will use the subscription. A caller who logs in with a JWT rather than a virtual key also needs JWT permissions that allow `/v1/responses` for the model.

When a session moves from a LiteLLM model back to a ChatGPT model, the proxy just drops the reasoning items that the LiteLLM model generated and then passes the request on to OpenAI (which would reject them). The messages and tool calls are preserved.

If you select a model from the `/model` picker whose catalog entry has no reasoning effort level specified, Codex will in fact send a `none` reasoning effort. Wherever `drop_params: true` is under `litellm_settings` (or on every deployment of that model), the proxy will drop the effort for a model that doesn't support `none`, the provider then applying its own default. A model whose cost map entry or `model_info` specifies `supports_none_reasoning_effort: true` will retain it. Where there is no `drop_params`, the effort gets through to the provider unaltered, and so a provider that doesn't support `none` will simply reject the request.

Codex also ships its ChatGPT app tools with every turn. On a LiteLLM model they add to the prompt tokens for that turn, and some providers will reject them or return an empty response (Fireworks for instance can fail with a `Grammar verification failed` error). To turn them off you add `apps = false` to the `[features]` table in `config.toml` (or add the table if you don't already have one). This will also turn off the ChatGPT apps on the GPT models:

```toml title="~/.codex/config.toml"
[features]
apps = false
```

When you go and change which LiteLLM models your key can use, Codex can take around 5 minutes to reflect that change as its background server holds onto its saved list for that length of time, and simply quitting and restarting Codex won't make it any quicker. If you want to see the change sooner, just wait a minute for the proxy to pick it up, then run `codex app-server daemon restart` and restart Codex, or just start Codex with `codex --no-daemon`.

Codex prior to 0.166.0-alpha.1 drops the entire model catalog when it is over 1 MiB, so the proxy just lists the models that it can fit and logs a warning about how many it's had to exclude. The newer Codex versions have the full catalog <SinceVersion v="1.111.0" />, and an older proxy will trim it for each Codex version.

To determine which of the LiteLLM models Codex lists first, set `model_info.codex_priority` on their deployments <SinceVersion v="1.117.0" />. That only affects the order of the models in the catalog that LiteLLM presents to Codex. All other clients of `/v1/models` will see the same order as before.

```yaml title="config.yaml"
model_list:
  - model_name: claude-sonnet-4-5
    litellm_params:
      model: anthropic/claude-sonnet-4-5
      api_key: os.environ/ANTHROPIC_API_KEY
    model_info:
      codex_priority: 1
```

Models are listed lowest `codex_priority` first, ties remain in the order they appear in `/v1/models` and models without a `codex_priority` come after in that same order. A model name with multiple deployments will use the smallest value of any of those deployments. The value must be an integer and LiteLLM will log a warning and simply ignore anything else. When the catalog has to be trimmed down to fit an older Codex the models with a `codex_priority` are kept first.

### Restrict a key with an access group

A key with a model allowlist will need a rule for the ChatGPT models that OpenAI adds over time. Put the subscription wildcards in one [model access group](../proxy/model_access_groups.md) under `chatgpt/` names:

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: "chatgpt/gpt-*"
    litellm_params:
      model: "chatgpt/gpt-*"
    model_info:
      access_groups: ["chatgpt-native"]

  - model_name: "chatgpt/codex-*"
    litellm_params:
      model: "chatgpt/codex-*"
    model_info:
      access_groups: ["chatgpt-native"]
```

Then give the key `chatgpt-native` next to the other models it should reach (e.g. `{{anthropic}}`). A key can only hold an access group of wildcard models on a proxy with a [LiteLLM Enterprise](../enterprise.md) license, so if you don't have that you'll get a 403 when trying to create the key. Without a license you can give the key the two `chatgpt/` wildcard names instead of `chatgpt-native`. If the key belongs to a team with its own model list, then give the team the same group or wildcards as the key, since the native route will also check the `chatgpt/` name against the team. On the native route a key that only has a name in its `chatgpt/` form is checked as that form, so a request for `{{chatgpt}}` will be allowed if the key may call `chatgpt/{{chatgpt}}`. On `/v1` these entries only match requests that are for a `chatgpt/` name, so a plain `gpt-` or `codex-` request still goes where it went before. Codex on Step 3's `/v1` route is asking for plain names, so a key there with only `chatgpt-native` will get a 403 and still needs `gpt-*` and `codex-*`.

## Limits

Your ChatGPT plan determines model access and quota. To continue after reaching your limit, configure the [optional paid fallback](#step-5-add-a-paid-fallback-optional). ChatGPT requests have a recorded cost of $0 in LiteLLM; use request or token rate limits to cap usage.

<details>
<summary>How credentials are handled</summary>

Your LiteLLM key authorizes gateway access. Your ChatGPT login authorizes OpenAI usage and takes precedence over a saved gateway login. Codex owns sign-in and refresh; LiteLLM forwards the login for that request and redacts credential headers from logging callbacks. Gateway keys and cookies are removed before forwarding.

An explicit ChatGPT workspace selection is preserved for OpenAI to validate. Gateway and ChatGPT identities are authenticated independently. See [OpenAI's gateway guide](https://learn.chatgpt.com/docs/enterprise/sign-in-with-chatgpt-through-a-gateway) for managed rollouts.

</details>

<details>
<summary>Pi and native Codex compatibility</summary>

### Pi {#pi}

In Pi, run `/login` and choose the built-in OpenAI Codex provider. Export your key in the Terminal that launches Pi:

```bash
export LITELLM_API_KEY="sk-<your-litellm-virtual-key>"
```

Add this override to `~/.pi/agent/models.json`:

```json title="~/.pi/agent/models.json"
{
  "providers": {
    "openai-codex": {
      "baseUrl": "http://localhost:4000/backend-api/codex",
      "headers": {
        "x-litellm-api-key": "LITELLM_API_KEY"
      }
    }
  }
}
```

Replace the proxy URL, restart Pi from that Terminal, and select a model your subscription and LiteLLM key allow. The header value names the environment variable; keep Pi's built-in subscription login.

Codex can also make use of this native route. On that route the ChatGPT models retain their upstream names and require no `model_list` entry at all. They also skip the router aliases and fallbacks. The key will need to allow the requested model. To select other LiteLLM models in Codex on this route, see [Pick other LiteLLM models in Codex](#native-mixed-models). HTTP/SSE is supported. Native WebSockets are not.

</details>

## Troubleshooting

| Problem | Fix |
|---|---|
| Gateway rejects the key | Check `LITELLM_API_KEY` in `~/.codex/.env` and restart Codex. |
| Model access denied | Allow both `gpt-*` and `codex-*` on the key and choose a model your subscription supports. |
| OpenAI rejects the login or model | Sign in again with ChatGPT and choose a model your plan supports. |
| No request appears in LiteLLM | Check `model_provider` and `base_url`, then start a new Codex chat. |
| Codex says a LiteLLM model "is not supported when using Codex with a ChatGPT account" | The proxy sent it over to ChatGPT. Check that the key permits `/v1/responses`, that the proxy lists the model by its exact name, and that it's not one of the models that LiteLLM has in its cost map under `chatgpt/`. Then try again in a minute. |
| A LiteLLM model is missing from `/model` | Ensure that `base_url` ends in `/backend-api/codex`, that the key permits the model and `/v1/responses`, and that the proxy lists the model by its exact name. A name that Codex ships or that appears in LiteLLM's model cost map under `chatgpt/` will remain on ChatGPT, so you'll need to give the deployment a different name. On Codex prior to 0.166.0-alpha.1 you should check the proxy log for a warning that the catalog had left models out. |

For gateway-owned accounts, use the [ChatGPT provider guide](../providers/chatgpt.md).
