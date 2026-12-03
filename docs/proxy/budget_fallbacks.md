---
title: Budget fallbacks
description: Reroute a virtual key's request to the next model in a fallback chain when the key's per-model budget for the requested model runs out.
---

# Budget fallbacks

<SinceVersion v="1.92.0" />

`budget_fallbacks` on a virtual key reroutes a request to a fallback model when the key's [per-model budget](./per_model_budgets.md) for the requested model is spent, instead of returning a `budget_exceeded` error. Each entry maps a model to an ordered chain of fallbacks, and LiteLLM sends the request to the first one that still has budget left on the key. Spend is recorded against the fallback model, not the exhausted one.

This is a virtual key setting, so it needs no changes to `config.yaml` or to router-level fallbacks. It only acts on the key's own `model_max_budget`, which requires an Enterprise license.

## How it works {#when-it-triggers}

```mermaid
flowchart TD
  accTitle: How budget fallbacks choose a model
  accDescr: A request names a model. If the key's per-model budget for that model still has room, the request runs on it. If the budget is spent and the key has no budget_fallbacks chain for the model, the request fails with budget_exceeded. Otherwise LiteLLM walks the chain in order and takes the first fallback whose own per-model budget on the key has room. If no fallback has room, or the chosen fallback is a model the key or its team cannot call, the request fails with budget_exceeded. Otherwise the request is rewritten to that fallback.
  REQ["Request for<br/>model A"] --> CAP{"Key's cap on A<br/>spent?"}
  CAP -->|No| RUNA["Run on A"]
  CAP -->|Yes| CHAIN{"budget_fallbacks<br/>entry for A?"}
  CHAIN -->|No| ERR["budget_exceeded"]
  CHAIN -->|Yes| PICK{"A fallback with<br/>room on the key?"}
  PICK -->|No| ERR
  PICK -->|"Yes, the first one"| AUTH{"Key and team<br/>can call it?"}
  AUTH -->|No| ERR
  AUTH -->|Yes| RUNF["Rewrite the request<br/>to that fallback"]
  classDef default fill:#ffffff,stroke:#9ca3af,color:#111827;
```

A fallback applies when the key has a `model_max_budget` entry covering the requested model, the key's spend on that entry has reached its `budget_limit`, and `budget_fallbacks` has a chain for the requested model. LiteLLM tries the chain in order and picks the first fallback that is within the key's own per-model budgets, either because no entry covers it or because its entry still has room. If every fallback is over budget, the original `budget_exceeded` error is returned.

Router-level fallbacks (`fallbacks: [{model: [...]}]` in `config.yaml`) are unaffected and keep running on provider errors. `budget_fallbacks` only applies to the key's per-model budget check, which runs while LiteLLM authenticates the request.

## When to use it

Use budget fallbacks when running out of a per-model cap should degrade quality rather than break the client. A coding tool on a key with a daily `{{anthropic_large}}` cap can keep working on `{{anthropic}}` for the rest of the day, an application can step down through a tiered chain of cheaper models as each daily cap runs out, and a free or self-hosted model priced at $0 can serve as the last link so requests never fail on a per-model cap.

Leave it unset when a spent cap should stop the request, which is the default. To survive provider errors and outages, use router [fallbacks](./reliability.md) instead. For per-member caps on a team, LiteLLM already reroutes through the router fallbacks, as described in [Reroute instead of rejecting](./per_model_budgets.md#reroute). Budget fallbacks do not help once a key's overall `max_budget` is spent, because that budget rejects every paid model.

## Supported scopes

| Scope | Supported | How to set it |
| --- | --- | --- |
| Whole proxy | No | Router `fallbacks` in `config.yaml` handle provider errors, not budgets. |
| Organization | No | - |
| Team | No | A team's per-model caps always reject. |
| Team member | No | A member's per-model cap reroutes through the router `fallbacks` instead. See [Reroute instead of rejecting](./per_model_budgets.md#reroute). |
| Project | No | - |
| Virtual key | Yes | `budget_fallbacks` on `/key/generate` or `/key/update`. It acts on the key's own `model_max_budget`, including one the key takes from its `budget_id` row. |
| Internal user | No | A user's per-model caps always reject. `/user/new` copies `budget_fallbacks` onto the key it creates, where it acts on that key's caps. |
| Customer | No | - |
| Tag | No | - |
| Model access group | No | - |
| AI tool | No | - |
| Agent session | No | - |

## How to use it

### Quick start {#quick-start}

#### 1. Generate a key with a per-model budget and a fallback chain

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "{{anthropic_large}}": {"budget_limit": 0.01, "time_period": "1d"}
    },
    "budget_fallbacks": {
      "{{anthropic_large}}": ["{{openai_large}}"]
    }
  }'
