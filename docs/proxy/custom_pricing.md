---
keywords: [configure model prices, custom model pricing, custom pricing]
---

import Image from '@theme/IdealImage';

# Custom LLM Pricing

## Overview

LiteLLM provides flexible cost tracking and pricing customization for all LLM providers:

- **Custom Pricing** - Override default model costs or set pricing for custom models
- **Cost Per Token** - Track costs based on input/output tokens (most common)
- **Cost Per Second** - Track costs based on runtime (e.g., Sagemaker)
- **Zero-Cost Models** - Bypass budget checks for free/on-premises models by setting costs to 0
- **[Provider Discounts](./provider_discounts.md)** - Apply percentage-based discounts to specific providers
- **[Provider Margins](./provider_margins.md)** - Add fees/margins to LLM costs for internal billing
- **Base Model Mapping** - Ensure accurate cost tracking for Azure deployments

By default, the response cost is accessible in the logging object via `kwargs["response_cost"]` on success (sync + async). [**Learn More**](../observability/custom_callback.md)

:::info

LiteLLM already has pricing for 100+ models in our [model cost map](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json). 

:::

## Which price bills

A request can have a price from several places at once: the request body, a cost the provider returns, the deployment, and the model cost map. This section describes what LiteLLM does today when they disagree. Each statement was observed on a live proxy (chat completions, non-streaming, OpenAI and OpenRouter upstreams, Postgres) unless it is marked "from code", which means it was read from the source and not run.

### Order of sources

LiteLLM uses the first source in this table that applies to the request.

