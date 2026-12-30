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

The local Docker quickstart uses Modal by default. In the AWS quickstart, you run Moyai on EC2 and send workspace commands to Lambda MicroVMs. On EKS, you can use Lambda or run each workspace inside your cluster.

| Backend | Where the computer runs | How to select it |
| --- | --- | --- |
| Modal | A Modal sandbox | `SANDBOX_PROVIDER=modal`, the default in the [Docker quickstart](./setup.md) |
| Lambda MicroVM | An AWS-managed MicroVM | Use `SANDBOX_PROVIDER=lambda` with the image and checkpoint settings. See the [EC2 quickstart](./aws.md) or the [EKS Helm values for Lambda](./helm.md#eks-with-lambda-workspaces). |
| EKS Kubernetes Job | An isolated pod per active workspace in a dedicated namespace in your EKS cluster | Apply the [in-cluster Helm preset](./helm.md#eks-with-kubernetes-computers) to enable `kubernetesSandbox.enabled` and pin both images. |
| GKE Kubernetes Job (preview) | One pod per active workspace on a GKE Standard gVisor node pool | Set `kubernetesSandbox.runtimeClass` to `gvisor`. See the [GKE architecture diagram and installation steps](./gke.md). |

EKS computers use the `isolated-sandbox` RuntimeClass and require EKS 1.36+, Auto Mode and enforced network policy. They do not call the Lambda MicroVM service. A fresh Kubernetes-only installation needs no Modal credentials. [EKS prerequisites and recovery](https://github.com/BerriAI/moyai/blob/main/docs/kubernetes-sandboxes.md)

Provider selection is an installation setting. Changing it affects new computers; existing computers and accepted checkpoints retain their original provider and image. Keep the credentials and images required to resume them. Changing the default does not migrate existing workspaces.

Hosting Moyai on EKS does not automatically select Kubernetes computers or move its model gateway, database and Temporal service to AWS. Choose those components separately in the [AWS supporting services table](#choose-the-supporting-services).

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

## AWS-only target architecture {#eks-architecture}

![AWS-only target with Moyai and isolated agent Jobs in separate EKS namespaces, AWS-hosted Temporal and LiteLLM, Bedrock inference, PostgreSQL, S3 and persistent installation state.](./aws-eks-infrastructure.svg)

[Open the full-size EKS architecture diagram](./aws-eks-infrastructure.svg)

This diagram describes a target where the application, agent computers, data and model inference stay on AWS. The chart installs the Moyai application and sandbox resources into an existing cluster. It does not provision the cluster, VPC, RDS, S3 bucket, Bedrock access, DNS or ingress controller.

### Choose the supporting services

| Component | AWS-only target | Configuration and alternatives |
| --- | --- | --- |
| Agent computers | EKS Jobs in a dedicated sandbox namespace | `kubernetesSandbox.enabled: true` generates `SANDBOX_PROVIDER=kubernetes` and installs RBAC, quota and network policy. Modal and Lambda remain separate [backend options](#computer-backends). |
| Application database | PostgreSQL on AWS, such as RDS, with verified TLS | Set `MOYAI_DATABASE_URL` in the existing `databaseSecret`. `postgresql.enabled` selects the chart's bundled development database. |
| Workflow service | Temporal hosted on AWS with durable persistence | Set `temporal.address`, `temporal.namespace` and `temporal.tls`. “External” means outside the chart, not necessarily outside AWS. `temporal.bundled` selects the development server; Temporal Cloud is another option. |
| Files and checkpoints | Private S3 with scoped workload permissions | Supply `OBJECT_STORAGE_*` settings through `runtimeSecret`. Kubernetes checkpoints use that bucket and a dedicated `kubernetesSandbox.checkpointPrefix`. They require conditional writes, SSE-S3 and SHA-256 checksums. |
| Installation state | Retained encrypted storage, such as EBS | Select `persistence.storageClass` or `persistence.existingClaim`. Preserve its signing/encryption keys as well as the database and objects. |
| Model inference | AWS-hosted LiteLLM routing to an enabled Bedrock model/profile | Set `LITELLM_API_BASE`, `LITELLM_API_KEY` and `AGENT_MODEL`. The gateway must expose a compatible Responses API. This route still needs qualification with the signed EKS deployment. |
| Ingress and identity | Authenticated HTTPS endpoints hosted on AWS | Configure `publicUrl`, optional `brokerUrl`, ingress and application authentication. The chart creates no ingress controller or DNS. Cloudflare is an optional integration. |
| Artifact distribution | A separately qualified ECR mirror and verification path | The published chart and both application/workspace images use GHCR. The signed preset pins those references. ECR is not an already-validated toggle in that release workflow; also account for proxy and enabled dependency images. |

Slack and other enabled integrations remain external services. Public package downloads, registry access and model routes also need review if the requirement excludes all non-AWS network traffic. EKS hosting alone does not establish an air-gapped deployment.

For application replicas across nodes, see the [high availability guide](./high_availability.md).
