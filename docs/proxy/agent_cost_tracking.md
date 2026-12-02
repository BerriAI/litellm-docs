---
title: Agent Cost Tracking
description: Track and enforce LLM spend for shared AI agents using the right attribution model for internal employees or external customers.
---

# Agent Cost Tracking

{/* keep-version-note */}

When a shared AI agent (for example a Strands, OpenHands, or custom backend agent) calls models through LiteLLM, choose your spend attribution path based on who invokes the agent.

## Decision Tree: Internal vs External Consumers

```mermaid
flowchart TD
    Q["Who consumes your agent?"]
    Q -->|"Internal consumers<br/>(employees within your company)"| G1["Guide 1: Internal User + Agent Attribution<br/>(ID-JAG or opt-in Agent Virtual Key + Per-Agent Budgets)"]
    Q -->|"External consumers<br/>(end users / customers outside your company)"| G2["Guide 2: Customer Management Portal<br/>(end_user / Customer Spend Tracking)"]
```

| Consumer type | Identity in LiteLLM | Recommended path |
| --- | --- | --- |
| Internal consumers (employees in your company) | Internal User (`user_id`), Team (`team_id`), and Agent (`agent_id`) | [Guide 1: Internal Consumers](#guide-1-internal-consumers-dual-user--agent-attribution) |
| External consumers (customers outside your company) | External Customer (`end_user_id` via `user` field or JWT) | [Guide 2: External Consumers (Customer Management Portal)](#guide-2-external-consumers-customer-management-portal) |

Use Guide 1 whenever employees already have LiteLLM internal user accounts, team memberships, and budgets. Use the Customer Management Portal whenever external end users call your product and should not be provisioned as internal LiteLLM users.

---

## Guide 1: Internal Consumers (Dual User + Agent Attribution)

For shared internal agents, a single LLM request should update and enforce budgets for both the employee who triggered the agent (`user_id`, `team_id`) and the agent itself (`agent_id`). On every request, LiteLLM checks the employee's user budget, team-member budget, per-team and per-member agent budgets, and the agent's global `max_budget` ceiling before forwarding the call to the model provider.

### 1. Register the agent with an optional global ceiling

Create the agent in LiteLLM and optionally set `max_budget` and `budget_duration` (`1d`, `7d`, or `30d`; omit `budget_duration` for a lifetime cap). Once the agent reaches `max_budget`, LiteLLM blocks all callers with HTTP `422`.

```bash
curl -X POST "$LITELLM_URL/v1/agents" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "code-gen-agent",
    "max_budget": 5000.0,
    "budget_duration": "30d",
    "litellm_params": {
      "model": "claude-sonnet-4-5"
    }
  }'
```

### 2. Configure per-team and per-member agent budgets

Set a shared team cap and a default per-member limit on the agent, then add per-member overrides or global user-agent limits where needed. You can configure the same limits in the Admin UI under **Teams -> Overview -> Per-Agent Limits** and **Teams -> Members -> Edit Member -> Per-Agent Member Limits**.

```bash
# Team shared cap ($1,000 / 30d) + default cap for every member ($25 / 30d)
curl -X PUT "$LITELLM_URL/team/team-eng/agent_budgets" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "<AGENT_ID>",
    "max_budget": 1000.0,
    "default_member_max_budget": 25.0,
    "budget_duration": "30d"
  }'

# Higher override for a specific team member ($75 / 30d)
curl -X PUT "$LITELLM_URL/team/team-eng/member/alice@company.com/agent_budgets" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "<AGENT_ID>",
    "max_budget": 75.0,
    "budget_duration": "30d"
  }'

# Optional global user x agent cap across all teams
curl -X PUT "$LITELLM_URL/user/alice@company.com/agent_budgets" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "<AGENT_ID>",
    "max_budget": 100.0,
    "budget_duration": "30d"
  }'
```

### 3. Authenticate and call LiteLLM from your agent

Choose Option A if your identity provider supports OAuth ID-JAG (such as Okta for AI Agents), or Option B if your agent backend already authenticates employees and calls LiteLLM with an agent virtual key.

#### Option A: Identity-provider token exchange with ID-JAG (recommended)

Bind `agent_id` server-side on the requesting app entry in `id_jag_requesting_apps` in your proxy `config.yaml`:

```yaml
general_settings:
  id_jag_requesting_apps:
    - client_id: "0oa_code_gen_agent"
      client_secret: "os.environ/OKTA_AGENT_CLIENT_SECRET"
      agent_id: "<AGENT_ID>"
```

When an employee invokes the agent, the agent exchanges the employee's ID-JAG assertion at `POST /token`. LiteLLM mints a short-lived bearer token stamped with `user_id`, `team_id`, and the server-bound `agent_id` (which takes precedence over any client-supplied `x-litellm-agent-id` header). Pass that token directly to your agent framework, such as Strands:

```python
from strands import Agent
from strands.models.openai import OpenAIModel

model = OpenAIModel(
    client_args={
        "base_url": f"{LITELLM_URL}/v1",
        "api_key": litellm_token,  # minted from POST /token with (user_id, team_id, agent_id)
    },
    model_id="claude-sonnet-4-5",
)
agent = Agent(name="code-gen-agent", model=model)
response = agent("Draft a PR summary for ticket ENG-42")
```

#### Option B: Trusted agent virtual key with opt-in caller attribution

If you do not use ID-JAG, create a virtual key bound to the agent with `metadata.allow_caller_user_attribution: true`. Opt-in is required so untrusted keys cannot bill another employee.

```bash
curl -X POST "$LITELLM_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "<AGENT_ID>",
    "team_id": "team-eng",
    "metadata": {
      "allow_caller_user_attribution": true
    }
  }'
```

Pass the authenticated employee's `X-LiteLLM-User-Id` and `X-LiteLLM-Team-Id` headers on each agent run. LiteLLM verifies that the user exists in `LiteLLM_UserTable` and belongs to `team_id` in `LiteLLM_TeamMembership` before admitting the request; unknown users or non-members are rejected.

```python
import os
from strands import Agent
from strands.models.openai import OpenAIModel

model = OpenAIModel(
    client_args={
        "base_url": f"{LITELLM_URL}/v1",
        "api_key": os.environ["LITELLM_AGENT_KEY"],
        "default_headers": {
            "X-LiteLLM-User-Id": "alice@company.com",
            "X-LiteLLM-Team-Id": "team-eng",
        },
    },
    model_id="claude-sonnet-4-5",
)
agent = Agent(name="code-gen-agent", model=model)
response = agent("Draft a PR summary for ticket ENG-42")
```

### 4. Inspect attributed spend

Every model call inside the agent loop increments the employee's total spend, the agent's global spend, the team-agent spend, the team-member-agent spend, and the user-agent spend. Query them through the management API or inspect them in the Admin UI under **Teams** and **Agents**:

```bash
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" "$LITELLM_URL/team/team-eng/agent_budgets"
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" "$LITELLM_URL/team/team-eng/member/alice@company.com/agent_budgets"
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" "$LITELLM_URL/user/alice@company.com/agent_budgets"
```

---

## Guide 2: External Consumers (Customer Management Portal)

If your agent serves external customers outside your organization, do not create internal LiteLLM users for them. Follow the [Customer Management Portal](/docs/proxy/customers) and [Track Customer Spend](/docs/proxy/customer_management/track-customer-spend) guides instead.

Pass the external customer's identifier in the `user` field of each LLM request (or map it from a customer JWT using [JWT Customer Identity](/docs/proxy/customer_management/jwt-customer-identity)) alongside your agent's virtual key. LiteLLM tracks external spend per customer, enforces customer budgets and rate limits, and supports optional customer markups through [Customer Surcharges](/docs/proxy/customer_management/customer-surcharge).
