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

## Connect Antigravity and verify a request

Install Lite CLI and Antigravity (`agy`). You need a Google account with an Antigravity subscription and an HTTPS LiteLLM gateway running a version that supports the integration, with CLI sign-in and database-backed request logs.

### 1. Sign in to LiteLLM

Replace the example URL with your gateway URL. Run the command, then sign in to LiteLLM and approve the CLI in your browser.

```bash
lite --base-url https://gateway.example.com login
```

![Lite CLI waits for browser approval and confirms that sign-in succeeded](/img/antigravity-launch/lite-login.gif)

### 2. Keep your Google subscription

In **Choose an AI tool**, select **Antigravity**, then **Keep my Google subscription**. Lite launches `agy`. If Antigravity asks you to sign in, use the Google account that holds your subscription.

![Lite CLI selects Antigravity and Keep my Google subscription](/img/antigravity-launch/lite-picker.gif)

### 3. Send a prompt in Antigravity

In `agy`, type `Reply with exactly: ANTIGRAVITY-GUIDE-OK` and press Enter. In the demo, Antigravity returns `ANTIGRAVITY-GUIDE-OK` through the gateway.

![Antigravity CLI sends the prompt and displays the reply](/img/antigravity-launch/agy-prompt.gif)

### 4. Find Antigravity in Usage

In the LiteLLM dashboard, open **Usage**. Under **Top agents**, click **Antigravity** to see its request and token totals for the selected date range. The request count can include setup calls as well as model generations.

![LiteLLM Usage shows Antigravity in Top agents and opens its activity](/img/antigravity-launch/usage-top-agents.gif)

### 5. Open the request in Request Logs

Open **Logs** → **Request Logs**. Find the generation by its **Time** and **Key Alias**, then click its **Session ID**. The demo row shows **Dec 8, 05:52:02 UTC** and the CLI-issued alias `cli-session-antigravity-step-guide-1c0bb51d`. The detail shows the Antigravity User-Agent and **Metrics**: 10,477 tokens and $0 in LiteLLM cost.

![LiteLLM opens the Antigravity generation from Request Logs and shows its Metrics](/img/antigravity-launch/request-log-metrics.gif)

## Read usage alongside other tools

The two sign-ins serve different purposes. LiteLLM authenticates the gateway request and attributes it to the LiteLLM key. Google Code Assist receives the developer's Google credential and applies their subscription quota. The LiteLLM key never goes to Google.

Subscription requests show $0 spend by default, even when LiteLLM records token usage. If you enable `litellm_settings.price_subscriptions_at_api_rates` and model pricing is available, LiteLLM records a Gemini API-rate estimate. The estimate does not reflect your Google bill.

If your team wants pay-as-you-go Gemini billing instead, choose **Route through LiteLLM** in the Antigravity setup picker. That mode uses a Gemini model configured on the gateway rather than your Google subscription.

See the [Antigravity subscription guide](/docs/integrations/antigravity_subscription) for full setup and sign-in details.

</LaunchBody>
