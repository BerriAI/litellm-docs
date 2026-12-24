---
description: Find the AI agents that run in your AWS, Azure, and Google Cloud accounts, and add the ones that are missing from LiteLLM.
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Discover agents in your cloud accounts

<SinceVersion v="1.118.0" />

:::info Beta

Cloud agent discovery is in [beta](./development_stages.md#beta). Its settings, API, and pages can change between releases.

:::

LiteLLM can list the AI agents in your cloud accounts and show you which ones aren't in LiteLLM. This page shows LiteLLM administrators how to turn on discovery, connect a cloud account, and add the agents that are missing.

Discovery supports Amazon Bedrock AgentCore, Azure AI Foundry, and Vertex AI Agent Engine.

## How discovery works

You create a read-only key in your cloud and save it in LiteLLM. Depending on your cloud, the key is an AWS access key, an Azure client secret, or a Google Cloud service account key. Every five minutes, LiteLLM uses the key to ask the cloud which agents exist.

For example, suppose that your AWS account has two agents, `billing-agent` and `claims-agent`, and you already added `claims-agent` to LiteLLM. The **Discovered** tab lists both agents. Next to `billing-agent`, it says **Not added**, so you know which one is missing.

LiteLLM uses the key only to list agents. It never uses the key to call an agent, and it never adds an agent for you.

The following screenshot shows the **Discovered** tab:

<Image
  img={require('../img/a2a_discovered_agents.png')}
  alt="The Discovered tab lists each cloud agent, its account, and the matching LiteLLM agent. Agents that are missing from LiteLLM show Not added."
  style={{width: '100%', maxWidth: '100%', display: 'block', margin: '0 0 1.5rem', border: '1px solid var(--ifm-color-emphasis-300)', borderRadius: '12px'}}
/>

## Before you begin

Make sure that you have the following:

- A LiteLLM key that has the [proxy admin](./proxy/access_control.md#global-proxy-roles) role.
- LiteLLM running on Linux, such as the official Docker image. On macOS and Windows, scans don't run.
- A PostgreSQL database connected to LiteLLM.
- The same LiteLLM version on every server, with the database migrations applied.
- Direct network access from every server to the cloud APIs.

Also check the [limitations](#limitations).

## Create a read-only key

In your cloud, create a key that can list agents and do nothing else. Don't give it permission to call agents.

<Tabs groupId="cloud">
<TabItem value="aws" label="AWS">

1. In the AWS console, [create an Identity and Access Management (IAM) policy](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_create-console.html) with the following JSON:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": [
           "bedrock-agentcore:ListAgentRuntimes",
           "bedrock-agentcore:GetAgentRuntime"
         ],
         "Resource": "*"
       }
     ]
   }
   ```

2. [Create an IAM user](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_users_create.html) and attach the policy to it.
3. [Create an access key](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html) for the user.
4. Copy the access key ID and the secret access key. You need them when you [save the key in LiteLLM](#save-the-key-in-litellm).

</TabItem>
<TabItem value="azure" label="Azure">

1. In the Azure portal, [create a custom role](https://learn.microsoft.com/en-us/azure/role-based-access-control/custom-roles) with the following data action:

   ```text
   Microsoft.CognitiveServices/accounts/AIServices/agents/read
   ```

2. [Register an application](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app).
3. [Create a client secret](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials) for the application.
4. On your Foundry project, [assign the custom role](https://learn.microsoft.com/en-us/azure/role-based-access-control/role-assignments-portal) to the application.
5. Copy the tenant ID, the client ID, and the client secret. You need them when you [save the key in LiteLLM](#save-the-key-in-litellm).

</TabItem>
<TabItem value="gcp" label="Google Cloud">

1. In the Google Cloud console, [create a custom role](https://cloud.google.com/iam/docs/creating-custom-roles) with the following permissions:

   ```text
   resourcemanager.projects.get
   aiplatform.reasoningEngines.list
   ```

2. [Create a service account](https://cloud.google.com/iam/docs/service-accounts-create) and grant it the custom role on your project.
3. [Create a JSON key](https://cloud.google.com/iam/docs/keys-create-delete) for the service account.
4. Keep the key file. You need it when you [save the key in LiteLLM](#save-the-key-in-litellm).

</TabItem>
</Tabs>

## Turn on discovery

On every LiteLLM server, do the following:

1. In `config.yaml`, add the discovery settings:

   ```yaml title="config.yaml"
   general_settings:
     enable_resource_discovery: true
     show_discovery_tab: true
   ```

   The `enable_resource_discovery` setting starts the scans and the API. The `show_discovery_tab` setting shows the **Discovered** tab in the Admin UI.

2. Restart LiteLLM.

## Save the key in LiteLLM

Save the read-only key in the Admin UI. LiteLLM encrypts the key, stores it in the database, and uses it on every server. If you use more than one cloud, repeat these steps for each key.

1. In the Admin UI navigation menu, click **Model Management**, and then click the **LLM Credentials** tab.
2. Click **Add Credential**.
3. For **Credential Name**, enter `aws-discovery`, `azure-discovery`, or `gcp-discovery`. You use this name when you connect the account.
4. Enter the key:

   <Tabs groupId="cloud">
   <TabItem value="aws" label="AWS">

   - **Provider**: select **Amazon Bedrock**.
   - **AWS Access Key ID**: enter the access key ID.
   - **AWS Secret Access Key**: enter the secret access key.

   </TabItem>
   <TabItem value="azure" label="Azure">

   - **Provider**: select **Azure AI Foundry (Studio)**.
   - **API Base**: enter your Foundry endpoint, such as `https://FOUNDRY_ACCOUNT.services.ai.azure.com/api/projects/PROJECT_NAME`.
   - **Tenant ID**: enter the tenant ID.
   - **Client ID**: enter the client ID of the application.
   - **Client Secret**: enter the client secret of the application.

   </TabItem>
   <TabItem value="gcp" label="Google Cloud">

   - **Provider**: select **Vertex AI (Anthropic, Gemini, etc.)**.
   - **Vertex Project**: enter your Google Cloud project ID.
   - **Vertex Location**: enter the region of the agent, such as `us-central1`.
   - **Vertex Credentials**: upload the JSON key file.

   </TabItem>
   </Tabs>

   Leave the other fields empty.

