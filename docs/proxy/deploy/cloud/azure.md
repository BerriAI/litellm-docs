---
title: Azure Reference Architectures
sidebar_label: Azure
description: Deploy LiteLLM on AKS with a private Application Gateway frontend, corporate network access, private endpoints, and NAT egress.
---

import { CloudArchitecture } from '@site/src/components/CloudArchitecture';

# Azure

{/* keep-version-note */}

Connect corporate users and applications through VPN, ExpressRoute, or an approved private access service. Use private DNS and a private Application Gateway frontend. Keep AKS and data connections private. NAT Gateway serves outbound provider calls.

## Helm on AKS {#deploy-this-architecture}

Deploy separate gateway, backend, and UI services with [Helm](../helm.md). Provide the VNet, private AKS cluster, Application Gateway, databases, private endpoints, and corporate network routes.

<CloudArchitecture cloud="azure-aks-micro" />

Use Application Gateway v2 with a private-only frontend in its dedicated subnet. Delegate that subnet to `Microsoft.Network/applicationGateways`. Allow corporate client ranges to reach HTTPS on the private frontend. Configure private DNS for the gateway hostname. See [private Application Gateway deployment](https://learn.microsoft.com/en-us/azure/application-gateway/application-gateway-private-deployment).

Use AGIC v1.7 or later. Set `appgw.ingress.kubernetes.io/use-private-ip: "true"` on the LiteLLM Ingress. AGIC ignores this annotation when the gateway has no private IP. It sends requests directly to pod private IPs. Set routes and health probes for your service layout. See [AGIC private IP configuration](https://learn.microsoft.com/en-us/azure/application-gateway/ingress-controller-private-ip).

<SinceVersion v="1.117.0" /> Set `ingress.controller: appgw` in the chart values. The default, `alb`, groups gateway paths behind placeholder backends that only the AWS Load Balancer Controller resolves, so AGIC drops those routes. With `appgw` the chart renders plain paths to the component Services, without the ALB annotations, and keeps one host under Azure's limit of 100 path rules per URL map.

```yaml
ingress:
  enabled: true
  className: azure-application-gateway
  controller: appgw
```

AGIC serves a `Prefix` path as the string pattern `<path>*`. An MCP server whose name starts with `batches`, `comprehendmedical`, `containers`, `health`, `interactions`, `messages`, `metrics`, `models`, `realtime`, `responses`, `search`, `transcribe`, `ui`, `vector_stores` or `videos` is therefore not reachable at `/<name>/mcp`. Connect to it at `/mcp/<name>` instead. AGIC also cannot express the `/*.txt` rule that routes the UI's RSC payloads, so the chart leaves it out.

Associate NAT Gateway with the AKS subnet for outbound public API calls. Keep PostgreSQL, Redis, and optional Azure OpenAI private endpoints on their private paths. Disable public access to these data services and link their private DNS zones to the VNet.

For identity checks, see [Microsoft Entra Application Proxy](../iap/overview.md#azure). For client certificates, see [Client Authentication with mTLS](../mtls.md). For replicas and rollouts, see [High Availability](../ha/overview.md).
