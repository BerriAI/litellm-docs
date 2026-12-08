# Budgets across AI tools outside the gateway

{/* keep-version-note: AI Spend runs as a separate service, not a LiteLLM release */}

LiteLLM enforces team budgets on every request that goes through the proxy. Much of a company's AI spend never reaches the proxy, though, such as developers calling the OpenAI or Anthropic API with their own keys, GitHub Copilot seats and Cursor. AI Spend is a small service that runs next to the proxy and gives each LiteLLM team one budget across the gateway and those tools.

AI Spend reads organizations, teams and members from the proxy on every sync. It pulls usage from each vendor's admin API and prices token usage with the same [model cost map](./model_cost_map.md) the proxy uses. Spend from every tool in a budget comes out of one pool, and when the pool runs out each tool is stopped in the way its vendor allows.

| Tool | Spend source | What happens at the limit |
|---|---|---|
| LiteLLM gateway | Team spend in the proxy | The team `max_budget` stays at its gateway spend plus what is left in the pool, so the proxy rejects the next request in real time |
| OpenAI API, direct | Admin usage API, per project | The project's API keys are revoked |
| Anthropic API, direct | Admin usage report, per API key | The key is set to inactive, and active again when the budget is raised |
| GitHub Copilot | Seats times plan price, plus premium request billing | The user's seat is removed |
| Cursor | Admin API team spend | The user's Cursor spend limit is set |

OpenAI has no way to pause a key, and a project rate limit of 0 does not stop every request right away, so AI Spend revokes the project keys instead. Revoked keys cannot be restored. Keep the keys for direct traffic in their own project so a budget only revokes what it covers.

Direct vendor spend is only as fresh as the vendor's usage API. A direct tool can go over its share by the spend from the last few minutes before AI Spend sees it. Gateway traffic never goes over, because the proxy checks the team budget on every request.

## Setup

AI Spend needs the proxy URL and master key, and an admin key for each vendor you connect. Every vendor key is optional.

```bash
export AI_SPEND_LITELLM_BASE_URL=http://localhost:4000
export AI_SPEND_LITELLM_ADMIN_KEY=sk-<master-key>               # proxy master key
export AI_SPEND_OPENAI_ADMIN_KEY=sk-admin-...            # OpenAI organization admin key
export AI_SPEND_ANTHROPIC_ADMIN_KEY=sk-ant-admin01-...   # Anthropic admin key
export AI_SPEND_GITHUB_TOKEN=ghp_...                     # manage_billing:copilot scope
export AI_SPEND_GITHUB_ORG=my-org
export AI_SPEND_CURSOR_ADMIN_KEY=key_...
uv run uvicorn ai_spend.api:create_app --factory --port 4100
```

Open `http://localhost:4100`. The Teams page lists the organizations, teams and members from the proxy.

## Map vendor accounts to teams

On the Connectors page, each OpenAI project, Anthropic key, Copilot seat and Cursor member gets a team. AI Spend picks the team on its own when the vendor account's email matches a proxy user who is on exactly one team. You can also set it through the API.

```bash
curl -X PATCH http://localhost:4100/api/accounts/3 \
  -H 'Content-Type: application/json' \
  -d '{"team_id": "<litellm team_id>"}'
```

## Create a budget

Pick a team, an amount and the tools that share it.

```bash
curl -X POST http://localhost:4100/api/budgets \
  -H 'Content-Type: application/json' \
  -d '{"name": "Coding tools", "team_id": "<litellm team_id>", "amount_usd": 500, "tools": ["litellm", "openai", "copilot"]}'
```

![AI Spend budget after the pool ran out](../../img/ai_spend_budget_tripped.png)

AI Spend sets the team `max_budget` on the proxy right away, and it updates the value on every sync as direct spend comes in. The budget page shows spend per tool and every action AI Spend took, such as the new `max_budget` or the keys it revoked.

When the budget is used up, gateway requests from the team fail with the usual budget exceeded error.

```json
{"error": {"message": "Budget has been exceeded! Team=72d9b7ab-... Current cost: 0.00020435, Max budget: 0.000136", "type": "budget_exceeded", "code": "422"}}
```

Direct OpenAI requests with a revoked key get `401 Your API key has been invalidated.`

The proxy caches team budgets for a few seconds, so one more gateway request can get through right after AI Spend lowers `max_budget`.
