# Per-Agent Budgets from an External Controller

{/* keep-version-note */}

Some systems already decide how much each AI agent may spend: a treasury, a billing service, or an internal policy engine. This tutorial shows how such an external controller can enforce its decisions through LiteLLM. The controller holds the master key. Each agent gets its own virtual key with a hard budget and a single allowed model. LiteLLM meters spend and rejects requests once the budget is used up.

The flow uses only the existing [virtual key](../proxy/virtual_keys.md) endpoints:

| Step | Endpoint | Who calls it |
|------|----------|--------------|
| Provision an agent | `POST /key/generate` | Controller (master key) |
| Read spend | `GET /key/info` | Controller (master key) |
| Change the budget | `POST /key/update` | Controller (master key) |
| Call a model | `POST /v1/chat/completions` | Agent (virtual key) |
| Revoke an agent | `POST /key/delete` | Controller (master key) |

## 1. Expose one model alias

Give agents a stable alias instead of a provider model id, so the controller never changes when the provider model does.

```yaml
model_list:
  - model_name: agent-model
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
```

Virtual keys and spend tracking need a database. Only the gateway holds the provider key. Agents and the controller never see it.

## 2. Provision a key per agent

Create one key per agent with a hard `max_budget` in USD, a reset period, one allowed model, and metadata that ties the key back to the controller's records.

```shell
curl -X POST "$LITELLM_BASE_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "key_alias": "controller:pool-123:agent-456",
    "max_budget": 0.01,
    "budget_duration": "30d",
    "models": ["agent-model"],
    "metadata": {"managed_by": "my-controller", "pool_id": "pool-123", "agent_id": "agent-456"}
  }'
```

The response contains:

- `key`: the plaintext virtual key. Hand it to the agent once. Do not store or log it.
- `token`: the SHA-256 hash of the key. Store this. `/key/info`, `/key/update`, and `/key/delete` all accept it in place of the plaintext key.

## 3. The agent calls the model

The agent uses its virtual key like any OpenAI-compatible key. It can only call the models listed on the key.

```shell
curl -X POST "$LITELLM_BASE_URL/v1/chat/completions" \
  -H "Authorization: Bearer $AGENT_VIRTUAL_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model": "agent-model", "messages": [{"role": "user", "content": "Reply only: OK"}], "max_tokens": 2}'
```

The `x-litellm-response-cost` response header carries the cost of that request in USD.

## 4. Reconcile spend

Read the key's spend with the stored hash. LiteLLM writes spend in batches, so a request can take a few seconds to show up.

```shell
curl "$LITELLM_BASE_URL/key/info?key=$KEY_HASH" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

```json
{
  "key": "<hash>",
  "info": {
    "key_alias": "controller:pool-123:agent-456",
    "spend": 0.00000225,
    "max_budget": 0.01,
    "budget_duration": "30d",
    "models": ["agent-model"],
    "metadata": {"managed_by": "my-controller", "pool_id": "pool-123", "agent_id": "agent-456"}
  }
}
```

Spend values on a cheap model are often fractions of a cent. If the controller does its own accounting, convert `spend` into integer units (for example nano-USD) instead of adding floats.

## 5. Change or exhaust the budget

Raise, lower, or close a budget without issuing a new key. Setting `max_budget` to the current `spend` stops the agent immediately.

```shell
curl -X POST "$LITELLM_BASE_URL/key/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"key": "'"$KEY_HASH"'", "max_budget": 0.00000225}'
```

The agent's next request is rejected by LiteLLM before it reaches the provider. Match on `error.type` rather than the HTTP status:

```json
{
  "error": {
    "message": "Budget has been exceeded! Key=controller:pool-123:agent-456 (sk-...abcd) Current cost: 2.25e-06, Max budget: 2.25e-06",
    "type": "budget_exceeded"
  }
}
```

## 6. Revoke the agent

```shell
curl -X POST "$LITELLM_BASE_URL/key/delete" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"keys": ["'"$KEY_HASH"'"]}'
```

After deletion, requests with the agent's key return `401`. Keep only one route from agents to providers, through LiteLLM, so a revoked agent has no other model access.

## Checklist

- The master key and provider keys stay on servers. Agents only ever hold their own virtual key.
- Store the key hash (`token`), not the plaintext key.
- One alias per allowed model, so budgets and model access are set in one place.
- Use `metadata` and `key_alias` to map keys back to the controller's own records.
- Enforce budgets with `max_budget` on the key, so the limit holds even if the controller is offline.

## Related

- [Virtual keys](../proxy/virtual_keys.md)
- [Budgets and rate limits](../proxy/users.md)
