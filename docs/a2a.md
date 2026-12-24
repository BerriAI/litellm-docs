import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';
import LiteLLMFlow from '@site/src/components/LiteLLMFlow';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# Agent Gateway (A2A Protocol) - Overview

Register and invoke A2A agents through LiteLLM. Control which teams and keys can call each agent, and inspect requests and responses in Logs.

Use [Agent Identity](./proxy/agent_identity/overview.md) to connect agents to Okta or Microsoft Entra. For model requests authenticated with Okta Agent Identity, track spend by [customer](./proxy/agent_identity/spend_tracking_customers.md) or [employee](./proxy/agent_identity/spend_tracking_internal_users.md).

<LiteLLMFlow copyCommand={false} agentPrompt={false} highlight="A2A agents" />

<GitHubSourceCard
  title="A2A Agent Gateway Source"
  path="litellm/a2a_protocol"
  description="Inspect LiteLLM's open-source A2A protocol implementation, provider adapters, and streaming handlers."
  href="https://github.com/BerriAI/litellm/tree/main/litellm/a2a_protocol"
/>

| Feature | Supported | 
|---------|-----------|
| Supported Agent Providers | A2A, Vertex AI Agent Engine, LangGraph, Azure AI Foundry, Bedrock AgentCore, Pydantic AI |
| Logging | ✅ |
| Load Balancing | ✅ |
| Streaming | ✅ |
| [Iteration Budgets](a2a_iteration_budgets) | ✅ |


:::tip