5. To save the key, click **Add Credential**.

### Save the key in config.yaml instead

If you keep your credentials in `config.yaml`, use this method instead of the Admin UI. On every LiteLLM server, do the following:

1. Set environment variables for the read-only key. If you run LiteLLM in Docker, pass the variables to the container.

   <Tabs groupId="cloud">
   <TabItem value="aws" label="AWS">

   ```bash
   export DISCOVERY_AWS_ACCESS_KEY_ID="ACCESS_KEY_ID"
   export DISCOVERY_AWS_SECRET_ACCESS_KEY="SECRET_ACCESS_KEY"
   ```

   Replace the following:

   - `ACCESS_KEY_ID`: the access key ID that you copied
   - `SECRET_ACCESS_KEY`: the secret access key that you copied

   </TabItem>
   <TabItem value="azure" label="Azure">

   ```bash
   export DISCOVERY_AZURE_TENANT_ID="TENANT_ID"
   export DISCOVERY_AZURE_CLIENT_ID="CLIENT_ID"
   export DISCOVERY_AZURE_CLIENT_SECRET="CLIENT_SECRET"
   ```

   Replace the following:

   - `TENANT_ID`: the tenant ID that you copied
   - `CLIENT_ID`: the client ID of the application
   - `CLIENT_SECRET`: the client secret of the application

   </TabItem>
   <TabItem value="gcp" label="Google Cloud">

   ```bash
   export DISCOVERY_GCP_KEY_JSON="$(cat KEY_FILE)"
   ```

   Replace `KEY_FILE` with the path to the JSON key file.

   </TabItem>
   </Tabs>

