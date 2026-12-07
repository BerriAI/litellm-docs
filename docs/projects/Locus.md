# Locus

{/* keep-version-note */}

[Locus](https://github.com/oracle/locus) is Oracle's open-source Python SDK for AI agents and multi-agent workflows. Every consequential tool call passes a policy gate that can allow it, hold it for a person, or deny it, with a hash-chained audit record.

Locus reaches LiteLLM Proxy through the `litellm:` model prefix, which points at `http://localhost:4000/v1` and reads the virtual key from `LITELLM_API_KEY` (set `LITELLM_GATEWAY_URL` for a remote proxy):

```python
from locus.agent import Agent

agent = Agent(model="litellm:{{openai_large}}")  # a model_name from the proxy's config.yaml
print(agent.run_sync("Summarise ticket T-4821.").message)
```

Budgets, fallbacks, guardrails and spend tracking then apply to every agent's model calls.

- [GitHub](https://github.com/oracle/locus)
- [Docs](https://locusagents.ai/)
- [LiteLLM Proxy guide](https://locusagents.ai/how-to/litellm-gateway/)
