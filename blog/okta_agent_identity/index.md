---
slug: okta-agent-identity
title: "Okta Agent Identity in LiteLLM"
subtitle: "Give every AI agent its own Okta identity, its own permissions, and a clear audit trail."
date: 2026-12-09T09:00:00
authors:
  - shrey
description: "Give each AI agent its own Okta app in LiteLLM, enforce agent-level model and MCP permissions, and trace delegated calls back to the user."
image: ./okta-identity-cover.png
image_alt: "A swarm of unidentified agents passes through the Okta and LiteLLM Identity Gateway and emerges as distinct, verified, scoped, and audited agent identities."
tags: [agents, identity, okta, mcp]
hide_table_of_contents: true
---

import AgentIdentityHero from './AgentIdentityHero';
import {TwoModesDiagram, SubagentChainDiagram, McpIsolationDiagram, DemoVideo} from './diagrams';

export const Hero = AgentIdentityHero;

Enterprises use SSO to know who their employees are. Now AI agents are multiplying across those same companies and taking on real work across internal workflows. As agents become a core part of how teams operate, they need their own identities too.

In LiteLLM Enterprise v1.114.0, we're launching native [Okta Agent Identity](/docs/proxy/agent_identity/overview) integration. Every agent gets its own Okta app, sends an Okta access token to LiteLLM, and runs under its own model and MCP permissions.

{/* truncate */}

## Why static API keys break down

Teams start with a static API key. That works until you have dozens of agents running and need to limit which tools each one can reach, trace a call back to a user, or turn an agent off without rotating keys everywhere.

## Two ways agents run

Autonomous agents run without human involvement. They get a token from Okta and send it to LiteLLM. LiteLLM checks the agent's permissions and logs the agent.

Delegated agents act for a signed-in user. They exchange the user's token with Okta for a token that names both of them. LiteLLM checks that the user's team can use the agent, enforces the agent's permissions, and logs both the agent and the user.

<TwoModesDiagram />

LiteLLM tells them apart from the token claims. Autonomous tokens have no `uid`, and `sub` matches the Okta app's `cid`. Delegated tokens have `uid` for the user and `cid` for the agent.

You don't need a LiteLLM virtual key, and LiteLLM never sees the agent's Okta client secret. The agent sends its Okta access token in the `Authorization` header:

