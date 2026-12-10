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

## Why Static API Keys Break Down

Most teams start by giving agents a shared API key. That works for one prototype, then breaks once dozens of agents run in production. Every call looks like the same anonymous credential: you cannot scope which models or tools each agent can reach, trace a call back to the employee who triggered it, or shut down one misbehaving agent without rotating keys across every service that shares it.

Okta Agent Identity replaces static keys with short-lived Okta tokens bound to each agent. Every agent gets its own Okta app, its own model and MCP permissions in LiteLLM, and its own identity in your spend logs. When an employee triggers an agent, the token carries both identities. When you disable an agent in LiteLLM, its access stops on the next request with no keys to rotate.

## Autonomous vs. Delegated Agents

Autonomous agents run without human involvement. They get a token from Okta and send it to LiteLLM. LiteLLM checks the agent's permissions and logs the agent.

Delegated agents act for a signed-in user. They exchange the user's token with Okta for a token that names both of them. LiteLLM checks that the user's team can use the agent, enforces the agent's permissions, and logs both the agent and the user.

<TwoModesDiagram />

You don't need a LiteLLM virtual key, and LiteLLM never sees the agent's Okta client secret. The agent sends its Okta access token in the `Authorization` header:

```bash keep-model-ids
curl https://litellm.example.com/v1/chat/completions \
  -H "Authorization: Bearer $OKTA_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model": "gpt-5.4-mini", "messages": [{"role": "user", "content": "What did my agents spend this week?"}]}'
```

## Scoped Permissions

An agent never inherits the caller's permissions. On every delegated call, LiteLLM checks two things:

1. Can this person use this agent? LiteLLM verifies that the user's team has access to the agent.
2. Can this agent call this model or MCP tool? LiteLLM checks the agent's own allowed models and MCP tools.

If an admin uses a narrow support assistant, LiteLLM checks that the admin's team can use that assistant, then ignores the admin's extra permissions. Even if a prompt injection tricks the assistant, it can only reach the models and tools you gave the assistant.

Every request verifies the Okta token signature, issuer, audience, required scopes, and active agent binding. If any check fails, or if LiteLLM can't reach its policy store, the request fails closed.

## Subagents

If a subagent reused the assistant's token, LiteLLM couldn't tell them apart. Both permissions and logs would still point at the assistant.

Instead, the subagent exchanges the parent token with Okta using its own credentials. Okta issues a new token that carries the original user alongside the full delegation chain, with the subagent on the outside and the assistant and chat app underneath.

<SubagentChainDiagram />

LiteLLM verifies the subagent's identity, enforces the subagent's own permissions, and logs the full call chain up to five hops. See [multi-agent delegation setup](/docs/proxy/agent_identity/subagents_and_mcp#delegate-work-to-subagents-with-okta-act-chains-okta-only) for configuration details.

## MCP Credential Isolation

You don't want an agent's token to work against your downstream tools, because then LiteLLM is no longer enforcing what the agent can call.

The agent's Okta token stops at LiteLLM. Your MCP servers never see it. You pick the auth model per MCP server, and LiteLLM swaps in the credential that server expects:

<McpIsolationDiagram />

- **Per-user OAuth:** Each user connects Linear once. When an agent calls Linear for them, LiteLLM sends that user's Linear token, so Linear enforces their workspace permissions.
- **Okta Cross App Access (ID-JAG):** For internal services that trust Okta, LiteLLM exchanges the user's identity with Okta for a service-specific token. Because your Okta admin already approved the connection, the user never sees a consent screen.
- **Machine-to-machine:** For shared internal services with no user context, LiteLLM authenticates with its own Okta app.

See [connecting agents to MCP servers](/docs/proxy/agent_identity/subagents_and_mcp#connect-agents-to-mcp-servers) for full `config.yaml` examples.

## Disabling and Unbinding Agents

Deactivating an app in Okta stops Okta from issuing new tokens, while tokens already issued stay valid until they expire.

To cut an agent off right away, disable it in LiteLLM. LiteLLM checks the agent's live status on every request, so the next call is blocked even with an unexpired token.

When you unbind or rotate an agent's Okta app, LiteLLM permanently retires the old identity. Old tokens stay blocked and can't fall back to standard user access. See [blocking new calls from a managed agent](/docs/proxy/agent_identity/best_practices#block-new-calls-from-a-managed-agent) for the full disable, unbind, and ID-JAG behavior.

## End-to-End Demo

Here's a 4:40 recording against a live Okta org with two agents (`assistant-agent` and `research-subagent`), an internal spend service using Okta Cross App Access, and Linear MCP using per-user OAuth.

<DemoVideo />

One signed-in user asks two questions. The assistant handles the spend question, then hands the Linear question to the research subagent. Here's what lands in the spend log:

| Time | Call | Agent | User | Delegation Chain |
| :--- | :--- | :--- | :--- | :--- |
| 20:49:50 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:49:51 | `spend_service/my_agent_usage` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |
| 20:51:03 | `gpt-5.4-mini` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:06 | `linear_peruser/list_issues` | `research-subagent` | `00u1example` | `["0oa1research", "0oa1assistant", "0oa1chatapp"]` |
| 20:51:08 | `gpt-5.4-mini` | `assistant-agent` | `00u1example` | `["0oa1assistant", "0oa1chatapp"]` |

## Getting Started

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

Then create one Okta app per agent, bind it in the LiteLLM Admin UI under **Agents -> Add New Agent -> Agent Identity (Okta)** (or via API), and grant the agent to the teams that should use it. Once bound, agents send their Okta token directly to LiteLLM, and every model and MCP call shows up under **Logs** with the agent, user, and delegation chain.

For the full step-by-step walkthrough, see the [Okta Agent Identity setup guide](/docs/proxy/agent_identity/okta_setup), [Subagents & MCP](/docs/proxy/agent_identity/subagents_and_mcp), [Best Practices & Troubleshooting](/docs/proxy/agent_identity/best_practices), and [Cross App Access setup](/docs/proxy/id_jag/overview).
