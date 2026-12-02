---
title: Private container registry setup
description: Pull LiteLLM Enterprise images and the Helm chart from the private registry with OAuth credentials, from a shell or from a Kubernetes cluster.
unlisted: true
---

# Private container registry setup

{/* keep-version-note */}

This guide shows how to pull LiteLLM Enterprise images and the Helm chart from the [private container registry](./private_registry.md) with OAuth credentials.

LiteLLM strongly recommends mirroring images into your own internal registry. This decouples your image pulls from LiteLLM's service availability, and lets you scan images before deployment.

## Credentials

You need four values to use the registry: a client ID, a client secret, a token URL and a registry URL. Contact [support@berri.ai](mailto:support@berri.ai) for assistance with credentials.

## Direct / Shell

You need `curl`, `jq`, Docker and [`crane`](https://github.com/google/go-containerregistry/blob/main/cmd/crane/README.md).

Set `CLIENT_ID`, `CLIENT_SECRET`, `TOKEN_URL` and `REGISTRY_URL` from your credentials.

First, acquire an OAuth access token:

```bash
AT=$(curl -fsS --user "$CLIENT_ID:$CLIENT_SECRET" \
  --data "grant_type=client_credentials&scope=artifacts/token" \
  "$TOKEN_URL" | jq -r .access_token)
```

Use it to fetch your registry credentials:

```bash
curl -fsS --header "Authorization: Bearer $AT" \
  "$REGISTRY_URL" > creds.json
```

Then log Docker in to the registry:

```bash
REGISTRY=$(jq -r .ecr.registry creds.json)
jq -r .ecr.password creds.json \
  | docker login --username AWS --password-stdin "$REGISTRY"
```

At this point, you can list available versions:

```bash
crane ls "$REGISTRY/litellm/enterprise/litellm"
```

And pull a release, setting `TAG` to the version you want:

```bash
docker pull "$REGISTRY/litellm/enterprise/litellm:$TAG"
```

The OAuth access token is valid for one hour and is only needed to fetch `creds.json`. The registry login has its own expiry, which you can check with:

```bash
jq -r .ecr.expiresAt creds.json
```

When either expires, repeat the steps above. `creds.json` contains a registry password, so delete it when you are done.

## Kubernetes / Helm

These steps are for clusters that pull images directly from the LiteLLM registry. Because registry credentials are short-lived, the cluster needs a way to keep renewing them. LiteLLM recommends [External Secrets Operator](https://external-secrets.io/) (ESO) for this.

### Step 1: Create a self-renewing image pull Secret

This requires ESO to be installed, including the ExternalSecret v1 and Webhook CRDs.

Save the YAML from the [appendix](#appendix-external-secrets-yaml) as `litellm-enterprise-external-secrets.yaml`. Apply it and wait for the pull Secret to be ready:

```bash
kubectl apply -f litellm-enterprise-external-secrets.yaml

kubectl -n litellm wait --for=condition=Ready \
  externalsecret/litellm-enterprise-pull --timeout=180s
```

This creates a `litellm` namespace containing an image pull Secret named `litellm-enterprise-pull`. ESO renews it every 30 minutes.

### Step 2: Point the chart at the private registry

Save the following as `registry-values.yaml`, replacing `<REGISTRY>` with the registry hostname. This is the value of `$REGISTRY` after the Docker login command, not the registry URL from your credentials.

```yaml
imagePullSecrets:
  - name: litellm-enterprise-pull
gateway:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-gateway"
backend:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-backend"
ui:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-ui"
migrationJob:
  image:
    repository: "<REGISTRY>/litellm/enterprise/litellm-migrations"
```

You do not need to set image tags. They default to the chart's `appVersion`.

### Step 3: Log Helm in and deploy

Using `creds.json` and `$REGISTRY` from the [Direct / Shell](#direct--shell) section, log Helm in to the registry:

```bash
jq -r .ecr.password creds.json \
  | helm registry login "$REGISTRY" \
      --username AWS --password-stdin
```

Then deploy the chart. Set `CHART_VERSION` to the chart release you want. `values.yaml` is your own application settings file.

```bash
helm upgrade --install litellm \
  "oci://$REGISTRY/litellm/enterprise/chart/litellm" \
  --version "$CHART_VERSION" --namespace litellm \
  -f values.yaml -f registry-values.yaml
```

## Appendix: External Secrets YAML

Save the following as `litellm-enterprise-external-secrets.yaml`, replacing the four placeholders (`<CLIENT_ID>`, `<CLIENT_SECRET>`, `<TOKEN_URL>` and `<REGISTRY_URL>`) with the values from your credentials.

The file then contains your client secret, so handle it accordingly.

```yaml
apiVersion: v1
kind: Namespace
metadata: {name: litellm}
---
apiVersion: v1
kind: Secret
metadata:
  name: litellm-ops-client
  namespace: litellm
  labels:
    external-secrets.io/type: webhook
type: Opaque
stringData:
  client_id: "<CLIENT_ID>"
  client_secret: "<CLIENT_SECRET>"
---
apiVersion: generators.external-secrets.io/v1alpha1
kind: Webhook
metadata: {name: litellm-ops-token, namespace: litellm}
spec:
  url: "<TOKEN_URL>"
  method: POST
  timeout: 30s
  headers:
    Content-Type: application/x-www-form-urlencoded
    Authorization: >-
      Basic {{ printf "%s:%s" .client.client_id
      .client.client_secret | b64enc }}
  body: "grant_type=client_credentials&scope=artifacts%2Ftoken"
  result:
    jsonPath: "$"
  secrets:
    - name: client
      secretRef:
        name: litellm-ops-client
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: {name: litellm-ops-access-token, namespace: litellm}
spec:
  refreshPolicy: Periodic
  refreshInterval: 15m
  target:
    name: litellm-ops-access-token
    creationPolicy: Owner
    template:
      engineVersion: v2
      metadata:
        labels:
          external-secrets.io/type: webhook
      data:
        access_token: "{{ .access_token }}"
  dataFrom:
    - sourceRef:
        generatorRef:
          apiVersion: generators.external-secrets.io/v1alpha1
          kind: Webhook
          name: litellm-ops-token
---
apiVersion: generators.external-secrets.io/v1alpha1
kind: Webhook
metadata: {name: litellm-ops-registry-credentials, namespace: litellm}
spec:
  url: "<REGISTRY_URL>"
  method: GET
  timeout: 30s
  headers:
    Authorization: 'Bearer {{ .token.access_token }}'
  result:
    jsonPath: "$.ecr"
  secrets:
    - name: token
      secretRef:
        name: litellm-ops-access-token
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: {name: litellm-enterprise-pull, namespace: litellm}
spec:
  refreshPolicy: Periodic
  refreshInterval: 30m
  target:
    name: litellm-enterprise-pull
    creationPolicy: Owner
    template:
      engineVersion: v2
      type: kubernetes.io/dockerconfigjson
      metadata:
        annotations:
          litellm-registry-expires-at: "{{ .expiresAt }}"
      data:
        .dockerconfigjson: >-
          {"auths": {
            {{ .registry | toJson }}: {
              "username": "AWS",
              "password": {{ .password | toJson }},
              "auth": {{ printf "AWS:%s" .password | b64enc | toJson }}
            }
          }}
  dataFrom:
    - sourceRef:
        generatorRef:
          apiVersion: generators.external-secrets.io/v1alpha1
          kind: Webhook
          name: litellm-ops-registry-credentials
```