LiteLLM follows the [A2A (Agent-to-Agent) Protocol](https://github.com/google/A2A) for invoking agents.

:::

## Adding your Agent

### Add A2A Agents

You can add A2A compatible agents via the LiteLLM Admin UI.

1. Navigate to **Agentic** > **Agents**
2. Click **Add New Agent**
3. In the **Configure** step, enter the agent name (e.g., `ij-local`) and the URL of your A2A agent
4. Choose a **Protocol Version** (`1.0` or `0.3`) - the wire format LiteLLM serves to clients for this agent
5. Continue through the remaining steps and save the agent

<Image 
  img={require('../img/add_agent_1.png')}
  dark={require('../img/add_agent_1_dark.png')}
  alt="Add New Agent dialog showing the agent name, URL and protocol version"
  style={{width: '80%', display: 'block', margin: '0'}}
/>

The URL should be the invocation URL for your A2A agent (e.g. `http://localhost:10001`).

#### Define agents in config.yaml

Agents can also be declared under the top level `agents` key in `config.yaml` which is useful when the gateway is being deployed from a ConfigMap or some other read only source. Both `agent_name` and `agent_card_params` are required; any entries missing either of those are simply skipped at startup.

```yaml title="config.yaml"
agents:
  - agent_name: my-agent
    agent_card_params:
      name: "My Agent"
      url: "http://localhost:10001"
      protocolVersion: "1.0"  # or "0.3"
```

`protocolVersion` can be set in the same way when registering via the API.

An optional `litellm_params` block can carry per agent settings such as `api_key`, `headers`, `agent_card_path` and Microsoft Entra credentials; [Foundry agents over A2A](./providers/azure_ai_agents#foundry-agents-over-a2a) shows a full entry.

Config defined agents appear in the Agents tab and in `GET /v1/agents` alongside those created via the UI and they survive the periodic database reload. You can confirm this by:

```shell
curl -s http://localhost:4000/v1/agents \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

If an agent is already created in the UI that then has a name declared in `config.yaml` the database record wins and the config entry with that name is simply skipped. The name will therefore always resolve to the database record that you can then edit. If you delete the database agent the config entry will take the name back on the next reload.

:::info

Agents declared in `config.yaml` are not stored in the database and hence can't be edited or deleted from the Admin UI. You'll need to change the config file and restart the gateway.

The `agents` key is read correctly <SinceVersion v="1.96.0" />. On earlier versions you'd use `agent_list` and be aware that config defined agents are dropped on gateways that have a database attached.

:::

#### Database agents with multiple replicas

Agents created in the Admin UI or with `POST /v1/agents` are stored in the database, and each proxy process keeps its own copy in memory. When `general_settings.store_model_in_db` is `true`, every process loads the stored agents at startup and again on the [periodic config reload](./proxy/prod.md#tune-config-reload-across-pods), which runs every 30 seconds by default. A new, edited or deleted agent reaches the other replicas by their next reload. <SinceVersion v="1.99.0" /> A replica that receives a call for an agent it has not loaded also checks the database for it, so clients can call a new agent before that reload.

If you set [`supported_db_objects`](./proxy/config_settings.md#general_settings---reference), include `"agents"` in the list:

```yaml title="config.yaml"
general_settings:
  store_model_in_db: true
  supported_db_objects: ["models", "mcp", "agents"]
```

An explicit list loads only the types it names. With `["models", "mcp"]`, the proxy skips both the agent reload and the database check. A new agent then works only on the process that handled the create request, and `/a2a/{agent_id}` calls that land on other replicas fail with a 404 and `Agent '<agent_id>' not found`. Edits and deletes do not reach the other replicas either, and no process loads the agent after a restart, although its row is still in the database.

To fix this, add `"agents"` to the list in `config.yaml`, or remove `supported_db_objects` to load every object type, then restart all replicas. Agents already in the database load at startup, so you don't need to create them again. This setting does not affect agents declared in `config.yaml`.

### Add Azure AI Foundry Agents

Follow [this guide, to add your azure ai foundry agent to LiteLLM Agent Gateway](./providers/azure_ai_agents#litellm-a2a-gateway)

Agents created in the current Foundry portal don't speak the Assistants API. You call them by name as a model via the project Responses API (as per [Foundry agents through the Responses API](./providers/azure_ai_agents#foundry-agents-through-the-responses-api)) or register their A2A endpoint under `agents:` with Entra credentials (as per [Foundry agents over A2A](./providers/azure_ai_agents#foundry-agents-over-a2a)).

### Add Vertex AI Agent Engine

Follow [this guide, to add your Vertex AI Agent Engine to LiteLLM Agent Gateway](./providers/vertex_ai_agent_engine)

### Add Bedrock AgentCore Agents

Follow [this guide, to add your bedrock agentcore agent to LiteLLM Agent Gateway](./providers/bedrock_agentcore#litellm-a2a-gateway)

### Add LangGraph Agents

Follow [this guide to register a LangGraph agent and configure its agent card](/docs/providers/langgraph)

### Add Pydantic AI Agents

Follow [this guide, to add your pydantic ai agent to LiteLLM Agent Gateway](./providers/pydantic_ai_agent#litellm-a2a-gateway)


## Protocol versioning

LiteLLM proxy routes the A2A agents via **a2a-sdk 1.x** and can serve either the **A2A 0.3** or **1.0** wire format to the client depending on the agent. The upstream agents may be speaking either version. LiteLLM will normalize `message/send`, `message/stream` and extended card responses to the version you have pinned.

| Version | Wire shape | Example send result |
|---------|------------|---------------------|
| **0.3** | Objects discriminated by `kind` (`message`, `task`, `status-update`, …) | `{"kind": "message", "role": "user", "parts": [{"kind": "text", "text": "..."}]}` |
| **1.0** | Protobuf JSON envelopes (`message`, `task`, `statusUpdate`, `artifactUpdate`) | `{"message": {"role": "ROLE_USER", "parts": [{"text": "..."}]}}` |

### Pinning a version

Set `agent_card_params.protocolVersion` to `"0.3"` or `"1.0"` when registering an agent (UI dropdown or API). LiteLLM serves that version on the proxied agent card and then converts the upstream response to match.

Only `"0.3"` and `"1.0"` are accepted, all other values result in an HTTP 400 at registration.

### When `protocolVersion` is not pinned

If an agent has no pinned version, LiteLLM infers the served version from the client request:

| Client signal | Served version |
|---------------|----------------|
| JSON-RPC method `SendMessage` or `SendStreamingMessage` | `1.0` |
| Request header `a2a-version: 1.x` | `1.0` |
| Otherwise (e.g. `message/send` with no header) | `0.3` |

:::tip[Always pin `protocolVersion`]

The proxied agent card defaults to `1.0` if it's not set. A legacy `message/send` caller without an `a2a-version` header will get an **0.3** shaped response. Pin `protocolVersion` to ensure your card and your responses are always in line.

:::

Task methods (`tasks/get`, `tasks/list`, etc) are simply passed on to the upstream agent unaltered. Version conversion only applies to The messaging paths that go through Litellm.

### Dependency

LiteLLM proxy A2A routing requires **a2a-sdk >= 1.1.0** (which is part of the `proxy` / `proxy-dev` dependency groups). If you're calling agents from your own code then you need to install the appropriate SDK version: {/* keep-version-note */}

```bash
pip install "a2a-sdk>=1.1.0,<2.0"
```

## Invoking your Agents

See the [Invoking A2A Agents](./a2a_invoking_agents) guide to learn how to call your agents using:
- **A2A SDK** - Native A2A protocol with full support for tasks and artifacts
- **OpenAI SDK** - Familiar `/chat/completions` interface with `a2a/` model prefix

## Tracking Agent Logs

Once you've invoked an agent you can view the request logs in the LiteLLM **Logs** tab.

The logs show:
- **Request/Response content** sent to and received from the agent (open a row and then switch the **Request & Response** section to **JSON**; requires `store_prompts_in_spend_logs: true`)
- **User, Key, Team** information for tracking who made the request
- **Latency and cost** metrics

<Image 
  img={require('../img/agent2.png')}
  dark={require('../img/agent2_dark.png')}
  alt="Request log details for an A2A agent call showing the request JSON"
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
/>


## Forwarding LiteLLM Context Headers

When LiteLLM invokes your A2A agent, it sends special headers that enable:
- **Trace Grouping**: All LLM calls from the same agent execution appear under one trace
- **Agent Spend Tracking**: Costs are attributed to the specific agent

| Header | Purpose |
|--------|---------|
| `X-LiteLLM-Trace-Id` | Links all LLM calls to the same execution flow |
| `X-LiteLLM-Agent-Id` | Attributes spend to the correct agent |


In order to enable these features your A2A server will need to **forward these headers** any LLM calls it makes back to LiteLLM.

### Implementation Steps

**Step 1: Extract headers from incoming A2A request**
```python
def get_litellm_headers(request) -> dict:
    """Extract X-LiteLLM-* headers from incoming A2A request."""
    all_headers = request.call_context.state.get('headers', {})
    return {
        k: v for k, v in all_headers.items() 
        if k.lower().startswith('x-litellm-')
    }
```

**Step 2: Forward headers to your LLM calls**
Pass the extracted headers when making calls back to LiteLLM:
<Tabs>
<TabItem value="openai" label="OpenAI SDK" default>

```python
from openai import OpenAI

headers = get_litellm_headers(request)

client = OpenAI(
    api_key="sk-your-litellm-key",
    base_url="http://localhost:4000",
    default_headers=headers,  # Forward headers
)

response = client.chat.completions.create(
    model="{{openai_large}}",
    messages=[{"role": "user", "content": "Hello"}]
)
```
</TabItem>

<TabItem value="langchain" label="LangChain">

```python
from langchain_openai import ChatOpenAI

headers = get_litellm_headers(request)

llm = ChatOpenAI(
    model="{{openai_large}}",
    openai_api_key="sk-your-litellm-key",
    base_url="http://localhost:4000",
    default_headers=headers,  # Forward headers
)
```
</TabItem>
<TabItem value="litellm" label="LiteLLM SDK">

```python
import litellm

headers = get_litellm_headers(request)

response = litellm.completion(
    model="{{openai_large}}",
    messages=[{"role": "user", "content": "Hello"}],
    api_base="http://localhost:4000",
    extra_headers=headers,  # Forward headers
)
```
</TabItem>
<TabItem value="requests" label="HTTP (requests/httpx)">

```python
import httpx

headers = get_litellm_headers(request)
headers["Authorization"] = "Bearer sk-your-litellm-key"

response = httpx.post(
    "http://localhost:4000/v1/chat/completions",
    headers=headers,
    json={"model": "{{openai_large}}", "messages": [{"role": "user", "content": "Hello"}]}
)
```
</TabItem>
</Tabs>

### Result

With header forwarding enabled, you'll see:

**Trace Grouping in Langfuse:**

<Image
  img={require('../img/a2a_trace_grouping.png')}
  style={{width: '80%', display: 'block', margin: '0', borderRadius: '8px'}}
/>

**Agent Spend Attribution:**

Open **Usage**, select **Agent Usage (A2A)** and remain on the **Cost** tab to see spend per agent.

<Image
  img={require('../img/a2a_agent_spend.png')}
  dark={require('../img/a2a_agent_spend_dark.png')}
  alt="Agent Usage (A2A) page showing daily spend and spend by agent"
  style={{width: '80%', display: 'block', margin: '0', borderRadius: '8px'}}
/>

## API Reference

### Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `POST /a2a/{agent_id}` | JSON-RPC 2.0 | **Primary** — all A2A methods (see table below) |
| `POST /a2a/{agent_id}/message/send` | JSON-RPC | Alias for `message/send` only |
| `POST /v1/a2a/{agent_id}/message/send` | JSON-RPC | Alias for `message/send` only |
| `GET /a2a/{agent_id}/.well-known/agent.json` | Agent card | Discovery (proxy URL in `url` field) |
| `GET /a2a/{agent_id}/.well-known/agent-card.json` | Agent card | Discovery (standard path) |

`{agent_id}` could be the agent UUID or the registered agent name.

### Supported JSON-RPC methods

Send any of these in the `method` field of `POST /a2a/{agent_id}`:

| Method | Description |
|--------|-------------|
| `message/send` | Send a message; returns a `task` or `message` (LiteLLM-integrated path) |
| `message/stream` | Streaming variant (NDJSON/SSE) |
| `tasks/get` | Get task status by `params.id` |
| `tasks/list` | List tasks (optional `params.contextId`) |
| `tasks/cancel` | Cancel task by `params.id` |
| `tasks/resubscribe` | Subscribe to task updates (streaming) |
| `tasks/pushNotificationConfig/set` | Register push notification config |
| `tasks/pushNotificationConfig/get` | Get push config |
| `tasks/pushNotificationConfig/list` | List push configs for a task |
| `tasks/pushNotificationConfig/delete` | Delete push config |
| `agent/getAuthenticatedExtendedCard` | Extended agent card |


**Routing:**, `message/send` and `message/stream` all pass through LiteLLM's A2A client (so we get the logging, the guardrails and the spend). All the other methods are just passed straight through to the upstream URL in `agent_card_params.url`. The Task APIs need that URL. Completion bridge only agents are only capable of supporting the messaging methods.

See [Supported A2A methods](./a2a_agent_card#supported-a2a-methods) for examples, aliases and limitations.

### Authentication

Include your LiteLLM Virtual Key in either of two headers. `x-litellm-api-key` is preferred if the inbound `Authorization` header may contain a token intended for the backend agent (e.g. when using [convention-based passthrough](./a2a_agent_headers#method-3-convention-based-forwarding) to pass through the caller's identity).

```
Authorization: Bearer sk-your-litellm-key
# or
x-litellm-api-key: Bearer sk-your-litellm-key
```

#### Per-agent permission check

Once the virtual key has been authenticated LiteLLM will check whether the calling key (and its team) are permitted to invoke the requested agent. If not, the response is an HTTP 403. See [Agent Permission Management](./a2a_agent_permissions) for the full intersection model and access groups.

#### Trace ID enforcement (optional, per-agent)

An agent can be configured to require every inbound request to contain a trace ID for the purposes of cross-system audit threading. Set `require_trace_id_on_calls_to_agent: true` in the agent's `litellm_params`. If `require_trace_id_on_calls_to_agent: true` is set then requests which are missing `x-litellm-trace-id` (or `x-litellm-session-id`) will be rejected with an HTTP 400.

```bash title="Register an agent that requires inbound trace IDs" showLineNumbers
curl -X POST http://localhost:4000/v1/agents \
  -H "Authorization: Bearer sk-master-key" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "audit-critical-agent",
    "agent_card_params": { ... },
    "litellm_params": {
      "require_trace_id_on_calls_to_agent": true
    }
  }'
```

Enforcement of a trace ID on **outbound** calls made by a key owned by an agent is controlled by `require_trace_id_on_calls_by_agent` on the same `litellm_params` block.

#### Sub-agent identity propagation

When the backend agent itself makes a call to LiteLLM (for chat completions or to invoke a sub-agent) LiteLLM will pass along two headers to ensure trace continuity:

- `X-LiteLLM-Trace-Id` — links all calls in the chain to a single trace
- `X-LiteLLM-Agent-Id` — attributes spend to the originating agent

The **virtual key** and **end-user ID** are not auto forwarded. If the downstream agent requires the user ID then you'll need to pass that explicitly via [`extra_headers` or the `x-a2a-{agent_name_or_id}-{header}` convention](./a2a_agent_headers).

### Request Format

LiteLLM follows the [A2A JSON-RPC 2.0 specification](https://github.com/google/A2A). The message body shape is determined by the agent's pinned `protocolVersion` (or by the client signaling above when unpinned).

<Tabs>
<TabItem value="v03" label="0.3 wire format" default>

```json title="Request Body (0.3)"
{
  "jsonrpc": "2.0",
  "id": "unique-request-id",
  "method": "message/send",
  "params": {
    "message": {
      "role": "user",
      "parts": [{"kind": "text", "text": "Your message here"}],
      "messageId": "unique-message-id"
    }
  }
}
```

</TabItem>
<TabItem value="v10" label="1.0 wire format">

Use the [a2a-sdk 1.x client](./a2a_invoking_agents#a2a-sdk) (recommended) or send JSON-RPC with PascalCase methods / an `a2a-version: 1.0` header if the agent is pinned to `1.0`.

```json title="Request Body (1.0 SDK — protobuf types)"
// Build with a2a.types.Message, Part, Role, then wrap in SendMessageRequest
```

</TabItem>
</Tabs>

### Response Format

<Tabs>
<TabItem value="resp03" label="0.3 response" default>

```json title="Response (0.3 task result)"
{
  "jsonrpc": "2.0",
  "id": "unique-request-id",
  "result": {
    "kind": "task",
    "id": "task-id",
    "contextId": "context-id",
    "status": {"state": "completed", "timestamp": "2025-01-01T00:00:00Z"},
    "artifacts": [
      {
        "artifactId": "artifact-id",
        "name": "response",
        "parts": [{"kind": "text", "text": "Agent response here"}]
      }
    ]
  }
}
```

</TabItem>
<TabItem value="resp10" label="1.0 response">

```json title="Response (1.0 message envelope)"
{
  "jsonrpc": "2.0",
  "id": "unique-request-id",
  "result": {
    "message": {
      "role": "ROLE_AGENT",
      "messageId": "msg-abc",
      "parts": [{"text": "Agent response here"}]
    }
  }
}
```

Streaming events use the `statusUpdate` / `artifactUpdate` keys rather than the `kind: "status-update"`.

</TabItem>
</Tabs>

Agent JSON-RPC errors are returned in the `error` field with the same `id` as the request where possible. Poll long-running work via `tasks/get` after `message/send` has returned a `submitted` task.

### Example: `tasks/get`

```bash title="Poll task after message/send"
curl -X POST "http://localhost:4000/a2a/my-agent" \
  -H "Authorization: Bearer $LITELLM_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": "req-2",
    "method": "tasks/get",
    "params": {"id": "task-id-from-send-response"}
  }'
