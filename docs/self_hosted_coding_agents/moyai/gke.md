---
title: Run Moyai workspaces on GKE with gVisor
sidebar_label: GKE with gVisor
description: Configure the Moyai Helm chart to run agent commands in gVisor pods on GKE Standard. Check the runtime and restore a workspace file in a new pod.
---

Use this guide if you want agents to run shell commands and browser tasks inside your GKE Standard cluster. Moyai starts a Kubernetes Job for each active workspace. If you want to host the Moyai application on GKE and keep agent workspaces on Modal, use the [standard Helm installation](./deployment.md#kubernetes).

{/* keep-version-note */}
:::note Preview
Use [Moyai commit `27fcaa7`](https://github.com/BerriAI/moyai/tree/27fcaa7d394bd5d6829faf9987f3894425b71ef1) to build the images and install the chart. The signed v0.2.1 chart predates the `gvisor` setting. We verified local startup. We still need to verify browser tasks and checkpoint recovery on GKE.
:::

## Prepare the cluster

Use Helm 3.19 or later and a GKE Standard cluster on Kubernetes 1.29 or later. Add a [node pool with GKE Sandbox for gVisor](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/sandbox-pods). Check the cluster context, runtime class, and node labels.

```bash
kubectl config current-context
kubectl get runtimeclass gvisor -o yaml
kubectl get nodes -l sandbox.gke.io/runtime=gvisor
```

Enable network policy enforcement and allow the Moyai worker to reach workspace pod IPs on TCP 8443. With the default workspace size, allow 2 vCPUs, 8 GiB of memory, and 20 GiB of ephemeral storage per pod.

## Install the chart

For a fresh install, prepare the `moyai` namespace, HTTPS ingress, a storage class, PostgreSQL, Temporal, and a LiteLLM gateway model that supports the Responses API. Put credentials in the `moyai-runtime` and `moyai-database` Secrets. For checkpoints, use a private S3-compatible bucket with conditional writes, SSE-S3 encryption, and SHA-256 checksum support. [Chart prerequisites and Secret keys](https://github.com/BerriAI/moyai/blob/27fcaa7d394bd5d6829faf9987f3894425b71ef1/charts/moyai/README.md#prerequisites-and-secrets)

[Build the application and workspace images](https://github.com/BerriAI/moyai/blob/27fcaa7d394bd5d6829faf9987f3894425b71ef1/docs/kubernetes-sandboxes.md#build-and-install-from-this-revision). Save your application settings in `installation.yaml`. Replace the registry path, image digest, HTTPS URL, storage class, and Temporal settings with yours.

```yaml
image:
  repository: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai
  digest: sha256:APPLICATION_DIGEST
publicUrl: https://moyai.example.com
persistence:
  storageClass: my-retained-storage
temporal:
  address: temporal.example.com:7233
  namespace: moyai
  tls: true
```

Save the following as `gke-workspaces.yaml`. Replace the example workspace image with the one you built, including its SHA-256 digest.

```yaml
kubernetesSandbox:
  enabled: true
  runtimeClass: gvisor
  namespace: moyai-workspaces
  image: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai-workspace@sha256:WORKSPACE_DIGEST
```

If the RuntimeClass lists `overhead.podFixed`, enter its per-pod CPU and memory under `kubernetesSandbox.gvisorPodOverhead` as `cpuMillis` and `memoryMiB`. Round up to whole units. Leave both at zero if the class declares no overhead.

From the Moyai checkout, install into the namespace that holds your Secrets.

```bash
helm install moyai ./charts/moyai --namespace moyai \
  -f installation.yaml -f gke-workspaces.yaml \
  --wait --timeout 15m
```

## Verify a workspace and its checkpoint

Start a new conversation in Moyai. Ask the agent to open a page in its browser, write the page title to `/workspace/gke-check.txt`, and report the file's SHA-256 checksum. While the workspace is active, check the pod placement.

```bash
kubectl get pods -n moyai-workspaces -l moyai.ai/sandbox=true \
  -o custom-columns='POD:.metadata.name,RUNTIME:.spec.runtimeClassName,NODE:.spec.nodeName,JOB:.metadata.ownerReferences[0].name'
```

Look for `gvisor` under `RUNTIME` and a node from the sandbox pool under `NODE`. After Moyai accepts the checkpoint, delete the **test session's Job**. In the same conversation, ask the agent to read the existing file and report its checksum without recreating it. Confirm that you see a new Job and the original checksum.
