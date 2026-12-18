---
title: "Fix OpenAI 500 InternalServerError & 503 ServiceUnavailableError"
description: "Recover from OpenAI HTTP 500 server_error and 503 server_is_overloaded failures in LiteLLM using retries, deployment cooldowns, and cross-provider failover."
sidebar_label: "500 & 503 Server Errors"
slug: /errors/openai/server-error
keywords:
  [
    openai 500 server_error,
    openai 503 service unavailable,
    openai server_is_overloaded,
    litellm InternalServerError,
  ]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

{/* keep-version-note */}

# OpenAI `500` and `503` Server Errors

OpenAI returns HTTP `500` (`server_error`) or HTTP `503` (`service_unavailable_error` / `server_is_overloaded`) when OpenAI's inference servers encounter a transient internal fault or capacity spike. These failures are outside your request payload and should be retried with backoff or failed over to another provider.

## Error payload

```json
{
  "error": {
    "message": "litellm.InternalServerError: InternalServerError: OpenAIException - The server had an error while processing your request. Sorry about that!",
    "type": "server_error",
    "param": null,
    "code": "500"
  }
}
```

## How LiteLLM maps it

LiteLLM maps OpenAI `500` errors to `litellm.InternalServerError` (inheriting from `openai.InternalServerError`) and `503` errors to `litellm.ServiceUnavailableError`. Note that a network or DNS failure before reaching OpenAI also surfaces as HTTP `500` with `Connection error.` in `error.message`; see [Error Reference: HTTP status codes](/docs/proxy/error_reference#http-status-codes).

When a streaming request fails mid-stream after HTTP `200` has already been sent, LiteLLM emits an SSE `data: {"error": ...}` frame instead of changing the HTTP status code. See [Streaming errors](/docs/proxy/error_reference#streaming-errors).

## Fix: configure retries, cooldowns, and provider failover

Combine `num_retries`, `allowed_fails`, `cooldown_time`, and a cross-provider `fallbacks` entry so transient OpenAI outages recover automatically without bubbling `500`/`503` errors to end users.

<Tabs>
<TabItem value="proxy" label="AI Gateway (config.yaml)">

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: chat-primary
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: chat-backup
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
  fallbacks:
    - chat-primary:
        - chat-backup
```

</TabItem>
<TabItem value="sdk" label="Python SDK (Router)">

```python showLineNumbers
import os
import litellm
from litellm import Router

router = Router(
    model_list=[
        {
            "model_name": "chat-primary",
            "litellm_params": {
                "model": "openai/{{openai_large}}",
                "api_key": os.environ["OPENAI_API_KEY"],
            },
        },
        {
            "model_name": "chat-backup",
            "litellm_params": {
                "model": "anthropic/{{anthropic}}",
                "api_key": os.environ["ANTHROPIC_API_KEY"],
            },
        },
    ],
    num_retries=2,
    allowed_fails=3,
    cooldown_time=30,
    fallbacks=[{"chat-primary": ["chat-backup"]}],
)

try:
    response = router.completion(
        model="chat-primary",
        messages=[{"role": "user", "content": "Summarize this incident."}],
    )
except (litellm.InternalServerError, litellm.ServiceUnavailableError) as e:
    print(f"Primary and backup providers failed: {e.status_code} {e.message}")
```

</TabItem>
</Tabs>

## Related guides

- [Error Reference: Retries and fallbacks](/docs/proxy/error_reference#retries-and-fallbacks)
- [Error Reference: Streaming errors](/docs/proxy/error_reference#streaming-errors)
- [Fallbacks (Provider Failover)](/docs/proxy/reliability)
