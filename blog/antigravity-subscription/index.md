---
slug: antigravity-subscription
title: "Use your Google Antigravity subscription through LiteLLM"
date: 2026-12-08
authors: [ishaan]
description: "Keep your Google Antigravity subscription and see request volume, tokens, and spend by LiteLLM key in the gateway logs."
tags: [ai-gateway, spend-tracking, tutorial]
---

Developers can use their Google Antigravity subscriptions while routing Antigravity CLI requests through LiteLLM. Google continues to serve requests under the developer's plan. LiteLLM records who used the gateway, how many tokens the request used, and any configured spend estimate.

Antigravity subscription routing will be available in an upcoming LiteLLM release.

{/* truncate */}

## Connect Antigravity in three steps

Install Lite CLI and Antigravity, and point Lite at an HTTPS gateway running a version that supports the integration. No subscription flag is needed on the gateway.

1. Run `lite --base-url https://gateway.example.com login` with your gateway URL and sign in to LiteLLM.
2. Select **Antigravity**, then **Keep my Google subscription**. Lite launches `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.
3. Send a prompt, then open **Logs** in LiteLLM. Select your request to see the model, token usage, and spend attributed to your LiteLLM key.

Lite chooses the Google Code Assist host on the client. During a long session, Lite renews the LiteLLM key from a stored PKCE login as it approaches expiry. Antigravity handles its own Google sign-in.

## Read usage alongside other tools

The two sign-ins serve different purposes. LiteLLM authenticates the gateway request and attributes it to the LiteLLM key. Google Code Assist receives the developer's Google credential and applies their subscription quota. The LiteLLM key never goes to Google.

Subscription requests show $0 spend by default, even when the logs record token usage. Gateways configured to price subscriptions at API rates can display a Gemini API-rate estimate. Use that number to compare usage across tools, and check Google for actual subscription billing and quota.

If your team wants pay-as-you-go Gemini billing instead, choose **Route through LiteLLM** in the Antigravity setup picker. That mode uses a Gemini model configured on the gateway rather than your Google subscription.

See [LiteLLM client setup](/docs/proxy/client_setup/overview) for gateway and sign-in options.
