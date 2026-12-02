---
title: Agent Cost Tracking
description: Attribute and cap LLM spend for shared AI agents serving internal employees or external customers.
---

# Agent Cost Tracking

{/* keep-version-note */}

Shared AI agents (Strands, OpenHands, or custom services) call models through LiteLLM on behalf of many people. Pick your attribution setup based on who uses the agent.

## Decision Tree: Internal vs External Consumers

```mermaid
flowchart TD
    Q["Who uses your agent?"]
    Q -->|"Internal consumers<br/>(employees in your company)"| G1["Guide 1: Internal User + Agent Attribution<br/>(zero agent registration required)"]
    Q -->|"External consumers<br/>(customers outside your company)"| G2["Guide 2: Customer Management Portal<br/>(end_user / Customer Spend Tracking)"]
```

| Consumer type | Identity in LiteLLM | Guide |
| --- | --- | --- |
| Internal employees | `user_id`, `team_id`, and `agent_id` (or `User-Agent`) | [Guide 1: Internal Consumers](#guide-1-internal-consumers) |
| External customers | `end_user_id` via `user` field or JWT | [Guide 2: External Consumers](#guide-2-external-consumers) |

Pick Guide 1 for employees who hold LiteLLM internal user accounts and team memberships. Pick Guide 2 for external customers who use your product from outside your company.

---

## Guide 1: Internal Consumers

You do not need to register an agent to track or cap its spend. LiteLLM enforces each employee's user budget and team-member budget on the first request, then records spend under the agent or client ID.

### 1. Call LiteLLM from your agent (no registration required)

Pick the auth pattern that matches your stack.

#### Option A: Employee token via Okta ID-JAG

Your agent exchanges the employee's Okta assertion at `POST /token`. LiteLLM returns a short-lived token bound to that employee's `user_id` and `team_id`. Pass the token and an `X-LiteLLM-Agent-Id` header from your agent framework (Strands example):

```python
from strands import Agent
from strands.models.openai import OpenAIModel

model = OpenAIModel(
    client_args={
        "base_url": f"{LITELLM_URL}/v1",
        "api_key": litellm_token,
        "default_headers": {
            "X-LiteLLM-Agent-Id": "code-gen-agent",
        },
    },
    model_id="claude-sonnet-4-5",
)
agent = Agent(name="code-gen-agent", model=model)
response = agent("Draft a PR summary for ticket ENG-42")
```

If an agent omits `X-LiteLLM-Agent-Id`, LiteLLM falls back to the `User-Agent` header (for example `claude-code`, `cursor`, or a custom client name).

#### Option B: Shared backend key with caller attribution

If you skip ID-JAG, create a virtual key with `metadata.allow_caller_user_attribution: true`. That opt-in flag prevents untrusted keys from billing another employee.

```bash
curl -X POST "$LITELLM_URL/key/generate" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "team-eng",
    "metadata": {
      "allow_caller_user_attribution": true
    }
  }'
```

Send the employee's `X-LiteLLM-User-Id`, `X-LiteLLM-Team-Id`, and `X-LiteLLM-Agent-Id` headers on each run. LiteLLM verifies that the user exists in `LiteLLM_UserTable` and belongs to `team_id` in `LiteLLM_TeamMembership`, rejecting unknown users or non-members.

```python
import os
from strands import Agent
from strands.models.openai import OpenAIModel

model = OpenAIModel(
    client_args={
        "base_url": f"{LITELLM_URL}/v1",
        "api_key": os.environ["LITELLM_BACKEND_KEY"],
        "default_headers": {
            "X-LiteLLM-User-Id": "alice@company.com",
            "X-LiteLLM-Team-Id": "team-eng",
            "X-LiteLLM-Agent-Id": "code-gen-agent",
        },
    },
    model_id="claude-sonnet-4-5",
)
agent = Agent(name="code-gen-agent", model=model)
response = agent("Draft a PR summary for ticket ENG-42")
```

### 2. Cap spend per team, member, and user

Set `agent_max_budget` and `team_member_agent_max_budget` on LiteLLM's existing `/team/update`, `/team/member_update`, and `/user/update` endpoints. Key each entry by an agent ID (`code-gen-agent`, `shadow-rag-agent`), a client ID (`claude-code`, `cursor`), or `*` as a catch-all cap for unregistered shadow agents. LiteLLM blocks callers with HTTP `422` once they hit a cap.

```bash
# Shared team cap ($1,000 / 30d), default member cap ($25 / 30d), and catch-all shadow cap ($10 / 30d)
curl -X POST "$LITELLM_URL/team/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "team-eng",
    "agent_max_budget": {
      "code-gen-agent": {"budget_limit": 1000.0, "time_period": "30d"}
    },
    "team_member_agent_max_budget": {
      "code-gen-agent": {"budget_limit": 25.0, "time_period": "30d"},
      "*": {"budget_limit": 10.0, "time_period": "30d"}
    }
  }'

# Higher override for one team member ($75 / 30d)
curl -X POST "$LITELLM_URL/team/member_update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "team_id": "team-eng",
    "user_id": "alice@company.com",
    "agent_max_budget": {
      "code-gen-agent": {"budget_limit": 75.0, "time_period": "30d"}
    }
  }'

# Global per-user cap across all teams ($100 / 30d)
curl -X POST "$LITELLM_URL/user/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "alice@company.com",
    "agent_max_budget": {
      "code-gen-agent": {"budget_limit": 100.0, "time_period": "30d"}
    }
  }'
```

Read live spend and caps from the existing `/team/info` and `/user/info` routes (`agent_max_budget_usage`):

```bash
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" "$LITELLM_URL/team/info?team_id=team-eng"
curl -H "Authorization: Bearer $LITELLM_MASTER_KEY" "$LITELLM_URL/user/info?user_id=alice@company.com"
```

### 3. Optional: register the agent for a global ceiling or server-bound ID

Register an agent in LiteLLM if you want either a hard `max_budget` across all teams or a tamper-proof `agent_id` stamped server-side during Okta ID-JAG token exchange.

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

Bind that registered `agent_id` to an Okta requesting app in `config.yaml` so LiteLLM ignores any client-supplied `X-LiteLLM-Agent-Id` header:

```yaml
general_settings:
  id_jag_requesting_apps:
    - client_id: "0oa_code_gen_agent"
      client_secret: "os.environ/OKTA_AGENT_CLIENT_SECRET"
      agent_id: "<AGENT_ID>"
```

---

## Guide 2: External Consumers

Skip internal LiteLLM users for external customers. Use the [Customer Management Portal](/docs/proxy/customers) and [Track Customer Spend](/docs/proxy/customer_management/track-customer-spend).

Send each customer's ID in the `user` field of the LLM request (or map it from a customer JWT via [JWT Customer Identity](/docs/proxy/customer_management/jwt-customer-identity)) alongside your agent's virtual key. LiteLLM tracks spend per customer, enforces customer budgets and rate limits, and applies markups through [Customer Surcharges](/docs/proxy/customer_management/customer-surcharge).
