---
slug: antigravity-subscription
title: "Use your Google Antigravity subscription through LiteLLM"
date: 2026-12-08
authors: [ishaan]
description: "Keep your Google Antigravity subscription and see Antigravity requests and token usage in LiteLLM Usage and Request Logs."
tags: [ai-gateway, spend-tracking, tutorial]
image: /img/antigravity-launch/antigravity-cover.png
hide_table_of_contents: true
custom_hero: true
---

import {AntigravityHero, LaunchBody} from './AntigravityHero';

<AntigravityHero />

<LaunchBody>

Platform teams can't see how many Antigravity requests or tokens developers use when the CLI connects directly to Google. Route those requests through LiteLLM to see Antigravity alongside other tools in **Usage** and trace individual requests to a LiteLLM key in **Request Logs**. Google still manages subscription billing and quota.

Antigravity subscription routing is available on LiteLLM main today and will ship in an upcoming LiteLLM release.

</LaunchBody>

{/* truncate */}

<LaunchBody>

## Connect Antigravity in three steps

Install Lite CLI and Antigravity (`agy`). You need a Google account with an Antigravity subscription and an HTTPS LiteLLM gateway running a version that supports the integration, with CLI sign-in and database-backed request logs.

Replace the example URL with your gateway URL and sign in to LiteLLM in your browser:

```bash
lite --base-url https://gateway.example.com login
```

In **Choose an AI tool**, select **Antigravity**, then **Keep my Google subscription**. Lite launches `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.

![Lite CLI setup: choose Antigravity, then Keep my Google subscription](/img/antigravity/lite-subscription.gif)

Send a prompt in Antigravity. In **Usage**, open **Top agents** and select **Antigravity** to see its request and token totals. In **Logs** → **Request Logs**, open the request to see its model, token count, and cost.

The clip shows the setup picker. The dashboard captures below come from real Antigravity CLI prompts routed through a development build with a LiteLLM virtual key.

## Read usage alongside other tools

The two sign-ins serve different purposes. LiteLLM authenticates the gateway request and attributes it to the LiteLLM key. Google Code Assist receives the developer's Google credential and applies their subscription quota. The LiteLLM key never goes to Google.

Subscription requests show $0 spend by default, even when LiteLLM records token usage. If you enable `litellm_settings.price_subscriptions_at_api_rates` and model pricing is available, LiteLLM records a Gemini API-rate estimate. The estimate does not reflect your Google bill.

Before routing, LiteLLM recorded no Antigravity requests or tokens, so **Top agents** had no Antigravity entry. After routing, LiteLLM recorded three generation requests and 31,365 total tokens. The Antigravity drill-in also includes setup requests, so its request count is higher.

![Usage before routing: Top agents shows no agent traffic](/img/antigravity-launch/baseline-usage.png)

![Usage after routing: Top agents lists Antigravity at 31.4K tokens and zero LiteLLM spend](/img/antigravity-launch/top-agents.png)

![Antigravity drill-in in User Agent Activity: request count, total tokens, and zero LiteLLM cost](/img/antigravity-launch/usage-drill.png)

In **Logs** → **Request Logs**, the key alias ties the traffic to its LiteLLM key. Open a generation request to see the Antigravity User-Agent and **Metrics**, including tokens and cost.

![Request Logs showing successful traffic under the Antigravity demo key alias](/img/antigravity-launch/request-logs.png)

![Request detail showing the Antigravity User-Agent and Metrics for a Gemini generation with 10,451 tokens and zero LiteLLM cost](/img/antigravity-launch/request-metrics.png)

If your team wants pay-as-you-go Gemini billing instead, choose **Route through LiteLLM** in the Antigravity setup picker. That mode uses a Gemini model configured on the gateway rather than your Google subscription.

See the [Antigravity subscription guide](/docs/integrations/antigravity_subscription) for full setup and sign-in details.

</LaunchBody>
