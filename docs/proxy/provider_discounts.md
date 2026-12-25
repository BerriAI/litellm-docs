# Provider Discounts

Apply percentage-based discounts to specific providers or models. This is useful for negotiated enterprise pricing with providers.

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

The discount will be automatically applied to all cost calculations for the configured providers, except batch jobs and realtime sessions (see [Discount one model](#discount-one-model)).


## How Discounts Work

- Discounts are applied **after** all other cost calculations (tokens, caching, tools, etc.)
- The discount is a percentage (0.05 = 5%, 0.10 = 10%, etc.)
- Discounts only apply to the configured providers and models
- Original cost, discount amount, and final cost are tracked in cost breakdown logs
- Discount information is returned in response headers:
  - `x-litellm-response-cost` - Final cost after discount
  - `x-litellm-response-cost-original` - Cost before discount
  - `x-litellm-response-cost-discount-amount` - Discount amount in USD

<SinceVersion v="1.113.2" /> Fireworks AI router calls that return `usage.cost` (such as [FireRouter](../providers/fireworks_ai.md#cost-tracking)) record Fireworks' reported cost as is and skip `cost_discount_config`, so those responses omit `x-litellm-response-cost-discount-amount`. Direct Fireworks model calls still apply configured discounts.

## Discount one model

<SinceVersion v="1.108.0" /> A key can also name one model as `<provider>/<model>`, or a group of models with a glob such as `vertex_ai/claude-*` (first in `v1.107.0-dev.1`). The model is the one in the deployment's `litellm_params.model`, so for `model: openai/gpt-6.2-astra` the key is `openai/gpt-6.2-astra` whatever its public `model_name` is. A key written with the public name matches nothing. LiteLLM uses an exact model key first, then the matching glob with the most literal characters, then the bare provider key, so a model key replaces the provider's discount for that model instead of adding to it.

```yaml
litellm_settings:
  cost_discount_config:
    openai: 0.05               # 5% off every other OpenAI model
    openai/gpt-6.2-astra: 0.5  # 50% off gpt-6.2-astra
```

LiteLLM prices batch jobs and realtime sessions without `cost_discount_config`, so neither kind of key changes what they cost in LiteLLM.

### Account promos with an end date

A provider sometimes gives some accounts a discount on one model for a few weeks. OpenAI's late-2026 offer of 50% off `gpt-6.2-astra`, ending at 10:00 PT on January 15, 2027, is one. A model key on its own makes LiteLLM's spend logs and budgets match your bill while the promo runs.

```yaml
litellm_settings:
  cost_discount_config:
    openai/gpt-6.2-astra: 0.5
```

Before you add one, compare a day of LiteLLM spend for that model with the provider's usage dashboard or invoice. LiteLLM prices the `usage` each response returns, so a discount the provider already took out of `usage` would be counted twice. In December 2026, responses on an account with OpenAI's `gpt-6.2-astra` offer still reported the full token counts in `usage` and OpenAI billed half of them, so the key was needed there.

The key covers every call to that model on that provider, whatever its `service_tier`. OpenAI's offer covers only standard-tier requests, so while the key is set, priority and ultrafast requests are recorded at half of what OpenAI bills for them. The key also halves fees LiteLLM adds to a call on top of tokens, such as the web search fee, which the offer does not mention. A key matches only the provider and model, never a deployment or API key, so when one model name load-balances across several OpenAI accounts, calls that reach an account without the offer are recorded at half too. And the key has no end date. Remove it when the promo ends, or LiteLLM keeps recording half the real cost.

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

