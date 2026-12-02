# Per-model sub-caps

`model_max_budget` carves out a per-model USD cap underneath the scope's overall `max_budget`. A single key can have a total $500/month cap and a $100/month cap specifically for `gpt-4o`, and those checks run independently.

## Where it lives

`model_max_budget` is a JSON column on these scopes: the shared `LiteLLM_BudgetTable`, keys (`LiteLLM_VerificationToken`), users, teams, and projects. Set it anywhere a budget belongs.

The shape is the same across scopes:

```json
{
  "gpt-4o": {
    "budget_limit": 100,
    "time_period": "30d"
  },
  "claude-opus-5": {
    "budget_limit": 200,
    "time_period": "30d"
  }
}
```

`budget_limit` is USD, `time_period` is a duration string like `30d` or `1h` or `1mo`.

Legacy keys `max_budget` and `budget_duration` are accepted as synonyms for `budget_limit` and `time_period` respectively. Prefer the first pair for new configs.

## Set it on a key

```bash
curl -L -X POST 'http://localhost:4000/key/generate' \
-H 'Content-Type: application/json' \
-H 'Authorization: Bearer $LITELLM_MASTER_KEY' \
-d '{
    "max_budget": 500,
    "budget_duration": "30d",
    "model_max_budget": {
        "gpt-4o": {"budget_limit": 100, "time_period": "30d"}
    }
}'
```

The key has a $500/month overall cap. Of that, at most $100/month can land on `gpt-4o`.

## How requests are matched

The key of the `model_max_budget` map is matched against the model name on the request. For a router alias, the match runs on the alias, not the underlying model the router picks. If your key allows `fast-chat` which the router resolves to `gpt-4o-mini`, a cap on `"gpt-4o-mini"` will not apply to requests sent as `fast-chat`.

A model without a `model_max_budget` entry is uncapped by this feature. The scope's overall `max_budget` still applies.

## What happens on breach

By default, a request to a model whose per-model cap has been exceeded is rejected with `budget_exceeded`. The scope's overall `max_budget` is not touched.

To reroute instead of reject, configure [`budget_fallbacks`](./budget_fallbacks) on the key. When set, a `model_max_budget` breach on the requested model reroutes to the first fallback with budget remaining, instead of returning an error.

## Team per-member per-model caps

Teams carry a parallel attribute `team_member_model_max_budget` that applies the same shape to each individual team member rather than to the team as a whole.

```json
{
  "claude-opus-5": {"budget_limit": 400, "time_period": "1d"}
}
```

Each member of the team is capped at $400/day on `claude-opus-5`. A member who hits the cap on Opus can still call the team's other models until the overall `team_member_budget` runs out.

`team_member_model_max_budget` is an Enterprise-only feature.
