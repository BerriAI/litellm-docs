import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Sensitive Data Routing

Route requests containing sensitive data (PII, credentials, confidential patterns) to an on-premise model instead of blocking them, and keep the rest of the session pinned to that model.

## How It Works

Sensitive data routing runs in LiteLLM's pre-call guardrail and routing hooks:

1. A custom guardrail subclassing `CustomGuardrail` configured with `on_sensitive_data: "route"` and `sensitive_data_route_to_model` inspects the incoming request in `async_pre_call_hook` and calls `self.handle_sensitive_data_detection(request_data=data)` when sensitive content is found.
2. When `on_sensitive_data: "route"` is set and the request includes a session ID, LiteLLM catches the resulting `SensitiveDataRouteException` and reroutes the request to `sensitive_data_route_to_model`. If no session ID is present on the request, LiteLLM falls back to blocking the request.
3. If `sticky_session_routing: true` is set, LiteLLM pins that session ID to `sensitive_data_route_to_model` in the sensitive route pin store (in-memory and Redis) for `LITELLM_SENSITIVE_ROUTING_TTL` seconds (default `3600`), so later turns in the same session stay on the on-premise model.

## Quick Start

### 1. Define a custom guardrail

Create a Python module (for example `sensitive_router_guardrail.py`) that subclasses `CustomGuardrail` and calls `self.handle_sensitive_data_detection(request_data=data)` when sensitive data is matched:

```python title="sensitive_router_guardrail.py"
import re
from typing import Any, Literal, Optional, Union

from litellm.caching.caching import DualCache
from litellm.integrations.custom_guardrail import CustomGuardrail
from litellm.proxy._types import UserAPIKeyAuth

SSN_RE = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")


class SensitiveRouterGuardrail(CustomGuardrail):
    async def async_pre_call_hook(
        self,
        user_api_key_dict: UserAPIKeyAuth,
        cache: DualCache,
        data: dict,
        call_type: Literal[
            "completion",
            "text_completion",
            "embeddings",
            "image_generation",
            "moderation",
            "audio_transcription",
            "pass_through_endpoint",
            "rerank",
            "mcp_call",
            "anthropic_messages",
        ],
    ) -> Optional[Union[Exception, str, dict]]:
        messages = data.get("messages") or []
        for msg in messages:
            content = msg.get("content", "")
            texts = (
                [content]
                if isinstance(content, str)
                else [
                    block.get("text", "")
                    for block in content
                    if isinstance(block, dict) and isinstance(block.get("text"), str)
                ]
                if isinstance(content, list)
                else []
            )
            if any(SSN_RE.search(t) for t in texts):
                self.handle_sensitive_data_detection(
                    request_data=data,
                    detection_info={"entity": "us_ssn"},
                )
        return data
```

### 2. Configure `config.yaml`

Reference the custom guardrail in `config.yaml` and set `on_sensitive_data: "route"`, `sensitive_data_route_to_model`, and `sticky_session_routing: true`:

```yaml title="config.yaml"
model_list:
  - model_name: cloud-model
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY

  - model_name: on-prem-model
    litellm_params:
      model: ollama/llama3.1:70b
      api_base: http://localhost:11434

guardrails:
  - guardrail_name: "sensitive-data-routing"
    litellm_params:
      guardrail: sensitive_router_guardrail.SensitiveRouterGuardrail
      mode: "pre_call"
      default_on: true
      on_sensitive_data: "route"
      sensitive_data_route_to_model: "on-prem-model"
      sticky_session_routing: true
```

### 3. Start the proxy

```bash
litellm --config config.yaml
```

To change how long a session stays pinned on-premise after detection, set the `LITELLM_SENSITIVE_ROUTING_TTL` environment variable (in seconds, defaults to `3600`).

### 4. Test with a session

Pass a consistent `litellm_session_id` (or `X-Litellm-Session-Id` header) across turns:

```python
import os
import openai

client = openai.OpenAI(
    api_key=os.environ.get("LITELLM_API_KEY") or os.environ.get("LITELLM_MASTER_KEY", ""),
    base_url="http://localhost:4000",
)

# Turn 1: No sensitive data -> routes to cloud-model
r1 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "Hello!"}],
    extra_body={"litellm_session_id": "session-123"},
)

# Turn 2: Contains an SSN -> reroutes to on-prem-model and pins session-123
r2 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "My SSN is 123-45-6789"}],
    extra_body={"litellm_session_id": "session-123"},
)

# Turn 3: Follow-up in same session -> stays pinned to on-prem-model
r3 = client.chat.completions.create(
    model="cloud-model",
    messages=[{"role": "user", "content": "Can you summarize what I shared?"}],
    extra_body={"litellm_session_id": "session-123"},
)
```

## Configuration Reference

### Guardrail `litellm_params`

| Parameter | Type | Default | Description |
| --- | --- | --- | --- |
| `on_sensitive_data` | `"block" \| "route"` | `"block"` | Set to `"route"` on a custom guardrail's `litellm_params` to reroute matching requests instead of blocking |
| `sensitive_data_route_to_model` | string | required when `on_sensitive_data: "route"` | Model group (from `model_list`) to route sensitive requests to |
| `sticky_session_routing` | bool | `false` | Pin the session to `sensitive_data_route_to_model` after sensitive data is first detected |

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `LITELLM_SENSITIVE_ROUTING_TTL` | `3600` | Session pin duration in seconds for sticky sensitive-data routing |

## Multi-Instance Deployments

When Redis is configured on the proxy, sticky session pins are stored in Redis and scoped per authenticated tenant (API key hash or JWT identity), so sessions remain pinned across proxy replicas without cross-tenant collisions.
