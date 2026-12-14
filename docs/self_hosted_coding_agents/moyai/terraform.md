---
title: Deploy Moyai on EKS with Terraform
sidebar_label: EKS with Terraform
toc_max_heading_level: 3
description: Install Moyai on EKS with Terraform. Set CPU and memory per workspace, check the JVM heap in an isolated pod, and look up chart defaults.
---

import styles from '@site/src/css/moduleReference.module.css';

# Deploy Moyai on EKS with Terraform

{/* keep-version-note */}

Use the Terraform Helm provider to install Moyai on your EKS cluster. Moyai creates one Kubernetes Job per active workspace. In this example, your agent runs commands in an isolated pod with **4 vCPUs and 16 GiB of memory**.

## Prerequisites

Install Terraform 1.x (1.9 or newer) and `kubectl`. Use EKS Auto Mode on Kubernetes 1.36 or later. Enable network policy enforcement and allow the Moyai worker to reach sandbox pod IPs on TCP 8443. [EKS cluster setup](https://github.com/aws-samples/sample-eks-docs/tree/main/agents/terraform) · [Sandbox prerequisites](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#prerequisites)

Create the `moyai` namespace and set up HTTPS ingress. Choose an encrypted storage class with a `Retain` reclaim policy. Use external PostgreSQL and Temporal for this example, and grant the worker access to a private S3 bucket for checkpoints. [High availability and bundled Temporal](./high_availability.md)

In the `moyai` namespace, create two Kubernetes Secrets. Put your LiteLLM gateway credentials, Responses API model name and bucket settings in `moyai-runtime`. Store the PostgreSQL URL in `moyai-database`. Pass the Secret names to Terraform to keep credentials out of state. [Required Secret keys](https://github.com/BerriAI/moyai/blob/v0.3.0/charts/moyai/README.md#prerequisites-and-secrets)

For a new gateway, see [Deploy LiteLLM with Terraform](../../proxy/deploy/terraform.md). To manage teams and virtual keys, use the [LiteLLM Terraform provider](../../proxy/configuration/terraform.md).

## Deploy the Helm release

### AWS EKS {#aws}

Select your kubeconfig file and confirm the cluster context and sandbox runtime.

```bash
export KUBECONFIG="$HOME/.kube/config"
export TF_VAR_kubeconfig_path="$KUBECONFIG"
export TF_VAR_kube_context="$(kubectl config current-context)"
kubectl config current-context
kubectl get runtimeclass isolated-sandbox
kubectl get secret moyai-runtime moyai-database -n moyai
```

Download the chart into a new directory.

```bash
curl -fLO https://github.com/BerriAI/moyai/releases/download/v0.3.0/moyai-0.3.0.tgz
shasum -a 256 moyai-0.3.0.tgz
```

Verify the chart and image signatures. Match the checksum to the chart layer in the release notes, then extract the EKS preset with both image digests. [Moyai v0.3.0 verification instructions](https://github.com/BerriAI/moyai/releases/tag/v0.3.0)

```bash
tar -xOf moyai-0.3.0.tgz moyai/files/eks-values.yaml > eks-values.yaml
```

Save `installation.yaml` in the same directory. Set your HTTPS URL, Temporal address and namespace, and storage class.

```yaml title="installation.yaml"
installationId: moyai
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

Save the Terraform configuration as `main.tf`. Set `cpu` and `memoryGiB` under `kubernetesSandbox` to size each workspace. For a Java application with a 16 GiB heap, try `cpu = 4` and `memoryGiB = 32` to leave room for native memory and build tools.

Keep `eks-values.yaml` last to enable Kubernetes workspaces and pin both images.

```hcl title="main.tf"
terraform {
  required_version = ">= 1.9, < 2.0"

  required_providers {
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.3.0"
    }
  }
}

variable "kubeconfig_path" {
  type = string
}

variable "kube_context" {
  type = string
}

provider "helm" {
  kubernetes = {
    config_path    = pathexpand(var.kubeconfig_path)
    config_context = var.kube_context
  }
}

resource "helm_release" "moyai" {
  name      = "moyai"
  namespace = "moyai"
  chart     = "${path.module}/moyai-0.3.0.tgz"
  wait      = true
  timeout   = 900

  values = [
    file("${path.module}/installation.yaml"),
    yamlencode({
      kubernetesSandbox = {
        cpu       = 4
        memoryGiB = 16
      }
    }),
    file("${path.module}/eks-values.yaml"),
  ]
}
```

### Apply

```bash
terraform init
terraform plan -out=tfplan
terraform apply tfplan
```

### Verify a workspace

Sign in at `publicUrl`. Start a new conversation and ask Moyai to run `uname -m` in the workspace. Existing Lambda workspaces keep their original provider.

In your cluster terminal, check the Job and its pod while the workspace is active.

```bash
kubectl get jobs -n moyai-moyai-sandboxes -l moyai.ai/sandbox=true
kubectl get pods -n moyai-moyai-sandboxes -l moyai.ai/sandbox=true \
  -o 'custom-columns=POD:.metadata.name,RUNTIME:.spec.runtimeClassName,CPU:.spec.containers[0].resources.requests.cpu,REQUEST:.spec.containers[0].resources.requests.memory,LIMIT:.spec.containers[0].resources.limits.memory'
```

For the example in `main.tf`, look for `isolated-sandbox` under `RUNTIME`, `4` under `CPU` and `16Gi` under both `REQUEST` and `LIMIT`.

### Run a Java application {#java}

In the 16 GiB workspace, ask Moyai to install OpenJDK 21 and check the JVM settings with a 12 GiB heap. You have 4 GiB left for native memory and other processes.

```bash
apt-get update
apt-get install -y --no-install-recommends openjdk-21-jdk-headless
java -Xms12g -Xmx12g -XshowSettings -version 2>&1 | grep -E 'Heap Size|Effective CPU Count'
```

Check for `12.00G` as the minimum and maximum heap size and `4` as the effective CPU count. Run your executable JAR with the same heap settings. Replace `/workspace/app.jar` with your build output. [Java 21 launcher options](https://docs.oracle.com/en/java/javase/21/docs/specs/man/java.html)

```bash
java -Xms12g -Xmx12g -jar /workspace/app.jar
```

## Inputs reference

The defaults come from the chart before you apply the EKS preset or override `cpu` and `memoryGiB` in `main.tf`. [Moyai chart values](https://github.com/BerriAI/moyai/blob/v0.3.0/charts/moyai/values.yaml)

<div className={styles.reference}>

<details>
<summary>Terraform and cluster access</summary>

| Input | Default | Description |
| --- | --- | --- |
| `kubeconfig_path` | Required | Path to the kubeconfig file. Set `TF_VAR_kubeconfig_path` to the file you use with `kubectl`. |
| `kube_context` | Required | Cluster context in that file. Set `TF_VAR_kube_context` to the name from `kubectl config current-context`. |

</details>

<details>
<summary>Moyai installation</summary>

| Input | Default | Description |
| --- | --- | --- |
| `installationId` | `moyai` | Choose a unique ID for each installation that shares a database, bucket or queue. |
| `publicUrl` | `https://moyai.example.com` | Set your HTTPS origin and path. Route broker traffic to the application pod during startup. |
| `runtimeSecret` | `moyai-runtime` | Name of the Secret for gateway and storage settings. |
| `databaseSecret` | `moyai-database` | Name of the Secret with `MOYAI_DATABASE_URL`. |
| `temporal.address`, `temporal.namespace` | `""`, `moyai` | Supply the external Temporal endpoint and an existing namespace. |
| `temporal.tls` | `true` | Use TLS for the Temporal connection. |
| `persistence.storageClass` | `""` | Use a retained, encrypted volume for the installation keys. |

</details>

<details>
<summary>Kubernetes workspace size and lifetime</summary>

Use these keys under `kubernetesSandbox`. Budget 20 GiB of ephemeral storage and 256 MiB of runtime memory overhead per EKS workspace. [Workspace capacity and recovery](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#capacity-and-recovery)

For EKS pods, set the memory request and limit at startup with `memoryGiB`. For Lambda MicroVMs, choose a baseline at image creation. A 4 GB baseline can scale to 16 GB at peak and an 8 GB baseline to 32 GB. [AWS MicroVM sizing](https://docs.aws.amazon.com/lambda/latest/dg/microvms-images.html#microvms-images-sizing)

| Input | Default | Description |
| --- | --- | --- |
| `enabled`, `image` | `false`, `""` | Use the EKS preset to enable Kubernetes Jobs and select the workspace image by digest. |
| `runtimeClass` | `isolated-sandbox` | Runtime for workspace pods on EKS Auto Mode. |
| `namespace` | `""` | Leave empty to use `<release>-moyai-sandboxes`. Use a separate namespace for the application. |
| `architecture` | `amd64` | Choose `amd64` or `arm64` to match your node capacity. |
| `cpu` | `2` | Choose 2, 4, 8, 16, 32 or 64 vCPUs per workspace. |
| `memoryGiB` | `8` | Set total memory to 2, 4 or 8 GiB per vCPU. For 4 vCPUs, choose 8, 16 or 32 GiB. |
| `maxActive` | `10` | Limit the number of running and pending workspace pods. |
| `startupTimeoutSeconds` | `300` | Time to wait for a workspace to start. |
| `idleTimeoutSeconds` | `600` | Idle time before the workspace exits. |
| `lifetimeSeconds` | `3600` | Maximum duration of a workspace Job. |

</details>

</div>
