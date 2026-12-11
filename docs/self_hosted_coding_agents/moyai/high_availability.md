---
title: Deploy Moyai for high availability
sidebar_label: High availability
description: Run Moyai across two Kubernetes availability zones, set worker replica limits with Helm, and test recovery after a node failure.
---

{/* keep-version-note */}

Run at least two Moyai application pods on separate nodes in two availability zones. If you lose one node, you can reconnect to the same session through the surviving pod and start another turn. A turn running on the failed node can time out. You can keep your current sandbox provider.

:::note Chart availability
Use the [signed Moyai v0.3.0 chart](https://github.com/BerriAI/moyai/releases/tag/v0.3.0) for HA with one worker in each application pod. For a separate worker pool, check out the [tested worker-pool revision](https://github.com/BerriAI/moyai/tree/d50cb8ced2f1863bf0f4e8f3044d830215faf556). Build and push the image with `--build-arg MOYAI_BUILD_SHA="$(git rev-parse HEAD)"`. Set `image.repository` and `image.digest` to match the image you pushed, and use the chart in `./charts/moyai` from that checkout.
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
- **Shared state.** Connect both replicas to the same PostgreSQL writer endpoint, Temporal namespace, and private object bucket. Use a PostgreSQL service with cross-zone failover and a Temporal service you can reach from either zone. For external PostgreSQL and Temporal, set `postgresql.enabled: false` and `temporal.bundled: false`, and supply `temporal.address` and `temporal.namespace`. Put `MOYAI_DATABASE_URL` in the Secret named by `databaseSecret`.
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

## Scale the worker pool {#scale-workers-independently}

Use a worker pool if tasks queue up in Temporal while the API and broker can handle incoming requests. You can add workers and keep the API, broker, and coordinator pods at `application.highAvailability.replicas`. Each worker takes tasks from multiple sessions as slots open. If you use Lambda MicroVMs, size EKS for worker pods and Lambda for session computers.

Start from an activated HA release. If you run v0.3.0, [upgrade the HA installation](#upgrade-an-ha-installation) to the worker-pool revision before you enable the pool.

For a fixed pool, set `application.highAvailability.workerPool.enabled` to `true` and `workerPool.replicas` to your worker count. To scale on queue depth, install KEDA 2.21 or later and save this overlay as `workers.yaml`.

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

**Set `maxReplicas` in your deployment’s Helm values.** Autoscaling requires a ceiling at least as high as `workerPool.replicas`, the minimum. Budget EKS capacity and PostgreSQL connections for the ceiling plus one worker during a rollout.

At `targetQueueSize: 5`, a backlog of 20 tasks on the model queue gives a target of four workers. The Horizontal Pod Autoscaler (HPA) uses the highest target across the main, control, model, and tool queues.

For external Temporal with TLS, set `authenticationRef` to the name of a `TriggerAuthentication` in the Moyai namespace. Use a Temporal API key or an mTLS certificate and key with permission to describe the task queues. Omit `authenticationRef` for bundled Temporal. [KEDA Temporal authentication](https://keda.sh/docs/2.21/scalers/temporal/)

If you manage network policies, allow pods labeled `app.kubernetes.io/component=moyai-worker` to reach Temporal, PostgreSQL, storage, and the configured model and sandbox services.

Apply the overlay to your HA release. To change the ceiling, edit `maxReplicas` in `workers.yaml` and rerun `helm upgrade` with the same values files.

```bash
helm upgrade "$RELEASE" "$CHART" -n "$NAMESPACE" \
  -f values.yaml -f ha.yaml -f workers.yaml --wait --timeout 15m
kubectl -n "$NAMESPACE" get hpa "keda-hpa-${RELEASE}-moyai-worker"
kubectl -n "$NAMESPACE" get deploy "${RELEASE}-moyai-ha" "${RELEASE}-moyai-worker"
```

Look for `2` under `MINPODS` and `25` under `MAXPODS`. Submit concurrent chats and watch the worker replica count. During scale-down, the HPA uses the highest recommendation from the past five minutes and removes at most one worker per minute.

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
