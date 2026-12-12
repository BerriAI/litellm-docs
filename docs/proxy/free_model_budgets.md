---
title: Free models and budgets
description: Requests to a model priced at exactly $0 per token skip budget checks, so callers who have used up a budget can still reach free or self-hosted models.
---

# Free models and budgets

<SinceVersion v="1.81.9" />

A request to a model whose input and output token prices are both set to `0` skips budget checks, so a key, user or team that has spent its budget can still use a free or self-hosted model while paid models refuse it. Whoever manages the model's prices, in `config.yaml` or with `/model/new` and `/model/update`, decides which models are free.

## How it works

LiteLLM decides per model group, from the deployments the group routes to. A group is free only when its input and output token prices are both 0, at least one deployment sets them explicitly in its `litellm_params` or `model_info`, no deployment has a positive token price, and no deployment bills provisioned throughput as a flat cost with `ptu_count` and `cost_per_ptu_per_hour` <SinceVersion v="1.98.0" />. A group whose deployments all leave their prices unset counts as paid, but an unpriced deployment grouped with an explicitly free one counts as free. For chat completions, completions, Responses and Messages requests, LiteLLM judges the model that serves the request after team, key and router aliases <SinceVersion v="1.111.0" />. A request that names several models skips budget checks only when every one of them is free.

A free request is still logged with its spend recorded at $0, and it takes no [budget reservation](./budget_reservation.md). Rate limits and model access rules still apply.

## Supported scopes

Every budget scope is skipped except [agent session](../a2a_iteration_budgets.md) budgets, Customer Management budgets, and budgets the router enforces through [budget routing](./provider_budget_routing.md), which are all still checked.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `input_cost_per_token`, `output_cost_per_token` | A deployment's `litellm_params` or `model_info`, in `config.yaml` or on `/model/new` and `/model/update` | Both set to `0` mark the deployment free. Give every deployment in the group the zero price, since one paid deployment makes the whole group paid |

## Example

```yaml title="config.yaml"
model_list:
  - model_name: my-free-model
    litellm_params:
      model: ollama/llama3
      api_base: http://localhost:11434
      input_cost_per_token: 0
      output_cost_per_token: 0
```

## Limits

Budget checks run once, before the router picks a fallback. When a free model falls back to a paid one through router `fallbacks`, `general_settings.enforce_fallback_budget` <SinceVersion v="1.103.0" />, on by default, re-checks the key's `max_budget`, the owner's [`max_budget`](./internal_user_budgets.md) where it covers the key, and per-model caps on the team member <SinceVersion v="1.107.0" /> and on the organization, project and tags <SinceVersion v="1.114.0-rc.1" /> before the paid model runs. No other budget is re-checked. See [Enforce budget on fallbacks](./reliability.md#enforce-budget-on-fallbacks). A deployment with zero token prices that bills by another unit, such as `input_cost_per_second`, also counts as free, so leave its token prices unset.
