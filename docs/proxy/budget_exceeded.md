# When a budget is exceeded

By default the proxy returns an HTTP 422 with a `budget_exceeded` error message when any scope the request falls under has run out of budget. The response code, the behaviour as spend approaches the cap, and the behaviour at the reset boundary are all configurable.

## Response code

The default status is 422. Set `budget_exceeded_status_code` in `litellm_settings` to return a different code, for example 429 for parity with rate-limit responses.

```yaml
litellm_settings:
  budget_exceeded_status_code: 429
```

The error payload names the scope that tripped so clients can tell a key-level breach from a team-level one.

## Graceful degrade before the cap

`budget_exceeded_throttle_percentage` throttles a share of requests as spend approaches the cap, rather than letting every request through up to 99 percent and then cutting off at 100.

```yaml
litellm_settings:
  budget_exceeded_throttle_percentage: 0.1
```

A value of 0.1 means once spend is within 10 percent of the cap, requests are probabilistically throttled, with the rejection rate rising to 100 percent at the cap. This smooths the cutoff and gives dependent workloads time to drain.

## Fail-closed enforcement

`fail_closed_budget_enforcement` controls what happens when the proxy cannot read the current spend counter for a scope (for example, a transient Redis outage during a cache-only read).

```yaml
litellm_settings:
  fail_closed_budget_enforcement: true
```

When true, a request whose spend cannot be verified is rejected rather than allowed through. The default is false (fail-open), which matches the proxy's "keep serving traffic" philosophy on cache misses.

## Reroute on per-model breach

[`budget_fallbacks`](./budget_fallbacks) configures a per-key, per-model fallback chain. When a model's `model_max_budget` is exceeded, the request is silently rerouted to the first fallback in the chain that still has budget left, instead of returning a `budget_exceeded` error. This is the only per-request affordance that reroutes rather than rejects on budget breach.

## Rollover at reset

Budgets reset at the end of each `budget_duration` window. By default, `spend` is zeroed and the next window starts fresh.

`litellm.budget_rollover` changes that behaviour:

```yaml
litellm_settings:
  budget_rollover: true
```

When true, the reset job carries overage past `max_budget` forward into the next window. If a $100 budget ends the month at $110 spent, the next month starts at $10 spent, not $0. This is overage carryover, not leftover carryover — the typical interpretation of "rollover" (unused budget carries forward) is not what this flag does.

## Reset job scheduling

The reset job runs on a timer bounded by:

```yaml
general_settings:
  proxy_budget_rescheduler_min_time: 597   # seconds, min 9m57s
  proxy_budget_rescheduler_max_time: 605   # seconds, max 10m05s
```

Spread two workers' reset jobs apart by widening the window if you see duplicate reset writes.
