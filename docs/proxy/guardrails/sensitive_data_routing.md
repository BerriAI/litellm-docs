---
title: "Route Sensitive Data to On-Prem Models in LiteLLM"
sidebar_label: "Sensitive Data Routing"
description: "Detect sensitive data in a request on the LiteLLM AI Gateway and reroute it to an on-premise model instead of blocking it, with session stickiness."
---

# Sensitive Data Routing

Configure any pre-call guardrail to reroute requests containing sensitive data to an on-premise model instead of blocking or redacting them.

**When to use?** When sensitive prompts must be served by an on-premise model rather than a cloud provider, and the user workflow has to stay uninterrupted.

## Overview

| Property | Details |
|----------|---------|
| Description | Reroutes requests to a configured target model when a `pre_call` guardrail detects sensitive data. With sticky sessions enabled, every following turn in that session is also routed to the target model. |
| Configuration | Set `on_sensitive_data: "route"` and `sensitive_data_route_to_model` on any `pre_call` guardrail (such as `litellm_content_filter` or `presidio`) |
| Action | Reroute to the target model instead of blocking |
| Supported Modes | `pre_call` |
| Session Pinning TTL | Default `3600` seconds (1 hour), configurable via `LITELLM_SENSITIVE_ROUTING_TTL` |

## How it works

The guardrail runs before model selection. When a `pre_call` guardrail configured with `on_sensitive_data: "route"` detects sensitive data, LiteLLM rewrites the target model to `sensitive_data_route_to_model` so the request is served on-premise. The prompt is sent through unchanged, so nothing is blocked or redacted and the conversation continues normally.

With `sticky_session_routing: true`, the first time sensitive data is detected in a session, LiteLLM pins that session to `sensitive_data_route_to_model`. Every later turn in that session is routed to the target model as well, even turns that contain no sensitive data, so a conversation that once touched sensitive data stays on-premise. Pinning relies on a stable session id sent by the client (see [Session stickiness](#session-stickiness)).

`sensitive_data_route_to_model` is a model group in your `model_list`. Point it at whatever on-premise deployment you run (vLLM, Ollama, a self-hosted OpenAI-compatible endpoint, and so on).

## Quick Start

### Step 1: Define the guardrail and an on-premise model in config.yaml

```yaml showLineNumbers title="config.yaml"
model_list:
  - model_name: cloud-model
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: on-prem-model
    litellm_params:
      model: hosted_vllm/meta-llama/Llama-3.1-8B-Instruct
      api_base: http://your-on-prem-host:8000/v1

guardrails:
  - guardrail_name: "sensitive-data-routing"
    litellm_params:
      guardrail: litellm_content_filter
      mode: "pre_call"
      default_on: true

      # Reroute to the on-premise model group instead of blocking
      on_sensitive_data: "route"
      sensitive_data_route_to_model: "on-prem-model"
      sticky_session_routing: true

      # Built-in patterns and keywords (from litellm_content_filter)
      patterns:
        - type: prebuilt
          name: us_ssn
          action: BLOCK
        - type: prebuilt
          name: credit_card
          action: BLOCK
      blocked_words:
        - keyword: confidential
          action: BLOCK
```

### Step 2: Start the proxy

```bash
litellm --config config.yaml --detailed_debug
```

### Step 3: Send a clean request (served by the cloud model)

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "cloud-model",
    "messages": [{"role": "user", "content": "What is the capital of France?"}],
    "metadata": {"session_id": "abc-123"}
  }'
```

The response `model` field reflects the cloud model.

### Step 4: Send a request with sensitive data (rerouted on-premise)

```bash showLineNumbers
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "cloud-model",
    "messages": [{"role": "user", "content": "My SSN is 123-45-6789, summarize my record"}],
    "metadata": {"session_id": "abc-123"}
  }'
```

The request is served by `on-prem-model`. Because `sticky_session_routing` is enabled and the same `session_id` is used, every later request on `abc-123` is also served on-premise, even if it contains no sensitive data.

## Configuration

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `on_sensitive_data` | string | none | Set to `"route"` on a guardrail's `litellm_params` to reroute matching requests instead of blocking |
| `sensitive_data_route_to_model` | string | required when `on_sensitive_data: "route"` | Model group (from `model_list`) to route sensitive requests to |
| `sticky_session_routing` | bool | `false` | Pin the session to `sensitive_data_route_to_model` after sensitive data is first detected |

To change how long a session stays pinned on-premise after detection, set the `LITELLM_SENSITIVE_ROUTING_TTL` environment variable (in seconds, defaults to `3600`).

## Session stickiness

Stickiness pins a session to the on-premise model after the first detection. The session is identified by `litellm_session_id`, `metadata.session_id`, or `litellm_metadata.session_id` on the request, so the client must send a stable id across turns for stickiness to apply.

When a Redis cache is configured on the proxy, the pin is shared across all proxy workers and instances, so stickiness holds for the whole deployment and not just a single worker.

If no session id is sent, each turn is still evaluated independently, so any turn that itself contains sensitive data is routed on-premise; turns without a session id are not pinned across the conversation.