```

## Agent Registry

Can you create a central registry so that your team can discover what agents are available in the company?

Use the [AI Hub](./proxy/ai_hub) to make agents public and discoverable throughout your organization so that developers can browse the agents that are available rather than having to rebuild them.

### Search the registry

`GET /v1/agents` lists all the agents that the key can reach. Add `query=<task>` to rank those same agents by semantic similarity between the task and each agent's name, description and skills. Pick the embedding model first:

```yaml title="config.yaml" showLineNumbers
model_list:
  - model_name: text-embedding-3-small
    litellm_params:
      model: openai/text-embedding-3-small
      api_key: os.environ/OPENAI_API_KEY

litellm_settings:
  agent_search_embedding_model: text-embedding-3-small
```

```console title="Rank agents for a task" showLineNumbers
$ curl -s "http://localhost:4000/v1/agents?query=translate+a+pdf+document&top_k=3" \
    -H "Authorization: Bearer $LITELLM_KEY" | jq -c '.[] | {agent_name, search_score}'
{"agent_name":"document-translator","search_score":0.6732403392080719}
{"agent_name":"trip-planner","search_score":0.1121043964671429}
{"agent_name":"warehouse-sql-analyst","search_score":0.0946962275274791}
```

`top_k` defaults to 5 and has a cap of 100. Each result is the normal agent object plus a `search_score` (cosine similarity, higher is better). Ranking only ever covers agents the key is allowed to see so if the key is only allowed to see two agents then those two will be returned regardless of the query. Without `agent_search_embedding_model` a `query` will return `400 agent_search_not_configured`; if the embedding call fails the request will return `503 agent_search_unavailable`. Agent embeddings are calculated once per process and then reused until the agent card changes.

MCP clients get the same search as a virtual tool. A key with `mcp_tool_search_enabled: true` on its `object_permission` will see `agent_search(query, top_k)` adjacent to `mcp_tool_search` and `mcp_tool_call` on `tools/list`, over both `/mcp/` and `/mcp-rest`:

```console title="agent_search over /mcp-rest" showLineNumbers
$ curl -s -X POST http://localhost:4000/mcp-rest/tools/call \
    -H "Authorization: Bearer $KEY" \
    -H "Content-Type: application/json" \
    -d '{"name":"agent_search","arguments":{"query":"check how many units are left in stock","top_k":1}}' \
  | jq -r '.content[0].text | fromjson'
[
  {
    "agent_id": "b21b8787-8b9e-4c5f-a45c-3f5e4061d70e",
    "agent_name": "warehouse-sql-analyst",
    "description": "Answers questions about stock by running SQL queries against the inventory database",
    "skills": [{"name": "Query stock levels", "description": "Run a SQL query against the inventory database and summarize the stock levels it returns", "tags": ["sql", "analytics"]}],
    "score": 0.37912064119364597
  }
]
```

See [MCP Tool Search](./mcp_tool_search.md) for how to enable the virtual tools on a key.
