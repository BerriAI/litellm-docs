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

If the proxy has its own ChatGPT login, such as one set up with the [ChatGPT provider guide](../providers/chatgpt.md), a `/v1` request for a ChatGPT model that carries no ChatGPT login uses it. Then any key that allows ChatGPT models, including through the [`chatgpt-native` access group](#restrict-a-key-with-an-access-group), can use that shared account with only its LiteLLM key, so leave the proxy's ChatGPT login unset when your users bring their own subscriptions.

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

On LiteLLM's native Codex route, the Codex CLI's `/model` picker lists the other LiteLLM models your key can use next to ChatGPT's <SinceVersion v="1.110.0" />. In the `[model_providers.litellm_subscription]` block from Step 3, change `base_url` to the native route and keep the rest of the block as it is. `lite codex --subscription` always points Codex at `/v1`, so use this `config.toml` block to get the picker, with your key saved in `~/.codex/.env` as in [Step 2](#step-2-create-and-save-a-virtual-key):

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

Add each other model to the proxy under its exact name. Merge this into your proxy's `config.yaml`, preserving your other models and settings:

```yaml title="config.yaml"
model_list:
  - model_name: "{{anthropic}}"
    litellm_params:
      model: "anthropic/{{anthropic}}"
      api_key: os.environ/ANTHROPIC_API_KEY
```

Set `ANTHROPIC_API_KEY` in the **proxy's environment** and restart the proxy. Then allow `{{anthropic}}` on your virtual key next to `gpt-*` and `codex-*`.

Restart the Codex CLI. `/model` lists ChatGPT's models first, then the other chat models your key can use, such as `{{anthropic}}`. A ChatGPT model still runs on your subscription, but on this route it skips router aliases and fallbacks, so Step 5's paid fallback does not apply to it. A LiteLLM model answers through LiteLLM's `/v1/responses` on your LiteLLM key, so the key's routing, budgets, guardrails, and logs apply. The proxy removes your ChatGPT login and account header before the request reaches the other provider.

A name goes to LiteLLM only when a non-ChatGPT deployment serves it under that exact `model_name` and your ChatGPT account does not list it. A `model_group_alias` or a team's public model name that points at such a deployment also counts. A name Codex ships in its own catalog, a name LiteLLM's model cost map lists under `chatgpt/`, a name that only a wildcard such as `gpt-*` matches, and a name ChatGPT lists for your account stay on the subscription, so a model OpenAI adds later still uses your subscription. The proxy learns your account's list from the catalog Codex fetches, or asks OpenAI with your login, at most 5 times a minute per key. Each proxy worker counts those reads on its own unless the proxy uses a Redis cache. When it cannot get the list because OpenAI is down, the client is not Codex, or the key used up those 5 reads, the request stays on the subscription. The proxy remembers a failed read for 60 seconds.

Keep the [Auto Router](./codex_chatgpt_auto_router.md), and any LiteLLM model whose router fallback is a ChatGPT model, on `/v1`. On this route they show in `/model`, but LiteLLM serves them without your ChatGPT login. A ChatGPT tier fails with a 400 that asks for a login, and a request that falls back to a ChatGPT model fails too, which Codex can show as a 429 retry-limit error. Both run on the proxy's own ChatGPT login if the proxy has one.

Only a key that may call `/v1/responses` gets LiteLLM models. If the key's `allowed_routes` covers only the native routes, or the proxy's `general_settings.allowed_routes` or `admin_only_routes` keeps `/v1/responses` from the key, Codex sees ChatGPT's catalog unchanged and every request uses the subscription. A caller that signs in with a JWT instead of a virtual key also needs JWT permissions that allow `/v1/responses` for the model.

When a session switches from a LiteLLM model back to a ChatGPT model, the proxy drops the reasoning items the LiteLLM model produced before it forwards the request to OpenAI, which would reject them. Messages and tool calls stay.

When you pick a model whose catalog entry lists no reasoning effort levels in Codex's `/model` picker, Codex sends a `none` reasoning effort. With `drop_params: true` under `litellm_settings`, or on every deployment of that model, the proxy drops it for a model that does not support `none`, and the provider applies its own default. A model whose cost map entry or `model_info` sets `supports_none_reasoning_effort: true` keeps it. Without `drop_params`, the effort reaches the provider unchanged, so a provider that does not support `none` rejects the request.

Codex also sends its ChatGPT app tools with every turn. On a LiteLLM model they add to every turn's prompt tokens, and some providers reject them or return an empty reply, such as Fireworks, which can fail with a `Grammar verification failed` error. To turn them off, add `apps = false` to the `[features]` table in `config.toml`, or add the table if you do not have one yet. This also turns off ChatGPT apps on GPT models:

```toml title="~/.codex/config.toml"
[features]
apps = false
```

When you change which LiteLLM models your key can use, Codex can take about 5 minutes to list the change, since its background server keeps its saved list for that long, and quitting and reopening Codex does not make it sooner. To see the change sooner, wait a minute for the proxy to pick it up, then run `codex app-server daemon restart` and start Codex again, or start Codex with `codex --no-daemon`.

Codex before 0.166.0-alpha.1 drops a model catalog over 1 MiB, so the proxy lists only the models that fit and logs a warning with how many it left out. Newer Codex versions get the whole catalog <SinceVersion v="1.111.0" />, and an older proxy trims it for every Codex version.

### Restrict a key with an access group

A key with a model allowlist needs a rule for the ChatGPT models OpenAI adds over time. Put the subscription wildcards in one [model access group](../proxy/model_access_groups.md) under `chatgpt/` names:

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

Then give the key `chatgpt-native` next to the other models it should reach, such as `{{anthropic}}`. A key can hold an access group of wildcard models only on a proxy with a [LiteLLM Enterprise](../enterprise.md) license, so without one, creating the key fails with a 403. Without a license, give the key the two `chatgpt/` wildcard names above instead of `chatgpt-native`. If the key belongs to a team with its own model list, give the team the same group or wildcards, since the native route checks the `chatgpt/` name against the team too. On the native route, a key that holds a name only in its `chatgpt/` form is checked as that form, so a request for `{{chatgpt}}` is allowed when the key may call `chatgpt/{{chatgpt}}`. On `/v1`, these entries match only requests that ask for a `chatgpt/` name, so a plain `gpt-` or `codex-` request still goes where it went before. Codex on Step 3's `/v1` route asks for plain names, so a key there with only `chatgpt-native` gets a 403 and still needs `gpt-*` and `codex-*`.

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

Codex can use this native route too. On it, ChatGPT models keep their upstream names and need no `model_list` entry, and they skip router aliases and fallbacks. The key must allow the requested model. To pick other LiteLLM models in Codex on this route, see [Pick other LiteLLM models in Codex](#native-mixed-models). HTTP/SSE is supported. Native WebSockets are not.

</details>

## Troubleshooting

| Problem | Fix |
|---|---|
| Gateway rejects the key | Check `LITELLM_API_KEY` in `~/.codex/.env` and restart Codex. |
| Model access denied | Allow both `gpt-*` and `codex-*` on the key and choose a model your subscription supports. |
| OpenAI rejects the login or model | Sign in again with ChatGPT and choose a model your plan supports. |
| No request appears in LiteLLM | Check `model_provider` and `base_url`, then start a new Codex chat. |
| Codex says a LiteLLM model "is not supported when using Codex with a ChatGPT account" | The proxy sent it to ChatGPT. Check that the key allows `/v1/responses`, the proxy lists the model by its exact name, and LiteLLM's model cost map does not list that name under `chatgpt/`, then try again after a minute. |
| A LiteLLM model is missing from `/model` | Check that `base_url` ends in `/backend-api/codex`, the key allows the model and `/v1/responses`, and the proxy lists the model by its exact name. A name Codex ships or LiteLLM's model cost map lists under `chatgpt/` stays on ChatGPT, so give the deployment another name. On Codex before 0.166.0-alpha.1, check the proxy log for a warning that the catalog left models out. |

For gateway-owned accounts, use the [ChatGPT provider guide](../providers/chatgpt.md).
