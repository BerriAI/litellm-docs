---
title: Virtual key budgets
description: Cap what one LiteLLM virtual key can spend with max_budget and budget_duration, and see how its spend also counts toward its team, owner and organization.
---

# Virtual key budgets

{/* keep-version-note */}

A key budget caps what one virtual key spends, in USD. Proxy admins can set it on any key, and [Self-serve budget changes](./self_serve_budgets.md) covers when other callers can change it.

## How it works

Every request made with the key adds its cost to the key's `spend`. Once `spend` reaches `max_budget`, the key's requests fail until the budget resets or someone raises it, so a `max_budget` of 0 blocks every request that costs money. A key with no `max_budget`, its own or from its [budget row](./shared_budgets.md), has no key cap.

The same spend also counts toward the scopes above the key, such as its team, project and organization, and each of their caps is checked on its own. A key with room left is still blocked once its team runs out. [Budget precedence](./access_management/inheritance.md#budgets) lists which caps apply to each kind of key.

On `/key/generate`, a caller who is not a proxy admin cannot give a key a `max_budget` above the `max_budget` of the key they call with, and gets a 400. For a personal key created in the Admin UI, that ceiling is the user's own personal `max_budget`, or the session cap in `litellm_settings.max_ui_session_budget`, $1 by default, when the user has none. A key in a project cannot get a `max_budget` above the project's.

### Reset period {#add-budget-duration-to-keys}

`budget_duration` sets the key's `spend` back to 0 at the end of each period, which turns `max_budget` into an allowance that renews, such as $50 a month. Without it the budget is a one-off amount that ends once spent. `total_spend` keeps the lifetime total across resets. [Budget reset times and timezones](./budget_reset_and_tz.md) covers when a reset happens.

## Set a budget {#add-budgets-to-keys}

```bash
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "<key>", "max_budget": 50, "budget_duration": "1mo"}'
```

In the Admin UI, set **Max Budget (USD)** and **Reset Budget** under **Optional Settings** when you select **+ Create New Key** on the **Virtual Keys** page, or change them later with **Edit Settings** on the key's **Settings** tab.

## Fields

| Field | Where it is set | What it does |
| --- | --- | --- |
| `max_budget` | `/key/generate`, `/key/update` | Cap in USD on the key's spend. `null` removes it. |
| `budget_duration` | `/key/generate`, `/key/update` | How often the key's `spend` resets, such as `1mo`. `null` stops resets. |
| `soft_budget` | `/key/generate`, `/key/update` | Alert threshold that never blocks. See [Soft budgets and budget alerts](./budget_alerts.md). |
| `budget_id` | `/key/generate`, `/key/update` | Links the key to a [shared budget](./shared_budgets.md) row. |
| `spend`, `total_spend`, `budget_reset_at` | `GET /key/info` response | Spend in the current period, lifetime spend, and when the period ends. |
| `x-litellm-key-spend`, `x-litellm-key-max-budget` | [Response headers](./response_headers.md) | The key's spend including this response, and its cap. |
| `reset_to` | `POST /key/{key}/reset_spend` | Sets `spend` to a value from 0 up to the current spend, and no higher than the cap, without changing the cap. A proxy admin or an admin of the key's team can call it. |

[Budget features](./budgets.md#budget-features) lists which scopes support windows, rollover, alerts and the rest.
