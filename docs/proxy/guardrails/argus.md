---
title: "Argus (open source) Guardrails on LiteLLM AI Gateway"
sidebar_label: "Argus (open source)"
description: "Use Argus, a self-hosted open-source LLM security gateway, as a guardrail provider for LiteLLM AI Gateway via the Generic Guardrail API."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Argus (open source)

[Argus](https://github.com/karmendra8386/argus) is a self-hosted, open-source LLM security gateway (MIT licensed, available on PyPI as [`argus-gateway`](https://pypi.org/project/argus-gateway/)) that screens prompts and responses with its policy engine. It integrates with LiteLLM AI Gateway as a guardrail provider via the [Generic Guardrail API](/docs/proxy/guardrails/generic_guardrail_api) — no LiteLLM code changes are needed.

:::note
This is a different project from the existing [RepelloAI Argus](/docs/proxy/guardrails/repelloai) provider, which is a commercial, cloud-hosted API. This Argus is a self-hosted open-source gateway by Karmendra Pandey. The docs entry is titled "Argus (open source)" to avoid confusion.
:::

## Overview

Argus enforces security policy on every request and response that passes through the LiteLLM AI Gateway:

- **Secrets and blocklist matches are blocked** — prompts or responses containing secrets (for example, API keys) or blocklisted content are rejected.
- **PII is redacted** — detected personally identifiable information is rewritten out of the text, which LiteLLM returns as `GUARDRAIL_INTERVENED` with the rewritten text.
- **Prompt-injection findings are flagged to its audit log** — suspected prompt-injection attempts are recorded for review.
- **Every decision is audit-logged by Argus itself** — each allow, block, and redaction is written to Argus's audit log.

Argus implements the Generic Guardrail API endpoint `POST /beta/litellm_basic_guardrail_api` and is configured entirely from `config.yaml`.

## Prerequisites

- An Argus instance running and reachable from the LiteLLM AI Gateway (by default, Argus listens on `http://localhost:4000`).
- An Argus API key, set as the `ARGUS_API_KEY` environment variable, if API-key authentication is enabled on your Argus instance.
- LiteLLM AI Gateway with guardrails enabled.

## Quick Start

<Tabs>
<TabItem value="Config.yaml" label="Config.yaml">

```yaml
litellm_settings:
  guardrails:
    - guardrail_name: "argus"
      litellm_params:
        guardrail: generic_guardrail_api
        mode: [pre_call, post_call]
        api_base: http://localhost:4000
        api_key: os.environ/ARGUS_API_KEY
        default_on: true
```

</TabItem>
<TabItem value=".env" label=".env">

```env
ARGUS_API_KEY="sk-argus-..."
```

</TabItem>
</Tabs>

## Supported Modes

Argus supports both guardrail modes:

- `pre_call` — screens the prompt before it is sent to the model.
- `post_call` — screens the model's response before it is returned to the user.

## Supported Actions

Argus returns the following actions to LiteLLM:

| Action | When it is returned |
| --- | --- |
| `BLOCKED` | The prompt or response contains a secret or matches a blocklist rule, or otherwise violates a blocking policy rule. |
| `GUARDRAIL_INTERVENED` | PII was detected and redacted. LiteLLM returns the rewritten text. |
| `NONE` | No policy violation was found; the request or response passes through unchanged. |

## Provider-Specific Parameters

| Parameter | Type | Description | Required |
| --- | --- | --- | --- |
| `policy_profile` | string | Name of the Argus policy profile to apply to this guardrail. Available profiles are `auto` (default), `strict`, `balanced`, `quiet`, and `standard`. If omitted, Argus uses its default profile. | No |

Example:

```yaml
litellm_settings:
  guardrails:
    - guardrail_name: "argus"
      litellm_params:
        guardrail: generic_guardrail_api
        mode: [pre_call, post_call]
        api_base: http://localhost:4000
        api_key: os.environ/ARGUS_API_KEY
        policy_profile: "standard"
        default_on: true
```
