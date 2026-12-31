---
title: Run your first Moyai task
sidebar_label: Docker quickstart
description: Start Moyai on your laptop with Docker, connect a LiteLLM model and a Modal sandbox, and download a file the agent creates.
---

import styles from '@site/src/components/Moyai/styles.module.css';

This quickstart runs Moyai on your laptop, uses your LiteLLM gateway for model calls, and runs commands in your Modal workspace. You'll ask the agent to write a Python file, run it, and return it for download. You need Docker, a LiteLLM virtual key, and a Modal token pair. Your model provider and Modal bill for usage.

## 1. Connect your model and sandbox {#configure-litellm}

In your LiteLLM gateway, choose a model that supports the **Responses API** and tool calling. In **Virtual Keys**, create a key with access to that model. Use the exact model name exposed by the gateway. In Modal, create a token for the workspace where you want commands to run. [LiteLLM virtual keys](/docs/proxy/virtual_keys) · [Modal token settings](https://modal.com/settings/tokens)

In a **Bash** shell, replace the three example values below. Use the gateway's HTTPS API base, including `/v1`. The Moyai container must be able to reach it.

```bash
export LITELLM_API_BASE=https://gateway.example.com/v1
export AGENT_MODEL=your-gateway-model
export MODAL_TOKEN_ID=your-modal-token-id
```

Enter the two secrets and choose a password for the local `admin` account. These prompts hide what you type.

```bash
read -rsp 'LiteLLM virtual key: ' LITELLM_API_KEY && echo
read -rsp 'Modal token secret: ' MODAL_TOKEN_SECRET && echo
read -rsp 'Choose a Moyai sign-in password: ' WORKSPACE_PASSWORD && echo
export LITELLM_API_KEY MODAL_TOKEN_SECRET WORKSPACE_PASSWORD
```

## 2. Start Moyai

Run this in the same shell. Docker binds the app to your laptop and creates a named volume for your data. The first startup can take a few minutes while the local Temporal server starts.

```bash
docker run -d --name moyai --init --restart unless-stopped \
  --stop-timeout 90 -p 127.0.0.1:8787:8787 -v moyai-data:/data \
  -e WORKSPACE_PASSWORD -e LITELLM_API_BASE -e LITELLM_API_KEY \
  -e AGENT_MODEL -e MODAL_TOKEN_ID -e MODAL_TOKEN_SECRET \
  ghcr.io/berriai/moyai:quickstart \
  moyai dev --host 0.0.0.0 --port 8787
```

Open [Moyai on your laptop](http://localhost:8787) and sign in as `admin` with the password you chose.

## 3. Create and download a file {#check-the-model-connection}

Send this in a new session. It exercises both the model connection and the sandbox.

> Create /workspace/hello.py that prints Hello from Moyai. Run it and save hello.py for download.

Look for `Hello from Moyai` in the result. Open **hello.py** in the conversation. You can also choose **Open side panel → Add panel tab (+) → Files** and select it. Choose **Download original** to keep a copy. In the same chat, ask the agent to change the greeting and run it again.

<figure className={styles.figure} style={{maxWidth: 409}}>
  <img src="/img/moyai/file-task.png" alt="The hello.py file open in Moyai, with its Python source and Download original control." width="409" height="200" />
  <figcaption>The saved file from the quickstart task.</figcaption>
</figure>

To stop the trial, run `docker stop moyai`. Run `docker start moyai` to reopen it. Keep the `moyai-data` volume to retain your account, conversations, and saved files.

## Check model usage {#track-spend}

As an administrator, open **Settings → Spend & usage** to inspect recorded usage. One task can make several model requests. A gateway cost that has not arrived is shown as unknown. [Model cost accounting](./architecture.md#cost-accounting)

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The sign-in page doesn't open | Run `docker ps -a --filter name=moyai` and `docker logs --tail 50 moyai` to check startup. |
| The first model call fails | Check the gateway URL from the container, the key's model access, and support for Responses and tool calling. Inside the container, `localhost` refers to the container itself. |
| Moyai answers but can't run the command | Check that the Modal token ID and secret belong to the same workspace and that it can create sandboxes. The first task may need to build the workspace image. |

For an always-on installation with PostgreSQL and private object storage, see [Deploy Moyai for a team](./deployment.md).
