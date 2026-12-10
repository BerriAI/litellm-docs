---
title: Budget reservation
description: LiteLLM holds a request's estimated cost against its budgets before calling the provider, which reduces how far concurrent requests can overshoot a budget.
---

# Budget reservation

<SinceVersion v="1.84.0" />

Before LiteLLM calls the provider, it adds an estimate of the request's cost to the spend counter of the budgets the request falls under. This reduces concurrent overspend for requests LiteLLM can price before the call, but it does not make a budget a hard ceiling. A request with less room left than its hold is admitted with a smaller hold, a request LiteLLM cannot price takes no hold, and without Redis each worker sees only its own holds. The hold is on by default, and a proxy admin can turn it off in `config.yaml`.

## How it works {#how-it-works}

The hold prices the request's input tokens plus its output cap at the model's rates. The output cap is the largest one the request sends, such as `max_tokens`, `max_completion_tokens` or `max_output_tokens`, held to the model's output limit. A request that sends none, or sends one only in a field the route does not forward to the provider, is held at 16,384 output tokens, or at the model's output limit when that is lower. Output is multiplied by `n`, input that LiteLLM cannot count is held at the model's input limit, and embeddings, rerank and moderation requests hold input only. The hold is taken before routing, so a model group whose deployments have different prices holds the most expensive one.

When a budget has no room left, the request is refused with a [`budget_exceeded` error](./budget_exceeded_errors.md) and the provider is not called. When some room is left but less than the hold, LiteLLM admits the request and cuts the hold to what remains, so that request can land a little over the cap. [Fail-closed enforcement](./fail_closed_budgets.md) refuses it instead, and so does any request that falls under an [AI tool budget](./ai_tool_budgets.md).

Once the response is priced, LiteLLM replaces the hold with the actual cost. A failed request settles at zero, and a request the client cancels after the provider call started settles at its input cost. LiteLLM renews the hold while a long request runs. Holds live in the spend counters that workers share through Redis, so without Redis each worker sees only its own holds. A hold that cannot be written is skipped and the request is checked against recorded spend, unless fail-closed enforcement or an AI tool budget applies.

## Supported scopes

Every budget is held except the whole proxy's `litellm_settings.max_budget`, [per-model budgets](./per_model_budgets.md), a Customer Management customer's `max_budget` (its budget windows are held), [agent session](../a2a_iteration_budgets.md) budgets, and budgets the router enforces through [budget routing](./provider_budget_routing.md). Requests to [free models](./free_model_budgets.md) and requests LiteLLM cannot price before the call, such as image generation on a model group priced per image, take no hold. A key set up for [throttling](./budget_throttling.md) takes no hold on its own budget when the hold would cross it.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `disable_budget_reservation` <SinceVersion v="1.90.0" /> | `general_settings` in `config.yaml` | `true` turns the hold off for every budget. Budgets are then checked only against recorded spend, so concurrent requests can overshoot them. LiteLLM logs this once when it loads the config <SinceVersion v="1.102.0" /> |
| `max_tokens`, `max_completion_tokens`, `max_output_tokens` | The request body | Caps the output the hold prices. Set one on callers that run close to a cap, so the hold stays near the real cost |

## Disable budget reservation {#disable-budget-reservation}

Turn the hold off only as a temporary fix, when holds that were never settled keep refusing requests after those requests finished. Requests are still refused once a budget is spent. To keep a budget a hard ceiling while Redis is unavailable or stale, keep the hold on and add [fail-closed enforcement](./fail_closed_budgets.md).

```yaml title="config.yaml"
general_settings:
  disable_budget_reservation: true
```

## Batch requests {#batch-requests}

A `POST /batches` request names an input file instead of the prompts, so LiteLLM cannot price the batch when it is submitted. Any hold taken for the submission is released after the submission response, and LiteLLM records the batch's cost when the batch completes. Use [batch rate limiting](../batches.md#how-rate-limiting-for-batches-api-works) to control batch throughput.
