---
title: "Antigravity: LiteLLM AI Gateway"
description: Connect Antigravity CLI to a Gemini model on LiteLLM AI Gateway, send a prompt, and verify pay-as-you-go usage in Logs.
---

# Route Antigravity through LiteLLM AI Gateway

<SinceVersion v="1.114.0" />

Run an Antigravity prompt against a Gemini model on your LiteLLM gateway. The request uses pay-as-you-go billing and does not consume Google subscription quota.

## Prerequisites

Install Antigravity (`agy`) and [Lite CLI](../proxy/management_cli.md#quick-start). Use an HTTPS LiteLLM gateway with a [Gemini model](../proxy/model_management.md) you can access and database-backed request logs. You need a [CLI sign-in](../proxy/cli_sso.md) or a [LiteLLM virtual key](../proxy/virtual_keys.md) with access to that model.

## 1. Sign in to LiteLLM

Use your gateway URL in place of the example:

```bash
lite --base-url https://gateway.example.com login
```

Complete the browser sign-in. The terminal shows **Choose an AI tool**. If you use a virtual key, skip to [Use a virtual key](#use-a-virtual-key).

## 2. Connect Antigravity to the gateway

Select **Antigravity**, then **Route through LiteLLM**. Lite shows the models available to your key. Select a Gemini model to start `agy` through the gateway.

![Lite CLI selects Route through LiteLLM and opens the Gemini model picker.](/img/antigravity/lite-gateway.gif)

## 3. Send a prompt

Paste this prompt in Antigravity:

```text
Reply with ANTIGRAVITY-OK.
```

Antigravity displays the reply from the gateway model.

## 4. View the result in Logs

Open **Logs** in the LiteLLM dashboard and select the request for your prompt. Check that the model matches the Gemini model you selected. The request details show token usage and spend for your LiteLLM key.

## Use a virtual key

Set `LITELLM_PROXY_API_KEY` in your environment, replace the URL and model alias with yours, and run:

```bash
lite configure antigravity --auth gateway --gateway-url https://gateway.example.com \
  --model gemini-team -- --print "Reply with ANTIGRAVITY-OK."
```

Lite passes the virtual key to the Antigravity process without writing it into an Antigravity settings file. The command prints the model's reply. You can verify the request using step 4.

## Next steps

If Lite saved setup, run `agy` in a new Bash or Zsh terminal to reuse it. Run `lite unconfigure antigravity` to remove the saved routing. To use your existing Google quota instead, see [Use your Google subscription with Antigravity](./antigravity_subscription.md).

This quickstart uses [Google's enterprise gateway mode](https://docs.cloud.google.com/gemini/enterprise/docs/ai-developer-tools/connect-enterprise-gateway), which does not use Google Account sign-in.
