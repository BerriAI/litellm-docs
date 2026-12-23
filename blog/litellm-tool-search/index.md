---
slug: litellm-tool-search
title: "LiteLLM Tool Search: one tool type that keeps 250 tools out of your prompt"
date: 2026-12-23T09:00:00-08:00
authors:
  - ishaan
description: "Add litellm_tool_search to any chat completion and the AI Gateway loads tools on demand. 95% fewer input tokens on 250 tools, same accuracy."
tags: [mcp, tools, ai-gateway, benchmarks]
hide_table_of_contents: true
custom_hero: true
image: /img/tool_search/1_tool_search_vs_all_tools.png
---

import {
  LaunchHero,
  LaunchBody,
  BenchmarkTabs,
  ChartCard,
  EvalTables,
  Fn,
  Footnotes,
} from './components/Launch';
import bench from './data/benchmarks.json';
import evals from './data/evals.json';

<LaunchHero
  left="Tool"
  right="Search"
  title="LiteLLM Tool Search: load tools on demand from the AI Gateway"
  subtitle="One tool type, any model, your functions and your MCP servers"
  kicker="Engineering / December 2026"
  date="December 23, 2026"
/>

{/* truncate */}

<LaunchBody>

Not in a stable release yet. It ships with [PR #60829](https://github.com/BerriAI/litellm/pull/60829) and [PR #60830](https://github.com/BerriAI/litellm/pull/60830), and the first LiteLLM release that includes them will be named here once they merge.

An agent with 250 tools sends all 250 definitions on every request, which on our catalog is about 50,000 input tokens before the model reads a word of the task. LiteLLM Tool Search fixes that with one line. Add `{"type": "litellm_tool_search"}` to `tools` and the AI Gateway keeps the rest of your tools out of the prompt until the model asks for them.

On 50 tasks over 250 tools with Claude Sonnet 4.6, it called the right tool 49 times out of 50, the same as sending every tool, while sending **95% fewer input tokens and costing 93% less per task**.<Fn n={1} /> It needs no proxy config, works with any model LiteLLM supports, and searches your own functions and your LiteLLM MCP servers in the same request.

<BenchmarkTabs
  data={bench}
  label="Headline results"
  tabs={[
    {
      tab: 'Input tokens',
      chart: 'tokens',
      kind: 'bar',
      title: 'Input tokens per task',
      yLabel: 'Tokens',
      yKind: 'num',
      lowerIsBetter: true,
      caption: 'Average over 50 tasks, every model round in the request added up. Tool search sent 2,754 tokens where loading all 250 tools sent 50,765.',
    },
    {
      tab: 'Cost',
      chart: 'cost',
      kind: 'bar',
      title: 'Cost per 1,000 tasks',
      yLabel: 'USD',
      yKind: 'usd',
      lowerIsBetter: true,
      caption: 'Billed cost from LiteLLM, no prompt caching. $12.21 per 1,000 tasks with tool search against $169.44 with every tool loaded.',
    },
    {
      tab: 'Accuracy',
      chart: 'accuracy',
      kind: 'bar',
      title: 'Right tool called',
      yLabel: 'Percent of tasks',
      yKind: 'pct',
      caption: 'Both setups called the expected tool on 49 of 50 tasks. This measures picking the right tool, not the quality of its arguments.',
    },
    {
      tab: 'Latency',
      chart: 'latency',
      kind: 'bar',
      title: 'Time to tool call, p50',
      yLabel: 'Milliseconds',
      yKind: 'ms',
      lowerIsBetter: true,
      caption: 'Median over 50 tasks, one request at a time. The search round adds about half a second, since the model makes two calls instead of one.',
    },
  ]}
/>

## The problem with a big tool list

Every tool definition is prompt text. A name, a description, and a JSON schema for the arguments come to about 200 tokens each, and they ride along on every turn of every conversation. Teams that put their agents behind an AI Gateway tend to give them more tools over time, a GitHub server, a Jira server, Slack, internal APIs, and the bill grows with the tool count even when a task only needs one of them.

Claude's native tool search helps if you only use Claude and wire up `defer_loading` yourself. Our `/mcp/proxy` endpoint helps if your agent speaks MCP. Neither helps a developer calling chat completions from code with a list of functions, which is most of the traffic we see.

## How tool search works in the AI Gateway

You add one entry to `tools`. LiteLLM takes every function tool out of the request and gives the model a single function, `litellm_tool_search`, that takes a few words. When the model calls it, LiteLLM scores each of your tools by how many of those words appear in its name and description, loads the top five with their full schemas, and asks the model again. The model now sees real tool definitions and calls the one it needs.

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000", api_key="sk-your-key")

response = client.chat.completions.create(
    model="claude-sonnet-4-6",
    messages=[{"role": "user", "content": "File a bug in facebook/react about useState on Safari"}],
    tools=[{"type": "litellm_tool_search"}, *my_250_tools],
)
print(response.choices[0].message.tool_calls)  # github__create_issue with its arguments
```

The search rounds stay inside the gateway. Your code gets back an ordinary chat completion whose tool calls name your own tools, so nothing else in your agent loop changes. Usage and cost on the response cover every round, and the request is logged once.

Keyword matching sounds too simple, so we tested it against embeddings and BM25 before choosing it. When the model writes the search query, it uses the words that appear in tool names, and plain keyword matching found the right tool in the top five 98% of the time in half a millisecond. Embeddings reached 100% but took 240 ms per search and need an embedding model configured on the proxy, which would break the "no admin config" promise.<Fn n={2} />

## Your functions and your MCP servers together

Tool search also covers MCP tools from the gateway. Put `{"type": "mcp", "server_url": "litellm_proxy"}` in the same `tools` list and the model searches across every MCP tool your key can reach plus your own functions. LiteLLM runs the MCP tools it picks and hands your own function calls back to you. On the same Jira task, that request sent 3,716 input tokens where the same request without tool search sent 106,166, since the MCP loop makes two model calls with every tool attached.

While building this we found a gateway bug in that mixed setup. When the model picked one of your functions, the gateway tried to run it as an MCP tool and failed. The same PR fixes it, so a mixed request now returns your function call to you.

## Faster MCP agents on /mcp/proxy

Agents that connect over MCP to `/mcp/proxy` already search instead of listing every tool. They used to search, then fetch the schema of the tool they picked, then call it, which is three model turns. Search results now carry each tool's input schema, so the agent searches and calls.<Fn n={3} />

<ChartCard
  data={bench}
  chart="proxy-latency"
  kind="bar"
  title="/mcp/proxy, search to finished tool call, p50"
  yLabel="Milliseconds"
  yKind="ms"
  lowerIsBetter
  caption="Median over 50 tasks, timed until call_tool returns from the MCP server. Model calls per task went from 2.7 to 2.0."
/>

## Availability

`litellm_tool_search` works on `/v1/chat/completions` through the proxy and on `litellm.completion` in the SDK, for any provider. We ran it on Claude Sonnet 4.6, OpenAI's GPT-OSS 120B, and Amazon Nova Pro. It also works on `/v1/responses` where LiteLLM serves Responses through chat completions, which includes Claude. Streaming works, but the answer arrives in one piece after the search rounds instead of token by token. The [Tool Search docs](/docs/completion/tool_search) cover the options, including `top_k` and keeping a tool always loaded.

## Key Takeaways

Loading every tool costs about 200 input tokens per tool on every request, which came to 50,765 tokens per task on our 250-tool catalog. One `{"type": "litellm_tool_search"}` entry cut that to 2,754 with the same 49 of 50 accuracy and no proxy config. It covers your own functions and your LiteLLM MCP servers in one request and works across providers. The cost is one extra model round, about half a second at the median.

## Evaluations

<EvalTables data={evals} />

<Footnotes
  items={[
    'LiteLLM run on December 23, 2026. Claude Sonnet 4.6 on Amazon Bedrock through a LiteLLM proxy with one worker, a 250-tool catalog across 25 services, and 50 tasks written as plain requests and paraphrases. One request at a time, no prompt caching. Cost is LiteLLM\'s billed cost.',
    'Ranking only, no model in the loop, LiteLLM run on December 23, 2026. Top-5 recall over the same 50 tasks using the short queries the agent wrote during the end-to-end run. Embeddings used Amazon Titan Text Embeddings V2 on Bedrock.',
    'Same model, catalog, and tasks, with an MCP client loop over /mcp/proxy using keyword search. Before is the search modes branch (PR #60818), after adds schemas to search results (PR #60830).',
  ]}
/>

</LaunchBody>
