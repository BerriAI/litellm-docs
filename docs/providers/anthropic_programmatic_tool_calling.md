---
title: "Anthropic Programmatic Tool Calling in LiteLLM"
sidebar_label: "Anthropic Programmatic Tool Calling"
description: "Use Anthropic programmatic tool calling via LiteLLM so Claude calls your tools from code in a container, with allowed_callers and caller fields."
---

# Anthropic Programmatic Tool Calling

Programmatic tool calling allows Claude to write code that calls your tools programmatically within a code execution container, rather than requiring round trips through the model for each tool invocation. This reduces latency for multi-tool workflows and decreases token consumption by allowing Claude to filter or process data before it reaches the model's context window.

:::info
Programmatic tool calling requires Anthropic's code execution tool (`code_execution_20260120`, no beta header required). Anthropic requires `code_execution_20260120` or later for programmatic tool calling. It works on the Anthropic API and on Microsoft Foundry deployments hosted on Anthropic's infrastructure. See [Provider Support](#provider-support).
:::

## Model Compatibility

Programmatic tool calling is available on the Claude models that Anthropic lists in its [programmatic tool calling docs](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling). The examples on this page are using `{{anthropic}}` with `code_execution_20260120`.

## Quick Start

Here's a simple example where Claude programmatically queries a database multiple times and aggregates results:

```python
import litellm

response = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[
        {
            "role": "user",
            "content": "Query sales data for the West, East, and Central regions, then tell me which region had the highest revenue"
        }
    ],
    tools=[
        {
            "type": "code_execution_20260120",
            "name": "code_execution"
        },
        {
            "type": "function",
            "function": {
                "name": "query_database",
                "description": "Execute a SQL query against the sales database. Returns a list of rows as JSON objects.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "sql": {
                            "type": "string",
                            "description": "SQL query to execute"
                        }
                    },
                    "required": ["sql"]
                }
            },
            "allowed_callers": ["code_execution_20260120"]
        }
    ]
)

print(response)
```

## How It Works

When you configure a tool to be callable from code execution and Claude decides to use that tool:

1. Claude writes Python code that invokes the tool as a function, potentially including multiple tool calls and pre/post-processing logic
2. Claude runs this code in a sandboxed container via code execution
3. When a tool function is called, code execution pauses and LiteLLM returns a tool call with a `caller` field
4. You provide the tool result, and code execution continues (intermediate results are not loaded into Claude's context window)
5. Once all code execution completes, Claude receives the final output and continues working on the task

This approach is particularly useful for:

- **Large data processing**: Filter or aggregate tool results before they reach Claude's context
- **Multi-step workflows**: Save tokens and latency by calling tools serially or in a loop without sampling Claude in-between tool calls
- **Conditional logic**: Make decisions based on intermediate tool results

## The `allowed_callers` Field

The `allowed_callers` field specifies which contexts can invoke a tool:

```python
{
    "type": "function",
    "function": {
        "name": "query_database",
        "description": "Execute a SQL query against the database",
        "parameters": {...}
    },
    "allowed_callers": ["code_execution_20260120"]
}
```

**Possible values:**

- `["direct"]` - Only Claude can call this tool directly (default if omitted)
- `["code_execution_20260120"]` - Only callable from within code execution
- `["direct", "code_execution_20260120"]` - Callable both directly and from code execution

:::tip
We'd recommend picking either the `["direct"]` or the `["code_execution_20260120"]` for each tool rather than turning both on, as that gives Claude a clearer indication of how best to use the tool.
:::

## The `caller` Field in Responses

Each entry in `message.tool_calls` includes a `caller` field indicating how it was invoked:

**Direct invocation (traditional tool use):**

```python
{
    "id": "toolu_abc123",
    "type": "function",
    "function": {"name": "query_database", "arguments": "{\"sql\": \"<sql>\"}"},
    "caller": {"type": "direct"}
}
```

**Programmatic invocation:**

```python
{
    "id": "toolu_xyz789",
    "type": "function",
    "function": {"name": "query_database", "arguments": "{\"sql\": \"<sql>\"}"},
    "caller": {
        "type": "code_execution_20260120",
        "tool_id": "srvtoolu_abc123"
    }
}
```

The `tool_id` refers to the code execution call that made the programmatic call. That call is in `message.provider_specific_fields["server_tool_calls"]`.

## Container Lifecycle

Programmatic tool calling uses code execution containers:

- **Container creation**: A new container is created for each session unless you reuse an existing one
- **Expiration**: Containers expire 30 days after creation. After about 5 minutes of inactivity Anthropic checkpoints a container, and a request with its ID will restore it.
- **Container ID**: Pass the `container` parameter to reuse an existing container
- **Reuse**: Pass the container ID to maintain state across requests

```python
# First request - creates a new container
response1 = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[{"role": "user", "content": "Query the database"}],
    tools=[...]
)

# Get the container ID from the response
container = (response1.choices[0].message.provider_specific_fields or {}).get("container") or {}
container_id = container.get("id")

# Second request - reuse the same container
response2 = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=[...],
    tools=[...],
    container=container_id  # Reuse container
)
```

:::warning
When Claude's code makes a call to your tool, that call times out within the code itself after approximately 4 minutes (the timer starts when the code makes the call) and Claude may reattempt it. You need to send your tool result before that 4-minute timeout. The `expires_at` timestamp on the paused response will be after that timeout, so it's not your deadline.
:::

## Example Workflow

### Step 1: Initial Request

```python
import json

import litellm

tools = [
    {
        "type": "code_execution_20260120",
        "name": "code_execution"
    },
    {
        "type": "function",
        "function": {
            "name": "query_database",
            "description": "Run a SQLite query against the sales database. The purchases table has customer_id, amount, and purchased_at (YYYY-MM-DD). Returns a list of rows as JSON objects.",
            "parameters": {
                "type": "object",
                "properties": {
                    "sql": {"type": "string", "description": "SQL query to execute"}
                },
                "required": ["sql"]
            }
        },
        "allowed_callers": ["code_execution_20260120"]
    }
]
messages = [{
    "role": "user",
    "content": "Query customer purchase history from the last quarter and identify our top 5 customers by revenue"
}]

response = litellm.completion(
    model="anthropic/{{anthropic}}",
    messages=messages,
    tools=tools
)
```

### Step 2: API Response with Tool Call

Claude writes the code that invokes your tool. LiteLLM then returns the call to your tool in `message.tool_calls`, with a `caller` that points to the code execution call that made it. Claude's own code execution call is a server call that Anthropic runs, so it's not in `tool_calls`. It's in `message.provider_specific_fields["server_tool_calls"]`, alongside the `container` that runs the code:

```python
{
    "role": "assistant",
    "content": None,
    "tool_calls": [
        {
            "id": "toolu_def456",
            "type": "function",
            "function": {
                "name": "query_database",
                "arguments": "{\"sql\": \"<sql>\"}"
            },
            "caller": {
                "type": "code_execution_20260120",
                "tool_id": "srvtoolu_abc123"
            }
        }
    ],
    "provider_specific_fields": {
        "server_tool_calls": [
            {
                "id": "srvtoolu_abc123",
                "type": "function",
                "function": {
                    "name": "code_execution",
                    "arguments": "{\"code\": \"results = await query_database({\\\"sql\\\": \\\"<sql>\\\"})\\n...\"}"
                },
                "caller": {"type": "direct"}
            }
        ],
        "container": {
            "id": "container_abc123",
            "expires_at": "2026-01-01T00:04:30Z"
        }
    }
}
```

`finish_reason` is `"tool_calls"` while Claude's code is still waiting on your tool.

### Step 3: Provide Tool Result

Append the assistant message as LiteLLM returned it, then one `tool` message per tool call and send the next request with the container ID. LiteLLM will send Claude's code execution call back to Anthropic from that message, so don't rebuild the assistant message from `content` and `tool_calls`. Repeat until Claude stops calling your tool:

```python
import sqlite3

# Sample data so the example runs. Replace run_query with a call to your database.
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE purchases (customer_id TEXT, amount REAL, purchased_at TEXT);
INSERT INTO purchases VALUES
    ('C1', 30000, date('now', '-10 days')),
    ('C1', 15000, date('now', '-50 days')),
    ('C2', 38000, date('now', '-40 days')),
    ('C3', 32000, date('now', '-70 days')),
    ('C4', 28500, date('now', '-20 days')),
    ('C5', 24000, date('now', '-85 days')),
    ('C6', 18000, date('now', '-30 days')),
    ('C7', 60000, date('now', '-200 days'));
""")


def run_query(sql):
    try:
        cursor = db.execute(sql)
    except sqlite3.Error as error:
        return json.dumps({"error": str(error)})
    columns = [column[0] for column in cursor.description or []]
    return json.dumps([dict(zip(columns, row)) for row in cursor.fetchall()])


while response.choices[0].finish_reason == "tool_calls":
    message = response.choices[0].message
    messages.append(message)
    for tool_call in message.tool_calls:
        sql = json.loads(tool_call.function.arguments)["sql"]
        messages.append({
            "role": "tool",
            "tool_call_id": tool_call.id,
            "content": run_query(sql)
        })

    container = (message.provider_specific_fields or {}).get("container") or {}
    response = litellm.completion(
        model="anthropic/{{anthropic}}",
        messages=messages,
        tools=tools,
        container=container.get("id")
    )
```

Anthropic needs the container ID while Claude's code is waiting on your tool. If you don't supply `container` then LiteLLM will send the one from the message you appended. A container only works on the account that created it, so if you have a proxy model group that's spreading Claude across accounts, you need to keep each conversation on one deployment with [session affinity](../routing#session-affinity-sticky-sessions) and send the same `x-litellm-session-id` header on every request for that conversation.

<SinceVersion v="1.117.0" /> Earlier versions fail the loop. From 1.110.0 the second follow-up in the loop gets a 400 saying `code_execution tool use with id srvtoolu_... was found without a corresponding code_execution_tool_result block`. Prior to 1.110.0 Claude's code execution call is also in `message.tool_calls`, so the loop reads its code as a query and fails on the first iteration.

### Step 4: Final Response

Once code execution has finished, Claude will provide the final response. The text is in `message.content`. The `message.provider_specific_fields["tool_results"]` of each reply will contain the output of the code runs that finished since the last request. To see everything that Claude's code printed, you'd collect the `tool_results` from each of the replies in the loop:

```python
{
    "role": "assistant",
    "content": "I've analyzed the purchase history from last quarter. Your top 5 customers generated $167,500 in total revenue...",
    "tool_calls": None,
    "provider_specific_fields": {
        "tool_results": [
            {
                "type": "code_execution_tool_result",
                "tool_use_id": "srvtoolu_abc123",
                "content": {
                    "type": "code_execution_result",
                    "stdout": "Top 5 customers by revenue:\n1. Customer C1: $45,000\n...",
                    "stderr": "",
                    "return_code": 0
                }
            }
        ],
        "container": {
            "id": "container_abc123",
            "expires_at": "2026-01-01T00:09:30Z"
        }
    }
}
```

To ask a follow-up question, you append this message as LiteLLM returns it (and then your new `user` message). LiteLLM sends back the code execution output with it, so Claude still sees what its code printed.

### Where Server Calls Live

On `/v1/chat/completions` and `litellm.completion`, the code execution calls are in `message.provider_specific_fields["server_tool_calls"]`, the output is in `message.provider_specific_fields["tool_results"]` and the container is in `message.provider_specific_fields["container"]`. Only calls to your own tools are in `message.tool_calls`. <SinceVersion v="1.110.0" /> Prior to 1.110.0 the code execution calls were also in `message.tool_calls`.

On `/v1/responses` and `litellm.responses` LiteLLM doesn't return Claude's code execution calls at all and the `function_call` items don't have the `caller`. `/v1/chat/completions` is the one to use for programmatic tool calling until that's supported.

### Using the LiteLLM Proxy

The same loop works through the proxy's `/v1/chat/completions`. With this config:

```yaml
model_list:
  - model_name: claude
    litellm_params:
      model: anthropic/{{anthropic}}
      api_key: os.environ/ANTHROPIC_API_KEY
```

Define `tools` and `messages` as in Step 1 and `db` and `run_query` as in Step 3 (excluding the `litellm` import and `litellm.completion` call from Step 1). Then use the OpenAI SDK (which has no `container` argument) and pass the container ID in `extra_body`:

```python
import json
import os

from openai import OpenAI

client = OpenAI(base_url="http://localhost:4000", api_key=os.environ["LITELLM_API_KEY"])

response = client.chat.completions.create(model="claude", messages=messages, tools=tools)
while response.choices[0].finish_reason == "tool_calls":
    message = response.choices[0].message
    messages.append(message)
    for tool_call in message.tool_calls:
        sql = json.loads(tool_call.function.arguments)["sql"]
        messages.append({
            "role": "tool",
            "tool_call_id": tool_call.id,
            "content": run_query(sql)
        })

    container = (getattr(message, "provider_specific_fields", None) or {}).get("container") or {}
    response = client.chat.completions.create(
        model="claude",
        messages=messages,
        tools=tools,
        extra_body={"container": container.get("id")}
    )
```

Append the message object that the SDK returned (as in Step 3) so that the proxy gets Claude's code execution call back.

## Advanced Patterns

### Batch Processing with Loops

Claude can write code that processes multiple items efficiently:

```python
# Claude writes code like this:
regions = ["West", "East", "Central", "North", "South"]
results = {}
for region in regions:
    data = await query_database(f"SELECT SUM(revenue) FROM sales WHERE region='{region}'")
    results[region] = data[0]["total"]

top_region = max(results.items(), key=lambda x: x[1])
print(f"Top region: {top_region[0]} with ${top_region[1]:,}")
```

This pattern:
- Reduces model round-trips from N (one per region) to 1
- Processes large result sets programmatically before returning to Claude
- Saves tokens by only returning aggregated conclusions

### Early Termination

Claude can stop processing as soon as success criteria are met:

```python
endpoints = ["us-east", "eu-west", "apac"]
for endpoint in endpoints:
    status = await check_health(endpoint)
    if status == "healthy":
        print(f"Found healthy endpoint: {endpoint}")
        break  # Stop early
```

### Data Filtering

```python
logs = await fetch_logs(server_id)
errors = [log for log in logs if "ERROR" in log]
print(f"Found {len(errors)} errors")
for error in errors[-10:]:  # Only return last 10 errors
    print(error)
```

## Best Practices

### Tool Design

- **Provide detailed output descriptions**: Since Claude deserializes tool results in code, clearly document the format (JSON structure, field types, etc.)
- **Return structured data**: JSON or other easily parseable formats work best for programmatic processing
- **Keep responses concise**: Return only necessary data to minimize processing overhead

### When to Use Programmatic Calling

**Good use cases:**

- Processing large datasets where you only need aggregates or summaries
- Multi-step workflows with 3+ dependent tool calls
- Operations requiring filtering, sorting, or transformation of tool results
- Tasks where intermediate data shouldn't influence Claude's reasoning
- Parallel operations across many items (e.g., checking 50 endpoints)

**Less ideal use cases:**

- Single tool calls with simple responses
- Tools that need immediate user feedback
- Very fast operations where code execution overhead would outweigh the benefit

## Token Efficiency

Programmatic tool calling can significantly reduce token consumption:

- **Tool results from programmatic calls are not added to Claude's context** - only the final code output is
- **Intermediate processing happens in code** - filtering, aggregation, etc. don't consume model tokens
- **Multiple tool calls in one code execution** - reduces overhead compared to separate model turns

For example, calling 10 tools directly uses ~10x the tokens of calling them programmatically and returning a summary.

## Provider Support

LiteLLM supports programmatic tool calling across the following Anthropic-compatible providers:

- **Standard Anthropic API** (`anthropic/{{anthropic}}`) ✅
- **Microsoft Foundry** (`azure_ai/{{anthropic}}`) ✅ with a deployment hosted on Anthropic's infrastructure (model version 1). Deployments hosted on Azure answer `code_execution not supported in your workspace.`
- **Amazon Bedrock** (`bedrock/invoke/anthropic.{{anthropic}}`) ❌ Not supported, since Bedrock rejects the code execution tool
- **Google Cloud Vertex AI** (`vertex_ai/{{anthropic}}`) ❌ Not supported

## Limitations

### Feature Incompatibilities

- **Structured outputs**: Tools with `strict: true` are not supported with programmatic calling
- **Tool choice**: You cannot force programmatic calling of a specific tool via `tool_choice`
- **Parallel tool use**: `disable_parallel_tool_use: true` is not supported with programmatic calling

### Tool Restrictions

The following tools cannot currently be called programmatically:

- Web search
- Web fetch
- Tools provided by an MCP connector

## Troubleshooting

### Common Issues

**"Tool not allowed" error**

- Verify your tool definition includes `"allowed_callers": ["code_execution_20260120"]`
- Check that your model supports programmatic tool calling (see [Model Compatibility](#model-compatibility))

**Tool call timed out**

- Send your tool result within about 4 minutes of Claude's code calling the tool
- Consider implementing faster tool execution

**Reply ends before Claude answers**

- When Claude's code is running for a long time, Anthropic can pause the turn. LiteLLM will return `finish_reason` `"length"` and set `message.provider_specific_fields["stop_reason"]` to `"pause_turn"`, so the Step 3 loop terminates on the paused reply.
- To get Claude to finish, append the message that was paused and resend the request with the same `tools` and `container` and no user message after it. LiteLLM ends that request on Claude's unfinished code run, so Anthropic will pick up where it left off.

**`code_execution not supported in your workspace.` on Microsoft Foundry**

- The deployment is hosted on Azure, which doesn't offer code execution
- Deploy the model again with model version 1, hosted on Anthropic's infrastructure, and point `azure_ai/` at that deployment

## Related Features

- [Anthropic Tool Search](./anthropic_tool_search.md) - Dynamically discover and load tools on-demand
- [Anthropic Provider](./anthropic.md) - General Anthropic provider documentation

