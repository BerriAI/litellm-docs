---
title: Deploy Moyai on EKS with Terraform
sidebar_label: EKS with Terraform
description: Install Moyai with the Terraform Helm provider and give each agent workspace 4 vCPUs and 16 GiB of memory in an isolated Kubernetes pod.
---

{/* keep-version-note */}

Use Terraform to install Moyai on an existing EKS cluster and run agent commands in isolated Kubernetes pods. This example gives each workspace **4 vCPUs and 16 GiB of memory**. Moyai creates a Kubernetes Job when a workspace starts, so you can size the workspace independently of the Moyai application pod. Existing Lambda workspaces keep their original provider.

If you need 16 GiB from startup, the pod in this example requests that full amount. Lambda MicroVM images accept a baseline of up to 8 GB at creation. At runtime, Lambda can grow a 4 GB baseline to 16 GB or an 8 GB baseline to 32 GB. Use the baseline when configuring a Lambda image. [AWS MicroVM sizing](https://docs.aws.amazon.com/lambda/latest/dg/microvms-images.html#microvms-images-sizing)

## Prepare the cluster

Use EKS Auto Mode on Kubernetes 1.36 or later with network policy enforcement. Allow the Moyai worker to reach sandbox pods on TCP 8443. Plan for 20 GiB of ephemeral storage and 256 MiB of runtime memory overhead per active workspace in addition to its CPU and memory requests. If you need to provision a cluster, see [AWS's EKS Terraform examples](https://github.com/aws-samples/sample-eks-docs/tree/main/agents/terraform). [Moyai sandbox prerequisites](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#prerequisites)

Select one kubeconfig file for the target cluster. Pass its path and current context to Terraform so it uses the same cluster as `kubectl`.

```bash
export KUBECONFIG="$HOME/.kube/config"
export TF_VAR_kubeconfig_path="$KUBECONFIG"
export TF_VAR_kube_context="$(kubectl config current-context)"
kubectl get runtimeclass isolated-sandbox
```

For a fresh install, prepare the `moyai` namespace, HTTPS ingress, and the `moyai-runtime` and `moyai-database` Secrets. The runtime Secret identifies your LiteLLM gateway, Responses-capable model and private S3 bucket. The database Secret holds your PostgreSQL connection URL. Grant the worker access to the bucket for checkpoints. Keep credentials in the Secrets so only their names enter Terraform state. [Chart prerequisites and Secret keys](https://github.com/BerriAI/moyai/blob/v0.3.0/charts/moyai/README.md#prerequisites-and-secrets)

If you also need a gateway, [deploy LiteLLM with Terraform](../../proxy/deploy/terraform.md). Use the [LiteLLM Terraform provider](../../proxy/configuration/terraform.md) to manage gateway resources such as teams and virtual keys.

In a new directory, save your site settings as `installation.yaml`. Replace the origin, external Temporal address and namespace, and retained storage class with your own. Use a unique installation ID if you share infrastructure. For bundled Temporal on remote PostgreSQL or an HA installation, follow the [HA setup sequence](./high_availability.md).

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

## Get the signed chart and its EKS settings

Download the release archive next to `installation.yaml`.

```bash
curl -fLO https://github.com/BerriAI/moyai/releases/download/v0.3.0/moyai-0.3.0.tgz
shasum -a 256 moyai-0.3.0.tgz
```

Follow the [v0.3.0 signature verification instructions](https://github.com/BerriAI/moyai/releases/tag/v0.3.0) for the chart and both images. Match the archive checksum to the verified chart layer, then extract the EKS preset. It enables Kubernetes workspaces and pins the application and workspace images by digest.

```bash
tar -xOf moyai-0.3.0.tgz moyai/files/eks-values.yaml > eks-values.yaml
```

## Install with Terraform

Save this as `main.tf` alongside the archive and the two YAML files. The `kubernetesSandbox` values size each workspace. Apply the signed EKS preset last to keep the release's image pins.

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

```bash
terraform init
terraform plan -out=moyai.tfplan
terraform apply moyai.tfplan
```

## Check a workspace

Open `publicUrl`, start a **new** conversation and ask Moyai to run `uname -m` in the workspace terminal. While the workspace is active, inspect its pod in the sandbox namespace.

```bash
kubectl get pods -n moyai-moyai-sandboxes -l moyai.ai/sandbox=true \
  -o 'custom-columns=POD:.metadata.name,RUNTIME:.spec.runtimeClassName,CPU:.spec.containers[0].resources.requests.cpu,REQUEST:.spec.containers[0].resources.requests.memory,LIMIT:.spec.containers[0].resources.limits.memory'
```

The workspace pod should show `isolated-sandbox`, `4` CPU, and `16Gi` for both memory columns. For other sizes, Moyai accepts 2, 4, 8, 16, 32 or 64 vCPUs and 2, 4 or 8 GiB per vCPU, subject to EKS capacity. [Workspace sizing and recovery](https://github.com/BerriAI/moyai/blob/v0.3.0/docs/kubernetes-sandboxes.md#capacity-and-recovery)
