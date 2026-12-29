---
title: Install Moyai on EKS with Helm
sidebar_label: Install with Helm
description: Install Moyai on an existing EKS cluster with the signed Helm chart. Run agent commands in AWS Lambda MicroVMs or in isolated Kubernetes pods.
---

{/* keep-version-note */}

Use these steps for a fresh Moyai installation on EKS. Both workspace options use the same signed Helm chart. In step 5, choose whether agent commands run in Lambda MicroVMs or in pods inside your cluster.

![Moyai runs on EKS and connects to PostgreSQL, Temporal, LiteLLM and S3. The worker sends commands to either an isolated Kubernetes Job or a Lambda MicroVM. Both use S3 for workspace checkpoints.](./helm-infrastructure.svg)

[Open the full-size EKS deployment diagram](./helm-infrastructure.svg)

## 1. Prepare your EKS cluster {#deploy-moyai-on-eks}

Use Helm 3.19 or later and EKS 1.29 or later. For in-cluster workspaces, use EKS 1.36 or later with Auto Mode. Check that `kubectl` points to the cluster you want.

```bash
kubectl config current-context
helm version --short
```

If the `moyai` namespace doesn't exist, create it.

```bash
kubectl create namespace moyai
```

Set up HTTPS for the Moyai UI and broker. The broker route must reach the application pod during startup. [Ingress requirements](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#prerequisites-and-secrets)

## 2. Add your credentials

Use your secret manager to create two Kubernetes Secrets in the `moyai` namespace. This guide uses an existing PostgreSQL database, Temporal namespace, private S3 bucket, and LiteLLM gateway.

| Secret | Keys to set |
| --- | --- |
| `moyai-runtime` | `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_REGION`, `LITELLM_API_BASE`, `LITELLM_API_KEY`, `AGENT_MODEL` |
| `moyai-database` | `MOYAI_DATABASE_URL` for your PostgreSQL database |

Choose a model that supports the Responses API. Give Moyai access to the bucket through its IAM role or storage credentials. For password sign-in, set `WORKSPACE_PASSWORD` in `moyai-runtime` to at least 16 characters. Check that both Secrets exist. [Secret settings](https://github.com/BerriAI/moyai/blob/v0.2.1/charts/moyai/README.md#prerequisites-and-secrets)

```bash
kubectl get secret moyai-runtime moyai-database -n moyai
```

## 3. Download and verify the chart

Run these commands from the directory where you'll keep your Helm values.

```bash
mkdir -p verified
curl -fL https://github.com/BerriAI/moyai/releases/download/v0.2.1/moyai-0.2.1.tgz \
  -o ./verified/moyai-0.2.1.tgz
shasum -a 256 ./verified/moyai-0.2.1.tgz
```

Follow the [v0.2.1 Cosign instructions](https://github.com/BerriAI/moyai/releases/tag/v0.2.1) to verify the chart and image signatures. Check that the hash above matches the verified chart archive in the release notes.

## 4. Save your installation settings

Save this as `installation.yaml`. Replace the example URLs, Temporal namespace, and storage class with your own. Use a retained, encrypted storage class for Moyai's installation keys.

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

## 5. Choose where agent commands run

Follow **one** of the two options below. Both produce `workspace-values.yaml` for step 6. Your choice applies to new workspaces.

### EKS + Lambda MicroVMs {#eks-with-lambda-workspaces}

We recommend Lambda MicroVMs if you want AWS to manage workspace capacity. Moyai runs on EKS and sends agent commands to Lambda.

<span id="prepare-the-lambda-workspace" />

[Build a Moyai guest image](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md) in a region where your account can use Lambda MicroVMs. When the image version reports `SUCCESSFUL`, copy its ARN and version. Choose a private S3 bucket with S3-managed encryption (SSE-S3) and a checkpoint prefix for this installation.

Grant the worker [MicroVM, network connector, and S3 permissions](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#provision-and-connect). Allow it to reach the MicroVM endpoints and S3. For the example below, configure the [IAM role](https://docs.aws.amazon.com/eks/latest/userguide/associate-service-account-role.html) to trust the `moyai` service account in the `moyai` namespace.

<span id="install-with-lambda-values" />

Save this as `workspace-values.yaml`. Replace the role ARN, region, image ARN and version, and checkpoint bucket. Keep the version in quotes.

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

### AWS-only architecture with in-cluster pods {#eks-with-kubernetes-computers}

Moyai runs each active workspace as a Kubernetes Job in a separate sandbox namespace. Choose this option if agent commands must stay inside your cluster. To manage the release with Terraform, see [Deploy Moyai on EKS with Terraform](./terraform.md) for a 16 GiB workspace example.

<span id="eks-prerequisites" />

Check that Auto Mode provides the sandbox runtime. Enable network policy enforcement and allow the Moyai worker to reach sandbox pod IPs on TCP 8443. Give the worker S3 access for checkpoints. [Cluster and storage prerequisites](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md#prerequisites)

```bash
kubectl get runtimeclass isolated-sandbox
```

Extract the in-cluster settings from the verified chart. This creates `workspace-values.yaml` and pins the application and workspace images.

```bash
tar -xOf ./verified/moyai-0.2.1.tgz moyai/files/eks-values.yaml > workspace-values.yaml
```

[AWS-only architecture diagram and supporting services](./architecture.md#eks-architecture)

## 6. Install Moyai {#install-the-signed-chart}

Run Helm with the two files you saved. Put `workspace-values.yaml` last so Helm applies your workspace choice. When Helm finishes, check that the application pod shows `Ready`.

```bash
helm install moyai ./verified/moyai-0.2.1.tgz \
  --namespace moyai \
  -f installation.yaml -f workspace-values.yaml \
  --wait --timeout 15m
kubectl get pods -n moyai
```

## 7. Test a workspace

Open the `publicUrl` from step 4, sign in, and start a new conversation. Ask the agent to **write `hello` to `/workspace/hello.txt` and report its SHA-256 checksum**. Check that AWS shows a new MicroVM or that Kubernetes shows a Job in the sandbox namespace, depending on your choice.

<span id="verify-lambda-workspace-recovery" />

To test recovery, wait for Moyai to accept a checkpoint in S3. Terminate the test MicroVM or delete the test Job. In the same conversation, ask the agent to read the existing file and report its checksum. The checksum should match the one from the first turn. [Lambda recovery check](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/aws-lambda-microvms.md#slack-and-checkpointrestore-acceptance) · [Kubernetes recovery check](https://github.com/BerriAI/moyai/blob/v0.2.1/docs/kubernetes-sandboxes.md)

<span id="execution-and-recovery-evidence" />

We verified recovery with in-cluster Jobs in [v0.2.1](https://github.com/BerriAI/moyai/releases/tag/v0.2.1). EKS + Lambda recovery still needs a live test for this release.

To add workers as your Temporal queues grow, [configure a worker pool on your HA release](./high_availability.md#scale-workers-independently).
