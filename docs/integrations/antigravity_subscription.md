---
title: Antigravity subscription usage
description: Use your Google Antigravity subscription through LiteLLM and see requests, tokens, and spend attributed to your LiteLLM key.
---

# Antigravity subscription usage

<SinceVersion v="1.114.0" />

Route Antigravity CLI requests through LiteLLM AI Gateway while Google Code Assist serves them under your existing Google subscription. Google manages subscription quota and billing. LiteLLM records requests and token usage under your LiteLLM key.

## Before you start

Install Antigravity (`agy`) and Lite CLI. Use an HTTPS LiteLLM gateway that supports Antigravity subscriptions, with a database for request logs in the dashboard. You need a LiteLLM login and a Google account with an Antigravity subscription. There is no subscription flag to enable on the gateway.

## Keep your Google subscription

1. Run `lite --base-url https://gateway.example.com login` in a terminal with your gateway URL. Complete the LiteLLM sign-in.
2. In the tool picker, select **Antigravity**, then **Keep my Google subscription**. Lite starts `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.
3. Send a prompt in Antigravity, such as `Reply with ANTIGRAVITY-OK`. Open **Logs** in the LiteLLM dashboard and select the request to see the model, tokens, and spend for your LiteLLM key.

When Lite saves setup, the shell profile routes `agy` through Lite again in a new Bash or Zsh session. Run `lite unconfigure antigravity` to remove the saved routing. During a running session, Lite renews a stored PKCE login's LiteLLM key as it approaches expiry. Antigravity handles Google sign-in separately.

### How Lite routes subscription requests

Lite defaults to `daily-cloudcode-pa.googleapis.com`. To choose a host, set `CLOUD_CODE_URL` before launch to `https://cloudcode-pa.googleapis.com` or `https://daily-cloudcode-pa.googleapis.com`. Lite replaces that variable in the `agy` process with the local forwarder's address. The forwarder sends the selected hostname to the proxy in `x-litellm-code-assist-upstream`. The proxy accepts only those two hostnames and uses `cloudcode-pa.googleapis.com` if the header is absent. No `general_settings` flag controls host selection.

The local forwarder sends the LiteLLM key in `x-litellm-api-key` and keeps Antigravity's Google `Authorization` header intact. The proxy authenticates the LiteLLM key, records usage under that key, and forwards the Google bearer unchanged to Code Assist for Google to verify. LiteLLM does not match the Google account to the LiteLLM user. The LiteLLM key stays out of the upstream request and the saved shell profile.

### Read subscription spend in Logs

Subscription requests show $0 spend by default, even when they use tokens. If the gateway sets `litellm_settings.price_subscriptions_at_api_rates` to `true`, the spend field reports a Gemini API-rate estimate where pricing is available. For your remaining Google quota, run `agy usage`.

## Route through LiteLLM with pay-as-you-go billing

After `lite login`, choose **Antigravity**, then **Route through LiteLLM**. Select a Gemini model from your HTTPS gateway. This uses [Google's enterprise gateway mode](https://docs.cloud.google.com/gemini/enterprise/docs/ai-developer-tools/connect-enterprise-gateway), which does not use Google Account sign-in or seat-based subscription quota.

To use a LiteLLM virtual key instead of signing in to LiteLLM, run `lite configure antigravity` and enter your key when prompted. For scripts, provide the key through the `LITELLM_PROXY_API_KEY` environment variable, and pass Antigravity options after `--`:

```bash
lite configure antigravity --auth gateway --gateway-url https://gateway.example.com \
  --model gemini-team -- --print "Reply with one sentence about this project"
```
