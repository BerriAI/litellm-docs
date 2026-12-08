---
title: Antigravity subscription usage
description: Use your Google Antigravity subscription through LiteLLM and see requests, tokens, and spend attributed to your LiteLLM key.
---

# Antigravity subscription usage

<SinceVersion v="1.114.0" />

Route Antigravity CLI requests through LiteLLM AI Gateway while Google Code Assist serves them under your existing Google subscription. Google manages subscription quota and billing. LiteLLM records requests and token usage under your LiteLLM key.

## Before you start

Install Antigravity (`agy`) and Lite CLI. Use an HTTPS LiteLLM gateway that supports Antigravity subscriptions, with a database for request logs in the dashboard. You need a LiteLLM login and a Google account with an Antigravity subscription. There is no subscription flag to enable on the gateway.

## Connect Antigravity with Lite CLI

1. Run `lite --base-url https://gateway.example.com login` in a terminal with your gateway URL. Complete the LiteLLM sign-in.
2. In the tool picker, select **Antigravity**, then **Keep my Google subscription**. Lite starts `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.
3. Send a prompt in Antigravity, such as `Reply with ANTIGRAVITY-OK`. Open **Logs** in the LiteLLM dashboard and select the request to see the model, tokens, and spend for your LiteLLM key.

When Lite saves setup, the shell profile routes `agy` through Lite again in a new Bash or Zsh session. Run `lite unconfigure antigravity` to remove the saved routing. During a running session, Lite renews a stored PKCE login's LiteLLM key as it approaches expiry. Antigravity handles Google sign-in separately.

## How Lite routes requests

Lite chooses the Google Code Assist host. It defaults to `daily-cloudcode-pa.googleapis.com`. If you set `CLOUD_CODE_URL` before launch, use `https://cloudcode-pa.googleapis.com` or `https://daily-cloudcode-pa.googleapis.com`. Lite sends the selected host to the proxy, which accepts only those two hosts and uses the standard host for requests that omit the selection.

The local forwarder sends the LiteLLM key in `x-litellm-api-key` and keeps Antigravity's Google `Authorization` header intact. The proxy authenticates and attributes usage to the LiteLLM key, then forwards the Google credential to Code Assist. The LiteLLM key stays out of the upstream request and the saved shell profile.

## Read spend in Logs

Subscription requests show $0 spend by default, even when they use tokens. If the gateway enables subscription pricing at API rates, the spend field reports a Gemini API-rate estimate where pricing is available. The estimate does not represent your Google bill or remaining quota. Check Antigravity for your Google quota.
