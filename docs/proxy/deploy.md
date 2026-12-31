---
keywords: [gateway deployment, gateway deployment options, deploy litellm]
title: Deploy LiteLLM
sidebar_label: Overview
hide_table_of_contents: true
description: Deployment guides for Helm, Terraform, sizing, reference architectures, production readiness, upgrades, and health checks.
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# Deploy LiteLLM

Deploy LiteLLM with Helm on Kubernetes or Terraform on AWS and GCP. These guides cover capacity, network design, and production operations.

<GitHubSourceCard
  items={[
    {
      title: 'Deployment Manifests',
      path: 'litellm/deploy',
      description: 'Browse Docker Compose, Kubernetes, and cloud deployment files on GitHub.',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/deploy',
    },
    {
      title: 'Helm values.yaml',
      path: 'litellm/deploy/helm/litellm/values.yaml',
      description: 'Inspect every Helm chart default for replicas, ingress, database, and Redis.',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/helm/litellm/values.yaml',
    },
  ]}
/>

| Topic | Pages |
| --- | --- |
| [Docker](./docker_quick_start.md) | [Non-root images](./docker_quick_start.md#non-root-docker-image): `litellm-non_root` where available before v1.111.0; standard `litellm` from v1.111.0 |
| [Helm](./deploy/helm.md) | Kubernetes deployment with `values.yaml` |
| [Terraform](./deploy/terraform.md) | [AWS](./deploy/terraform.md#aws), [GCP](./deploy/terraform.md#gcp) |
| [Sizing & Scaling](./deploy/sizing.md) | [Autoscaling](./deploy/autoscaling.md), [PostgreSQL](./db_sizing.md), [Redis](./redis_sizing.md), [Server Tuning](./server_tuning.md) |
| [Reference Architectures](./deploy/architecture.md) | [Cloud Deployments](./deploy/cloud/overview.md), [Identity-Aware Proxy](./deploy/iap/overview.md), [mTLS](./deploy/mtls.md), [High Availability](./deploy/ha/overview.md), [Multi-Region](./multi_region.md), [Global Control Plane](./global_control_plane.md) |
| [Production Best Practices](./prod.md) | Production configuration and readiness |
| [Upgrade Guide](./upgrade_guide.md) | Zero-downtime upgrades and rollback |
| [Health Checks](./health.md) | Readiness and liveness probes |
