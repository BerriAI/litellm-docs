---
title: Install Moyai on EKS with Helm
sidebar_label: Install with Helm
description: Install Moyai on an existing EKS cluster with the signed Helm chart. Run agent commands in AWS Lambda MicroVMs or in isolated Kubernetes pods.
---

import styles from '@site/src/components/Moyai/styles.module.css';

{/* keep-version-note */}

Both options use the same Helm chart. Choose where your agent runs commands.

<nav className={styles.deploymentOptions} aria-label="EKS deployment options">
  <a className="pagination-nav__link" href="#eks-with-kubernetes-computers">
    <div className="pagination-nav__sublabel">Run commands in pods inside your cluster.</div>
    <div className="pagination-nav__label">AWS-only architecture</div>
  </a>
  <a className="pagination-nav__link" href="#eks-with-lambda-workspaces">
    <div className="pagination-nav__sublabel">Run commands in AWS Lambda MicroVMs.</div>
    <div className="pagination-nav__label">EKS + Lambda</div>
  </a>
</nav>

## Shared EKS setup {#deploy-moyai-on-eks}

Moyai runs its API, broker, coordinator, and worker in one pod. The worker calls your model through LiteLLM. Your choice applies to new workspaces. To run Moyai across multiple nodes, see the [high availability guide](./high_availability.md).

