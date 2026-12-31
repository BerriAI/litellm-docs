---
title: Budget fallbacks
description: Reroute a virtual key's request to the next model in a fallback chain when the key's per-model budget for the requested model runs out.
---

# Budget fallbacks

<SinceVersion v="1.92.0" />

`budget_fallbacks` on a virtual key sends a request to another model when the key's [per-model budget](./per_model_budgets.md) for the requested model is spent, instead of refusing it with a [`budget_exceeded` error](./budget_exceeded_errors.md). It is set with the key's other fields and acts only on the key's own `model_max_budget`, which needs an Enterprise license.

## How it works {#when-it-triggers}

<span id="chained-fallbacks" />

LiteLLM checks the key's per-model budgets while it authenticates the request. When the `model_max_budget` entry for the requested model has reached its `budget_limit` and `budget_fallbacks` has a chain for that model, LiteLLM tries the chain in order. It takes the first model that is still within the key's per-model budgets, either because no entry covers it or because its entry has room, and rewrites the request's `model` to it. The response, the spend logs and the per-model spend all record the fallback model. If no model in the chain has room, the request gets the original `budget_exceeded` error.

The chosen fallback must be a model that the key and its team can call. If it is not, the request fails with the original error, and LiteLLM does not try the later entries. Router `fallbacks` in `config.yaml` are a separate feature. Besides provider errors, they also take over when a [team member's per-model budget](./per_model_budgets.md#limits) is spent.

## Supported scopes

Virtual keys only. When `/user/new` creates a key, it copies `budget_fallbacks` onto that key. Per-model budgets on other scopes are described in [per-model budgets](./per_model_budgets.md).

## Settings

<span id="updating-an-existing-key" />

| Field | Where it is set | What it does |
| --- | --- | --- |
| `budget_fallbacks` | The key, on `/key/generate`, `/key/update` or `/user/new`. In the Admin UI, **Budget Fallbacks** under **Optional Settings** when you create a key, and on the key's edit page | Maps a model name to the ordered list of models to try once the key's cap on that model is spent |
| `model_max_budget` | The key, beside `budget_fallbacks`. In the Admin UI, **Per-Model Budgets** | The per-model caps that trigger a fallback, as `{"<model>": {"budget_limit": <usd>, "time_period": "<duration>"}}` |

## Quick start {#quick-start}

This key may spend $0.01 a day on `{{anthropic_large}}`. Once that is spent, its requests for `{{anthropic_large}}` run on `{{openai_large}}`, and the caller sees no error.

```bash
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model_max_budget": {"{{anthropic_large}}": {"budget_limit": 0.01, "time_period": "1d"}},
    "budget_fallbacks": {"{{anthropic_large}}": ["{{openai_large}}"]}
  }'
```

## Limits

LiteLLM looks the chain up by the model name left after the key's or team's `router_settings.model_group_alias` resolves it, and reroutes only when that name is the top-level `model` of the request body. A model named elsewhere in the request, such as `session.model`, fails with `budget_exceeded`. While it walks the chain, LiteLLM checks only the key's own per-model budgets. Other per-model budgets, such as the owner's and the team's, then run on the fallback model and can still refuse it.