```bash keep-model-ids
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

## Permissions stay scoped to the agent

An agent never inherits the caller's permissions. On every delegated call, LiteLLM checks two things:

1. Can this person use this agent? LiteLLM maps `uid` to a LiteLLM user and checks that their team has access to the agent.
2. Can this agent call this model or MCP tool? LiteLLM checks the agent's own `object_permission` (its allowed models and MCP access groups).

If an admin uses a narrow support assistant, LiteLLM checks that the admin's team can use that assistant, then ignores the admin's extra permissions. Even if a prompt injection tricks the assistant, it can only reach the models and tools you gave the assistant.

LiteLLM also checks the token signature, issuer (`iss`), audience (`aud`), active Okta binding, execution mode (`autonomous`, `delegated`, or `both`), and required scopes (`scp`). Failed checks return `403`. If LiteLLM can't reach its policy store, it fails closed with `503`.

## When one agent calls another

If a subagent reused the assistant's token, LiteLLM couldn't tell them apart. Both permissions and logs would still point at the assistant.

Instead, the subagent exchanges the parent token with Okta using its own client credentials. Okta returns a new token that keeps the user in `uid` and puts the delegation chain in the `act` claim, with the subagent on the outside and the assistant and chat app underneath.

<SubagentChainDiagram />

LiteLLM checks that the outermost `act.sub` and `cid` match the same active Okta binding, enforces the subagent's permissions, and logs up to five hops in `agent_actor_chain`, newest caller first. See [multi-agent delegation setup](/docs/proxy/agent_identity/subagents_and_mcp#delegate-work-to-subagents-with-okta-act-chains-okta-only) to configure an assistant and subagent pair.

## The agent's token stops at LiteLLM

You don't want an agent's token to work against your downstream tools, because then LiteLLM is no longer enforcing what the agent can call.

The agent's Okta token stops at LiteLLM. Your MCP servers never see it. You set an `auth_type` per MCP server in `config.yaml`, and LiteLLM swaps in the credential that server expects:

<McpIsolationDiagram />

- **Per-user OAuth (`oauth2` with `authorization_code`):** Each user connects Linear once. When an agent calls Linear for them, LiteLLM sends that user's Linear token, so Linear enforces their workspace permissions.
- **Okta Cross App Access (`oauth2_id_jag`):** For internal services that trust Okta, LiteLLM exchanges the user's SSO ID token for an ID-JAG and redeems it at the service's `/as/token` endpoint. Because your Okta admin already approved the connection, the user never sees a consent screen.
- **Machine-to-machine (`oauth2` with `client_credentials`):** For shared internal services with no user context, LiteLLM authenticates with its own Okta app.

See [connecting agents to MCP servers](/docs/proxy/agent_identity/subagents_and_mcp#connect-agents-to-mcp-servers) for full `config.yaml` examples.

## Turning an agent off right away

LiteLLM verifies Okta signatures locally with cached JWKS keys instead of calling Okta on every request. If you deactivate an app in Okta, Okta stops issuing new tokens, while any token already issued stays valid until it expires.

To cut an agent off right away, disable it in LiteLLM. LiteLLM checks the live binding on every call, so the next request gets a `403`, even with an unexpired token.

When you unbind or rotate an agent's Okta app, LiteLLM saves the old `(provider, issuer, tenant_id, client_id)` in `retired_identities` and blocks it with `403`, so an old token can't fall through to normal user auth.

If an agent redeems an ID-JAG at `POST /token`, the issued LiteLLM credential carries the agent ID and binding revision. LiteLLM rechecks both on every call. See [blocking new calls from a managed agent](/docs/proxy/agent_identity/best_practices#block-new-calls-from-a-managed-agent) for the API commands and error reference.

## See it running end-to-end

Here's a 4:40 recording against a live Okta org with two agents (`assistant-agent` and `research-subagent`), an internal spend service using Okta Cross App Access, and Linear MCP using per-user OAuth.

<DemoVideo />

One signed-in user asks two questions. The assistant handles the spend question, then hands the Linear question to the research subagent. Here's what lands in the spend log:

| Time | Call | `actor_agent_id` | `verified_human_user_id` | `agent_actor_chain` |
| :--- | :--- | :--- | :--- | :--- |
| 20:49:50 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:49:51 | `spend_service/my_agent_usage` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:51:03 | `gpt-5.4-mini` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:06 | `linear_peruser/list_issues` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:08 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |

Each row also records `billing_agent_id` and `agent_execution_mode`.

## Getting started

Add your custom Okta authorization server to `config.yaml`:

```yaml title="config.yaml"
general_settings:
  enable_jwt_auth: true
  litellm_jwtauth:
    issuers:
      - issuer: "https://acme.okta.com/oauth2/aus1example"
        audience: "api://litellm"
        agent_identity_provider: okta
        okta_org: acme
        user_id_jwt_field: uid
```

Then create one Okta API Services app per agent, bind its `client_id` in the LiteLLM Admin UI under **Agents -> Add New Agent -> Agent Identity (Okta)** (or `POST /v1/agents`), and grant the agent to the teams that should use it. Once bound, agents send their Okta access token in the `Authorization` header and every model and MCP call shows up under **Logs** with `actor_agent_id`, `verified_human_user_id`, and `agent_actor_chain`.

For the full step-by-step walkthrough, see the [Okta Agent Identity setup guide](/docs/proxy/agent_identity/okta_setup), [Subagents & MCP](/docs/proxy/agent_identity/subagents_and_mcp), [Best Practices & Troubleshooting](/docs/proxy/agent_identity/best_practices), and [Cross App Access setup](/docs/proxy/id_jag/overview).
