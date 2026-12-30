---
title: "GitHub Copilot with LiteLLM: Gateway Setup"
sidebar_label: "GitHub Copilot"
description: "Use GitHub Copilot models via the LiteLLM AI Gateway or Python SDK, with each user on their own Copilot plan, for Chat Completions, Responses, embeddings."
---

import Image from '@theme/IdealImage';
import ThemedVideo from '@site/src/components/ThemedVideo';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# GitHub Copilot

Use [GitHub Copilot](https://docs.github.com/en/copilot) models via the LiteLLM gateway or the Python SDK. LiteLLM supports Chat Completions, Responses, Embeddings and Anthropic Messages.

Choose per-user GitHub OAuth for individual Copilot plans, or [GitHub App authentication](#github-app-authentication) for backend services billed to an organization. Your GitHub Copilot plan determines which models you can use, and each model supports specific endpoints. See [supported endpoints and models](#supported-endpoints-and-models)

:::tip

LiteLLM can also make use of Claude and ChatGPT (Codex) subscriptions. For a comparison of the three subscriptions see [Claude, Codex and Copilot subscriptions](/docs/subscriptions).

:::

## Set up the gateway

An admin adds the model and a **Per-user GitHub OAuth** credential once. Each user then connects their GitHub account from the dashboard prior to making requests.

### 1. Admin: create the credential

Open **Models + Endpoints** > **LLM Credentials** in the LiteLLM dashboard and click **Add Credential**. Select **GitHub Copilot** as the provider and enter `github-copilot` as the **Credential Name**. Select **Per-user GitHub OAuth** under **Auth Type** for this dashboard flow. For service applications, select [GitHub App](#github-app-authentication) instead. Click **Add Credential**

Leave **GitHub host** blank if your users are signing in on github.com. If you're using GitHub Enterprise Cloud with data residency then enter your `SUBDOMAIN.ghe.com` host (e.g. `octocorp.ghe.com`). LiteLLM will then send the sign in to `https://SUBDOMAIN.ghe.com`, the user lookup to `https://api.SUBDOMAIN.ghe.com` and the model requests only to `https://copilot-api.SUBDOMAIN.ghe.com`. Each credential has its own host so one gateway can serve a github.com credential and a GHE.com credential side by side. GitHub Enterprise Server hosts are not accepted as Copilot isn't available on GitHub Enterprise Server. Changing the host of a credential will drop all the user connections on it and the users will have to reconnect on the new host.

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_credential.png')} dark={require('../../img/github_copilot_credential_dark.png')} alt="Create a per-user GitHub OAuth credential in LiteLLM" width={656} height={585} />
</div>

### 2. Admin: add the model

Open **Add Model**, select **GitHub Copilot** as the provider and pick a model from **LiteLLM Model Name(s)** (e.g. `github_copilot/claude-sonnet-5.5`). Under **Model Mappings** set **Public Model Name** to the name that the user will be requesting (e.g. `claude-copilot`). Under **Existing Credentials** select `github-copilot` then click **Add Model**.

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_add_model.png')} dark={require('../../img/github_copilot_add_model_dark.png')} alt="Add a GitHub Copilot model with the saved credential in LiteLLM" width={1096} height={935} />
</div>

:::note

Claude Code and Claude Desktop will only accept model names that start with `claude-` or `anth-` so if you're using a model from those apps give it a public name that starts with `claude-copilot`. Other apps can use any name they like.

:::

<details>
<summary>Use config.yaml to add the model</summary>

If you manage models in `config.yaml`, create the credential in the dashboard and reference it from the model:

```yaml showLineNumbers keep-model-ids title="config.yaml"
model_list:
  - model_name: claude-copilot
    litellm_params:
      model: github_copilot/claude-sonnet-5.5
      litellm_credential_name: github-copilot
```

</details>

### 3. User: connect your GitHub account

Sign in to the LiteLLM dashboard and open **Models + Endpoints** > **LLM Credentials**. Under **Your connections**, find `github-copilot` and click **Connect**

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_llm_credentials.png')} dark={require('../../img/github_copilot_llm_credentials_dark.png')} alt="Connect a GitHub account from Your connections in LiteLLM" width={1096} height={418} />
</div>

LiteLLM has a GitHub verification code. Open the link that it shows (https://github.com/login/device for github.com or https://SUBDOMAIN.ghe.com/login/device for a GHE.com credential), enter the code and then approve the request with the GitHub account that has your Copilot plan.

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_connect.png')} dark={require('../../img/github_copilot_connect_dark.png')} alt="GitHub verification code and sign-in link in LiteLLM" width={504} height={338} />
</div>

When GitHub approves the request the status changes to **Connected** with your GitHub username. All requests you make to the model via this credential will now be using your own Copilot access. If you haven't connected yet or if GitHub later rejects your saved connection then the requests will return a 401 which will prompt you to connect again from this page.

This recording goes through steps 1 to 3 in the dashboard, from the creation of the credential right through to the GitHub verification code.

<ThemedVideo
  src={require('../../img/github_copilot_setup_flow.mp4')}
  dark={require('../../img/github_copilot_setup_flow_dark.mp4')}
  poster={require('../../img/github_copilot_setup_flow_poster.png')}
  darkPoster={require('../../img/github_copilot_setup_flow_poster_dark.png')}
  title="Walkthrough: create the GitHub Copilot credential, add the model, connect a GitHub account"
/>

### 4. User: send requests

Point your app at the gateway and sign in the way your organisation has configured it. The requests have to come from the same LiteLLM user that connected to GitHub. For Claude Code set `ANTHROPIC_BASE_URL` to the gateway URL and `ANTHROPIC_MODEL` to `claude-copilot`. For any app that's using the OpenAI API set the base URL to `https://litellm.example.com/v1` (i.e. the address of your gateway) and the model to `claude-copilot`.

```python showLineNumbers title="Send a chat request"
from openai import OpenAI

client = OpenAI(
    base_url="https://litellm.example.com/v1",
    api_key="<your LiteLLM sign-in token>",
)

response = client.chat.completions.create(
    model="claude-copilot",
    messages=[{"role": "user", "content": "Write a Python hello world"}],
)
print(response.choices[0].message.content)
```

## GitHub App authentication

<SinceVersion v="1.111.0" />

Set `github_copilot_auth_type: github_app` to authenticate a backend service with a GitHub App installation. LiteLLM creates and refreshes installation tokens without a user login. This works with Chat Completions, Responses, Embeddings, and the async Anthropic Messages API, subject to each model's endpoint support.

Create an App with the **Copilot Requests** organization permission set to **Read-only**, and install it in the organization that will pay for usage. The organization must allow Copilot requests from App installations. See [GitHub's server-to-server setup](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/server-to-server-tokens#other-services-and-ci-systems) for eligibility and policy requirements.

### Dashboard setup

Open **Models + Endpoints** > **LLM Credentials** > **Add Credential**. Select **Github Copilot**, choose **GitHub App** under **Auth Type**, and enter a credential name, the App client ID, and installation ID. Leave **GitHub host** empty for github.com.

Under **Private key (PEM)**, click **Click to Upload** and choose the PEM downloaded from your GitHub App's **Credentials** > **Key pairs** settings. Click **Add Credential**. The information icon beside each field explains where its value comes from.

<div className="docs-screenshot">
  <Image img={require('../../img/github-copilot-app-after.jpg')} alt="Upload a GitHub App PEM in the existing LiteLLM credential form" width={1280} height={842} />
</div>

This uses the same file-upload and encrypted credential storage flow as Vertex AI service-account credentials. It requires a configured LiteLLM database, with no PEM mount or Enterprise secret-manager integration. Use HTTPS for the dashboard and credential API. The browser reads the selected file for submission, and LiteLLM encrypts the PEM before storing it. Credential readback is masked. The form shows a supplied-key status and does not show the saved PEM.

The existing proxy encryption key protects stored credentials. Keep `LITELLM_SALT_KEY` stable, high-entropy, shared across workers, and separate from the database and backups. LiteLLM falls back to its master key when no salt key is configured. Follow your deployment's credential-encryption and backup procedures. Encryption at rest does not protect against a compromised running proxy, which must use the private key to sign JWTs.

Open **Add Model**, select **Github Copilot**, and choose an available model. Set its public model name and select the saved App credential under **Existing Credentials**. Click **Add Model**. Applications call this alias with their LiteLLM virtual keys. No personal GitHub connection is required.

A model added this way stores only the credential name. Delete or reassign the model before deleting its App credential, since a GitHub Copilot model whose credential is missing uses the proxy's shared GitHub Copilot device login.

Create a separate named credential for each App, then attach each application's model deployment to the appropriate credential. To rotate a key, edit the credential and upload its replacement before revoking the old key in GitHub. Leaving the uploaded-key field unchanged preserves the saved key.

For a database credential created through the API, the form shows the GitHub Copilot name and logo. You can edit its settings without uploading another PEM. The saved key or secret reference stays in place. A PEM upload replaces any existing private-key secret reference. The dashboard only offers file upload, not a secret-reference field.

<div className="docs-screenshot">
  <Image img={require('../../img/github-copilot-app-edit.jpg')} alt="Edit a GitHub App credential while preserving its saved key and offering PEM upload for replacement" />
</div>

### Credential API

Administrators can use `POST /credentials` with `github_copilot_app_private_key` containing the PEM. The endpoint validates an unencrypted RSA private key of at least 2048 bits, up to 16 KiB, before saving it through LiteLLM's credential encryption. The private key is accepted in a named credential, not in inference request bodies.

```python title="Create an encrypted App credential"
import os
from pathlib import Path
import httpx

response = httpx.post(
    os.environ["LITELLM_URL"] + "/credentials",
    headers={"Authorization": "Bearer " + os.environ["LITELLM_MASTER_KEY"]},
    json={
        "credential_name": "copilot-service-a",
        "credential_values": {
            "github_copilot_auth_type": "github_app",
            "github_copilot_app_id": os.environ["COPILOT_SERVICE_A_CLIENT_ID"],
            "github_copilot_app_installation_id": os.environ["COPILOT_SERVICE_A_INSTALLATION_ID"],
            "github_copilot_app_private_key": Path(os.environ["COPILOT_PEM_FILE"]).read_text(),
        },
        "credential_info": {"custom_llm_provider": "github_copilot"},
    },
    timeout=30,
)
response.raise_for_status()
```

`COPILOT_PEM_FILE` is read by this administrator's script, not by the proxy. Attach `litellm_credential_name: copilot-service-a` to a deployment through `POST /model/new` or YAML. Use `PATCH /credentials/copilot-service-a` with a replacement `github_copilot_app_private_key` in `credential_values` and `credential_info: {}` to rotate it. Do not log the request body.

If the credential uses a private-key secret reference, also send `credential_values_to_delete: ["github_copilot_app_private_key_ref"]` in the PATCH body. The dashboard handles this replacement automatically.

### Server-managed configuration and SDK secrets

For deployments managed entirely through YAML or the SDK, secret references remain available. The dashboard uses PEM upload only. Store the App's RSA PEM private key in a secret manager or mount it read-only into the proxy container. The example uses a mounted secret at `/run/secrets/copilot-service-a.pem`. Only the proxy service account should be able to read it. Keep PEM contents out of YAML and inference requests. Store uploaded keys through the credential API so they are encrypted.

```yaml showLineNumbers keep-model-ids title="config.yaml"
credential_list:
  - credential_name: copilot-service-a
    credential_values:
      github_copilot_auth_type: github_app
      github_copilot_app_id: os.environ/COPILOT_SERVICE_A_CLIENT_ID
      github_copilot_app_installation_id: os.environ/COPILOT_SERVICE_A_INSTALLATION_ID
      github_copilot_app_private_key_ref: oidc/file//run/secrets/copilot-service-a.pem
    credential_info:
      custom_llm_provider: github_copilot
  - credential_name: copilot-service-b
    credential_values:
      github_copilot_auth_type: github_app
      github_copilot_app_id: os.environ/COPILOT_SERVICE_B_CLIENT_ID
      github_copilot_app_installation_id: os.environ/COPILOT_SERVICE_B_INSTALLATION_ID
      github_copilot_app_private_key_ref: oidc/file//run/secrets/copilot-service-b.pem
    credential_info:
      custom_llm_provider: github_copilot

model_list:
  - model_name: service-a-copilot
    litellm_params:
      model: github_copilot/claude-sonnet-5.5
      litellm_credential_name: copilot-service-a
      github_copilot_auth_type: github_app
      rpm: 30
      tpm: 30000
  - model_name: service-b-copilot
    litellm_params:
      model: github_copilot/claude-sonnet-5.5
      litellm_credential_name: copilot-service-b
      github_copilot_auth_type: github_app
      rpm: 10
      tpm: 10000

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
```

`github_copilot_app_id` accepts the App's client ID, which GitHub recommends for JWTs, or the numeric App ID as a number or a string. Use the installation ID for the target organization, not an organization ID. Set these values in the environment before starting the proxy.

Setting `github_copilot_auth_type: github_app` on each deployment as well as on its credential makes the deployment refuse calls when its named credential is deleted or fails to load. Without it, a GitHub Copilot deployment whose credential is missing uses the proxy's shared GitHub Copilot device login, the same as other GitHub Copilot deployments.

`github_copilot_app_private_key_ref` is a secret reference. It accepts `oidc/file/` paths within `LITELLM_OIDC_ALLOWED_CREDENTIAL_DIRS` (standard container secret directories, including `/run/secrets`, are allowed by default), `os.environ/VARIABLE_NAME`, or a secret name in your configured LiteLLM secret manager. The reference stays a reference until authentication runs. This reference field never accepts inline PEM. For this reference-based configuration, provision the secret on each worker and keep private keys out of client applications. Built-in external secret-manager integrations follow their existing Enterprise licensing.

Call the public alias with a LiteLLM virtual key. Restrict each application's key to its own model alias, and assign separate team or key budgets for usage tracking. The App IDs and private-key references belong in administrator-owned configuration. Request bodies cannot select or replace those values, and App deployments reject client API key and endpoint overrides.

Each deployment retains LiteLLM's rate-limit cooldown and monitoring behavior. Configure shared Redis when running multiple proxy workers so routing counters are shared. `rpm` and `tpm` above are example gateway limits, not GitHub quotas. Separate Apps isolate credentials, but do not guarantee separate organization-level Copilot quotas. GitHub attributes billing to the installation's organization. Use GitHub billing reports as the billing authority and LiteLLM usage records to attribute requests to your applications.

### Python SDK

Install the JWT signing dependencies alongside LiteLLM when using the SDK without proxy extras.

```bash
pip install litellm PyJWT cryptography
```

```python showLineNumbers keep-model-ids
import os
from litellm import completion

response = completion(
    model="github_copilot/claude-sonnet-5.5",
    messages=[{"role": "user", "content": "Reply with OK"}],
    github_copilot_auth_type="github_app",
    github_copilot_app_id=os.environ["COPILOT_SERVICE_A_CLIENT_ID"],
    github_copilot_app_installation_id=os.environ["COPILOT_SERVICE_A_INSTALLATION_ID"],
    github_copilot_app_private_key_ref="oidc/file//run/secrets/copilot-service-a.pem",
)
print(response.choices[0].message.content)
```

Pass the same authentication fields to `acompletion`, `responses`, `aresponses`, `embedding`, `aembedding`, or `anthropic.messages.acreate`. There are no process-wide App credential defaults, so a service can pass different App configurations concurrently.

### Token lifecycle and rotation

LiteLLM signs short-lived RS256 JWTs and requests only `organization_copilot_requests: read` when creating installation tokens. GitHub's token endpoint and Copilot endpoint come from the validated GitHub host. Authentication requests use LiteLLM's `ssl_verify` and CA bundle settings, such as `SSL_VERIFY` and `SSL_CERT_FILE`, and do not follow redirects. The provider pins the installation bearer token and the Copilot SDK integration ID on outbound model requests.

Each worker keeps a bounded in-memory token cache and coordinates concurrent refreshes within that worker. Tokens are refreshed on the next request when less than two minutes remain. Both wall-clock expiry and elapsed time are checked. Refresh failures return sanitized errors and never fall back to stored user credentials or expired tokens. Short failure cooldowns limit repeated mint attempts, and GitHub rate-limit responses produce retryable rate-limit errors. When GitHub rejects the installation token request with HTTP 401, 403, or 404, the call returns a 401, the router cools down that deployment, and Prometheus counts it as a deployment failure.

The cache separates hosts, Apps, installations, secret references, and uploaded key contents. Uploading a replacement key changes the cache identity as soon as a worker loads the updated credential. A cached token is served without reading a secret reference again, so a rotated mounted key or secret-manager value is used from the next token refresh, within about an hour, or after a worker restart. Secret-manager caching can add to that delay, so follow your backend's cache settings. Roll out the replacement key before revoking the old key. To terminate existing installation tokens immediately, use GitHub's revocation controls and restart workers, rather than relying on deleting a private key alone.

Uploaded private keys are encrypted in the credential database and held in process memory when loaded. Secret references use their existing backend. Installation tokens are not written to LiteLLM's disk token store, database, or Redis by this authentication flow. Keep production debug logging disabled and restrict access to process memory, mounted secrets, and any third-party logging callbacks you configure.

The default host is `github.com`. `github_copilot_host` also accepts the provider's existing `SUBDOMAIN.ghe.com` host format. GitHub Enterprise Server and arbitrary token or model URLs are rejected. Live validation for this feature used github.com. Confirm availability of App-authenticated Copilot in your data-residency deployment before rollout.

## Custom GitHub App for device login

Set `GITHUB_COPILOT_CLIENT_ID` to your own GitHub App's client ID when your organization does not allow the default Copilot sign-in app. Copilot only serves a custom App's logins when the App has the **Copilot Requests** organization permission set to **Read-only**. Without it, every model call fails, even models that work in your editor.

**1. Open your organization's GitHub Apps page** at `https://github.com/organizations/<your-org>/settings/apps` and click **Edit** on the App.

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_custom_app_step1.png')} alt="Click Edit on the GitHub App" />
</div>

**2. Click Permissions & events.**

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_custom_app_step2.png')} alt="Open Permissions and events" />
</div>

**3. Expand Organization permissions and set Copilot Requests to Access: Read-only.**

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_custom_app_step3.png')} alt="Set Copilot Requests to Read-only" />
</div>

**4. Click Save changes.**

<div className="docs-screenshot">
  <Image img={require('../../img/github_copilot_custom_app_step4.png')} alt="Click Save changes" />
</div>

**5. Accept the new permission on the installation.** GitHub asks the organization owner to approve it on the App's installation. Requests keep failing until they approve.

Copilot also checks which client sent the request. For a custom App, send `copilot-integration-id: copilot-developer-cli`. On versions that still send `vscode-chat`, add it to each GitHub Copilot model:

```yaml keep-model-ids
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: github_copilot/claude-sonnet-5
      extra_headers:
        copilot-integration-id: copilot-developer-cli
```

LiteLLM keeps a Copilot session for up to 24 hours on versions that store it in `api-key.json`. To use the new permission right away, delete that file next to the `access-token` file. Some models, such as `claude-opus-4.8`, are not offered to custom Apps at all.

## Supported endpoints and models

Use the `github_copilot/` prefix when configuring a model. Requests to the gateway use the public model name

| Endpoint | Example model |
|-------|-------|
| `/v1/chat/completions` | `github_copilot/claude-sonnet-5.5` |
| `/v1/messages` | `github_copilot/claude-sonnet-5.5` |
| `/v1/responses` | `github_copilot/gpt-5.3-codex` or `github_copilot/gpt-5.5` |
| `/v1/embeddings` | `github_copilot/text-embedding-3-small` |

These examples are from LiteLLM's model catalog. GitHub is what controls which models each account can use. A model that's outside of your plan will return an error from GitHub even if the gateway has it configured.

To serve up Responses or Embeddings, simply add a model for that endpoint using the same `github-copilot` credential (e.g. `github_copilot/gpt-5.3-codex` or `github_copilot/text-embedding-3-small`).

## Client headers

<SinceVersion v="1.116.0" />

LiteLLM identifies itself to Copilot with a set of client headers. Set these environment variables in the gateway or SDK process to change them. LiteLLM reads them on every request. An unset variable keeps the default, and a variable set to an empty string leaves its header out of the request. LiteLLM ignores spaces and newlines around a value, so a value of only whitespace also leaves its header out.

| Variable | Header | Default |
|-------|-------|-------|
| `GITHUB_COPILOT_INTEGRATION_ID` | `copilot-integration-id` | `vscode-chat`, or `copilot-developer-cli` when `GITHUB_COPILOT_CLIENT_ID` names your own GitHub App |
| `GITHUB_COPILOT_EDITOR_VERSION` | `editor-version` | `vscode/1.95.0` |
| `GITHUB_COPILOT_EDITOR_PLUGIN_VERSION` | `editor-plugin-version` | `copilot-chat/0.26.7` |
| `GITHUB_COPILOT_USER_AGENT` | `user-agent` | `GitHubCopilotChat/0.26.7` |
| `GITHUB_COPILOT_OPENAI_INTENT` | `openai-intent` | `conversation-panel` |
| `GITHUB_COPILOT_API_VERSION` | `x-github-api-version` | `2025-04-01` |
| `GITHUB_COPILOT_USER_AGENT_LIBRARY_VERSION` | `x-vscode-user-agent-library-version` | `electron-fetch` |

For example, set these before you start the gateway or your SDK application.

```bash
export GITHUB_COPILOT_EDITOR_VERSION=vscode/1.105.0
export GITHUB_COPILOT_USER_AGENT_LIBRARY_VERSION=
```

Every Copilot request then carries `editor-version: vscode/1.105.0` and no `x-vscode-user-agent-library-version` header, with the other client headers at their defaults.

An empty `GITHUB_COPILOT_USER_AGENT` leaves LiteLLM's value out, so the request carries the HTTP client's own `User-Agent` instead, which still names LiteLLM or the OpenAI Python SDK. On Chat Completions, Responses, and Anthropic Messages, a request's `extra_headers` still take precedence over these values for that request. Embeddings ignore `headers` and `extra_headers`, so these variables always apply there. Anthropic Messages always sends its own `openai-intent` and `x-github-api-version`, and GitHub App deployments always send `copilot-developer-cli` as `copilot-integration-id`, as [Request headers](#authentication-details) describes. These variables cover requests to the Copilot API only, so GitHub sign-in and the Copilot plan lookup keep sending their own fixed headers.

When `GITHUB_COPILOT_CLIENT_ID` names your own GitHub App, leave `GITHUB_COPILOT_INTEGRATION_ID` unset. Copilot serves that App's logins only as `copilot-developer-cli`, so Copilot rejects calls made with any other value.

## Latest model aliases

<SinceVersion v="1.109.0" />

`github_copilot/<family>-latest` names follow a model family as LiteLLM moves them to newer models, so your application keeps one model string. Use them like any other GitHub Copilot model name. LiteLLM sends GitHub Copilot the current target model and bills at that model's price. See [Latest model aliases](../model_latest_aliases.md) for how aliases work and the full list across providers.

| Alias | Model family |
| --- | --- |
| `github_copilot/gpt-luna-latest` | GPT Luna |
| `github_copilot/gpt-sol-latest` | GPT Sol |
| `github_copilot/gpt-terra-latest` | GPT Terra |
| `github_copilot/gpt-astra-latest` | GPT Astra |
| `github_copilot/claude-opus-latest` | Claude Opus |
| `github_copilot/claude-sonnet-latest` | Claude Sonnet |
| `github_copilot/claude-haiku-latest` | Claude Haiku |
| `github_copilot/claude-fable-latest` | Claude Fable |
| `github_copilot/grok-latest` | Grok |
| `github_copilot/kimi-latest` | Kimi |

## Usage with the LiteLLM Python SDK

By default, direct SDK calls run in your own process and sign in with one GitHub account. For a backend service, use the GitHub App configuration below. The first call starts GitHub's device flow in your terminal. LiteLLM saves the GitHub access token to `~/.config/litellm/github_copilot/access-token` and reuses it on later calls. On the gateway, a model with no **Per-user GitHub OAuth** or GitHub App credential uses this shared sign-in, read from the gateway host. Direct SDK calls use the full model name, including the `github_copilot/` prefix

<Tabs>
<TabItem value="chat" label="Chat Completions">

```python showLineNumbers keep-model-ids title="Chat Completions"
from litellm import completion

response = completion(
    model="github_copilot/claude-sonnet-5.5",
    messages=[{"role": "user", "content": "Write a Python hello world"}],
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="streaming" label="Streaming">

```python showLineNumbers keep-model-ids title="Stream a chat response"
from litellm import completion

stream = completion(
    model="github_copilot/claude-sonnet-5.5",
    messages=[{"role": "user", "content": "Write a Python hello world"}],
    stream=True,
)

for chunk in stream:
    if chunk.choices[0].delta.content is not None:
        print(chunk.choices[0].delta.content, end="")
```

</TabItem>
<TabItem value="responses" label="Responses">

```python showLineNumbers keep-model-ids title="Responses"
import asyncio

import litellm


async def main():
    response = await litellm.aresponses(
        model="github_copilot/gpt-5.3-codex",
        input="Write a Python hello world",
        max_output_tokens=500,
    )
    print(response)


asyncio.run(main())
```

</TabItem>
<TabItem value="messages" label="Anthropic Messages">

```python showLineNumbers keep-model-ids title="Anthropic Messages"
import asyncio

import litellm


async def main():
    response = await litellm.anthropic.messages.acreate(
        model="github_copilot/claude-sonnet-5.5",
        messages=[{"role": "user", "content": "Write a Python hello world"}],
        max_tokens=500,
    )
    print(response)


asyncio.run(main())
```

</TabItem>
<TabItem value="embeddings" label="Embeddings">

```python showLineNumbers title="Embeddings"
import litellm

response = litellm.embedding(
    model="github_copilot/text-embedding-3-small",
    input=["good morning from LiteLLM"],
)
print(response)
```

</TabItem>
</Tabs>

### Shared sign-in on GitHub Enterprise Cloud (GHE.com)

If your Copilot plan comes from a GitHub Enterprise Cloud tenant with data residency then point the shared sign-in at that tenant. Set both variables prior to the first call and leave them set afterwards as LiteLLM will read the tenant from `GITHUB_COPILOT_ACCESS_TOKEN_URL` on every call. If that variable is unset or doesn't name github.com or a GHE.com host, LiteLLM reads the tenant from `GITHUB_COPILOT_API_KEY_URL` instead, and with neither it uses github.com.

<SinceVersion v="1.113.0" />

```bash
export GITHUB_COPILOT_DEVICE_CODE_URL="https://SUBDOMAIN.ghe.com/login/device/code"
export GITHUB_COPILOT_ACCESS_TOKEN_URL="https://SUBDOMAIN.ghe.com/login/oauth/access_token"
```

LiteLLM then logs in on `https://SUBDOMAIN.ghe.com`, looks up your Copilot API on `https://api.SUBDOMAIN.ghe.com/copilot_internal/user` and sends the model requests to `https://copilot-api.SUBDOMAIN.ghe.com`. If the lookup fails or names a host outside your tenant, the model requests go to `GITHUB_COPILOT_API_BASE` when it is set and to `https://copilot-api.SUBDOMAIN.ghe.com` otherwise, so they never leave your tenant unless you set that variable. The older setup which would have set `GITHUB_COPILOT_API_KEY_URL` to `https://api.SUBDOMAIN.ghe.com/copilot_internal/v2/token` would have picked the same tenant, although LiteLLM no longer calls that URL.

To use this sign in on the gateway you need to sign in once outside of it with the variables above as the gateway itself can't run the device flow.

```bash
python -c "from litellm.llms.github_copilot.authenticator import Authenticator; Authenticator().get_access_token()"
```

Now start the gateway with the same two variables: `GITHUB_COPILOT_TOKEN_DIR` pointing at the directory that contains the saved `access-token` file and a model with no credential.

```yaml showLineNumbers keep-model-ids title="config.yaml"
model_list:
  - model_name: claude-copilot
    litellm_params:
      model: github_copilot/claude-sonnet-5.5
```

A request for `claude-copilot` then returns the model's reply from `https://copilot-api.SUBDOMAIN.ghe.com`.

## Environment variables

The token-file settings and `GITHUB_COPILOT_API_BASE` are only applicable to the shared sign in (used by direct Python SDK calls and by gateway models which don't have a **Per-user GitHub OAuth** credential). Per-user credentials will ignore them. An absolute path must be used for `GITHUB_COPILOT_TOKEN_DIR`. On the gateway `GITHUB_COPILOT_DEVICE_CODE_URL` and `GITHUB_COPILOT_ACCESS_TOKEN_URL` are only applicable to credentials which don't have a **GitHub host** or which have a `github.com`. A credential with a GHE.com host will always use the URLs derived from that host.

LiteLLM just sends the GitHub OAuth token over to the Copilot API as a Bearer token. Set `GITHUB_COPILOT_CLIENT_ID` to the client ID of your own GitHub App where appropriate. You'll need to enable device flow for that app.

| Variable | Default | Purpose |
|-------|-------|-------|
| `GITHUB_COPILOT_TOKEN_DIR` | `~/.config/litellm/github_copilot` | Shared sign-in only. Directory for the GitHub access token |
| `GITHUB_COPILOT_ACCESS_TOKEN_FILE` | `access-token` | Shared sign-in only. Access-token file name in the token directory |
| `GITHUB_COPILOT_CLIENT_ID` | `Iv1.b507a08c87ecfe98` | OAuth client ID for gateway and SDK sign-in. Your own GitHub App must have device flow enabled. |
| `GITHUB_COPILOT_DEVICE_CODE_URL` | `https://github.com/login/device/code` | Device-code endpoint for gateway and SDK sign-in |
| `GITHUB_COPILOT_ACCESS_TOKEN_URL` | `https://github.com/login/oauth/access_token` | Access-token endpoint for gateway and SDK sign-in |
| `GITHUB_COPILOT_API_BASE` | `https://api.githubcopilot.com`, or `https://copilot-api.SUBDOMAIN.ghe.com` on a GHE.com sign-in | Shared sign-in only. Fallback API base for Chat Completions, Responses, and Embeddings |

The variables that set the client headers are listed under [Client headers](#client-headers).

## Authentication details

<details>
<summary>Token storage and caching</summary>

On the gateway LiteLLM encrypts each user's GitHub access token and stores it in the database. It doesn't store a refresh token at all. A disconnection just removes the stored connection.

With Redis LiteLLM will cache the encrypted credential (or a record of no connection) for 60 seconds. Without Redis the requests will read the DB.

Each worker will cache the user's GitHub token and their validated Copilot API base for 30 minutes. On connection LiteLLM will check access to the Copilot `/models` endpoint. If GitHub returns a 401, 403 or 404 then LiteLLM will clear the cached session and ask the user to reconnect.

The SDK is making direct calls which read the GitHub access token off disk and pass that as a bearer token to the Copilot API. LiteLLM doesn't in any way swap that out for a separate Copilot API token.

</details>

<details>
<summary>API base URL</summary>

For a **Per-user GitHub OAuth** credential LiteLLM will use `endpoints.api` from the GitHub Copilot user lookup if it's using HTTPS and the host is `githubcopilot.com` or a subdomain, or `copilot-api.SUBDOMAIN.ghe.com` in the case of a GHE.com credential. Otherwise it will use `https://api.githubcopilot.com` or `https://copilot-api.SUBDOMAIN.ghe.com` in the case of a GHE.com credential. Per-user credentials don't use `GITHUB_COPILOT_API_BASE`.

For shared sign-in Chat Completions, Responses and Embeddings, LiteLLM checks these values in order: the credential or deployment's `api_base`, `endpoints.api` from the Copilot user lookup on the sign-in's GitHub host (if it names a `githubcopilot.com` host, or `copilot-api.SUBDOMAIN.ghe.com` for a GHE.com sign-in), `GITHUB_COPILOT_API_BASE` and then `https://api.githubcopilot.com` (`https://copilot-api.SUBDOMAIN.ghe.com` for a GHE.com sign-in).

Anthropic Messages uses the authenticated Copilot endpoint. It will ignore any `api_base` and `GITHUB_COPILOT_API_BASE` that the caller supplies, except that a GHE.com sign-in whose lookup fails falls back to `GITHUB_COPILOT_API_BASE` like the other endpoints.

GitHub App deployments always call the Copilot endpoint for their GitHub host and ignore a configured `api_base`. Spend logs, response headers, and the Prometheus `api_base` label report that endpoint.

</details>

<details>
<summary>Request headers</summary>

LiteLLM adds these headers for Chat Completions, Responses, and Embeddings:

| Header | Default |
|-------|-------|
| `Authorization` | Bearer token from the authenticated Copilot session |
| `content-type` | `application/json` |
| `copilot-integration-id` | `vscode-chat` |
| `editor-version` | `vscode/1.95.0` |
| `editor-plugin-version` | `copilot-chat/0.26.7` |
| `user-agent` | `GitHubCopilotChat/0.26.7` |
| `openai-intent` | `conversation-panel` |
| `x-github-api-version` | `2025-04-01` |
| `x-request-id` | A new UUID for each request |
| `x-vscode-user-agent-library-version` | `electron-fetch` |

The [Client headers](#client-headers) variables change the client identity headers. You can pass `extra_headers` to merge headers with the defaults. On the gateway `Authorization` will always use the connected user's Copilot token.

GitHub App deployments always send the installation token as `Authorization` and `copilot-developer-cli` as `copilot-integration-id`, because GitHub rejects App tokens with any other integration ID. Request headers cannot override either value.

Chat Completions and Responses set `X-Initiator` to `user` or `agent` based on message roles. They also add a vision-request header with value `true` when the request includes images.

Anthropic Messages sets `openai-intent: messages-proxy`, `x-interaction-type: messages-proxy` and `x-github-api-version: 2026-06-01`, and a request's `extra_headers` or a deployment's `headers` cannot change these three. It sets `anthropic-version: 2023-06-01` if the request doesn't provide one.

</details>
