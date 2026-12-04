---
title: Antigravity subscription usage
description: Track Google Antigravity requests, tokens, and estimated spend in LiteLLM while developers keep their existing Google subscriptions.
---

# Antigravity subscription usage

<SinceVersion v="1.114.0" />

Route Antigravity requests through LiteLLM AI Gateway while Google Code Assist serves the requests under the developer’s Google subscription. LiteLLM records requests and token usage alongside other AI tools. This integration is planned for an upcoming LiteLLM release.

## Enable the relay

Use an HTTPS LiteLLM proxy connected to a database. Each developer needs a LiteLLM user whose email uniquely matches their verified Google account email. Set `general_settings.antigravity_subscription_google_client_ids` to the Google OAuth client IDs used by your Antigravity deployment. An empty list disables the relay.

The relay uses `https://cloudcode-pa.googleapis.com` by default. If your Antigravity deployment uses Google's daily Code Assist endpoint, set `general_settings.antigravity_subscription_use_daily_upstream: true` to use `https://daily-cloudcode-pa.googleapis.com` instead. Neither setting takes a token or key.

## Connect Antigravity with Lite CLI

Install Antigravity and Lite CLI. Set the HTTPS LiteLLM proxy as your Lite CLI gateway and run `lite login`. Sign in as the LiteLLM user associated with your Google account. In the AI tool picker, select **Antigravity**, then **Keep my Google subscription**.

Lite saves the routing configuration and starts `agy`. An existing Google session still works; if it needs renewal, Antigravity handles Google sign-in. In a new Bash or Zsh session, the saved shell setup routes `agy` through Lite again. Run `lite unconfigure antigravity` to remove the saved routing.

## How the two credentials move

The browser approval gives Lite CLI a LiteLLM credential. When Lite launches `agy`, it starts a temporary listener on `127.0.0.1`. Antigravity supplies its Google access token in `Authorization`. The listener keeps that header intact and adds the LiteLLM credential in `x-litellm-api-key` only on its HTTPS request to LiteLLM. The credential stays out of the URL and the saved shell profile.

The proxy accepts Code Assist requests at `POST /antigravity/code-assist/v1internal:{method}` and operation lookups at `GET /antigravity/code-assist/v1internal/operations/{operation}`. It authenticates the LiteLLM credential and calls `https://oauth2.googleapis.com/tokeninfo` to verify the Google token. The verified Google email must match the LiteLLM user who owns the credential. After that check, LiteLLM forwards the Google `Authorization` header to the corresponding `/v1internal` path on Code Assist. It never forwards the LiteLLM key to Google.

## View usage and estimates

In **Usage → Client usage**, see requests, tokens, and spend split between **Subscription** and **API key**, per client and across all clients. Open **Logs** to see the Antigravity client and **Subscription** badge on individual requests.

Subscription spend is an estimate based on Gemini list prices. It does not reflect Google charges or remaining Google quota, and does not count toward LiteLLM key, user, or team budgets. A model without a list-price entry can show zero estimated spend even when it used tokens.