```

`budget_fallbacks` maps the model name that clients send in `model` to the ordered list of models to try instead.

#### 2. Send a request

Point the client at the primary model as usual:

```bash
curl 'http://0.0.0.0:4000/v1/chat/completions' \
  --header 'Authorization: Bearer <sk-generated-key>' \
  --header 'Content-Type: application/json' \
  --data '{
    "model": "{{anthropic_large}}",
    "messages": [{"role": "user", "content": "hello"}]
  }'
```

While the key is under its `{{anthropic_large}}` cap, the request runs on `{{anthropic_large}}`. Once the cap is reached, later requests are served by `{{openai_large}}` and the caller sees no `budget_exceeded` error.

#### 3. Confirm the reroute

`/spend/logs?api_key=<sk-generated-key>` records the usage after the reroute under `{{openai_large}}`, as both the deployment and the `model_group`, so cost tracking, tags and per-model budgets stay accurate.

### Chained fallbacks {#chained-fallbacks}

LiteLLM tries each entry in order, and the first fallback still within its own `model_max_budget` wins. This lets you define a tiered chain that steps down through cheaper models or models with higher limits:

```bash
curl 'http://0.0.0.0:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "model_max_budget": {
      "{{openai_large}}": {"budget_limit": 5.0, "time_period": "1d"},
      "{{anthropic}}": {"budget_limit": 2.0, "time_period": "1d"},
      "{{openai_small}}": {"budget_limit": 1.0, "time_period": "1d"}
    },
    "budget_fallbacks": {
      "{{openai_large}}": ["{{anthropic}}", "{{openai_small}}"]
    }
  }'
```

A request for `{{openai_large}}` stays on `{{openai_large}}` until the key has spent $5 on it that day, then moves to `{{anthropic}}` until that model's $2 is spent, then moves to `{{openai_small}}`. Once `{{openai_small}}` is also over its $1 cap, the request returns `budget_exceeded`.

A fallback that no `model_max_budget` entry on the key covers counts as unlimited for this check, so the walk always stops at it.

### Update an existing key {#updating-an-existing-key}

Use `/key/update` to change the fallback chain without regenerating the key:

```bash
curl 'http://0.0.0.0:4000/key/update' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data '{
    "key": "sk-generated-key",
    "budget_fallbacks": {"{{anthropic_large}}": ["{{openai_large}}", "{{openai_small}}"]}
  }'
```

### Admin UI

When you create a key, open **Optional Settings** and set the caps under **Per-Model Budgets**, then add a primary model and its fallbacks under **Budget Fallbacks**. To change an existing key, open its edit page, where **Budget Fallbacks** has the same editor.

## Limits

The chain is looked up by the exact model name the client sends, so key it by that name even when the cap comes from a `*` pattern or access group entry. LiteLLM only reroutes when that model is the top-level `model` of the request body. A model named elsewhere, such as in a realtime session, fails with `budget_exceeded`.

While walking the chain, LiteLLM only checks the key's own per-model budgets. Once it picks a fallback, the request goes through the rest of its budget checks like any other, so an internal user, team or customer cap on the fallback model can still reject it.

Every model in the chain has to be one the key and its team can call. If the first fallback with budget left is not, the request fails with the original `budget_exceeded` error, and LiteLLM does not move on to later entries.

## Related {#related}

See [Per-model budgets](./per_model_budgets.md) for setting the caps that trigger a fallback, [Fallback Management endpoints](./fallback_management.md) for router fallbacks, and [Reliability and fallbacks](./reliability.md) for failover on provider errors.