| Order | Source | Applies when |
|---|---|---|
| 1 | Cache hit | The response came from the LiteLLM cache. The cost is 0. (from code) |
| 2 | Price in the request body | The caller sent `input_cost_per_token` or `output_cost_per_token` and the proxy let them through. See [Prices sent in the request](#prices-sent-in-the-request), and the known gap there for service tier calls. |
| 3 | Cost returned by the provider | The upstream states the cost of the call, and no price from row 2 exists. |
| 4 | Price on the deployment | The deployment has a price in `litellm_params` or `model_info`, including a price of 0. With `custom_pricing_overrides_provider_returned_cost: true` this row comes before row 3. On a service tier call such as `flex` or `priority`, a tier rate the deployment leaves unset bills at the cost map row's rate for that tier when the row has one, see [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment). |
| 5 | Model cost map | The row for the model, or for `base_model` and `pricing_provider` when they are set. |

Within a cost map row, tiered rates (context window tiers, service tiers) take the place of the flat rate, and [provider discounts](./provider_discounts.md) and [provider margins](./provider_margins.md) are applied to the result (from code).

A cost the provider returns beats a price on the deployment by default. An OpenRouter deployment with `input_cost_per_token: 0.001` and `output_cost_per_token: 0.002` billed the $0.00000495 that OpenRouter reported for 13 input and 5 output tokens, and a deployment priced at 0 billed OpenRouter's amount as well. The same holds for a price in `model_info` and for a LiteLLM proxy used as the upstream.

A cost the provider returns also beats `base_model` and `pricing_provider`. The same OpenRouter model with `base_model: gpt-4o`, with or without `pricing_provider: openai`, billed the amount OpenRouter reported, with or without the setting below. `base_model` is not a price.

### Making a deployment price beat the provider's cost

Set `custom_pricing_overrides_provider_returned_cost` <SinceVersion v="1.116.0" /> to make a price on the deployment win over a cost the provider returns. It is off by default.

```yaml
litellm_settings:
  custom_pricing_overrides_provider_returned_cost: true
```

In the SDK, set `litellm.custom_pricing_overrides_provider_returned_cost = True`.

With the setting on, the OpenRouter deployment above billed $0.023 (13 tokens at 0.001 plus 5 at 0.002), the deployment priced at 0 billed $0, and [one-sided prices](#one-sided-prices) applied. The setting does not change the other rows: a price in the request beats the provider's cost either way, and a deployment with only `base_model` or `pricing_provider` is billed the provider's cost either way. Image and video requests keep their own rule, where the deployment price beats the cost the provider reports with or without the setting, and were not run (from code).

In the SDK, a price passed to `litellm.completion` on a call that no Router deployment serves counts as a price in the request. `litellm.completion(model="openrouter/openai/gpt-4o-mini", input_cost_per_token=0.001, output_cost_per_token=0.002)` billed at those rates with the setting off and on, and the same call without them billed the amount OpenRouter reported.

A request price that equals the deployment's own price is treated as if it was not sent. A request that sent `input_cost_per_token: 0.001` and `output_cost_per_token: 0.002` to the deployment above, which has the same two rates, billed the $0.00000495 OpenRouter reported with the setting off and $0.023 with it on. A request that sent different rates billed at the rates it sent in both cases.

:::info Upgrading

Before this setting existed, a price on the deployment always beat a cost the provider returned. After upgrading, a deployment that has a price and whose provider returns a cost (OpenRouter, an upstream LiteLLM proxy, and from code Fireworks AI, xAI and Perplexity) bills the provider's cost. Turn the setting on to keep billing at your own price. This matters most for a deployment priced at 0, which starts billing the provider's amount.

:::

### Cost returned by the provider

Two kinds of upstream cost were observed. OpenRouter returns `usage.cost` in the response body, and LiteLLM billed exactly that amount for a model that has no cost map row. A LiteLLM proxy used as the upstream returns `x-litellm-response-cost` in the response headers, and the downstream proxy billed that amount. In both cases the response to the client carries LiteLLM's bill in `x-litellm-response-cost`, and `usage.cost` keeps the upstream's number even when LiteLLM billed a different amount from a deployment or request price.

Other providers that report a cost, and the split of a reported total into input and output cost for the spend breakdown, were not run (from code).

### Prices on the deployment

A deployment price can be set in `litellm_params` or in `model_info`. The two are merged per field, and `litellm_params` wins a field that both set.

| Where the price is set in `config.yaml` | Billed at |
|---|---|
| `litellm_params` only | `litellm_params` |
| `model_info` only | `model_info` |
| Both, with different values | `litellm_params` |
| Input price in `litellm_params`, output price in `model_info` | Input at the `litellm_params` rate, output at the `model_info` rate |

`POST /model/new`, `PATCH /model/{id}/update` and `POST /model/update` accept a price in either object, keep it in the object it was sent in, and bill it from there <SinceVersion v="1.116.0" /> (from code). The exception is a `PATCH` whose `model_info` price names a field the row already prices in `litellm_params`, which updates `litellm_params` (from code). The same per field rule applies to them: `litellm_params` wins only a field that both objects set.

:::note

`/model/info` lists only the prices sent in `litellm_params` under `litellm_params`, and the prices sent in `model_info` still bill <SinceVersion v="1.116.0" />. An input price in `litellm_params` with an output price in `model_info` billed input and output at those two prices.

:::

| Endpoint request | Stored price | Billed at |
|---|---|---|
| Price in `model_info` only | The `model_info` price | The `model_info` price |
| Price in both, with different values | The `litellm_params` price | `litellm_params` |
| Input price in `model_info` only | Input price only | Input at the price, output at the cost map rate |
| `model_info` price equal to the cost map rate | Nothing | Cost map |
| `model_info` with a `key` field and prices (a copy of a `/model/info` response) | Nothing | Cost map |
| `PATCH` with a `model_info` price on a row that has a `litellm_params` price | The new price, for the fields sent; other fields unchanged | The stored prices |
| `PATCH` with a `litellm_params` price set to `null` | Price removed | Cost map |

<SinceVersion v="1.116.0" /> `POST /model/update` runs `PATCH /model/{id}/update` on the model named by `model_info.id` with the same body, so `litellm_params` is optional when updating `model_info` fields alone. Earlier releases required `litellm_params` in the body and returned 400 without it.

Rows already in the database keep what they hold, so a row written by an older version can bill differently from a new one.

| Stored row | Billed at |
|---|---|
| `model_info` price only, no `key` field in `model_info` | `model_info` |
| Price in both, no `key` field | `litellm_params` |
| `model_info` has a `key` field and prices (a copy of a `/model/info` response) | Cost map; the `model_info` prices are ignored at load |
| The same row with a `litellm_params` price as well | `litellm_params` |

A later `PATCH` of an unrelated `model_info` field leaves the price on a row without `key` in place, and deletes the stored prices from a row with `key`. These rows were made by editing the database, not by running an older LiteLLM version.

### One-sided prices

A deployment that sets only one of `input_cost_per_token` and `output_cost_per_token` bills the other side at the cost map's rate for that side, or at $0 when the model's cost map row has no such rate <SinceVersion v="1.116.0" />. This holds for `litellm_params`, for `model_info`, and for prices written through the model management endpoints in either object. On an upstream that returns a cost, the provider's cost bills by default and the one-sided price is not used. With `custom_pricing_overrides_provider_returned_cost: true`, an OpenRouter `openai/gpt-4o-mini` deployment with only an input price billed input at that price and output at $0, since the cost map has no rate for that model.

| Price set on the deployment | Result |
|---|---|
| Input only | Output tokens bill at the cost map's output rate. Cached input tokens bill at the cost map's cache read rate (from code). |
| Output only | Input tokens bill at the cost map's input rate. Cached input tokens bill at its cache read rate and reasoning tokens at the output price (from code). |

Set both sides whenever you set one.

### Service tiers on a priced deployment

A deployment's `input_cost_per_token` and `output_cost_per_token` price input and output tokens on the provider's default service tier. Cached tokens and cache writes are priced on their own. On the default tier they bill at the deployment's `cache_read_input_token_cost` and `cache_creation_input_token_cost` when it sets them (from code), and at the cost map's rates when it does not.

When a deployment sets `input_cost_per_token` or `output_cost_per_token` and no prices for a tier, a `flex` or `priority` call bills at the cost map's rates for that tier, not at the deployment's price, including on the side the deployment priced. A price of 0 counts too, so a deployment priced at 0 bills those calls at the cost map's tier rates. The zero-cost budget skip reads only the two flat prices, so those calls skip budget checks and still add spend (from code). This also holds for any other tier the cost map row prices, such as `ultrafast`, and a tier the row has no rates for bills at the deployment's price (from code). It holds on `/v1/chat/completions` and on `/v1/responses`, streaming or not. The tier that bills is the one the provider reports in its response, or the one the request sent when the response names none or a tier LiteLLM does not know (from code).

Calls bill this way <SinceVersion v="1.105.0" /> (also backported to `v1.103.7` and `v1.104.6`). {/* keep-version-note */} Older versions bill them at the deployment's price (from code).

Each rate of a tier is priced on its own. A tier rate the deployment leaves unset comes from the cost map row, and that covers the tier's cache read and cache write rates and its long-context rates as well as input and output. To bill your own price for a tier, set the tier's form of every rate the model's row has, such as `input_cost_per_token_<tier>`, `output_cost_per_token_<tier>`, `cache_read_input_token_cost_<tier>`, `cache_creation_input_token_cost_<tier>`, `cache_creation_input_token_cost_above_12hr_<tier>`, and the long-context form of each (`_above_272k_tokens_<tier>` or `_above_200k_tokens_<tier>`, whichever the row uses). The model's row in the model cost map lists every rate a tier has. A deployment that sets only `input_cost_per_token_priority` bills priority output at the cost map's priority output rate. To keep a deployment priced at 0 free on every tier, set those tier rates and its `cache_read_input_token_cost` and `cache_creation_input_token_cost` to 0 as well (from code). A price sent in the request is not used on these calls either, see [Request prices on service tier calls](#request-prices-on-service-tier-calls).

```yaml keep-model-ids
model_list:
  - model_name: gpt-6-luna
    litellm_params:
      model: openai/gpt-6-luna
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      input_cost_per_token: 0.000001
      output_cost_per_token: 0.000004
      # Uncached flex and priority input and output bill at the four prices below. Cached tokens, cache writes,
      # and long prompts on those tiers bill at the cost map's tier rates unless you price them too
      input_cost_per_token_flex: 0.0000005
      output_cost_per_token_flex: 0.000002
      input_cost_per_token_priority: 0.000002
      output_cost_per_token_priority: 0.000008
```

```shell keep-model-ids
curl -i http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-6-luna", "service_tier": "flex", "messages": [{"role": "user", "content": "Say hi"}]}'
```

The `x-litellm-response-cost` header of a call with 8 input and 5 output tokens read as follows. OpenAI served `priority` requests as `fast`, and LiteLLM billed them at the priority rates. The cost map's `gpt-6-luna` rates at the time were $0.05 input and $0.25 output per million tokens for flex, and $0.20 and $1.00 for priority.

| `service_tier` sent | Without the tier prices | With the tier prices |
|---|---|---|
| None | $0.000028, the deployment's price | $0.000028, the deployment's price |
| `flex` | $0.00000165, the cost map's flex rates | $0.000014, the deployment's flex prices |
| `priority` | $0.0000066, the cost map's priority rates | $0.000056, the deployment's priority prices |

With the four tier prices above and nothing else, a `priority` call whose 4,093-token prompt hit the cache billed its 4,090 cached tokens at the cost map's priority cache read rate of $0.02 per million, and a `flex` call with a 450,013-token prompt billed at the cost map's long-context flex rates. With the tier's cache prices and its `_above_272k_tokens_flex` prices also set on the deployment, the same kinds of calls billed at the deployment's prices.

### base_model and pricing_provider

`base_model` and `pricing_provider` choose which cost map row prices the deployment, and they can be combined: `pricing_provider: kyma` with `base_model: gpt-5.6-terra` bills the `kyma/gpt-5.6-terra` row. Both are stored from `config.yaml` and from all three model management endpoints, in `model_info` (and `base_model` also in `litellm_params`). A price on the deployment, in either object, beats both, except for the [service tier rates](#service-tiers-on-a-priced-deployment) it leaves unset, which come from the row `base_model` and `pricing_provider` choose (from code). A cost returned by the provider also beats both, as described above.

### Prices sent in the request

A caller can send `input_cost_per_token` and `output_cost_per_token` in the request body. They bill only when two settings are both in place.

| Deployment lists the fields in `configurable_clientside_auth_params` | Key or team has `allow_client_pricing_override: true` in its metadata | Result |
|---|---|---|
| No | Either | The request is rejected with a 401 that names the field |
| Yes | No | The fields are removed and the request bills as if they were not sent |
| Yes | Yes | The request price bills |

The master key gets no exception: without the metadata flag, its price fields are removed like any other key's. The proxy-wide `general_settings.allow_client_side_credentials` is named in the 401 as another way to pass the first check; it was not run (from code).

```yaml
model_list:
  - model_name: gpt-4o-mini
    litellm_params:
      model: openai/gpt-4o-mini
      api_key: os.environ/OPENAI_API_KEY
      configurable_clientside_auth_params: ["input_cost_per_token", "output_cost_per_token"]
```

```bash
curl -X POST http://localhost:4000/key/generate \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"metadata": {"allow_client_pricing_override": true}}'
```

Once both are in place, a request price beats a price on the deployment and beats a cost returned by the provider. A request price of 0 for both sides bills $0.

A request that sends only one side falls back like a one-sided deployment price, with the deployment's price tried first. The side that was not sent bills at the deployment's price when the deployment has one, otherwise at the cost map rate, and at $0 only when the model has neither.

`base_model` in the request body needs only the metadata flag. Without the flag it is removed. With it, the request bills at that model's cost map row, unless the deployment has a price, which still wins. Prices sent as `metadata.model_info` in the request had no effect, with or without the flag.

#### Request prices on service tier calls

:::note

One known gap: on a service tier call whose tier the model's cost map row prices, such as `flex` or `priority` on `gpt-6-luna`, a price sent in the request is not used, on one side or both, and the call bills as if the request sent none, as [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment) describes. On a tier the row has no rates for, the request price bills as usual (from code). A fix is in progress.

:::

## Cost Per Second (e.g. Sagemaker)

For chat, completion, embedding and responses models, set `cost_per_second`. LiteLLM multiplies it by the full request
duration, including streaming until the last chunk, and ignores it when per-token pricing is configured

For chat, completion, embedding and responses, `input_cost_per_second` and `output_cost_per_second` remain accepted as
legacy aliases. `cost_per_second` takes precedence, followed by `input_cost_per_second` and then
`output_cost_per_second`; the resolved rate is charged once, not added. Transcription, speech and video continue to use
`input_cost_per_second` and `output_cost_per_second`

`cost_per_second` works <SinceVersion v="1.105.0" />. On earlier versions, use `input_cost_per_second`

#### Usage with LiteLLM Proxy Server

**Step 1: Add pricing to config.yaml**
```yaml
model_list:
  - model_name: sagemaker-completion-model
    litellm_params:
      model: sagemaker/berri-benchmarking-Llama-2-70b-chat-hf-4
    model_info:
      cost_per_second: 0.000420
  - model_name: sagemaker-embedding-model
    litellm_params:
      model: sagemaker/berri-benchmarking-gpt-j-6b-fp16
    model_info:
      cost_per_second: 0.000420
```

**Step 2: Start proxy**

```bash
litellm --config /path/to/config.yaml
```

**Step 3: View Spend Logs**

<Image img={require('../../img/spend_logs_table.png')} />

## Cost Per Token (e.g. Azure)

#### Usage with LiteLLM Proxy Server

```yaml
model_list:
  - model_name: azure-model
    litellm_params:
      model: azure/<your_deployment_name>
      api_key: os.environ/AZURE_API_KEY
      api_base: os.environ/AZURE_API_BASE
      api_version: os.environ/AZURE_API_VERSION
    model_info:
      input_cost_per_token: 0.000421 # ONLY to track cost per token
      output_cost_per_token: 0.000520 # ONLY to track cost per token
```

These prices cover the default service tier. For `flex`, `priority`, and other tier calls, see [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment).

## Override Model Cost Map

You can override [our model cost map](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json) with your own custom pricing for a mapped model.

Just add a `model_info` key to your model in the config, and override the desired keys.

Example: Override Anthropic's model cost map for the `prod/{{anthropic}}` model.

```yaml
model_list:
  - model_name: "prod/{{anthropic}}"
    litellm_params:
      model: "anthropic/{{anthropic}}"
      api_key: os.environ/ANTHROPIC_PROD_API_KEY
    model_info:
      input_cost_per_token: 0.000006
      output_cost_per_token: 0.00003
      cache_creation_input_token_cost: 0.0000075
      cache_read_input_token_cost: 0.0000006
```

A service tier rate you leave out bills at the cost map's tier rate, see [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment).

### Additional Cost Keys

There are other keys you can use to specify costs for different scenarios and modalities:

- `input_cost_per_token_above_200k_tokens` - Cost for input tokens when context exceeds 200k tokens
- `output_cost_per_token_above_200k_tokens` - Cost for output tokens when context exceeds 200k tokens  
- `cache_creation_input_token_cost_above_200k_tokens` - Cache creation cost for large contexts
- `cache_read_input_token_cost_above_200k_tokens` - Cache read cost for large contexts
- `cache_creation_input_token_cost_above_1hr` - Cost for 1-hour prompt cache writes. When neither this key nor the cost map sets it, a 1-hour write bills at the higher of twice `input_cost_per_token` and 1.6 times `cache_creation_input_token_cost`, and at 0 when `cache_creation_input_token_cost` is 0
- `input_cost_per_image` - Cost per image in multimodal requests
- `output_cost_per_reasoning_token` - Cost for reasoning tokens (e.g., OpenAI o1 models)
- `input_cost_per_audio_token` - Cost for audio input tokens
- `output_cost_per_audio_token` - Cost for audio output tokens
- `input_cost_per_video_per_second` - Cost per second of video input
- `input_cost_per_video_per_second_above_128k_tokens` - Video cost for large contexts
- `input_cost_per_character` - Character-based pricing for some providers
- `input_cost_per_token_priority` / `output_cost_per_token_priority` - Priority/PayGo pricing (Vertex AI Gemini, Bedrock)
- `input_cost_per_token_flex` / `output_cost_per_token_flex` - Batch/flex pricing
- `ocr_cost_per_page` / `annotation_cost_per_page` - Per-page pricing for `/v1/ocr` calls (Mistral OCR)
- `ocr_cost_per_page_batches` / `annotation_cost_per_page_batches` - Per-page pricing for OCR pages processed through `/v1/batches`, falling back to the synchronous per-page keys when unset. See [Batch OCR cost tracking](../providers/mistral_batches#batch-ocr-cost-tracking)
- `ocr_add_on_cost_per_page` / `ocr_query_fields_cost_per_page` - Pricing for the Azure Document Intelligence paid add-on features and Query Fields on `/v1/ocr` (on top of `ocr_cost_per_page`). Add-ons are per page and Query Fields are per page on `prebuilt-layout` and per extracted document on other models. See [Azure Document Intelligence cost tracking](../providers/azure_document_intelligence#cost-tracking) <SinceVersion v="1.118.0" />

These keys evolve based on how new models handle multimodality. The latest version can be found at [https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json).

### Service Tier / PayGo Pricing (Vertex AI, Bedrock)

For providers that support multiple pricing tiers (e.g., Vertex AI PayGo, Bedrock service tiers), LiteLLM automatically applies the correct cost based on the response:

- **Vertex AI Gemini**: Uses `usageMetadata.trafficType` (`ON_DEMAND_PRIORITY` → priority, `FLEX`/`BATCH` → flex). See [Vertex AI - PayGo / Priority Cost Tracking](../providers/vertex.md#paygo--priority-cost-tracking).
- **Bedrock**: Uses `serviceTier` from the response. See [Bedrock - Usage - Service Tier](../providers/bedrock.md#usage---service-tier).

## Zero-Cost Models (Bypass Budget Checks)

**Use Case**: You have on-premises or free models that should be accessible even when users exceed their budget limits.

**Solution** ✅: Set both `input_cost_per_token` and `output_cost_per_token` to `0` (explicitly) to bypass all budget checks for that model.

:::info

When a model is configured with zero cost, LiteLLM will automatically skip ALL budget checks (user, team, team member, end-user, organization, and global proxy budget) for requests to that model.

**Important**: Both costs must be **explicitly set to 0**. If costs are `null` or undefined, the model will be treated as having cost and budget checks will apply.

:::

### Configuration Example

```yaml
model_list:
  # On-premises model - free to use
  - model_name: on-prem-llama
    litellm_params:
      model: ollama/llama3
      api_base: http://localhost:11434
    model_info:
      input_cost_per_token: 0   # Explicitly set to 0
      output_cost_per_token: 0  # Explicitly set to 0
  
  # Paid cloud model - budget checks apply
  - model_name: {{openai_large}}
    litellm_params:
      model: {{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
    # No model_info - uses default pricing from cost map
```

### Behavior

With the above configuration:

- **User over budget** → Can still use `on-prem-llama` ✅, but blocked from `{{openai_large}}` ❌
- **Team over budget** → Can still use `on-prem-llama` ✅, but blocked from `{{openai_large}}` ❌
- **End-user over budget** → Can still use `on-prem-llama` ✅, but blocked from `{{openai_large}}` ❌

This ensures your free/on-premises models remain accessible regardless of budget constraints, while paid models are still properly governed.

:::note

One known gap: a model priced at 0 still bills `flex` and `priority` calls at the cost map's tier rates when its cost map row has them <SinceVersion v="1.105.0" /> (also backported to `v1.103.7` and `v1.104.6`), {/* keep-version-note */} and it bills cached prompt tokens at the cost map's cache rates on every tier (from code). Those calls still skip budget checks, since the skip reads only the two flat prices (from code). Until that is fixed, set its tier prices and its `cache_read_input_token_cost` and `cache_creation_input_token_cost` to 0 as well (from code), see [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment).

:::

## Set 'base_model' for Cost Tracking (e.g. Azure deployments)

**Problem**: Azure returns `gpt-4` in the response when `azure/gpt-4-1106-preview` is used. This leads to inaccurate cost tracking

**Solution** ✅ :  Set `base_model` on your config so litellm uses the correct model for calculating azure cost

Get the base model name from [here](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)

Example config with `base_model`
```yaml
model_list:
  - model_name: azure-gpt-3.5
    litellm_params:
      model: azure/chatgpt-v-2
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2023-07-01-preview"
    model_info:
      base_model: azure/{{openai_large}}
```

### OpenAI Models with Dated Versions

OpenAI returns a dated model name in the response, such as `gpt-5.5-2026-04-23` for `gpt-5.5`. Custom prices on the deployment still apply to those responses, since LiteLLM prices a deployment with custom pricing from its own `model_info`, not from the response's model name. A `flex` or `priority` response follows [Service tiers on a priced deployment](#service-tiers-on-a-priced-deployment). You don't need `base_model` for this.

```yaml
model_list:
  - model_name: my-gpt-5.5
    litellm_params:
      model: openai/gpt-5.5
      api_key: os.environ/OPENAI_API_KEY
    model_info:
      input_cost_per_token: 0.0000006
      output_cost_per_token: 0.0000024
```


## Set 'pricing_provider' when the routing provider and the pricing provider differ

**Problem**: You route to a third-party host through an OpenAI-compatible endpoint (`custom_llm_provider: openai` with a custom `api_base`), but the model is priced in LiteLLM's cost map under that host's own provider. The cost lookup runs under the routing provider, finds no row there, and bills the request at $0. A deployment whose `model_info.id` equals one of that provider's cost-map keys hits the same $0.

**Solution** ✅: Set `pricing_provider` under `model_info` to the provider whose cost-map rows should price the deployment. When it is unset, the routing provider (`custom_llm_provider`) is used, which is the previous behavior.

```yaml
model_list:
  - model_name: glm-5.2
    litellm_params:
      model: zai-org/GLM-5.2
      api_base: https://inference.baseten.co/v1
      api_key: os.environ/BASETEN_API_KEY
      custom_llm_provider: openai
    model_info:
      pricing_provider: baseten            # price from the baseten/zai-org/GLM-5.2 cost-map row
      input_cost_per_token: 0.00000096     # optional, overrides that row's rate
      output_cost_per_token: 0.00000302
```

Rates you set on the deployment win. Rates you leave out, such as `cache_read_input_token_cost`, are taken from the pricing provider's row for the model instead of defaulting to 0. With no rates set at all, the request is billed at that row's rates.


## Debugging 

If you're custom pricing is not being used or you're seeing errors, please check the following:

1. Run the proxy with `LITELLM_LOG="DEBUG"` or the `--detailed_debug` cli flag

```bash
litellm --config /path/to/config.yaml --detailed_debug
```

2. Check logs for this line: 

```
LiteLLM:DEBUG: utils.py:263 - litellm.acompletion
```

3. Check if 'input_cost_per_token' and 'output_cost_per_token' are top-level keys in the acompletion function. 

```bash
acompletion(
  ...,
  input_cost_per_token: my-custom-price, 
  output_cost_per_token: my-custom-price,
)
```

If these keys are not present, LiteLLM will not use your custom pricing. 

If the problem persists, please file an issue on [GitHub](https://github.com/BerriAI/litellm/issues). 
