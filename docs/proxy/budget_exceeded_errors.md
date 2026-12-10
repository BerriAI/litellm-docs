---
title: Budget exceeded errors
description: The HTTP 422 budget_exceeded error a caller gets when a LiteLLM budget runs out, its shape on Anthropic routes, and how to change its status code.
---

# Budget exceeded errors

<SinceVersion v="1.104.0" />

When a budget-enforced request runs into a budget that has run out, LiteLLM refuses it before it calls the provider, with HTTP 422 and error type `budget_exceeded` by default. A proxy admin can change the status code in `config.yaml`. Some requests skip budget checks, such as calls to [models priced at $0](./free_model_budgets.md), MCP tool listing and video status checks, and a [throttled key](./budget_throttling.md) keeps serving at reduced limits past its own cap.

## How it works

LiteLLM checks every budget that applies to a request while it authenticates the request. It then [reserves the request's estimated cost](./budget_reservation.md) against the budgets that take a hold, a subset of the first check, which can refuse a request that concurrent requests pushed over a cap. The first budget that has run out refuses the request, and no provider is called, so the refusal costs nothing. The message names that scope with its spend and cap, such as `Key=<key_alias> (sk-...abcd)`, `Team=<team_id>`, `User=<user_id> in Team=<team_id>` or `Organization=<organization_id>`. A [budget window](./budget_windows.md) names the window instead, as in `ExceededBudget: Team=<team_id> over 1d budget.`

On the OpenAI-shaped routes, such as `/v1/chat/completions`, `/v1/responses` and `/v1/embeddings`, the body is the usual `error` object with `type` set to `budget_exceeded` and `code` holding the status as a string. The Anthropic Messages routes (`/v1/messages`, `/v1/messages/count_tokens`, the same two under `/claude_code_gateway`, and every route under `/anthropic/`) answer in Anthropic's error shape <SinceVersion v="1.110.0" />. There `error.type` is Anthropic's type for the status, `invalid_request_error` for 422 or `rate_limit_error` for 429, and `error.litellm_error_type` holds `budget_exceeded`. [Errors on the Anthropic Messages routes](./error_reference.md#errors-on-the-anthropic-messages-routes) shows that body.

The default is 422 because the OpenAI and Anthropic SDKs retry a 429 on their own, and no retry can succeed until the budget resets or someone raises it. Releases before v1.104.0 returned 429.

A client tells a budget refusal from a provider error by `error.type`, or `error.litellm_error_type` on the Anthropic Messages routes. `budget_exceeded` means LiteLLM refused the request itself. The status alone is not enough, because a provider can also return 422, and with the status set to 429 a budget refusal shares it with rate limits. A budget refusal also names no provider exception such as `OpenAIException` in its message, and it has no `retry-after` header, which LiteLLM's own rate limits send. The OpenAI Python SDK raises `UnprocessableEntityError` for it, with `type` set to `budget_exceeded`. See [Is it the gateway or the provider?](./error_reference.md#is-it-the-gateway-or-the-provider) for other gateway errors.

## Supported scopes

Every budget scope refuses with this error except two. An [agent session](../a2a_iteration_budgets.md) over `max_budget_per_session` gets a 429 with type `throttling_error`. Budgets that the router enforces, described in [budget routing](./provider_budget_routing.md) and including tags in `litellm_settings.tag_budget_config`, fail with a 429 whose message starts with `No deployments available - crossed budget`. Neither follows `budget_exceeded_status_code`.

[Throttling](./budget_throttling.md) and [budget fallbacks](./budget_fallbacks.md) serve some over-budget requests instead of refusing them. [Fail-closed enforcement](./fail_closed_budgets.md) returns a 503 when it cannot verify spend.

## Settings

| Field | Where it is set | What it does |
| --- | --- | --- |
| `budget_exceeded_status_code` | `litellm_settings` in `config.yaml` | Sets the HTTP status of every `budget_exceeded` error, 422 by default. `error.code` follows it and `error.type` stays `budget_exceeded`. Use 429 for clients built against older releases |

## Example

A key whose $0.05 budget is spent sends a request.

```bash
curl "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer <virtual-key>" \
  -H "Content-Type: application/json" \
  -d '{"model": "{{openai_small}}", "messages": [{"role": "user", "content": "hello"}]}'
```

The response has status 422 and this body.

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=analytics-team (sk-...W8TA) Current cost: 0.06, Max budget: 0.05",
    "type": "budget_exceeded",
    "param": null,
    "code": "422"
  }
}
```