2. In `config.yaml`, add the read-only key as a credential. If you use more than one cloud, add each key to the same `credential_list`.

   <Tabs groupId="cloud">
   <TabItem value="aws" label="AWS">

   ```yaml title="config.yaml"
   credential_list:
     - credential_name: aws-discovery
       credential_values:
         aws_access_key_id: os.environ/DISCOVERY_AWS_ACCESS_KEY_ID
         aws_secret_access_key: os.environ/DISCOVERY_AWS_SECRET_ACCESS_KEY
       credential_info: {}
   ```

   </TabItem>
   <TabItem value="azure" label="Azure">

   ```yaml title="config.yaml"
   credential_list:
     - credential_name: azure-discovery
       credential_values:
         tenant_id: os.environ/DISCOVERY_AZURE_TENANT_ID
         client_id: os.environ/DISCOVERY_AZURE_CLIENT_ID
         client_secret: os.environ/DISCOVERY_AZURE_CLIENT_SECRET
       credential_info: {}
   ```

   </TabItem>
   <TabItem value="gcp" label="Google Cloud">

   ```yaml title="config.yaml"
   credential_list:
     - credential_name: gcp-discovery
       credential_values:
         vertex_credentials: os.environ/DISCOVERY_GCP_KEY_JSON
       credential_info: {}
   ```

   </TabItem>
   </Tabs>

3. Restart LiteLLM.

## Connect a cloud account

To tell LiteLLM which account to scan and which key to use, connect the account. You can connect an account only through the API.

To connect an account, do the following:

1. Set your LiteLLM URL and admin key:

   ```bash
   export LITELLM_BASE_URL="http://localhost:4000"
   export LITELLM_ADMIN_KEY="ADMIN_KEY"
   ```

   Replace `ADMIN_KEY` with your LiteLLM key that has the proxy admin role. If LiteLLM runs somewhere else, also change the URL.

2. Connect the account:

   <Tabs groupId="cloud">
   <TabItem value="aws" label="AWS">

   ```bash
   curl -X POST "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "name": "aws-production",
       "provider": "aws_agentcore",
       "credential_name": "aws-discovery",
       "account": "ACCOUNT_ID",
       "region": "REGION"
     }'
   ```

   Replace the following:

   - `ACCOUNT_ID`: your 12-digit AWS account number
   - `REGION`: the AWS Region to scan, such as `us-east-1`

   </TabItem>
   <TabItem value="azure" label="Azure">

   ```bash
   curl -X POST "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "name": "azure-production",
       "provider": "azure_foundry",
       "credential_name": "azure-discovery",
       "account": "FOUNDRY_ACCOUNT",
       "project": "PROJECT_NAME"
     }'
   ```

   Replace the following with values from your Foundry endpoint, `https://FOUNDRY_ACCOUNT.services.ai.azure.com/api/projects/PROJECT_NAME`:

   - `FOUNDRY_ACCOUNT`: the first part of the endpoint's address
   - `PROJECT_NAME`: the name of the project

   </TabItem>
   <TabItem value="gcp" label="Google Cloud">

   ```bash
   curl -X POST "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
     -H "Content-Type: application/json" \
     -d '{
       "name": "gcp-production",
       "provider": "vertex_ai",
       "credential_name": "gcp-discovery",
       "project": "PROJECT_ID",
       "project_number": "PROJECT_NUMBER",
       "region": "REGION"
     }'
   ```

   Replace the following:

   - `PROJECT_ID`: your Google Cloud project ID
   - `PROJECT_NUMBER`: your project number, in quotation marks
   - `REGION`: the region to scan, such as `us-central1`

   </TabItem>
   </Tabs>

   If you gave the key a different name, change `credential_name` to match.

   The response contains the account that you connected and its `source_id`. The first scan starts within a few seconds.

