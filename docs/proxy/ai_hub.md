---
keywords: [gateway ai hub, model hub, ai hub]
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# AI Hub

Share models and agents with your organization. Show developers what's available without needing to rebuild them.

<SinceVersion v="1.74.3-stable" />

## Overview

Admin can select models/agents to expose on public AI hub → Users go to the public url and see what's available. 

<Image
  img={require('../../img/final_public_model_hub_view.png')}
  dark={require('../../img/final_public_model_hub_view_dark.png')}
  alt="Public AI Hub listing the models an admin has made public"
/>

## Models

### How to use

#### 1. Go to the Admin UI

Navigate to the AI Hub page in the Admin UI (`PROXY_BASE_URL/ui/?login=success&page=model-hub-table`). The **Model Hub** tab lists your models and the **Public** column shows whether each one is public.

<Image
  img={require('../../img/model_hub_admin_view.png')}
  dark={require('../../img/model_hub_admin_view_dark.png')}
  alt="AI Hub page in the Admin UI with the Select Models to Make Public button"
/>

#### 2. Select the models you want to expose

Click on `Select Models to Make Public` and select the models you want to expose, then click `Next`.

<Image
  img={require('../../img/make_public_modal.png')}
  dark={require('../../img/make_public_modal_dark.png')}
  alt="Make Models Public dialog with models selected"
/>

#### 3. Confirm the changes

Review the list and click `Make Public`.

<Image
  img={require('../../img/make_public_modal_confirmation.png')}
  dark={require('../../img/make_public_modal_confirmation_dark.png')}
  alt="Confirmation step listing the models that will be made public"
/>

#### 4. Success! 

Go to the public url (`PROXY_BASE_URL/ui/model_hub_table`) and see available models. 

<Image
  img={require('../../img/final_public_model_hub_view.png')}
  dark={require('../../img/final_public_model_hub_view_dark.png')}
  alt="Public AI Hub listing the models an admin has made public"
/>

### Publish models from config.yaml

`litellm_settings.public_model_groups` is the list behind the Admin UI flow above. Each entry is a `model_name` from your `model_list`, and only the listed model groups appear on the public AI Hub, so a new model stays off the hub until you add it.

```yaml
model_list:
  - model_name: gpt-6.3-astra
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/claude-sonnet-5-6
      api_key: os.environ/ANTHROPIC_API_KEY

litellm_settings:
  public_model_groups: ["gpt-6.3-astra"]
```