Use Helm 3.19 or later and an EKS cluster running Kubernetes 1.29 or later. Create the `moyai` namespace and configure HTTPS routes for the UI and broker. Create `moyai-runtime` with the object storage and model gateway settings and `moyai-database` with `MOYAI_DATABASE_URL`. Follow the [chart prerequisites](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#prerequisites-and-secrets) for the Secret keys and ingress requirements.

Save your site settings in `installation.yaml`. This example uses an existing Temporal namespace, PostgreSQL, and a persistent volume. Replace the hostnames, namespace, and storage class with yours.

```yaml
publicUrl: https://moyai.example.com
runtimeSecret: moyai-runtime
databaseSecret: moyai-database
temporal:
  address: temporal.example.com:7233
  namespace: moyai
  tls: true
persistence:
  storageClass: retained-encrypted-ebs
```

Download the [Moyai v0.2.1 release](https://github.com/BerriAI/moyai/releases/tag/v0.2.1). Follow its Cosign instructions to verify the chart and image digests. Both installs below use the verified local archive at `./verified/moyai-0.2.1.tgz`.

## Deploy with EKS + Lambda {#eks-with-lambda-workspaces}

We recommend Lambda MicroVMs if you want AWS to manage workspace capacity. You can skip the `isolated-sandbox` RuntimeClass for this option. We tested workspace recovery with Kubernetes Jobs in [v0.2.1](https://github.com/BerriAI/moyai/releases/tag/v0.2.1). We still need to test recovery end to end with EKS + Lambda for this release.

### Prepare the Lambda workspace

Complete the [shared EKS setup](#deploy-moyai-on-eks) to create `installation.yaml` and download the signed chart.

In an AWS region with MicroVM access, [build a Moyai guest image](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md) from the `v0.2.1` source. Wait for the image version to report `SUCCESSFUL`. Copy its ARN and version into the values below. Use a private bucket that accepts S3-managed encryption (SSE-S3), with a checkpoint prefix dedicated to this installation.

Grant the Moyai application service account the [MicroVM, network connector, and S3 permissions](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#provision-and-connect). Allow the worker to reach the AWS MicroVM control and data endpoints as well as S3. The example below uses [IAM roles for service accounts](https://docs.aws.amazon.com/eks/latest/userguide/associate-service-account-role.html). Configure the IAM role to trust the `moyai` service account in the `moyai` namespace.

### Install with Lambda values

Save this as `lambda-values.yaml`. Replace the example IAM role, image ARN and version, region, and bucket. Keep the image version in quotes.

```yaml
serviceAccount:
  name: moyai
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::123456789012:role/moyai-worker
kubernetesSandbox:
  enabled: false
config:
  SANDBOX_PROVIDER: lambda
  LAMBDA_REGION: us-east-1
  LAMBDA_IMAGE: arn:aws:lambda:us-east-1:123456789012:microvm-image:moyai-workspace
  LAMBDA_IMAGE_VERSION: "1.0"
  LAMBDA_CHECKPOINT_BUCKET: example-moyai-checkpoints
  LAMBDA_CHECKPOINT_PREFIX: moyai/lambda
```

Install with `installation.yaml` and `lambda-values.yaml`. Leave out `eks-values.yaml`, which selects the in-cluster provider.

```bash
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml -f lambda-values.yaml \
  --wait --timeout 15m
```

### Verify Lambda workspace recovery

Start a new conversation and ask the agent to write a file under `/workspace` and report its SHA-256 checksum. After the turn finishes, confirm that AWS shows the session's MicroVM and that Moyai accepted an S3 checkpoint. To test replacement, terminate that test VM and ask the agent to read the existing file in the same conversation. Check for a new VM ID and the same checksum. [Suspend, resume, and replacement checks](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance)

## Deploy the AWS-only architecture with Kubernetes Jobs {#eks-with-kubernetes-computers}

Moyai starts one Kubernetes Job for each active workspace. The Job runs the agent's commands in an isolated pod in your sandbox namespace.

### EKS prerequisites

Use EKS 1.36 or later with Auto Mode and a working `isolated-sandbox` RuntimeClass in a supported AWS region. Enable network-policy enforcement before running untrusted tasks. Provide enough instance capacity and subnet IPs, a dedicated sandbox namespace, and a route from application workers to sandbox Pod IPs on TCP 8443. [Complete EKS prerequisites](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md#prerequisites)

Application and sandbox namespaces must differ. Guests receive neither Kubernetes service-account tokens nor database, model or storage credentials. Checkpoint access uses short-lived URLs scoped to individual objects. Private S3 endpoints or package mirrors can require explicit `kubernetesSandbox.extraEgress` rules.

### Install the signed chart

Complete the [shared EKS setup](#deploy-moyai-on-eks) to create `installation.yaml` and download the signed chart. Extract the in-cluster preset from the verified archive and apply it after `installation.yaml`.

```bash
tar -xOf ./verified/moyai-0.2.1.tgz moyai/files/eks-values.yaml > ./verified/eks-values.yaml
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml \
  -f ./verified/eks-values.yaml \
  --wait --timeout 15m
```

The preset enables Kubernetes computers and pins matching application/workspace images. It does not configure the other services in the target diagram. An earlier values file cannot override its GHCR references to produce an ECR-only installation. A mirror needs preserved digests and signature/referrer artifacts, trusted verification, and working node pulls. `helm pull` followed by `helm push` alone does not carry Cosign signatures.

Existing populated installations need their supported maintenance or fleet rollout procedure. An image-changing `helm upgrade` does not migrate application data or convert old Modal/Lambda computers to Kubernetes.

### Execution and recovery evidence

The Moyai team ran a task with a real model that created a file and installed a package. A replacement EKS Job restored both, including file permissions, an extended attribute, a hardlink and a symlink. The same conversation continued after an application restart. All three turns saved accepted S3 checkpoints with matching checksums and sizes. TLS and token rejection checks passed.

The [v0.2.1 release notes](https://github.com/BerriAI/moyai/releases/tag/v0.2.1) record the test with Helm 3.20.0 and a development model gateway. See the release notes for registry and model routing limits and incomplete CI checks. The initial installation wait timed out while AWS held a negative DNS cache entry for the new broker hostname. Retrying the identical chart and values after DNS recovered succeeded.

On a replacement pod, you get back saved files and installed software. Restart any processes you need. Qualify the actual model route, registry pulls, network boundaries, database/Temporal services and recovery in the intended environment. Keep old images and credentials needed by existing computers.

### AWS-only target architecture {#eks-architecture}

![AWS-only target with Moyai and isolated agent Jobs in separate EKS namespaces, AWS-hosted Temporal and LiteLLM, Bedrock inference, PostgreSQL, S3 and persistent installation state.](./aws-eks-infrastructure.svg)

[Open the full-size EKS architecture diagram](./aws-eks-infrastructure.svg)

This diagram describes a target where the application, agent computers, data and model inference stay on AWS. The chart installs the Moyai application and sandbox resources into an existing cluster. It does not provision the cluster, VPC, RDS, S3 bucket, Bedrock access, DNS or ingress controller.

### Choose the supporting services

Choose these services when you install Moyai.

| Component | AWS-only target | Configuration and alternatives |
| --- | --- | --- |
| Agent computers | EKS Jobs in a dedicated sandbox namespace | `kubernetesSandbox.enabled: true` generates `SANDBOX_PROVIDER=kubernetes` and installs RBAC, quota and network policy. Modal and Lambda remain separate [backend options](./architecture.md#computer-backends). |
| Application database | PostgreSQL on AWS, such as RDS, with verified TLS | Set `MOYAI_DATABASE_URL` in the existing `databaseSecret`. `postgresql.enabled` selects the chart's bundled development database. |
| Workflow service | Temporal hosted on AWS with durable persistence | Set `temporal.address`, `temporal.namespace` and `temporal.tls`. “External” means outside the chart, not necessarily outside AWS. `temporal.bundled` selects the development server; Temporal Cloud is another option. |
| Files and checkpoints | Private S3 with scoped workload permissions | Supply `OBJECT_STORAGE_*` settings through `runtimeSecret`. Kubernetes checkpoints use that bucket and a dedicated `kubernetesSandbox.checkpointPrefix`. They require conditional writes, SSE-S3 and SHA-256 checksums. |
| Installation state | Retained encrypted storage, such as EBS | Select `persistence.storageClass` or `persistence.existingClaim`. Preserve its signing/encryption keys as well as the database and objects. |
| Model inference | AWS-hosted LiteLLM routing to an enabled Bedrock model/profile | Set `LITELLM_API_BASE`, `LITELLM_API_KEY` and `AGENT_MODEL`. The gateway must expose a compatible Responses API. This route still needs qualification with the signed EKS deployment. |
| Ingress and identity | Authenticated HTTPS endpoints hosted on AWS | Configure `publicUrl`, optional `brokerUrl`, ingress and application authentication. The chart creates no ingress controller or DNS. Cloudflare is an optional integration. |
| Artifact distribution | A separately qualified ECR mirror and verification path | The published chart and both application/workspace images use GHCR. The signed preset pins those references. ECR is not an already-validated toggle in that release workflow; also account for proxy and enabled dependency images. |

Slack and other enabled integrations remain external services. Public package downloads, registry access and model routes also need review if the requirement excludes all non-AWS network traffic. EKS hosting alone does not establish an air-gapped deployment.
