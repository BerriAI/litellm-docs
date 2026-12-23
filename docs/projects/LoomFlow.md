---
description: LoomFlow is a Python framework for AI agents and workflows that can call models through LiteLLM.
---

# LoomFlow

:::tip

This is community maintained. Please make an issue at https://github.com/Anurich/LoomFlow/issues if you run into a bug.

:::

[LoomFlow](https://github.com/Anurich/LoomFlow) is an open-source Python framework for building AI agents and workflows. It keeps each user's memory and spending limits separate. It also includes Studio, a viewer that runs on your own computer and shows each model call and tool call of a run.

LoomFlow has its own adapters for OpenAI and Anthropic. Its `litellm` extra lets an agent call any other model through LiteLLM.

## Getting started

```shell
pip install "loomflow[litellm]"
export MISTRAL_API_KEY="your-key-here"
```

Put `litellm/` in front of the LiteLLM model name.

```python
from loomflow import Agent

def check_order(order_id: str) -> str:
    """Look up where a customer's order is."""
    return "1 copy of Emma, still being packed"

agent = Agent(
    "You help customers of a small bookshop.",
    model="litellm/mistral/mistral-large-latest",
    tools=[check_order],
)
print(agent.run_sync("Where is my order 1043?").output)
```

## Links

- [GitHub](https://github.com/Anurich/LoomFlow)
- [Docs](https://loomflow.app/docs)
- [Discord](https://discord.gg/62bZrjpnFY)

{/* keep-version-note */}
