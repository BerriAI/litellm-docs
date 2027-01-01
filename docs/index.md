---
keywords: [litellm overview, litellm documentation, getting started with litellm]
id: index
title: Getting Started
sidebar_label: Quickstart
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import NavigationCards from '@site/src/components/NavigationCards';
import LiteLLMFlow from '@site/src/components/LiteLLMFlow';
import QuickStartBox from '@site/src/components/QuickStartBox';
import ThemedVideo from '@site/src/components/ThemedVideo';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

<LiteLLMFlow copyCommand={false} agentPrompt={false} />

<QuickStartBox source="docs-index" />

**LiteLLM** is an open-source library for calling 100+ LLMs through one interface. You use the OpenAI format for every provider, including OpenAI, Anthropic, Vertex AI and Bedrock.

- **One interface:** call any provider with the same `completion()` function.
- **One output format:** every provider and model returns the same response shape.
- **Retries and fallbacks:** the [Router](./routing.md) spreads calls across deployments and retries on failure.
- **Self-hosted gateway:** the [LLM Gateway (Proxy)](/docs/simple_proxy) adds virtual keys, cost tracking and an admin UI.

[![PyPI](https://img.shields.io/pypi/v/litellm.svg)](https://pypi.org/project/litellm/)
[![GitHub Stars](https://img.shields.io/github/stars/BerriAI/litellm?style=social)](https://github.com/BerriAI/litellm)

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM on GitHub',
      path: 'BerriAI/litellm',
      description: 'Browse the Python SDK and AI Gateway source code, releases, and issue tracker.',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'Gateway Docker Compose',
      path: 'docker-compose.quickstart.yml',
      description: 'Inspect the self-hosted quickstart compose stack with Postgres and the Admin UI.',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/docker/docker-compose.quickstart.yml',
    },
  ]}
/>

---

## Installation

```shell
uv add litellm
```

### Lighter SDK install: `litellm-core`

If you only use the Python SDK, you can install `litellm-core` instead. It has fewer required dependencies and leaves out the dashboard and the gateway CLI. Your imports stay the same: you still `import litellm`.

Install `litellm-core` in a fresh environment, in place of `litellm`. You can't install both, because they share the same Python files. Add the AWS and Hugging Face tokenizer packages only if your app needs them. Existing `litellm` installs keep their current dependencies.

For package options and optional dependencies, see [LiteLLM Core](https://docs.litellm.ai/docs/litellm_core).

### Deploy the AI Gateway (Proxy)

To run the full Gateway with the Admin UI, follow the [Quickstart](./proxy/docker_quick_start.md). It runs as a container, so you don't need to set up Python. To run it from the CLI, see the [CLI Quickstart](./proxy/quick_start.md).

### Set up the Gateway with Claude Code

Claude Code can set up the Gateway for you. Install the LiteLLM setup skill, then type `/litellm-setup` in Claude Code:

```shell
npx skills add BerriAI/litellm -g
```

The skill asks which providers and models you want. It then installs the Gateway with uv or Docker, writes the config and keys, starts the Gateway and sends a test chat completion.

---

## Quick Start

Pick a provider and make your first LLM call:

<Tabs>
<TabItem value="openai" label="OpenAI">

```python
from litellm import completion
import os

os.environ["OPENAI_API_KEY"] = "your-api-key"

response = completion(
  model="openai/{{openai_large}}",
  messages=[{"role": "user", "content": "Hello, how are you?"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="anthropic" label="Anthropic">

```python
from litellm import completion
import os

os.environ["ANTHROPIC_API_KEY"] = "your-api-key"

response = completion(
  model="anthropic/{{anthropic}}",
  messages=[{"role": "user", "content": "Hello, how are you?"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="vertex" label="Vertex AI">

```python
from litellm import completion
import os

# auth: run 'gcloud auth application-default login'
os.environ["VERTEXAI_PROJECT"] = "your-project-id"
os.environ["VERTEXAI_LOCATION"] = "us-central1"

response = completion(
  model="vertex_ai/{{gemini_pro}}",
  messages=[{"role": "user", "content": "Hello, how are you?"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="bedrock" label="Bedrock">

```python
from litellm import completion
import os

os.environ["AWS_ACCESS_KEY_ID"] = "your-key"
os.environ["AWS_SECRET_ACCESS_KEY"] = "your-secret"
os.environ["AWS_REGION_NAME"] = "us-east-1"

response = completion(
  model="bedrock/us.anthropic.{{anthropic}}",
  messages=[{"role": "user", "content": "Hello, how are you?"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="ollama" label="Ollama">

```python
from litellm import completion

response = completion(
  model="ollama/llama3",
  messages=[{"role": "user", "content": "Hello, how are you?"}],
  api_base="http://localhost:11434"
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="azure" label="Azure OpenAI">

```python
from litellm import completion
import os

os.environ["AZURE_API_KEY"] = "your-key"
os.environ["AZURE_API_BASE"] = "https://your-resource.openai.azure.com"
os.environ["AZURE_API_VERSION"] = "2024-02-01"

response = completion(
  model="azure/your-deployment-name",
  messages=[{"role": "user", "content": "Hello, how are you?"}]
)
print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

Every provider returns responses in the OpenAI Chat Completions format.

### Response Format

A standard (non-streaming) call returns a `ModelResponse` object:

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1677858242,
  "model": "{{openai_large}}",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello! I'm doing well, thanks for asking."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 13,
    "completion_tokens": 12,
    "total_tokens": 25
  }
}
```

A streaming call (`stream=True`) returns `ModelResponseStream` chunks:

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion.chunk",
  "created": 1677858242,
  "model": "{{openai_large}}",
  "choices": [
    {
      "index": 0,
      "delta": {
        "role": "assistant",
        "content": "Hello"
      },
      "finish_reason": null
    }
  ]
}
```

[Full output format reference →](/docs/completion/output)

:::tip[Open in Colab]
<a target="_blank" href="https://colab.research.google.com/github/BerriAI/litellm/blob/89a6b5fbb26b632ef0faf633b0d3cf317d73deaa/cookbook/liteLLM_Getting_Started.ipynb">
<img src="https://colab.research.google.com/assets/colab-badge.svg" alt="Open In Colab"/>
</a>
:::

---

## New to LiteLLM?

**Want step-by-step help?** [Tutorials](/docs/tutorials) walk you through AI coding tools, agent SDKs, proxy setup and more.

**Looking for one feature?** [Guides](/docs/guides) cover streaming, function calling, prompt caching and other topics.

---

## Choose Your Path

<NavigationCards
columns={2}
items={[
{
title: "Python SDK",
description: "Call LiteLLM from your Python code. Use it in place of the OpenAI client.",
listDescription: [
"completion(), embedding(), image_generation() and more",
"Router with retry, fallback, and load balancing",
"OpenAI-compatible exceptions across all providers",
"Observability callbacks (Langfuse, MLflow, Helicone…)",
],
to: "#litellm-python-sdk",
},
{
title: "Proxy Server (LLM Gateway)",
description: "A self-hosted gateway for platform teams that manage LLM access for a whole organization.",
listDescription: [
"Virtual keys with per-key/team/user budgets",
"Centralized logging, guardrails, and caching",
"Admin UI for monitoring and management",
"Drop-in replacement for any OpenAI-compatible client",
],
to: "#litellm-proxy-server-llm-gateway",
},
]}
/>

---

## LiteLLM Python SDK

### Streaming

Add `stream=True` to get the response in chunks as the model writes it:

```python
from litellm import completion
import os

os.environ["OPENAI_API_KEY"] = "your-api-key"

for chunk in completion(
  model="openai/{{openai_large}}",
  messages=[{"role": "user", "content": "Write a short poem"}],
  stream=True,
):
    print(chunk.choices[0].delta.content or "", end="")
```

### Exception Handling

LiteLLM turns every provider's errors into OpenAI exception types. Your existing error handling keeps working:

```python
import litellm

try:
    litellm.completion(
      model="anthropic/{{anthropic}}",
      messages=[{"role": "user", "content": "Hey!"}]
    )
except litellm.AuthenticationError as e:
    print(f"Bad API key: {e}")
except litellm.RateLimitError as e:
    print(f"Rate limited: {e}")
except litellm.APIError as e:
    print(f"API error: {e}")
```

### Logging & Observability

Send inputs and outputs to Langfuse, MLflow, Helicone, Lunary and more with one line:

```python
import litellm

litellm.success_callback = ["langfuse", "mlflow", "helicone"]

response = litellm.completion(
  model="{{openai_large}}",
  messages=[{"role": "user", "content": "Hi!"}]
)
```

[See all observability integrations →](/docs/observability/opentelemetry_v2)

### Track Costs & Usage

Use a callback to get the cost of each response:

```python
import litellm

def track_cost(kwargs, completion_response, start_time, end_time):
    print("Cost:", kwargs.get("response_cost", 0))

litellm.success_callback = [track_cost]

litellm.completion(
  model="{{openai_large}}",
  messages=[{"role": "user", "content": "Hello!"}],
  stream=True
)
```

[Custom callback docs →](/docs/observability/custom_callback)

---

## LiteLLM Proxy Server (LLM Gateway)

The proxy is a self-hosted gateway that speaks the OpenAI API. Any client that works with OpenAI also works with the proxy, with no code changes.

<ThemedVideo
  src={require('../img/gateway_dashboard_loop.mp4')}
  dark={require('../img/gateway_dashboard_loop_dark.mp4')}
  poster={require('../img/gateway_dashboard_loop_poster.png')}
  darkPoster={require('../img/gateway_dashboard_loop_poster_dark.png')}
  title="LiteLLM Admin UI: virtual keys with budgets, daily spend by model, and request logs with cost"
/>

#### Step 1: Start the proxy

<Tabs>
<TabItem value="cli" label="LiteLLM CLI">

```shell
litellm --model huggingface/bigcode/starcoder
# Proxy running on http://0.0.0.0:4000
```

</TabItem>
<TabItem value="docker" label="Docker">

```yaml title="litellm_config.yaml"
model_list:
  - model_name: {{openai_small}}
    litellm_params:
      model: azure/your-deployment
      api_base: os.environ/AZURE_API_BASE
      api_key: os.environ/AZURE_API_KEY
      api_version: "2023-07-01-preview"
```

```shell
docker run \
  -v $(pwd)/litellm_config.yaml:/app/config.yaml \
  -e AZURE_API_KEY=your-key \
  -e AZURE_API_BASE=https://your-resource.openai.azure.com/ \
  -p 4000:4000 \
  docker.litellm.ai/berriai/litellm:latest \
  --config /app/config.yaml --detailed_debug
```

</TabItem>
</Tabs>

#### Step 2: Call it with the OpenAI client

```python
import openai

client = openai.OpenAI(api_key="anything", base_url="http://0.0.0.0:4000")

response = client.chat.completions.create(
  model="{{openai_small}}",
  messages=[{"role": "user", "content": "Write a short poem"}]
)
print(response.choices[0].message.content)
```

[Full proxy quickstart →](/docs/proxy/docker_quick_start)

:::tip[Debugging tool]
Call **`/utils/transform_request`** to see exactly what LiteLLM sends to a provider. Use it to debug prompt formatting, headers and provider-specific parameters.
:::

[API reference →](https://docs.litellm.ai/api-reference/)

---

## Agent & MCP Gateway

LiteLLM is one gateway for **LLMs, agents and MCP**, so you don't need a separate agent or MCP gateway. A single endpoint serves 100+ models, A2A agents and MCP tools.

<NavigationCards
columns={3}
items={[
{
title: "A2A Agents",
description: "Add A2A agents and call them through the LiteLLM gateway.",
to: "/docs/a2a",
},
{
title: "MCP Gateway",
description: "One MCP endpoint, with access control for each key.",
to: "/docs/mcp",
},
{
title: "Enterprise Quickstart",
description: "Set up the LLM, MCP and agent gateway as a trial customer.",
to: "/docs/learn/enterprise_quickstart",
},
]}
/>

---

## What to Explore Next

<NavigationCards
columns={3}
items={[
{
title: "Routing & Load Balancing",
description: "Load balance across deployments and set automatic fallbacks.",
to: "/docs/proxy/load_balancing",
},
{
title: "Virtual Keys",
description: "Manage access, budgets, and rate limits per team or user.",
to: "/docs/proxy/virtual_keys",
},
{
title: "Spend Tracking",
description: "Track costs per key, team, and user across all providers.",
to: "/docs/proxy/cost_tracking",
},
{
title: "Guardrails",
description: "Add content filtering, PII masking, and safety checks.",
to: "/docs/proxy/guardrails/quick_start",
},
{
title: "Observability",
description: "Integrate with Langfuse, MLflow, Helicone, and more.",
to: "/docs/observability/opentelemetry_v2",
},
{
title: "Enterprise",
description: "SSO/SAML, audit logs, and advanced security for production.",
to: "/docs/enterprise",
},
]}
/>
