---
title: Agent Identity
sidebar_label: Overview
description: Give every AI agent its own Okta or Microsoft Entra identity in LiteLLM, enforce agent-scoped model and MCP permissions, and audit delegated calls.
---

# Agent Identity

<SinceVersion v="1.105.0" />

Use Agent Identity when a gateway caller needs its own identity provider credential and model and tool permissions. Agents authenticate with short-lived tokens from Okta or Microsoft Entra instead of shared LiteLLM Virtual Keys.

<EnterpriseFeature feature="Agent Identity">Requires a PostgreSQL database and JWT authentication (`general_settings.enable_jwt_auth: true`). Microsoft Entra support shipped in v1.105.0 (and v1.108.28 LTS); Okta support is in v1.114.0 (including dev releases).</EnterpriseFeature> {/* keep-version-note */}

## How It Works

1. **Create an app for the agent** in Okta or Microsoft Entra.
2. **Register that app in LiteLLM** and choose which models and MCP tools the agent can call.
3. **Send the Okta or Entra token** in the `Authorization: Bearer` header when the agent calls LiteLLM. You do not need a LiteLLM Virtual Key.

## Two Ways Agents Run

- **Autonomous (no human involved):** A background job or pipeline gets its own token from Okta or Microsoft Entra and calls LiteLLM. LiteLLM verifies the token, enforces the agent's permissions, and logs `metadata.actor_agent_id`.
- **Delegated (acting for a signed-in employee):** A chat assistant acts on behalf of an employee. The token identifies both the agent and the employee. LiteLLM verifies the token, checks that the employee can invoke the agent, applies the agent's permissions, and logs both `metadata.actor_agent_id` and `metadata.verified_human_user_id`.

## How Agent Permissions Work

On every delegated call, LiteLLM runs three checks in order:

1. **Token verification:** LiteLLM verifies the Okta or Entra signature, issuer, audience, active binding, execution mode, and required scopes or roles.
2. **Caller access:** LiteLLM checks that the verified employee is allowed to invoke the agent, either directly on the user or through their team (`object_permission.agents`).
3. **Model and MCP grants:** Managed model calls check the agent's `object_permission` allowlist plus applicable access-group and caller restrictions. Delegated MCP tool calls require both the agent and the verified employee to have access to the tool.

An admin who talks to a narrow assistant never widens the agent's own allowlist with their admin permissions.

![How Agent Identity permissions work in LiteLLM: LiteLLM first verifies the Okta or Entra token, then checks caller access (user or team grant) and enforces the agent's model and MCP permissions (intersected with user MCP grants on delegated calls), and records both IDs in Spend Logs.](./permissions-model.svg)

## Choose Your Setup Guide

Start with the guide for your identity provider. Each guide walks through the identity provider console, `config.yaml`, agent registration, and how to confirm a `200` completion, updated identity timestamp, and Spend Log IDs.

| Provider or topic | Availability | What you will set up | Guide |
| --- | --- | --- | --- |
| Microsoft Entra | v1.105.0 (v1.108.28 LTS) | Entra API app (v2 tokens), agent app, `service_principal_id`, Microsoft SSO, `config.yaml`, and test call | [Microsoft Entra setup](./entra_setup.md) |
| Okta | v1.114.0 (dev releases) | Okta custom authorization server, agent app, `config.yaml`, registration, and test call | [Okta setup](./okta_setup.md) |
| Subagents and MCP | v1.114.0 (Okta chains/ID-JAG) | Multi-agent chains (Okta `act` tokens), MCP server credential modes, and inbound Okta ID-JAG | [Subagents and MCP](./subagents_and_mcp.md) |
| Production and errors | Microsoft Entra v1.105.0+; Okta v1.114.0+ | Security checklist, blocking new calls from a managed agent, common pitfalls, and exact error fixes | [Best practices and troubleshooting](./best_practices.md) |

## Track agent spend

For model requests authenticated with Okta Agent Identity, [track customer spend](./spend_tracking_customers.md) in Customer Management or [track employee spend](./spend_tracking_internal_users.md) from a delegated Okta token. A delegated request can record both a customer and the verified employee.
