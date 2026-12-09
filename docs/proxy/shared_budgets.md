---
title: Shared budgets
description: Create a reusable budget with /budget/new and attach it by budget_id to keys, customers, tags, organizations, projects and model access groups.
---

# Shared budgets

<SinceVersion v="1.38.0" />

A shared budget is a row in LiteLLM's budget table that holds limits such as `max_budget`, `budget_duration`, `tpm_limit` and `rpm_limit`. A proxy admin creates it once with `/budget/new`, and any number of keys, customers, tags, organizations, projects and model access groups can then point at it by `budget_id`.

## How it works

Each object on a row gets the row's limits and counts its own spend against them, so a row works like a pricing tier and never pools spend. When one customer on a $50 row goes over $50, only that customer is blocked. Rate limits work the same way, so two keys on a row with `rpm_limit: 100` can each send 100 requests a minute. To cap the combined spend of many callers, put them in one team, tag, organization or model access group and budget that instead.

When the row's `budget_duration` ends, the [reset job](./budget_reset_and_tz.md#reset-job) resets every object on the row together. A key that sets its own `budget_duration` resets on its own schedule.

`POST /budget/update` changes a row for every object on it. Budget fields sent to `/organization/update`, `/tag/update`, `/customer/update` or `PUT /access_group/{access_group}/budget`, and `soft_budget` sent to `/key/update`, also write to the row the object points at, so on a shared row they change the limit for everyone on it. `/project/update` gives the project its own copy of a shared row instead <SinceVersion v="1.114.0" />.

This creates a row and attaches a customer to it. `POST /budget/info` with `{"budgets": ["pro-tier"]}` reads rows back and `GET /budget/list` lists them all. In the Admin UI, open **Budgets** under **Access Control** and select **Create Budget**.

```bash
curl -X POST "$LITELLM_BASE_URL/budget/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"budget_id": "pro-tier", "max_budget": 50, "budget_duration": "30d", "rpm_limit": 100}'

curl -X POST "$LITELLM_BASE_URL/customer/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "<customer-id>", "budget_id": "pro-tier"}'
```

## Supported scopes

Teams and internal users keep their budget on their own record, and LiteLLM manages team member rows itself, so none of them take a `budget_id`. [Customer Management](./customers.md) organizations, teams and members take a `budget_id` too, and they are the only objects that accept a row with [budget windows](./budget_windows.md).

### What each scope reads {#what-each-scope-reads}

| Scope | Attach the row with | Row fields it applies |
| --- | --- | --- |
| Organization | `budget_id` on `/organization/new`, or on `/organization/update` by a proxy admin <SinceVersion v="1.114.0" /> | `max_budget`, `budget_duration`, `tpm_limit`, `rpm_limit`, and `model_max_budget` <SinceVersion v="1.114.0" /> |
| Project | `budget_id` on `/project/new`, or on `/project/update` by a proxy admin <SinceVersion v="1.114.0" /> | `max_budget`, `soft_budget`, `budget_duration`, and `model_max_budget` <SinceVersion v="1.114.0" /> |
| Virtual key | `budget_id` on `/key/generate` or `/key/update` | `soft_budget`, plus `max_budget`, `tpm_limit`, `rpm_limit`, `tpd_limit` and `model_max_budget` when the key has none of its own, and `budget_duration` when the key has none |
| Customer | `budget_id` on `/customer/new` or `/customer/update`, or a [default customer budget](./default_budgets.md) | `max_budget`, `budget_duration`, `tpm_limit`, `rpm_limit`, `tpd_limit`, `model_max_budget`, `model_tpm_limit`, `model_rpm_limit` |
| Tag | `budget_id` on `/tag/new` or `/tag/update` | `max_budget`, `soft_budget`, `budget_duration`, `tpm_limit`, `rpm_limit`, and `model_max_budget` <SinceVersion v="1.114.0" /> |
| Model access group | `budget_id` on `PUT /access_group/{access_group}/budget` | `max_budget`, `soft_budget`, `budget_duration` |

## Limits

A row that holds [`budget_limits` windows](./budget_windows.md) cannot be attached to any scope on this page, and adding windows to a row that one of them already uses is rejected.

`/key/generate` with a `soft_budget` next to `budget_id` gives the key a new private row and drops the shared one, and [key defaults](./default_budgets.md#limits) can fill a new key's own limits, which then win over the row's.

`POST /budget/delete` with `{"id": "pro-tier"}` detaches the row from the keys, customers, projects, tags and model access groups on it, and they lose its limits. A row that an organization, Customer Management or an [AI tool limit](./ai_tool_budgets.md) uses cannot be deleted.
