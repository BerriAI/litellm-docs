---
title: Install Moyai on GKE with gVisor
sidebar_label: GKE with gVisor
description: Install Moyai on GKE Standard with Helm. Create a gVisor node pool, run a browser task, and verify that a replacement workspace restores the file.
---

Use this guide for a fresh installation on an existing GKE Standard cluster. Moyai runs the application on your regular node pool. Each active agent workspace gets its own Kubernetes Job on a gVisor node. To keep workspaces on Modal, use the [standard Helm installation](./deployment.md#kubernetes).

![A browser connects to the Moyai application on GKE over HTTPS. The worker runs shell and browser tasks in a separate gVisor Job over TLS. The workspace saves and restores files through signed URLs to the checkpoint bucket.](./gke-infrastructure.svg)

[Open the full-size GKE architecture diagram](./gke-infrastructure.svg)

{/* keep-version-note */}
:::note Preview
Build both images and install the chart from [Moyai commit `309e280`](https://github.com/BerriAI/moyai/tree/309e2802446a2e06a9383108d909b4b1a97b53f1). The signed v0.2.1 chart predates the `gvisor` setting. We tested Chromium and checkpoint recovery on GKE Standard 1.36.4. [GKE test results](https://github.com/BerriAI/moyai/pull/898)
:::

## 1. Connect to your cluster

You need Kubernetes 1.29 or later, Helm 3.19 or later, `kubectl`, and the Google Cloud CLI with `gke-gcloud-auth-plugin`. Set `LOCATION` to the cluster's zone or region. Use these settings in the same shell throughout the install.

```bash
PROJECT_ID=your-project-id
CLUSTER=your-cluster
LOCATION=us-west1-b

gcloud container clusters get-credentials "$CLUSTER" --project "$PROJECT_ID" --location "$LOCATION"
kubectl config current-context
helm version --short
gcloud container clusters describe "$CLUSTER" --project "$PROJECT_ID" --location "$LOCATION" \
  --format='yaml(networkConfig.datapathProvider,networkPolicy.enabled)'
```

Check for `ADVANCED_DATAPATH` (GKE Dataplane V2) or `networkPolicy.enabled: true`. Enable network policy enforcement before running agent code. [GKE network policy enforcement](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/network-policy)

## 2. Prepare the gVisor node pool {#prepare-the-cluster}

Keep a regular node pool for the application. If your cluster already has a gVisor pool, skip the create command. Otherwise, this command adds one billable node per pool zone. The example uses AMD64 nodes for both the application and workspaces. [GKE Sandbox node pools](https://docs.cloud.google.com/kubernetes-engine/docs/how-to/sandbox-pods)

```bash
gcloud container node-pools create moyai-gvisor --cluster "$CLUSTER" \
  --project "$PROJECT_ID" --location "$LOCATION" \
  --sandbox=type=gvisor --image-type=COS_CONTAINERD \
  --machine-type=n2-standard-4 --disk-type=pd-balanced --disk-size=80 --num-nodes=1
```

```bash
kubectl get nodes -l sandbox.gke.io/runtime=gvisor
kubectl get runtimeclass gvisor -o yaml
```

Look for a `Ready` node. Record any `overhead.podFixed` values from the RuntimeClass for step 5. Each default workspace requests 2 vCPUs, 8 GiB of memory, and 20 GiB of ephemeral storage. Allow traffic from the worker to workspace pod IPs on TCP 8443.

## 3. Configure ingress, storage, and credentials

Create the application namespace if it does not exist.

```bash
kubectl create namespace moyai
```

Route your HTTPS hostname to Service `moyai-moyai` on port `8080` in that namespace. The chart creates the Service in step 6. Your ingress must support streaming and WebSockets, and `/broker/health` must reach the pod during startup. Choose a retained, encrypted StorageClass for the installation keys. [Ingress requirements](https://github.com/BerriAI/moyai/blob/309e2802446a2e06a9383108d909b4b1a97b53f1/charts/moyai/README.md#ingress-and-cloudflare)

Prepare a PostgreSQL database with empty installation schemas, a Temporal namespace, a LiteLLM gateway with a Responses-capable model, and a private S3-compatible bucket. For checkpoints, the bucket must support conditional writes, SSE-S3 encryption, and SHA-256 checksums. Give the application permission to list the bucket and read and write checkpoint objects. Workspace pods use short-lived URLs.

Use your secret manager to create these Kubernetes Secrets in `moyai`. [Chart Secret settings](https://github.com/BerriAI/moyai/blob/309e2802446a2e06a9383108d909b4b1a97b53f1/charts/moyai/README.md#prerequisites-and-secrets)

| Secret | Keys |
| --- | --- |
| `moyai-runtime` | `LITELLM_API_BASE`, `LITELLM_API_KEY`, `AGENT_MODEL`, `OBJECT_STORAGE_BUCKET`, `OBJECT_STORAGE_REGION`, and a `WORKSPACE_PASSWORD` of at least 16 characters for admin sign-in. |
| `moyai-database` | `MOYAI_DATABASE_URL` for the PostgreSQL database. |

For a custom S3 endpoint, set `OBJECT_STORAGE_ENDPOINT` to its HTTPS URL. If your store uses access keys, put `OBJECT_STORAGE_ACCESS_KEY_ID` and `OBJECT_STORAGE_SECRET_ACCESS_KEY` in `moyai-runtime`. Add `TEMPORAL_API_KEY` there if your Temporal service requires one. Check the Secret names before installing.

```bash
kubectl get secret moyai-runtime moyai-database -n moyai
```

## 4. Build and publish the two images

You need Git, [uv](https://docs.astral.sh/uv/), Docker Buildx, and a Docker repository in Artifact Registry. Give the build account write access and both node pools' service accounts permission to pull images. [Artifact Registry access for GKE](https://docs.cloud.google.com/artifact-registry/docs/integrate-gke)

```bash
REVISION=309e2802446a2e06a9383108d909b4b1a97b53f1
git clone https://github.com/BerriAI/moyai.git
cd moyai
git fetch origin "$REVISION"
git checkout --detach "$REVISION"
```

Set the registry location and repository name. Run the builds from the Moyai checkout.

```bash
REGION=us-west1
REPOSITORY=your-docker-repository
REGISTRY="$REGION-docker.pkg.dev/$PROJECT_ID/$REPOSITORY"
gcloud auth configure-docker "$REGION-docker.pkg.dev"

docker buildx build --platform linux/amd64 --build-arg MOYAI_BUILD_SHA="$REVISION" \
  --tag "$REGISTRY/moyai:$REVISION" --push .
uv sync --frozen
uv run python -m scripts.kubernetes_image --output .data/kubernetes-image
docker buildx build --platform linux/amd64 --tag "$REGISTRY/moyai-workspace:$REVISION" \
  --push .data/kubernetes-image

docker buildx imagetools inspect "$REGISTRY/moyai:$REVISION"
docker buildx imagetools inspect "$REGISTRY/moyai-workspace:$REVISION"
```

Copy the top-level `Digest` from each inspection into its matching field in step 5. Keep workspace images available by digest so older checkpoints can restore.

## 5. Save your Helm values

Save this as `installation.yaml`. Replace the registry path, application digest, hostname, StorageClass, and Temporal settings with yours. Choose a unique `installationId` of up to eight lowercase letters and digits, starting with a letter.

```yaml
installationId: moyaigke
publicUrl: https://moyai.example.com
image:
  repository: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai
  digest: sha256:APPLICATION_DIGEST
runtimeSecret: moyai-runtime
databaseSecret: moyai-database
persistence:
  storageClass: my-retained-storage
temporal:
  address: temporal.example.com:7233
  namespace: moyai
  tls: true
```

Save this as `gke-workspaces.yaml`. Use the workspace image's full registry path and digest. Helm creates `moyai-workspaces` for the Jobs.

```yaml
kubernetesSandbox:
  enabled: true
  runtimeClass: gvisor
  namespace: moyai-workspaces
  image: us-west1-docker.pkg.dev/PROJECT/REPOSITORY/moyai-workspace@sha256:WORKSPACE_DIGEST
```

If the RuntimeClass in step 2 declares overhead, set `cpuMillis` and `memoryMiB` under `kubernetesSandbox.gvisorPodOverhead` to its per-pod CPU in millicores and memory in MiB. Round up to whole units. Both default to zero.

The chart permits DNS on TCP and UDP port 53 to `kube-dns` and `node-local-dns` pods in `kube-system`. If your checkpoint store uses a private address, allow its HTTPS destination in `kubernetesSandbox.extraEgress`. For example, add this block under `kubernetesSandbox` for a private endpoint outside the cluster. Replace the sample IP with the endpoint's address. If the endpoint uses a private certificate authority, configure the worker and workspace image to trust it.

```yaml
  extraEgress:
    - to:
        - ipBlock:
            cidr: 10.20.30.40/32
      ports:
        - protocol: TCP
          port: 443
```

## 6. Install Moyai {#install-the-chart}

Run Helm from the pinned checkout, using both values files. Wait for the application pod to show `Ready`.

```bash
helm install moyai ./charts/moyai --namespace moyai \
  -f installation.yaml -f gke-workspaces.yaml \
  --wait --timeout 15m
kubectl get pods -n moyai
```

## 7. Test a workspace and recover its file {#verify-a-workspace-and-its-checkpoint}

Open the `publicUrl` from step 5 and sign in as `admin` with `WORKSPACE_PASSWORD`. Start a new conversation and send this prompt.

> Open https://example.com/ in the browser. Write the page title and a marker of your choice to `/workspace/gke-check.txt`. Tell me the marker and the file's SHA-256 checksum.

While the workspace is active, identify the test Job. Check that `RUNTIME` is `gvisor` and that `NODE` matches a node from step 2. Record `JOB` and `JOB_UID`.

```bash
kubectl get pods -n moyai-workspaces -l moyai.ai/sandbox=true \
  -o custom-columns='POD:.metadata.name,RUNTIME:.spec.runtimeClassName,NODE:.spec.nodeName,JOB:.metadata.ownerReferences[0].name,JOB_UID:.metadata.ownerReferences[0].uid'
```

Wait for the turn to finish saving. If the conversation shows a workspace save warning, resolve it and repeat the test. Once Moyai accepts the checkpoint, delete that test Job by name.

```bash
kubectl delete job YOUR_TEST_JOB -n moyai-workspaces
```

In the same conversation, ask the agent to **read the existing file and report its marker and SHA-256 without rewriting it**. Run the pod listing again. A successful restore shows a new Job UID and the original marker and checksum.