The Admin UI flow and `POST /model_group/make_public` (body `{"model_groups": [...]}`) replace the whole list and store it in the database, which needs `STORE_MODEL_IN_DB=True`. When `config.yaml` sets `public_model_groups`, the file owns the key and those writes are refused, as described in [config.yaml vs database settings](./configs.md#configyaml-vs-database-settings).

### Publish every model

<SinceVersion v="1.118.0" />

Set the list to `["*"]` to publish every model group the proxy serves, so new models show up on the hub without anyone adding them.

```yaml
litellm_settings:
  public_model_groups: ["*"]
```

A wildcard route such as `openai/*` is listed as the concrete model names it serves, never as the pattern. Three kinds of model stay off the hub under `*`: a model with `model_info.discoverable: false` ([Hide a model from `/v1/models`](./model_discovery.md#hide-a-model-from-v1models)), a model that belongs to a team (`model_info.team_id`), and a model group whose deployments are all paused. A name listed next to `*`, as in `["*", "internal-model"]`, is published even when `*` alone would leave it out.

`*` is the only wildcard. A pattern such as `gpt-*` is treated as a literal model name. While `*` is set, the Admin UI shows that every model group is public and disables `Select Models to Make Public`, so edit the config to go back to a fixed list.

:::warning

The endpoints behind the public AI Hub need no API key, including when the hub page itself is set to require a login. With `["*"]`, anyone who can reach the proxy can read the name, provider, pricing, token limits, and latest health status of every published model group. Use an explicit list if any model must stay private.

:::

### API Endpoints

Neither endpoint requires an API key.

- `GET /public/model_hub` – returns the list of public model groups.
- `GET /public/model_hub/info` – returns metadata (docs title, version, useful links) for the public model hub. `publishes_every_model_group` is `true` when `public_model_groups` contains `*`.

## Agents

<SinceVersion v="1.80.0-stable.1" />

Share pre-built agents (A2A spec) across your organization. Users can discover and use agents without rebuilding them.

[**Demo Video**](https://drive.google.com/file/d/1r-_Rtiu04RW5Fwwu3_eshtA1oZtC3_DH/view?usp=sharing)

### 1. Create an agent

Create an agent that follows the [A2A spec](https://a2a.dev/). In the Admin UI, go to **Agentic** > **Agents** and click `Add New Agent`.

<Tabs>
<TabItem value="ui" label="UI">

<Image
  img={require('../../img/add_agent.png')}
  dark={require('../../img/add_agent_dark.png')}
  alt="Add New Agent dialog in the Admin UI"
/>

</TabItem>
<TabItem value="api" label="API">
```bash
curl -X POST 'http://0.0.0.0:4000/v1/agents' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data '{
  "agent_name": "hello-world-agent",
  "agent_card_params": {
    "protocolVersion": "1.0",
    "name": "Hello World Agent",
    "description": "Just a hello world agent",
    "url": "http://localhost:9999/",
    "version": "1.0.0",
    "defaultInputModes": ["text"],
    "defaultOutputModes": ["text"],
    "capabilities": {
      "streaming": true
    },
    "skills": [
      {
        "id": "hello_world",
        "name": "Returns hello world",
        "description": "just returns hello world",
        "tags": ["hello world"],
        "examples": ["hi", "hello world"]
      }
    ]
  }
}'
```

**Expected Response**

```json
{
  "agent_id": "123e4567-e89b-12d3-a456-426614174000",
  "agent_name": "hello-world-agent",
  "agent_card_params": {
    "protocolVersion": "1.0",
    "name": "Hello World Agent",
    "description": "Just a hello world agent",
    "url": "http://localhost:9999/",
    "version": "1.0.0",
    "defaultInputModes": ["text"],
    "defaultOutputModes": ["text"],
    "capabilities": {
      "streaming": true
    },
    "skills": [
      {
        "id": "hello_world",
        "name": "Returns hello world",
        "description": "just returns hello world",
        "tags": ["hello world"],
        "examples": ["hi", "hello world"]
      }
    ]
  },
  "created_at": "2025-11-15T10:30:00Z",
  "created_by": "user123"
}
```

</TabItem>
</Tabs>

### 2. Make agent public

Make the agent discoverable on the AI Hub.

<Tabs>
<TabItem value="ui" label="UI">

Navigate to the AI Hub page and select the **Agent Hub** tab.

<Image
  img={require('../../img/ai_hub_with_agents.png')}
  dark={require('../../img/ai_hub_with_agents_dark.png')}
  alt="Agent Hub tab on the AI Hub page listing agents"
/>

Click on `Select Agents to Make Public`, select the agents you want to expose, and click `Next`, then `Make Public`.

<Image
  img={require('../../img/make_agents_public.png')}
  dark={require('../../img/make_agents_public_dark.png')}
  alt="Make Agents Public dialog with agents selected"
/>

</TabItem>
<TabItem value="api" label="API">

**Option 1: Make single agent public**

```bash
curl -X POST 'http://0.0.0.0:4000/v1/agents/123e4567-e89b-12d3-a456-426614174000/make_public' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json'
```

**Option 2: Make multiple agents public**


```bash
curl -X POST 'http://0.0.0.0:4000/v1/agents/make_public' \
--header 'Authorization: Bearer <your-master-key>' \
--header 'Content-Type: application/json' \
--data '{
  "agent_ids": [
    "123e4567-e89b-12d3-a456-426614174000",
    "123e4567-e89b-12d3-a456-426614174001"
  ]
}'
```

**Expected Response**

```json
{
  "message": "Successfully updated public agent groups",
  "public_agent_groups": [
    "123e4567-e89b-12d3-a456-426614174000"
  ],
  "updated_by": "user123"
}
```

</TabItem>

</Tabs>



### 3. View public agents

Users can now discover the agent via the public endpoint.

<Tabs>
<TabItem value="ui" label="UI">

<Image
  img={require('../../img/public_agent_hub.png')}
  dark={require('../../img/public_agent_hub_dark.png')}
  alt="Public AI Hub showing the Agent Hub tab"
/>

</TabItem>
<TabItem value="api" label="API">

```bash
curl -X GET 'http://0.0.0.0:4000/public/agent_hub' \
--header 'Authorization: Bearer <user-api-key>'
```

**Expected Response**

```json
[
  {
    "protocolVersion": "1.0",
    "name": "Hello World Agent",
    "description": "Just a hello world agent",
    "url": "http://localhost:9999/",
    "version": "1.0.0",
    "defaultInputModes": ["text"],
    "defaultOutputModes": ["text"],
    "capabilities": {
      "streaming": true
    },
    "skills": [
      {
        "id": "hello_world",
        "name": "Returns hello world",
        "description": "just returns hello world",
        "tags": ["hello world"],
        "examples": ["hi", "hello world"]
      }
    ]
  }
]
```

</TabItem>
</Tabs>


## MCP Servers

### How to use

#### 1. Add MCP Server

Go here for instructions: [MCP Overview](../mcp#adding-your-mcp)


#### 2. Make MCP server public

<Tabs>
<TabItem value="ui" label="UI">

Navigate to the AI Hub page (`PROXY_BASE_URL/ui/?login=success&page=model-hub-table`) and select the **MCP Hub** tab. Click on `Manage MCP Hub Visibility`, select the servers you want to expose, click `Next`, then `Save Publication List`.

<Image
  img={require('../../img/mcp_server_on_ai_hub.png')}
  dark={require('../../img/mcp_server_on_ai_hub_dark.png')}
  alt="MCP Hub tab on the AI Hub page listing MCP servers"
/>

</TabItem>
<TabItem value="api" label="API">

```bash
curl -L -X POST 'http://localhost:4000/v1/mcp/make_public' \
-H "Authorization: Bearer $LITELLM_API_KEY" \ 
-H 'Content-Type: application/json' \
-d '{"mcp_server_ids":["e856f9a3-abc6-45b1-9d06-62fa49ac293d"]}'
```

</TabItem>
</Tabs>


#### 3. View public MCP servers

Users can now discover the MCP server via the public endpoint (`PROXY_BASE_URL/ui/model_hub_table`)

<Tabs>
<TabItem value="ui" label="UI">

<Image
  img={require('../../img/mcp_on_public_ai_hub.png')}
  dark={require('../../img/mcp_on_public_ai_hub_dark.png')}
  alt="Public AI Hub showing the MCP Hub tab"
/>

</TabItem>
<TabItem value="api" label="API">

```bash
curl -L -X GET 'http://0.0.0.0:4000/public/mcp_hub' \
-H "Authorization: Bearer $LITELLM_API_KEY"
```

**Expected Response**

```json
[
    {
        "server_id": "e856f9a3-abc6-45b1-9d06-62fa49ac293d",
        "name": "deepwiki-mcp",
        "alias": null,
        "server_name": "deepwiki-mcp",
        "url": "https://mcp.deepwiki.com/mcp",
        "transport": "http",
        "spec_path": null,
        "auth_type": "none",
        "mcp_info": {
            "server_name": "deepwiki-mcp",
            "description": "free mcp server "
        }
    },
    {
        "server_id": "a634819f-3f93-4efc-9108-e49c5b83ad84",
        "name": "deepwiki_2",
        "alias": "deepwiki_2",
        "server_name": "deepwiki_2",
        "url": "https://mcp.deepwiki.com/mcp",
        "transport": "http",
        "spec_path": null,
        "auth_type": "none",
        "mcp_info": {
            "server_name": "deepwiki_2",
            "mcp_server_cost_info": null
        }
    },
    {
        "server_id": "33f950e4-2edb-41fa-91fc-0b9581269be6",
        "name": "edc_mcp_server",
        "alias": "edc_mcp_server",
        "server_name": "edc_mcp_server",
        "url": "http://lelvdckdputildev.itg.ti.com:8085/api/mcp",
        "transport": "http",
        "spec_path": null,
        "auth_type": "none",
        "mcp_info": {
            "server_name": "edc_mcp_server",
            "mcp_server_cost_info": null
        }
    }
]
```

</TabItem>
</Tabs>