---
title: Agent Identity
sidebar_label: Overview
description: Give every AI agent its own Okta or Microsoft Entra identity in LiteLLM, enforce agent-scoped model and MCP permissions, and audit delegated calls.
---

# Agent Identity

<SinceVersion v="1.114.0" />

Enterprises use Okta or Microsoft Entra to identify employees. Agent Identity lets your AI agents sign in the same way, using short-lived tokens from Okta or Microsoft Entra instead of shared LiteLLM Virtual Keys.

LiteLLM checks the agent's token on every request, enforces the agent's own model and tool permissions, and logs both the agent and the signed-in employee.

:::info Enterprise feature
Agent Identity requires a LiteLLM Enterprise license, a PostgreSQL database, and JWT authentication (`general_settings.enable_jwt_auth: true`).
:::

## How it works

1. **Create an app for the agent** in Okta or Microsoft Entra.
2. **Register that app in LiteLLM** and choose which models and MCP tools the agent can call.
3. **Send the Okta or Entra token** in the `Authorization: Bearer` header when the agent calls LiteLLM. You do not need a LiteLLM Virtual Key.

## Two ways agents run

- **Autonomous (no human involved):** A background job or pipeline gets its own token from Okta or Microsoft Entra and calls LiteLLM. LiteLLM checks the agent's permissions and logs which agent made the call.
- **Delegated (acting for a signed-in employee):** A chat assistant acts on behalf of an employee. The token identifies both the agent and the employee. LiteLLM checks that the employee's team is allowed to use that agent, applies the agent's own permissions, and logs both names.

## How agent permissions work

Permissions have two separate checks:

1. **Team access (`object_permission.agents`)** controls which employees can invoke a delegated agent.
2. **Agent permissions (`object_permission`)** control which models and MCP tools the agent can call.

An admin who talks to a narrow assistant never passes admin model or MCP permissions into that assistant's calls.

![How Agent Identity permissions work in LiteLLM: a signed-in employee is checked against team agent access, LiteLLM verifies the Okta or Entra token and applies the agent's own permissions, and spend logs record both IDs.](./permissions-model.svg)

## Choose your setup guide

Start with the guide for your identity provider. Both setup guides walk you through every click in the Okta or Entra console, the LiteLLM config, and a verified test call.

| Provider or topic | What you will set up | Guide |
| --- | --- | --- |
| Okta | Okta custom authorization server, agent app, `config.yaml`, registration, and test call | [Okta Setup](./okta_setup.md) |
| Microsoft Entra | Entra API app, agent app, `service_principal_id`, Microsoft SSO, `config.yaml`, and test call | [Microsoft Entra Setup](./entra_setup.md) |
| Subagents & MCP | Multi-agent chains (Okta `act` tokens), MCP server credential isolation, and Okta ID-JAG | [Subagents & MCP](./subagents_and_mcp.md) |
| Production & Errors | Security checklist, instant revocation, common pitfalls, and exact error fixes | [Best Practices & Troubleshooting](./best_practices.md) |
