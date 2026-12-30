# Provider Discounts

Apply percentage-based discounts to specific providers or models (useful for negotiated enterprise pricing with providers).

## Usage with LiteLLM Proxy Server

**Step 1: Add discount config to config.yaml**

```yaml
# Apply 5% discount to all Vertex AI and Gemini costs
litellm_settings:
  cost_discount_config:
    vertex_ai: 0.05  # 5% discount
    gemini: 0.05     # 5% discount
    openrouter: 0.05 # 5% discount
    # openai: 0.10   # 10% discount (example)
```

**Step 2: Start proxy**

```bash
litellm /path/to/config.yaml
```

The discount will be applied automatically to all cost calculations for the configured providers, with the exception of batch jobs and realtime sessions (see [Discount one model](#discount-one-model)).


## How Discounts Work

- Discounts are applied **after** all other cost calculations (tokens, caching, tools etc.)
- The discount is a percentage (0.05 = 5%, 0.10 = 10% etc.)
- Discounts only apply to the configured providers and models
- Original cost, discount amount, and final cost are tracked in cost breakdown logs
- Discount information is returned in response headers:
  - `x-litellm-response-cost` - Final cost after discount
  - `x-litellm-response-cost-original` - Cost before discount
  - `x-litellm-response-cost-discount-amount` - Discount amount in USD

<SinceVersion v="1.113.2" /> Fireworks AI router calls that return `usage.cost` (e.g. [FireRouter](../providers/fireworks_ai.md#cost-tracking)) simply record the Fireworks-reported cost as is and skip `cost_discount_config` so those responses will not contain `x-litellm-response-cost-discount-amount`. Direct Fireworks model calls still apply the configured discount.

## Discount one model

<SinceVersion v="1.108.0" /> A key can also name a single model as `<provider>/<model>` or a group of models using a glob such as `vertex_ai/claude-*` (first in `v1.107.0-dev.1`). The model is the one in the deployment's `litellm_params.model` so for `model: openai/gpt-6.2-astra` the key is `openai/gpt-6.2-astra` regardless of its public `model_name`. A key written with the public name will match nothing. LiteLLM will use the exact model key first, then the matching glob with the most literal characters and finally the bare provider key. So a model key will replace the provider's discount for that model rather than add to it.

```yaml
litellm_settings:
  cost_discount_config:
    openai: 0.05               # 5% off every other OpenAI model
    openai/gpt-6.2-astra: 0.5  # 50% off gpt-6.2-astra
```

LiteLLM prices both batch jobs and realtime sessions without `cost_discount_config` so in either case no key changes the cost in LiteLLM.

### Account promos with an end date

A provider will occasionally give some accounts a discount on one model for a few weeks. OpenAI's late-2026 offer of 50% off `gpt-6.2-astra` (ending at 10:00 PT on Jan 15, 2027) is an example of this. A model key on its own will cause LiteLLM's spend logs and budgets to match your bill during the duration of the promo.

```yaml
litellm_settings:
  cost_discount_config:
    openai/gpt-6.2-astra: 0.5
```

Before you add one, compare a day of LiteLLM spend for that model against the provider's usage dashboard or invoice. LiteLLM prices the `usage` per response so any discount the provider has already taken out of the `usage` would be double-counted. In Dec 2026 responses on an account using OpenAI's `gpt-6.2-astra` offer still reported the full token counts in `usage` and OpenAI was billing half of those so the key was required in that instance.

The key covers every call to that model with that provider regardless of its `service_tier`. OpenAI's offer only covers standard-tier requests so whilst the key is in place, priority and ultrafast requests are recorded at half of what OpenAI would charge for them. The key also halves the fees that LiteLLM adds to a call on top of the tokens (e.g. the web search fee) which the offer doesn't mention at all. The key is provider and model specific only. It doesn't match a deployment or API key. So if one model name is load balancing across a number of OpenAI accounts then calls that reach an account which doesn't have the offer are recorded at half as well. The key has no expiry date. Remove it when the promo ends or LiteLLM will continue to record at half the real cost.

## Supported Providers

You can apply discounts to all LiteLLM supported providers. Common examples:

- `vertex_ai` - Google Vertex AI
- `gemini` - Google Gemini
- `openai` - OpenAI
- `anthropic` - Anthropic
- `azure` - Azure OpenAI
- `bedrock` - AWS Bedrock
- `cohere` - Cohere
- `openrouter` - OpenRouter

See the full list of providers in the [LlmProviders](https://github.com/BerriAI/litellm/blob/main/litellm/types/utils.py) enum.

