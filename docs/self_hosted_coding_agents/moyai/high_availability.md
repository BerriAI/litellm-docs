---
title: Deploy Moyai for high availability
sidebar_label: High availability
description: Run Moyai on Kubernetes across two availability zones in one region. Scale workers independently with Helm and test recovery after a node failure.
---

{/* keep-version-note */}

Run at least two Moyai application pods on separate nodes in two availability zones. If you lose one node, you can reconnect to the same session through the surviving pod and start another turn. A turn running on the failed node can time out. You can keep your current sandbox provider.

:::note Chart availability
The [signed Moyai v0.3.0 chart](https://github.com/BerriAI/moyai/releases/tag/v0.3.0) supports HA with a worker in each application pod. Independent worker pools require a newer chart and matching application image. To use the [tested source revision](https://github.com/BerriAI/moyai/tree/d50cb8ced2f1863bf0f4e8f3044d830215faf556), build and push the image from that checkout with `--build-arg MOYAI_BUILD_SHA="$(git rev-parse HEAD)"`. Set `image.repository` and `image.digest` to that image and use `./charts/moyai` from the same checkout.
:::

## Prepare the cluster

```mermaid
flowchart LR
    client[Client] --> ingress[Regional load balancer]
    subgraph region[One region]
        ingress --> a[Moyai pod in zone A]
        ingress --> b[Moyai pod in zone B]
    end
    a --> state[Shared PostgreSQL, Temporal and object storage]
    b --> state
```

- **Placement.** Provide worker nodes with `kubernetes.io/hostname` and `topology.kubernetes.io/zone` labels. Size each zone to serve the workload on its own. Allow room for one extra pod during a rollout.
- **Shared state.** Connect both replicas to the same external PostgreSQL writer endpoint, Temporal namespace, and private object bucket. Use a PostgreSQL service with cross-zone failover and a Temporal service you can reach from either zone. This guide uses external PostgreSQL and Temporal. Set `postgresql.enabled: false` and `temporal.bundled: false`, and supply `temporal.address` and `temporal.namespace`. Put `MOYAI_DATABASE_URL` in the Secret named by `databaseSecret`.
- **Traffic.** Route the public and broker URLs through ingress that can reach ready backends in both zones. If you manage NetworkPolicies, allow the new pods with `app.kubernetes.io/component=moyai-ha` before the switch.

By default, each application pod runs the API, broker, coordinator, and worker. Both pods serve requests. One coordinator holds a PostgreSQL advisory lock for background work. The workers poll the same Temporal queue. For planned node drains, the chart includes a PodDisruptionBudget with `maxUnavailable: 1`. See the [LiteLLM Gateway single-region HA pattern](../../proxy/deploy/ha/overview.md#make-one-region-resilient).

## Activate one pod first

Use Bash with Helm, `kubectl`, and `jq` from the root of the Moyai checkout. Set your Helm release name and existing namespace. Use your complete installation values in `values.yaml`, including any sandbox and storage settings. If you used additional values files, pass them to both Helm commands in their original order.

```bash
RELEASE=moyai
NAMESPACE=moyai
CHART=./charts/moyai
```

If you use the signed chart, set `CHART` to the path to the verified chart package.

For a **new installation**, prepare the [runtime and database Secrets](https://github.com/BerriAI/moyai/blob/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8/charts/moyai/README.md#prerequisites-and-secrets), then install in single-pod mode.

```bash
helm install "$RELEASE" "$CHART" -n "$NAMESPACE" -f values.yaml \
  --set application.mode=singlePod --wait --timeout 15m
```

For an **existing installation**, start with its activated single pod on the HA-capable image. If you run an older image, complete the [image upgrade on the single pod](https://github.com/BerriAI/moyai/blob/9a3bdfa9a53bd530a5fc7f7d7123f02e5bf27eb8/charts/moyai/README.md#restart-recovery-and-upgrades) first.

Sign in and [create and download a file](./setup.md#check-the-model-connection). Keep that session for the recovery test. Back up the original state volume and retain it for maintenance.

## Switch the release to HA

Each replica needs its own copy of `installation.json`, which contains the installation keys. Stream the file from the API container into a dedicated, immutable Secret in the release namespace. Choose a new name for this revision. Keep the contents out of Helm values, logs, and Git.

```bash
set -o pipefail
RECEIPT_SECRET=moyai-activated-r1
kubectl -n "$NAMESPACE" exec "deployment/${RELEASE}-moyai" -c api -- \
  cat /data/installation.json |
  kubectl -n "$NAMESPACE" create secret generic "$RECEIPT_SECRET" \
    --from-file=installation.json=/dev/stdin --dry-run=client -o json |
  jq -e 'select(.data["installation.json"] | @base64d | fromjson? | type == "object") | .immutable = true' |
  kubectl -n "$NAMESPACE" create -f -
```

Save the following as `ha.yaml`. Match `installationSecret` to the name you used above.

```yaml
application:
  mode: highAvailability
  highAvailability:
    installationSecret: moyai-activated-r1
    replicas: 2
```

Schedule a maintenance window for the switch. Upgrade the **same release** with the same image, installation ID, URLs, credentials, and data destinations. During the switch, traffic can pause until the new pods pass readiness.

```bash
helm upgrade "$RELEASE" "$CHART" -n "$NAMESPACE" \
  -f values.yaml -f ha.yaml --wait --timeout 15m
```

## Scale workers independently

Use a separate worker pool when tasks wait in Temporal while the API and broker have enough capacity. The API, broker, and coordinator stay at `application.highAvailability.replicas`. Each worker can process tasks from several sessions and pick up more as slots become available. With Lambda MicroVMs, Lambda provides the session computers and has its own capacity limits.

Start with an activated HA installation on the [worker-pool chart and matching image](https://github.com/BerriAI/moyai/blob/d50cb8ced2f1863bf0f4e8f3044d830215faf556/charts/moyai/docs/high-availability.md#scale-workers-independently). If you already run the v0.3.0 image in HA, follow the [image upgrade procedure](#upgrade-an-ha-installation) first.

For a fixed pool, set `application.highAvailability.workerPool.enabled: true` and set `workerPool.replicas` to the number of worker pods you want. For autoscaling, install KEDA 2.21 or later and save the following overlay as `workers.yaml`.

```yaml
application:
  highAvailability:
    workerPool:
      enabled: true
      replicas: 2
      autoscaling:
        enabled: true
        maxReplicas: 25
        targetQueueSize: 5
        authenticationRef: moyai-temporal-scaler
```

With autoscaling enabled, `workerPool.replicas` sets the minimum. **Each deployment must supply its own `maxReplicas`** in its Helm values. This ceiling must be at least `workerPool.replicas`. The example allows 2 to 25 worker pods. Choose a ceiling your EKS nodes and PostgreSQL connection budget can support, including an extra worker during a rollout.

`targetQueueSize: 5` targets five waiting tasks per worker. KEDA checks the installation's main, control, model, and tool queues. The autoscaler uses the largest worker count those queues request.

For external Temporal with TLS, replace `moyai-temporal-scaler` with a `TriggerAuthentication` in the Moyai namespace. Give it a Temporal API key or client certificate and key with access to describe the task queues. Omit `authenticationRef` for bundled Temporal. [KEDA Temporal authentication](https://keda.sh/docs/2.21/scalers/temporal/)

If you manage network policies, allow pods labeled `app.kubernetes.io/component=moyai-worker` to reach Temporal, PostgreSQL, storage, and the configured model and sandbox services.

Apply the overlay to the same release. To change the ceiling later, edit `maxReplicas` in `workers.yaml` and repeat the upgrade.

```bash
helm upgrade "$RELEASE" "$CHART" -n "$NAMESPACE" \
  -f values.yaml -f ha.yaml -f workers.yaml --wait --timeout 15m
kubectl -n "$NAMESPACE" get hpa "keda-hpa-${RELEASE}-moyai-worker"
kubectl -n "$NAMESPACE" get deploy "${RELEASE}-moyai-ha" "${RELEASE}-moyai-worker"
```

Check `MINPODS` and `MAXPODS` on the HPA. With this overlay they should read `2` and `25`. Submit concurrent chats and watch the worker Deployment as the queue grows. After it drains, the autoscaler waits for a five-minute stabilization window and removes at most one worker per minute.

## Verify failover

Check that the two ready pods occupy different nodes and zones. Inspect the ready endpoints for the public Service and, if you configured a separate broker URL, the broker Service.

```bash
kubectl -n "$NAMESPACE" get pods -o wide \
  -l "app.kubernetes.io/instance=$RELEASE,app.kubernetes.io/component=moyai-ha"
kubectl get nodes -L topology.kubernetes.io/zone
kubectl -n "$NAMESPACE" get endpointslices \
  -l "kubernetes.io/service-name in (${RELEASE}-moyai,${RELEASE}-moyai-broker)" \
  -o 'custom-columns=SERVICE:.metadata.labels.kubernetes\.io/service-name,NODES:.endpoints[*].nodeName,READY:.endpoints[*].conditions.ready'
```

In a test cluster, check each pod's coordinator on port `8788`. Look for `X-Moyai-Coordinator-State: leader` in the response headers to `GET /health`. Start a turn, take that leader's node offline, and reconnect through your usual URL. Open the saved file and submit a new turn in the same session. Keep the node offline until the new turn completes. Check the interrupted turn's status and tool results before retrying an action.

In a local cluster with simulated zones and a Modal sandbox, we saw the first successful authenticated read 6 seconds after node loss. We received 14 successful reads in 23 attempts. Moyai accepted a new turn after 25 seconds and finished it about 45 seconds after node loss. The saved file kept its checksum. The turn running at the time of failure timed out. [Node-loss test results](https://github.com/BerriAI/moyai/pull/867)

To measure recovery from a zone outage, repeat the drill across real zones. Test database writer failover and loss of a Temporal, storage, or ingress endpoint against your own recovery targets.

## Upgrade an HA installation

Reserve a maintenance window for image or schema changes. Return the release to `singlePod` mode with `application.suspended: true` on the current image. If you enabled a separate pool, disable both `workerPool.enabled` and `workerPool.autoscaling.enabled` in that same upgrade. Wait for the HA application and worker pods to exit, then clear `application.suspended` and activate the single pod on its original state volume. Follow the [chart maintenance procedure](https://github.com/BerriAI/moyai/blob/d50cb8ced2f1863bf0f4e8f3044d830215faf556/charts/moyai/docs/high-availability.md#recovery-and-maintenance) to upgrade. After activation on the new image, create a fresh receipt Secret and switch back to HA.