3. In the Admin UI navigation menu, click **Agentic&nbsp;<span aria-label="and then">&gt;</span> Agents**, and then click the **Discovered** tab.
4. Click **Cloud accounts**. When the first scan finishes, the account shows **Scanned just now**. If the account shows an error, see [Troubleshoot](#troubleshoot).

To scan another region or project, connect it as another account.

By default, LiteLLM scans each account every 300 seconds. To use a different interval, add `interval_seconds` to the request, and set it to a value from 60 to 604800.

## Find missing agents

To see only the agents that are missing from LiteLLM, do the following:

1. In the Admin UI navigation menu, click **Agentic&nbsp;<span aria-label="and then">&gt;</span> Agents**, and then click the **Discovered** tab.
2. Click **Filters**.
3. For **Status**, select **Not added**.
4. Click **Apply Filters**.

You can also filter by cloud and by account.

The **LiteLLM agent** column shows one of the following values:

| Value | Meaning |
|-------|---------|
| An agent or model name | LiteLLM already has this agent. A **Model** tag means that you added it as a model. |
| **Not added** | LiteLLM doesn't have this agent, or can't recognize it. |
| **Couldn't check** | LiteLLM couldn't read its own list of agents. |

An agent that you already have can show **Not added** in the following cases:

- Its URL in LiteLLM is your own gateway, such as `https://agents.example.com/support`, which forwards to the agent in your cloud. LiteLLM sees only the gateway's URL.
- You added it through a wildcard model, such as `bedrock/*`.

Only administrators can see the **Discovered** tab. Administrators who have view-only access can't change anything on it.

## Control who can call an agent

Decide who can call your agents before you add them. By default, a [virtual key](./proxy/virtual_keys.md) can call every agent if neither the key nor its team has agent rules.

To block agents until you give access, add the following setting to `general_settings` in `config.yaml`, and then restart LiteLLM. The setting doesn't apply to keys that have the proxy admin role.

```yaml title="config.yaml"
general_settings:
  agent_access_default_deny: true
```

To give a team or a key access to an agent, see [Agent access](./proxy/access_management/agents.md).

## Optional: Save a key that can call agents

The read-only key can't call agents. To let LiteLLM call an agent with its own key, save a second key:

1. In your cloud, create a second key in the same way that you [created the read-only key](#create-a-read-only-key). Give it only the following access:

   <Tabs groupId="cloud">
   <TabItem value="aws" label="AWS">

   Use the following policy:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "bedrock-agentcore:InvokeAgentRuntime",
         "Resource": [
           "AGENT_ARN",
           "AGENT_ARN/*"
         ]
       }
     ]
   }
   ```

   Replace `AGENT_ARN` with the Amazon Resource Name (ARN) of the agent. Keep both lines. If you leave out the second line, calls to the agent fail with a `403` error.

   </TabItem>
   <TabItem value="azure" label="Azure">

   Instead of the custom role, assign the built-in **Foundry User** role on your Foundry account.

   </TabItem>
   <TabItem value="gcp" label="Google Cloud">

   Use a custom role that has the following permissions:

   ```text
   aiplatform.reasoningEngines.get
   aiplatform.reasoningEngines.query
   ```

   </TabItem>
   </Tabs>

2. [Save the key in LiteLLM](#save-the-key-in-litellm) in the same way that you saved the read-only key. For **Credential Name**, enter a different name, such as `agent-calls`.

## Add an agent

After you add an agent, anyone with access to it can call it through LiteLLM. To add an agent, do the following:

1. In the Admin UI, on the **Discovered** tab, find the agent, and then click **Add**.
2. In the **Add agent** dialog, check the name. If LiteLLM might already have the agent, the dialog tells you which one to check.
3. Optional: For **Credential**, select the [credential that can call the agent](#optional-save-a-key-that-can-call-agents). The list doesn't include credentials that you use for discovery or that belong to another cloud provider.
4. Click **Add agent**.

<Image
  img={require('../img/a2a_add_discovered_agent.png')}
  alt="The Add agent dialog, with the agent's name and an optional credential"
  style={{width: '100%', maxWidth: '447px', display: 'block', margin: '0 0 1.5rem', border: '1px solid var(--ifm-color-emphasis-300)', borderRadius: '12px'}}
/>

If you don't select a credential, LiteLLM still adds the agent. When someone calls it, LiteLLM uses the server's own cloud access, if the server has any.

To set anything else, such as the agent's description, click **More options** before you select a credential.

## Manage scans

You can manage scans in the Admin UI or with the API.

### Manage scans in the Admin UI

On the **Discovered** tab, you can do the following:

- To scan every connected account immediately, click **Refresh**.
- To scan one account immediately, click **Cloud accounts**. In the **Actions** menu of the account, click **Scan now**.
- To pause or resume one account, click **Cloud accounts**. In the **Actions** menu of the account, click **Pause** or **Resume**.
- To stop or restart all scans, click **Cloud accounts**, and then click the **Scanning** toggle.

When scanning is off, you can still see the agents from the last scan.

The following screenshot shows the connected accounts:

<Image
  img={require('../img/a2a_discovery_accounts.png')}
  alt="The Cloud accounts panel, with the Scanning toggle and the status of each account"
  style={{width: '100%', maxWidth: '445px', display: 'block', margin: '0 0 1.5rem', border: '1px solid var(--ifm-color-emphasis-300)', borderRadius: '12px'}}
/>

### Manage scans with the API

To pause, resume, or remove an account, do the following:

1. Get the account's `source_id` and `revision`:

   ```bash
   curl "$LITELLM_BASE_URL/v1/agents/discovery/sources" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY"
   ```

2. Change the account's state:

   ```bash
   curl -X PATCH "$LITELLM_BASE_URL/v1/agents/discovery/sources/SOURCE_ID" \
     -H "Authorization: Bearer $LITELLM_ADMIN_KEY" \
     -H "Content-Type: application/json" \
     -d '{"revision": REVISION, "state": "STATE"}'
   ```

   Replace the following:

   - `SOURCE_ID` and `REVISION`: the values from the previous step
   - `STATE`: `paused` to pause the account, `active` to resume it, or `retired` to remove it

To stop every scan with the API, send a `POST` request to `/v1/agents/discovery/stop`. To start them again, send one to `/v1/agents/discovery/resume`.

## Turn off discovery

Remove `enable_resource_discovery` and `show_discovery_tab` from `config.yaml`, and then restart LiteLLM. LiteLLM keeps your connected accounts in the database, so they come back if you turn on discovery again.

:::warning

If you use `--use_prisma_db_push`, set `DISABLE_SCHEMA_UPDATE=true` before you go back to a LiteLLM version earlier than 1.117.0. Otherwise, the earlier version deletes your connected accounts. If `config.yaml` has `general_settings.disable_prisma_schema_update`, set it to `true` too, because it overrides the environment variable.

:::

## Troubleshoot

If a scan fails, LiteLLM keeps the last list and tries again. To see the reason, click **Cloud accounts**. The following table lists common problems and what to do about them:

| Problem | What to do |
|---------|------------|
| **Access denied** | Check that the saved key still exists and has the [permissions to list agents](#create-a-read-only-key). In Azure, a role assignment can take several minutes to apply. |
| **Account or project not found** | Check the account, project, and region that you connected. |
| **Paused: scan keeps crashing** | The scan crashed three times in a row. Check the LiteLLM logs, and then resume the account. |
| **Paused: too many agents** | The account has more agents than a scan can hold. Reduce the number of agents, and then resume the account. |
| An agent is missing from the list | The agent might no longer be in your cloud. To check, set the **Status** filter to **Removed from cloud**. LiteLLM deletes removed agents from the list after 30 days. |
| Discovery returns an HTTP `503` error | The database migrations haven't run. Run them, and then try again. |
| Discovery stays off | If `DATABASE_URL` uses `sslmode=verify-ca` or `sslmode=verify-full`, also set `sslrootcert`. |

## Limitations

- Discovery works only with saved keys. It doesn't support AWS roles, Workload Identity Federation in Google Cloud, or the server's own cloud access.
- Discovery doesn't support Azure Government or Azure China.
- Discovery doesn't use `HTTPS_PROXY` or a private certificate authority, and it doesn't run on the FIPS image.
- A scan stops after five minutes. That's enough time for about 800 AgentCore agents, or 15,000 Foundry or Vertex AI agents.
- You can't manage discovery through the [Global Control Plane](./proxy/global_control_plane.md) API. Use the Admin UI or the API of the proxy that runs discovery.

## What's next

- To call the agents that you added, see [Invoking A2A Agents](./a2a_invoking_agents.md).
- To track what the agents cost, see [Agent cost tracking](./a2a_cost_tracking.md).
