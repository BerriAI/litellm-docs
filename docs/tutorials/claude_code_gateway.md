---
title: Claude Code SSO
toc_max_heading_level: 2
description: Set up Claude Code with Claude apps gateway sign-in, Lite CLI SSO, or a Claude subscription through LiteLLM.
---

# Claude Code SSO

Choose [Claude apps gateway setup](#gateway-setup), [Lite CLI SSO](#lite-cli-sso) or [Claude subscription through gateway](#claude-subscription).

## Claude apps gateway setup {#gateway-setup}

Use the [Claude apps gateway](https://code.claude.com/docs/en/claude-apps-gateway) sign in flow with LiteLLM implementing its gateway protocol. The request goes straight from Claude Code to LiteLLM which will then be responsible for the provider credentials and usage tracking at both the user and team level.

See [Set monthly allowances for SSO users without SCIM](../proxy/identity_provisioning.md#set-monthly-allowances-for-sso-users-without-scim) to select personal or team member budgets for these sessions (no need to issue virtual keys or set up SCIM).

<span id="1-turn-the-gateway-on" />

**Prerequisites:** Claude Code **v2.1.195 or later** and a LiteLLM gateway with [the Claude apps gateway turned on](./claude_code_gateway_reference.md#1-turn-the-gateway-on). Developers can sign in via the gateway's custom UI SSO handler or SSO provider or via the gateway's Admin UI username and password login if it has neither <SinceVersion v="1.114.0" />. Ask your admin for the gateway URL.

### 1. Configure Claude Code {#3-point-claude-code-at-the-proxy}

Add the following to Claude Code's managed settings file:

```json title="managed-settings.json"
{
  "forceLoginMethod": "gateway",
  "forceLoginGatewayUrl": "https://litellm.internal.example.com/claude_code_gateway"
}
```

Replace the hostname with your gateway's internal hostname. Leave `/claude_code_gateway` in the URL.

| Platform | Managed settings file |
|---|---|
| macOS | `/Library/Application Support/ClaudeCode/managed-settings.json` |
| Linux / WSL | `/etc/claude-code/managed-settings.json` |
| Windows | `C:\Program Files\ClaudeCode\managed-settings.json` |

These settings have to be in the managed file. Claude Code just ignores them in `~/.claude/settings.json`.

### 2. Sign in {#3-sign-in}

Run `claude` or enter `/login` into an existing session. Trust your gateway, log into LiteLLM in the browser and verify the code that appears in the terminal. Claude Code will then show you **Cloud gateway**. Send a prompt and check LiteLLM **Logs**.

To skip the team selection and attribute spend to one team, have your admin [set a default team for gateway sign-in](./claude_code_gateway_reference.md#set-a-default-team-for-gateway-sign-in).

<span id="how-it-works" />
<span id="2-verify-from-the-command-line" />
<span id="session-lifetime-and-sign-out" />
<span id="4-push-managed-settings-from-the-proxy" />
<span id="5-telemetry" />
<span id="deployment-topologies" />
<span id="known-limits" />
<span id="related-docs" />

For network requirements and deployment options see [Claude's official gateway guide](https://code.claude.com/docs/en/claude-apps-gateway). [LiteLLM gateway reference](./claude_code_gateway_reference.md) covers the managed policies, session lifetime and known limits.

## Lite CLI SSO

Sign in to LiteLLM via your organization's SSO or via your LiteLLM username and password if the gateway doesn't have an SSO provider. Inference will use the gateway's provider credentials and will be charged to your organization. A Claude subscription is not required.

**Prerequisites:** The [`lite` CLI](../proxy/management_cli.md) and a gateway with [CLI SSO configured](../proxy/cli_sso.md#configuration).

### Configure once

Replace the base URL with your gateway's URL. Set `claude_subscription` to `false` to select gateway funded inference (this will cover the case where you had previously used subscription mode).

```bash
lite config set base_url https://litellm.example.com
lite config set pkce true
lite config set claude_subscription false
```

### Sign in and launch

```bash
lite login      # only when you're not signed in; uses PKCE automatically
lite claude
```

Sign in to LiteLLM in the browser. On a gateway with a custom UI SSO handler, run `lite login --no-pkce` instead and enter the code that appears in the terminal <SinceVersion v="1.114.0" /> as the PKCE sign in doesn't complete via that handler. On a gateway whose only SSO is SAML, the first PKCE sign in ends on the Admin UI, so open the sign-in link again in that browser, or run `lite login --no-pkce` when the gateway sets `control_plane_url` (see [CLI sign-in with SAML](../proxy/cli_sso#browser-sign-in-with-pkce)). `lite claude` will then launch Claude Code with your LiteLLM credentials. Send a prompt and check LiteLLM **Logs**.

## Claude subscription through gateway {#claude-subscription}

Use your own Claude subscription for inference via LiteLLM. Your claude.ai login will remain active.

**Prerequisites:** The [`lite` CLI](../proxy/management_cli.md) and a gateway configured for [CLI sign-in](../proxy/cli_sso.md#configuration) and [Claude subscription routing](./claude_code_max_subscription.md#step-1-configure-litellm-proxy).

### Configure once

Replace the base URL with the URL of your gateway.

```bash
lite config set base_url https://litellm.example.com
lite config set pkce true
lite config set claude_subscription true
```

### Sign in and launch

```bash
lite login      # only when you're not signed in; uses PKCE automatically
lite claude     # keeps your claude.ai login; no flags needed
```

Just make sure you've got any `apiKeyHelper` or static API credential removed from your Claude Code settings prior to using subscription mode.

`lite login` logs you in to LiteLLM. If you're on a gateway with a custom UI SSO handler then you'll need to run `lite login --no-pkce` and enter the code that appears in the terminal <SinceVersion v="1.114.0" /> as the PKCE sign in won't complete via that handler. On a gateway whose only SSO is SAML, the first PKCE sign in ends on the Admin UI, so open the sign-in link again in that browser, or run `lite login --no-pkce` when the gateway sets `control_plane_url` (see [CLI sign-in with SAML](../proxy/cli_sso#browser-sign-in-with-pkce)). Claude Code has its own subscription login so if you're asked to sign in to your Claude account you'll need to do that. Send a prompt and check LiteLLM **Logs**.
