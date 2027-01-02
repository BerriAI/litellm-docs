---
title: Codex (CLI)
toc_max_heading_level: 4
---

import Image from '@theme/IdealImage';

# Connect Codex CLI to LiteLLM

[Codex](https://github.com/openai/codex) reads its entire config from `~/.codex/config.toml`. You define LiteLLM as a custom model provider in `~/.codex/config.toml` and register [MCP gateway](../../mcp.md) in that same file. That's the same config that [Codex surface inside ChatGPT Desktop](./codex_chatgpt_desktop.md) uses so you only need to set it up once to cover both.

:::tip Use your ChatGPT subscription

To keep your own ChatGPT login and have it go through the gateway, you follow [ChatGPT subscription setup](../../tutorials/openai_codex_byok.md). That flow sends a separate LiteLLM key and maintains your Codex subscription auth. On the [native route](../../tutorials/openai_codex_byok.md#native-mixed-models) the Codex `/model` picker will show you ChatGPT's models and the other LiteLLM models that your key can use alongside them. For a zero-config local setup with no Docker or Postgres, run `litellm --local` and `lite codex --local` ([Local Quickstart](../local_quick_start.md)).

:::

## Quick reference

| Setting | Value |
|---|---|
| Config file | `~/.codex/config.toml` |
| `base_url` | `<LITELLM_PROXY_BASE_URL>/v1` (e.g. `http://localhost:4000/v1`) |
| Provider key | Your LiteLLM [virtual key](../virtual_keys.md), read from the env var named in `env_key`, or [`lite auth print-token`](./codex_cli_sso.md) |
| `model_catalog_url` | `<LITELLM_PROXY_BASE_URL>/v1/models`, plus `api_key_model_discovery = true` under `[features]` |
| Context window | `model_info.max_input_tokens` on every deployment ([details](#context-window)) <SinceVersion v="1.110.0" /> |
| MCP endpoint | `<LITELLM_PROXY_BASE_URL>/<server_name>/mcp` |
| MCP auth | The same virtual key, read from the env var named in `bearer_token_env_var` |

## LLM setup

### 1. Install Codex

```bash
npm i -g @openai/codex
```

Or with the official installer:

```bash
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

### 2. Define LiteLLM as a model provider

Codex uses the OpenAI Responses API which LiteLLM serves at `/v1/responses`. Add a provider block to `~/.codex/config.toml` and select that as the default. `env_key` is the name of the environment variable that Codex reads your virtual key from so no secret is stored in the file:

```toml title="~/.codex/config.toml"
model = "{{anthropic}}"
model_provider = "litellm"

[model_providers.litellm]
name = "LiteLLM"
base_url = "http://localhost:4000/v1"
env_key = "LITELLM_API_KEY"
wire_api = "responses"
```

Long agent turns can idle for minutes behind a gateway so increase the stream timeout and retries if your tasks get cut off:

```toml title="~/.codex/config.toml"
[model_providers.litellm]
stream_idle_timeout_ms = 7200000
stream_max_retries = 5
request_max_retries = 4
```

Export the key, then run Codex:

```bash
export LITELLM_API_KEY="sk-<your-virtual-key>"

codex
```

`model` can be any `model_name` from your LiteLLM config. You can override it per run with `codex --model {{gemini_pro}}`. Until you complete [step 4](#model-catalog-and-service-tiers) Codex only knows the metadata of OpenAI's own models so with a gateway name it will print `Model metadata for ... not found. Defaulting to fallback metadata` on the first request and its `/model` picker will continue to show Codex's built in models (requests still get through). Step 4 will fetch the catalog from the gateway and [Model metadata for custom aliases](#model-metadata-for-custom-aliases) covers a local catalog file instead.

Codex shows the model in its startup header and the task is being routed through the gateway. Here Codex 0.154 is responding via a local gateway:

<Image img={require('../../../img/client_setup/codex_cli_llm.png')} />

### 3. Verify

Ask Codex to make a small change and then check the Admin UI under **Logs** or **Usage**. The request will appear under `/v1/responses`, with your virtual key and the model you chose as the attribution.

The row has no end user currently as Codex has no setting that would put an end user in the request body. To attribute each request to a dev, customer or project you'd need to add a LiteLLM tracking header to the provider block with `http_headers` or `env_http_headers` (see [Codex CLI granular cost tracking](../../tutorials/codex_customer_tracking.md)).

### 4. Let Codex list the gateway's models and service tiers {#model-catalog-and-service-tiers}

For an OpenAI deployment with UI screenshots, configuration, request examples etc. see [Fast & Ultrafast mode](../../providers/openai/ultrafast.md). The guide also covers when to set a default `service_tier` and when to let Codex pick it on a per request basis.

Codex will never ask a custom provider which models it's serving unless you tell it to, so its `/model` picker will just show Codex's built in OpenAI models and you'll never see a gateway only name like `my-coding-model` in there. Codex CLI 0.159 or later can pull the catalog from the gateway instead. Two settings are required together: `model_catalog_url` on the provider block (pointing at `<LITELLM_PROXY_BASE_URL>/v1/models`) and the `api_key_model_discovery` feature under `[features]`. One or other of those alone makes no difference at all so `codex --enable api_key_model_discovery` without the URL will never result in a call to the gateway. Older versions (e.g. 0.159) will show a startup warning about the feature which can be suppressed by `suppress_unstable_features_warning = true` at the top level of the file (before the first table). Under `[features]` Codex simply ignores that key and issues a warning about an unknown setting instead.

```toml title="~/.codex/config.toml"
suppress_unstable_features_warning = true

[features]
api_key_model_discovery = true

[model_providers.litellm]
name = "LiteLLM"
base_url = "http://localhost:4000/v1"
model_catalog_url = "http://localhost:4000/v1/models"
env_key = "LITELLM_API_KEY"
wire_api = "responses"
```

On startup Codex calls `GET /v1/models?client_version=<its version>` with your virtual key and the gateway responds in Codex's own catalog format. The `/model` picker then lists your gateway's chat models in `model_list` order, named by `model_info.display_name` when you set one and by the `model_name` otherwise. Set `model_info.description` on a deployment to send that text as the model's `description` in the catalog <SinceVersion v="1.118.0" />. Wildcard entries (e.g. `openai/*`) and any models that aren't chat models (e.g. embeddings) are omitted. A model that Codex already knows about (via its `model_name` or via the upstream model in `litellm_params.model`) will have Codex's own metadata (reasoning levels, prompt, tool support and context window unless you [set a limit on its deployments](#context-window)) under your name, so an `my-coding-model` backed by `openai/gpt-6.1-sol` will have the same reasoning levels and prompt as Codex's own `gpt-6.1-sol`. <SinceVersion v="1.110.0" /> The gateway matches against the catalog of the Codex release that is asking (fetched once per release from that release's tag on GitHub) so a model that a newer Codex ships with is considered known without a gateway upgrade. <SinceVersion v="1.115.0" /> For each listed model whose every deployment sends its requests to `api.openai.com` (including one reached via `model_group_alias` or an `openai/*` route) the gateway also calls OpenAI's Codex catalog endpoint with that model's own key (`OPENAI_API_KEY` if the deployment sets no key), again every hour and OpenAI's entry will replace the release's entry for that model. A model with any deployment on another `api_base`, sent via a LiteLLM proxy, or using a FedRAMP key or an `oidc/` key reference will never send its key to that catalog endpoint and will retain the release's entry. Set `LITELLM_DISABLE_CODEX_OPENAI_CATALOG=true` to never ask OpenAI. A failed fetch will be retried after an hour. A listing will wait at most 3 seconds for these fetches and respond with what has arrived (the rest being filled in for Codex's next refresh). Until GitHub answers for a release and always with `LITELLM_OFFLINE_MODE=true` the gateway will respond from its own copy of Codex's bundled catalog. Any other model will get the same fallback metadata that Codex uses for `codex -m <unknown name>` so it will work but will not have any reasoning effort choices. Its context window will be the largest `max_input_tokens` across all the deployments of that name (including other teams' deployments) or the cost map's limit if none of them set one.

**Prerequisites for service tiers:** Ask your gateway admin to configure the model's [Fast and Ultrafast settings](../../providers/openai/ultrafast.md#set-up-with-configyaml). Select the gateway model in Codex and use `/fast` or `/ultrafast` if available.

Codex caches the catalog for 5 minutes in `models_cache.json` under its home directory. Gateway model, service tier and context window changes will be reflected on a launch once that cache has expired.

Requests to `/v1/models` or `/models` without the Codex `client_version` query parameter in place maintain the OpenAI response shape so other clients see no difference. Codex 0.165 and earlier will accept a catalog of at most 1 MiB and silently retain their own built-in list if the body is larger. For those earlier releases the gateway will only keep the entries that fit: it will keep the models that have a service tier first, then the remainder in `model_list` order. An entry that is too large for the bytes remaining is simply skipped over, the smaller entries that follow it are still retained and the ones that are skipped are logged. Each entry is 20- 75 KB so roughly 14- 50 models will fit. A model without a tier that was left out will still work by name via Codex's fallback metadata. <SinceVersion v="1.111.0" /> Codex 0.166.0 through 0.173 will accept a catalog of any size and will get all the entries.

Codex 0.174.0 and later will also read the catalog from the provider's `base_url` when no `model_catalog_url` is set, and they'll drop a body larger than 1 MiB that they read that way and retain only their built-in list. The gateway sees the same request for that read and for a `model_catalog_url` read so it can't tell them apart. <SinceVersion v="1.118.0" /> It will therefore cut the catalog to 1 MiB for every Codex from 0.174.0 onwards, keeping entries in the same order as it does for 0.165 and earlier. If your catalog is larger than that and your Codex clients set `model_catalog_url` then add `?codex_catalog_limit=none` to that URL and they'll get all the entries:

```toml
model_catalog_url = "http://localhost:4000/v1/models?codex_catalog_limit=none"
```

Only put it on `model_catalog_url`. Codex sends the provider's `query_params` on the `base_url` read as well, so setting it there would hand that read a body it drops. [`lite codex`](../management_cli.md#run-coding-agents-through-the-proxy) is not affected as it writes the catalog to a file which Codex will read at any size.

#### Context window of a model Codex knows {#context-window}

<SinceVersion v="1.110.0" />

A model Codex ships an entry for (either the `model_name` or the upstream model in the case of the `litellm_params.model`) which will by default retain that entry's context window. The `gpt-6.1-sol` entry is 272K and `/status` shows 95% of that as `258K` even when every deployment behind that name is taking 900K or more. To give Codex a larger window you need to set `model_info.max_input_tokens` on every deployment of the model group:

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: gpt-6.1-sol
    litellm_params:
      model: openai/gpt-6.1-sol
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      max_input_tokens: 922000
  - model_name: gpt-6.1-sol
    litellm_params:
      model: bedrock/us.openai.gpt-6.1-sol
      aws_region_name: us-east-1
    model_info:
      max_input_tokens: 922000
```

The catalog then gives the model the smallest `max_input_tokens` of any of the group's deployments (as a request can route to any of them), up to the most that Codex allows that model to reach, which in Codex's own entry is the `max_context_window`. For the `gpt-6.1-sol` that cap is 872K so the config above gives it an `context_window` of 872000 and `/status` shows `828K`:

```text
  Model:               GPT-6.1-Sol (reasoning low)
  Context window:      100% left (12.2K used / 828K)
```

A deployment without `max_input_tokens` counts as Codex's own window, so a limit on only some of the deployments in a group can only serve to reduce the window rather than increase it. A group where no deployment has one will simply keep Codex's entry as it ships. Only the deployments that the calling key's team can route to count, so two teams can see different windows for the same model. An alias such as `my-coding-model` backed by `openai/gpt-6.1-sol` is subject to the same rules. The upstream match takes the first deployment that the key can route to. A Bedrock id such as `bedrock/us.openai.gpt-6.1-sol` will have no Codex entry so an alias whose first deployment is on Bedrock will get the fallback metadata as described above. It then has no reasoning effort choices and no 872K cap and its window will be the largest limit in the group. So with 922000 on Bedrock and 500000 on OpenAI, Codex gets 922000 which is more than the OpenAI deployment takes. Put an `openai/` deployment first or name the group `gpt-6.1-sol`.

On a deployment whose saved `model_info` carries the cost map's `key` a limit equal to the current cost map's value will be considered unset as the gateway can't tell the difference between that and a copy of the cost map. Rows saved prior to v1.102 will carry `key` and so too will a deployment added via `/model/new` whose body is a copy of a `/model/info` response. Such a `gpt-6.1-sol` deployment with `max_input_tokens: 922000` will therefore have the window at 272k. To make that limit count you need to delete the deployment and re-add it without `key` in `model_info`. A limit copied from an older cost map or from another deployment will still count so prior to upgrading you should check the `model_info` column of `LiteLLM_ProxyModelTable` in the database for a `max_input_tokens` that nobody set on purpose. `/model/info` can't show this as it will fill in a value for every deployment that has none.

A bigger window can be more expensive. Once a prompt in a request exceeds 272K tokens `gpt-6.1-sol` will bill every token of that request (input, cached input and output) at the higher `_above_272k_tokens` rates in the cost map so each turn after a session passes 272K will be more expensive. A config that has `max_input_tokens` set on a model that Codex knows about will have Codex's window changed once the gateway has run v1.110.0 {/* keep-version-note */} or later. The larger window only applies to a Codex that is reading the catalog via `model_catalog_url`. A user's own `model_context_window` in `config.toml` will override the catalog up to the entry's `max_context_window` so `model_context_window = 600000` will show `570K` in `/status` regardless of what limit the gateway has set, a lower one included. [`lite codex`](../management_cli.md#run-coding-agents-through-the-proxy) writes its own catalog which will never cause Codex's window to be increased in this fashion so its `/status` will remain at `258K` for `gpt-6.1-sol`.

To see what the gateway gives each model, read the catalog with your key:

```bash
curl -s -H "Authorization: Bearer $LITELLM_API_KEY" \
  "http://localhost:4000/v1/models?client_version=0.166.0" \
  | jq -c '.models[] | {slug, context_window, max_context_window}'
```

#### Models and service tiers with `lite codex` {#lite-codex}

<SinceVersion v="1.112.0" />

[`lite codex`](../management_cli.md#run-coding-agents-through-the-proxy) doesn't use `model_catalog_url`. On every launch it writes the gateway's chat models to `$CODEX_HOME/litellm-models.json` (by default `~/.codex/litellm-models.json`) and has Codex point at that file via `-c model_catalog_json=...` (that replaces the catalog that Codex would normally fetch). A model that the installed Codex knows will keep that Codex entry. A model whose deployments set `model_info.display_name` or `model_info.service_tiers` will take that name and those tiers from the catalog that the gateway serves your key and so will a key or team alias:

```yaml title="config.yaml" keep-model-ids
model_list:
  - model_name: gpt-6.1-sol-fast
    litellm_params:
      model: openai/gpt-6.1-sol
      api_key: os.environ/OPENAI_API_KEY
      service_tier: priority
    model_info:
      mode: responses
      display_name: GPT-6.1 Sol Fast
      service_tiers: ["priority"]
```

With that config `lite codex` lists `GPT-6.1 Sol Fast` in `/model` and provides `/fast` for it. The earlier versions of `lite codex` would just write the file without the gateway display names and service tiers.

The gateway must be running v1.106.0 {/* keep-version-note */} or later as that's the version which supports the Codex catalog format. An older gateway will result in `lite codex` printing `litellm: Codex keeps its own display names and service tiers` and the file being written without the display names and service tiers.

## Sign in with LiteLLM SSO

Use the [Codex CLI SSO guide](./codex_cli_sso.md) to authenticate with the `lite auth print-token` rather than a long lived virtual key.

## Model metadata for custom aliases

Codex looks up the selected model name in its inbuilt catalog to set the context window, the reasoning levels and the tool support. A LiteLLM `model_name` Codex doesn't know, e.g. a custom alias, it will still work but Codex will log `Unknown model <name> is used. This will use fallback model metadata.` and run with the generic defaults.

Run `codex debug models` to print out the bundled catalog. Take the entry for the model that your alias routes to, set its `slug` to the LiteLLM `model_name` and save it as `{"models": [ ... ]}`. Put `model_catalog_json` in front of the first TOML table in `~/.codex/config.toml`:

```toml title="~/.codex/config.toml"
model = "my-gpt-alias"
model_provider = "litellm"
model_catalog_json = "/absolute/path/to/litellm-models.json"
```

Keep `base_instructions` in the copied entry. Codex will not load an entry which has neither `base_instructions` nor `model_messages.instructions_template`. The parse error starts with `Error: failed to parse model_catalog_json path` and states that the model is missing both fields.

The file replaces the bundled catalog. During testing Codex did log the fallback warning for an internal model which wasn't in the file so you'd want to include every model name that Codex will use by having the bundled entries and then adding in your aliases.

Catalog entries come from the installed Codex version so you'll need to regenerate the file after you've upgraded Codex. [OpenAI's gateway guide](https://learn.chatgpt.com/docs/enterprise/connect-to-a-gateway) also states that custom aliases require matching catalog metadata.

## MCP setup

Register the LiteLLM MCP gateway as a streamable HTTP server in the same `~/.codex/config.toml`. Codex reads the bearer token from an env var rather than from the file so just reuse the one you've already exported for the model provider:

```toml title="~/.codex/config.toml"
[mcp_servers.litellm]
url = "http://localhost:4000/my_mcp_server/mcp"
bearer_token_env_var = "LITELLM_API_KEY"
```

`my_mcp_server` must match a key under `mcp_servers:` in your gateway config and that key must have access to that server (see [the overview](./overview.md#the-values-you-will-reuse-everywhere)). Codex sends the key as `Authorization: Bearer <key>` which the gateway will accept. Start `codex` and run `/mcp`. The server will appear as `connected` with its tool count and `/mcp verbose` will list the tools prefixed with the server name (`my_mcp_server-read_wiki_structure`) and `Auth: Bearer token`.

<Image img={require('../../../img/client_setup/codex_cli_mcp.png')} />

A literal `bearer_token = "..."` in the server block fails on current Codex with `bearer_token is not supported for streamable_http` (use `bearer_token_env_var`). If the server doesn't show up at all you're on an older Codex build which will ignore remote MCP servers unless `experimental_use_rmcp_client = true` is set under `[features]` (upgrade Codex instead).

For a LiteLLM server acting as a front end to an upstream OAuth provider, run `codex mcp login litellm` to complete the flow rather than setting a static token (see [MCP OAuth](../../mcp_oauth.md)).

## Troubleshooting

Connection refused means the gateway is not reachable at the `base_url` you've set. Check the host, the port and the `/v1` suffix. A 401 from the gateway means that `LITELLM_API_KEY` is not exported in the shell you're launching `codex` from or the key is no longer valid. `Invalid model name passed in` means that `model` does not match a `model_name` in your gateway config. Use your name not the upstream provider's. If requests never show up in the Admin UI you're still on the default provider so make sure `model_provider = "litellm"` is set at the top level of the file. If the `/model` picker is still only showing Codex's built in models after [step 4](#model-catalog-and-service-tiers) then the provider block is missing `model_catalog_url`, the `api_key_model_discovery` feature is off or the gateway is running a release without the Codex catalog. A `curl` of `<LITELLM_PROXY_BASE_URL>/v1/models?client_version=0.159.3` with your key will tell you which side is at fault as a gateway that supports the catalog will respond with a top level `models` key rather than `data`.

## Next steps

[Codex in ChatGPT Desktop](./codex_chatgpt_desktop.md) uses that same config file. See also [LiteLLM virtual keys](../virtual_keys.md) and [MCP gateway reference](../../mcp.md).
