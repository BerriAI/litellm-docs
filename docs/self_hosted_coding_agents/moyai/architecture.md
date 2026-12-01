---
title: Moyai architecture
sidebar_label: Architecture
description: Follow a task across the Moyai worker, LiteLLM gateway, and sandbox. See where code runs, where credentials live, and what survives a restart.
---

The **worker runs the agent loop**. The **sandbox runs the commands the agent chooses**. When the model asks to run `pytest`, the worker executes it in the sandbox and sends the output back to the model through LiteLLM.

<span id="system-design" />

![The API accepts a task from the browser or Slack. Temporal schedules a worker. The worker calls a model through LiteLLM and runs commands in a separate sandbox.](./architecture.svg)

## How a task runs {#one-task-from-message-to-answer}

1. The API authenticates the user or verifies the Slack event and saves the message. The coordinator starts or signals the conversation's Temporal workflow.
2. Temporal schedules a worker to run the Pydantic AI agent. Model calls use LiteLLM's Responses API. The worker uses a separate sandbox for shell, file, and browser tools. Gateway and connected-app credentials stay on Moyai's trusted services.
3. Moyai saves the reply and any output files the agent publishes. You can reopen the conversation, download a file, or follow up after the sandbox shuts down.

The [Docker quickstart](./setup.md) uses Modal sandboxes. The [AWS deployment](./aws.md) uses Lambda MicroVMs. A source installation on EKS can run sandboxes as [isolated Kubernetes Jobs](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md).

## What survives a restart {#state-and-checkpoints}

| In a team deployment | What it stores |
| --- | --- |
| PostgreSQL | Users, permissions, messages, and execution records |
| Private object storage | Attachments and saved output files |
| Temporal | Workflow history and pending work |
| Sandbox snapshot or checkpoint | Workspace files to restore on a replacement computer |
| Installation volume | Signing and encryption keys |

Temporal can resume work after a worker restart. A replacement sandbox can restore files from the last accepted checkpoint. Unsaved changes, RAM, and running processes can be lost. The local Docker trial uses SQLite and a named volume in place of PostgreSQL and object storage. [Team deployment and backups](./deployment.md#backups-and-upgrades)

## Model costs {#cost-accounting}

In a split deployment, the broker authorizes and accounts for model requests. Moyai records the final charge LiteLLM reports. Missing charges stay unknown. Sandbox compute and storage appear on your infrastructure bill. [Check model usage](./setup.md#track-spend)
