---
title: "LiteLLM Tool Search"
sidebar_label: "LiteLLM Tool Search"
description: "Add litellm_tool_search to tools and LiteLLM loads tools on demand for any model. 95% fewer input tokens on 250 tools, no proxy config."
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# LiteLLM Tool Search

<SinceVersion v="1.117.0" />

Add `{"type": "litellm_tool_search"}` to `tools` and LiteLLM keeps the rest of your tools out of the prompt until the model searches for them. It works with any model, covers your own functions and the MCP tools on your LiteLLM gateway, and needs no proxy config.

![litellm_tool_search against loading every tool, 250 tools and 50 tasks](/img/tool_search/1_tool_search_vs_all_tools.png)

With 250 tools and Claude Sonnet 4.6, tool search called the right tool on 49 of 50 tasks, the same as sending every tool, with 95% fewer input tokens and 93% lower cost. The search round adds about half a second at the median. See [Benchmarks](#benchmarks) for the method.

:::info

Tool search ships with [PR #60829](https://github.com/BerriAI/litellm/pull/60829) and is not in a stable release yet.

:::

## Turn it on

Put the tool search entry anywhere in `tools`, next to the tools you already send.

<Tabs>
<TabItem value="openai" label="OpenAI SDK (proxy)">

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000", api_key="sk-your-key")

response = client.chat.completions.create(
    model="claude-sonnet-4-6",
    messages=[{"role": "user", "content": "File a bug in facebook/react about useState on Safari"}],
    tools=[{"type": "litellm_tool_search"}, *my_tools],
)
print(response.choices[0].message.tool_calls)
```

</TabItem>
<TabItem value="sdk" label="LiteLLM SDK">

```python
import litellm

response = litellm.completion(
    model="bedrock/us.anthropic.claude-sonnet-4-6",
    messages=[{"role": "user", "content": "File a bug in facebook/react about useState on Safari"}],
    tools=[{"type": "litellm_tool_search"}, *my_tools],
)
```

</TabItem>
<TabItem value="curl" label="curl">

```bash
curl http://localhost:4000/v1/chat/completions \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4-6",
    "messages": [{"role": "user", "content": "File a bug in facebook/react about useState on Safari"}],
    "tools": [
      {"type": "litellm_tool_search"},
      {"type": "function", "function": {"name": "github__create_issue", "description": "Create a new issue in a GitHub repository", "parameters": {"type": "object", "properties": {"repo": {"type": "string"}, "title": {"type": "string"}}}}}
    ]
  }'
```

</TabItem>
</Tabs>

The response is an ordinary chat completion. Its `tool_calls` name your own tools, so the rest of your agent loop stays the same.

## How it works

LiteLLM sends the model a single function, `litellm_tool_search`, instead of your tool list. When the model calls it with a few words, LiteLLM scores each of your tools by how many of those words appear in its name and description and loads the top matches with their full schemas. The model then calls the tool it needs. These search rounds happen inside LiteLLM and never reach your code, and the usage and cost on the response cover every round.

Tools your conversation already called are loaded from the start of the next request, and so is a tool that `tool_choice` names.

## Use it with MCP tools from the gateway

Add the gateway's MCP tools to the same list and the model searches across them and your own functions together.

```python
tools = [
    {"type": "litellm_tool_search"},
    {"type": "mcp", "server_label": "litellm", "server_url": "litellm_proxy", "require_approval": "never"},
    get_weather,  # one of your own functions
]
```

LiteLLM runs the MCP tools the model picks and returns calls to your own functions for your code to run. On a Jira task this request sent 3,716 input tokens, where the same request without tool search sent 106,166.

## Options

| Setting | Where | What it does |
|---|---|---|
| `top_k` | `{"type": "litellm_tool_search", "top_k": 3}` | How many tools each search loads. Defaults to 5 |
| `defer_loading: false` | on one of your function tools | Keeps that tool loaded from the start instead of waiting for a search |

Tools that are not functions, such as a provider's built-in web search, always stay loaded.

## Supported endpoints

Tool search works on `/v1/chat/completions` and `litellm.completion` for every provider. We have run it on Claude Sonnet 4.6, OpenAI GPT-OSS 120B, and Amazon Nova Pro. It also works on `/v1/responses` for models LiteLLM serves through chat completions, such as Claude. With `stream: true`, the answer arrives in one piece after the search rounds.

## Benchmarks

Claude Sonnet 4.6 on Amazon Bedrock through a LiteLLM proxy, 250 tools across 25 services, 50 tasks, one request at a time, no prompt caching, measured December 23, 2026.

| Setup | Right tool | Input tokens per task | Cost per task | Time to tool call, p50 |
|---|---|---|---|---|
| All 250 tools in the prompt | 49 of 50 | 50,765 | $0.1694 | 3.79 s |
| `litellm_tool_search` | 49 of 50 | 2,754 | $0.0122 | 4.31 s |

If your agent connects over MCP, [`/mcp/proxy`](/docs/mcp_tool_search) gives it the same kind of search. Its search results now include each tool's schema, which cut model calls per task from 2.7 to 2.0 on the same benchmark.

![/mcp/proxy before and after schemas in search results](/img/tool_search/2_mcp_proxy_schemas.png)

## Related

- [MCP Tool Search](/docs/mcp_tool_search) for agents that connect over MCP
- [Anthropic Tool Search](/docs/providers/anthropic_tool_search) for Claude's native `defer_loading` search
- [Function calling](/docs/completion/function_call)
