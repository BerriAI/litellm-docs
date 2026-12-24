import Image from '@theme/IdealImage';

# Cloud Agent Discovery

<SinceVersion v="1.117.0" />

See the agents in your AWS Bedrock AgentCore, Azure AI Foundry and Google Vertex AI accounts, and which of them are registered in LiteLLM.

## Overview

You save a read-only cloud key in LiteLLM and add the cloud account. LiteLLM lists its agents every five minutes. It only reads the list: it never calls an agent, and it adds one to LiteLLM only when you do.

## Find and add agents

Open **Agentic** > **Agents**, then the **Discovered** tab.

<Image
  img={require('../img/a2a_discovered_agents.png')}
  alt="The Discovered tab, listing each cloud agent, its account, the matching LiteLLM agent and when it was last seen"
  style={{width: '100%', display: 'block', margin: '0'}}
/>

The **LiteLLM agent** column tells you whether LiteLLM already has the agent:

| Value | Meaning |
|-------|---------|
| An agent name | That LiteLLM agent points to this cloud agent |
| A name marked **Possible** | That LiteLLM agent may be the same one, but LiteLLM cannot tell from its settings |
| **None found** | LiteLLM found no agent that points to it |
| **Couldn't check** | LiteLLM could not look up its own agents |

To add the agents that are missing:

1. Select **Unmatched** to see the agents marked **None found** or **Possible**.
2. Check that the agent is not already in LiteLLM. An agent registered behind a gateway address, or only in `model_list`, can still show **None found**.
3. Click **Add**. The **Add New Agent** form opens with the agent type, name and cloud ID filled in. Fill in the rest, including the credentials LiteLLM needs to call the agent.

Proxy admins can do everything on this tab. View-only admins can see the list and the accounts, but cannot add, sync, pause or turn scanning on or off. Other users do not see the tab.

## Before you start

Discovery needs a Postgres database, the same LiteLLM version on every server, and direct network access from every server to the cloud APIs. It does not use `HTTPS_PROXY` or a private certificate authority, and it does not run on the FIPS image. If your `DATABASE_URL` uses `sslmode=verify-ca` or `sslmode=verify-full`, set `sslrootcert` too, otherwise discovery stays off.

Create a key with this access in each cloud:

| Cloud | Values to save | Access |
|-------|----------------|--------|
| AWS | `aws_access_key_id`, `aws_secret_access_key`, and `aws_session_token` for temporary keys | `bedrock-agentcore:ListAgentRuntimes` and `bedrock-agentcore:GetAgentRuntime` |
| Azure | `tenant_id`, `client_id`, `client_secret` | `Microsoft.CognitiveServices/accounts/AIServices/agents/read` on the Foundry project |
| Google Cloud | `vertex_credentials`: a service account key as JSON, or the path of a key file that every server has | `resourcemanager.projects.get` and `aiplatform.reasoningEngines.list` |

Only saved keys work. Discovery does not support AWS roles, Google workload identity, Azure Government or Azure China, and it never falls back to the cloud access of the server itself.

## Turn it on

Add both settings and a credential to `config.yaml`, then restart the proxy. You can also save the credential in the Admin UI instead.

```yaml
general_settings:
  enable_resource_discovery: true
  show_discovery_tab: true

credential_list:
  - credential_name: finance-aws
    credential_values:
      aws_access_key_id: os.environ/FINANCE_AWS_KEY
      aws_secret_access_key: os.environ/FINANCE_AWS_SECRET
    credential_info: {}
```

`enable_resource_discovery` starts the scans and the API. `show_discovery_tab` adds the **Discovered** tab; leave it out to use only the API. Write `true` without quotes.

## Add an account

Accounts are added over the API, with a proxy admin key. The API calls each one a source. The first scan starts right away. Until you add one, the **Discovered** tab says **No cloud accounts yet**.

```bash
curl -X POST "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Finance",
    "provider": "aws_agentcore",
    "credential_name": "finance-aws",
    "account": "123456789012",
    "region": "us-east-1"
  }'
```

Each cloud needs its own fields:

| `provider` | Fields |
|------------|--------|
| `aws_agentcore` | `account` (the 12-digit account number) and `region` |
| `azure_foundry` | `account` (the subdomain of your Foundry endpoint) and `project` (the project name) |
| `vertex_ai` | `project`, `project_number` (as a string) and `region` |

To scan more or less often, set `interval_seconds` to a value from 60 to 604800. The default is 300.

## Sync, pause and stop

On the **Discovered** tab, **Sync** scans every account that is not paused. **Accounts** opens a panel with the status of each account, where you can sync, pause or resume one. The **Scanning** switch in the same panel turns all scans off or on, on every server. The list stays readable while scanning is off, and scanning stays off after a restart.

<Image
  img={require('../img/a2a_discovery_accounts.png')}
  alt="The Accounts panel, with the Scanning switch and each account's status, sync and pause buttons"
  style={{width: '100%', display: 'block', margin: '0'}}
/>

The same actions over the API:

```bash
# List the sources, with the id, revision and last result of each
curl "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"

# Pause one source; send "active" to resume it
curl -X PATCH "$LITELLM_BASE_URL/v1/agents/discovery/sources/$SOURCE_ID" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
  -H "Content-Type: application/json" \
  -d '{"revision": '"$REVISION"', "state": "paused"}'

# Stop every scan; POST /v1/agents/discovery/resume starts them again
curl -X POST "$LITELLM_BASE_URL/v1/agents/discovery/stop" \
  -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
```

To remove an account, send `"state": "retired"` instead. To change which account a source points to, retire it and add a new one.

## When a scan fails

A failed scan keeps the last list. The **Accounts** button shows how many accounts have a problem, and the panel shows the reason for each. LiteLLM tries again by itself and waits longer after each failure. If the cloud asks it to wait, **Sync** does not shorten that wait.

An agent that is no longer in the cloud moves to the **Removed** view after the next successful scan, and is deleted from the list after 30 days.

If an account shows **Access denied**, check that the credential still exists and has the access listed above. An account pauses itself after three crashes in a row (**Paused: sync keeps crashing**), or when the scan exceeds a size limit (**Paused: too many agents**). Resume it after you fix the cause. A scan also stops after five minutes, which is enough for roughly 800 AgentCore runtimes or 15,000 Foundry or Vertex AI agents. LiteLLM keeps retrying a bigger account but never shows a partial list.

## Upgrade and roll back

Upgrade every server and run the database migrations before you turn discovery on. Until its tables exist, discovery returns a 503 and the rest of the proxy works as usual.

To turn it off, remove both settings and restart. Your sources stay in the database.

:::warning If you use `--use_prisma_db_push`

An older LiteLLM version that starts with this flag drops the discovery tables and your sources. Before you roll back, set `DISABLE_SCHEMA_UPDATE=true` on the older servers. If `config.yaml` sets `general_settings.disable_prisma_schema_update`, set it to `true` there too, because it overrides the environment variable.

If the tables are already gone, start the new version once with `--use_prisma_db_push`, then add your sources again.

:::

## Control plane

The Admin UI of a control plane does not show the **Discovered** tab. Use the Admin UI or the API of the proxy that runs discovery.
