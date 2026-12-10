---
title: "Antigravity: Google subscription"
description: Connect Antigravity CLI to LiteLLM with your Google subscription, run a prompt, and view token usage attributed to your LiteLLM key.
---

# Use your Google subscription with Antigravity

<SinceVersion v="1.114.0" />

Run an Antigravity prompt through LiteLLM and see its token usage in **Logs**. Google Code Assist serves the request under your Google subscription. LiteLLM attributes usage to your LiteLLM key.

## Prerequisites

Install Antigravity (`agy`) and [Lite CLI](../proxy/management_cli.md#quick-start). You need a Google account with an Antigravity subscription and an HTTPS LiteLLM gateway that supports Antigravity subscriptions, with [CLI sign-in](../proxy/cli_sso.md) and database-backed request logs. There is no subscription flag to enable.

## 1. Sign in to LiteLLM

Use your gateway URL in place of the example:

```bash
lite --base-url https://gateway.example.com login
```

Complete the browser sign-in. The terminal shows **Choose an AI tool**.

## 2. Connect Antigravity to your subscription

In the tool picker, select **Antigravity**, then **Keep my Google subscription**. Lite launches `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.

![Lite CLI tool picker selects Antigravity, then Keep my Google subscription.](/img/antigravity/lite-subscription.gif)

## 3. Send a prompt

Paste this prompt in Antigravity:

```text
Reply with ANTIGRAVITY-OK.
```

Antigravity displays the model's reply in the terminal.

## 4. View the result in Logs

Open **Logs** in the LiteLLM dashboard and select the request for your prompt. Open its details to see the model, token count, and cost. The entry is attributed to your LiteLLM key.

![The Logs page shows a successful Antigravity subscription request.](/img/antigravity/subscription-log.png)

![The request's Metrics panel shows token count and estimated cost.](/img/antigravity/subscription-metrics.png)

By default, subscription requests show $0 even when tokens are recorded. The screenshot shows a gateway with `litellm_settings.price_subscriptions_at_api_rates` set to `true`, which reports a Gemini API-rate estimate where pricing is available. For your remaining Google quota, run `agy usage`.

## Next steps

If Lite saved setup, run `agy` in a new Bash or Zsh terminal to reuse it. Lite renews a stored PKCE login's gateway key as it nears expiry during a running subscription session. Run `lite unconfigure antigravity` to remove the saved routing.

Lite selects the daily Google Code Assist host by default. To use the standard host instead, set `CLOUD_CODE_URL=https://cloudcode-pa.googleapis.com` before launching Lite. Lite sends the selected hostname in `x-litellm-code-assist-upstream`. The gateway accepts only the standard and daily hosts and uses the standard host if the header is absent.

The local forwarder sends the LiteLLM key in `x-litellm-api-key` and preserves Antigravity's Google `Authorization` header. LiteLLM authenticates the LiteLLM key and records usage under that key. Google verifies the Google bearer; LiteLLM does not match the Google account to the LiteLLM user. The LiteLLM key stays out of the upstream request and the saved shell profile.

For model access and pay-as-you-go billing through the gateway, see [Route Antigravity through LiteLLM](./antigravity_gateway.md).
