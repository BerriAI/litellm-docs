---
slug: zero-data-retention
title: "Set and verify Zero Data Retention in LiteLLM"
authors: [ishaan]
description: "Apply Zero Data Retention controls across inference providers and use signed receipts to verify what LiteLLM sent upstream."
tags: [engineering]
---

An upcoming LiteLLM release adds one Zero Data Retention (ZDR) setting for the AI Gateway. You can turn it on across the gateway, apply it to individual deployments, and check the controls used on a response.

{/* truncate */}

An administrator should not need different application code to activate retention controls for each provider. That includes speech-to-text and text-to-speech on regional endpoints. Ishaan Jaffer drove the work to make this a gateway policy.

Set `litellm_settings.zdr: true` in YAML to enforce the policy across the gateway. In a database-backed dashboard, go to **Router Settings → General**, turn on **Zero Data Retention**, and click **Update**. In **Models + Endpoints**, the Add Model and Edit Model forms show the inherited setting as on. With the gateway setting off, you can enable `litellm_params.zdr: true` on individual deployments.

For ElevenLabs, LiteLLM sends `enable_logging=false` and preserves your EU endpoint. For OpenAI it sends `store: false`. For Vertex AI it rejects explicit caching and Google Search or Maps grounding. Anthropic deployments require an administrator to confirm their provider-side ZDR configuration.

Read `x-litellm-zdr-controls` to see the policy action and `x-litellm-zdr-receipt` for signed evidence of the outbound request. If LiteLLM cannot verify the outbound request, it returns an error instead of an unsigned success. The receipt's scope is `outbound_request_controls`. It does not verify provider-side deletion, abuse-monitoring retention, or project eligibility. You still need the appropriate provider account settings and agreements.

See [Zero Data Retention](/docs/proxy/zero_data_retention) for the configuration, coverage, and verification example.
