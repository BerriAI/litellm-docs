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

## Computer backends

Modal remains the quickstart default. The current runtime also supports EKS-hosted Kubernetes Jobs and AWS Lambda MicroVMs. The worker and Temporal own agent execution with all three providers; the computer runs workspace commands.

| Backend | Where the computer runs | How to select it |
| --- | --- | --- |
| Modal | A Modal sandbox | `SANDBOX_PROVIDER=modal`, the default in the [Docker quickstart](./setup.md) |
| EKS Kubernetes Job | One isolated Job per active computer in a dedicated namespace inside your EKS cluster | `kubernetesSandbox.enabled: true` in Helm; the [signed EKS preset](./aws.md#eks-with-kubernetes-computers) enables it and pins both images |
| Lambda MicroVM | The AWS Lambda MicroVM service, separate from EKS | `SANDBOX_PROVIDER=lambda` and the required `LAMBDA_*` settings; see the [EC2/Lambda quickstart](./aws.md#ec2-with-lambda-microvm-computers) |

EKS computers use the `isolated-sandbox` RuntimeClass and require EKS 1.36+, Auto Mode and enforced network policy. They do not call the Lambda MicroVM service. A fresh Kubernetes-only installation needs no Modal credentials. [EKS prerequisites and recovery](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md)

Provider selection is an installation setting. Changing it affects new computers; existing computers and accepted checkpoints retain their original provider and image. Keep the credentials and images required to resume them. Changing the default does not migrate existing workspaces.

Hosting Moyai on EKS does not automatically select Kubernetes computers or move its model gateway, database and Temporal service to AWS. Choose those components separately in the [AWS architecture guide](./aws.md#choose-the-supporting-services).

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
