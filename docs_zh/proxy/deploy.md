---
keywords: [gateway deployment, gateway deployment options, deploy litellm, 生产部署]
title: 部署 LiteLLM 网关
sidebar_label: 生产部署总览
hide_table_of_contents: true
description: LiteLLM 生产部署指南：涵盖 Helm、Terraform、容量规划、参考架构、生产就绪检查、零停机升级与健康检查。
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# 部署 LiteLLM 网关

使用 Helm 在 Kubernetes 上部署 LiteLLM，或使用 Terraform 在 AWS 与 GCP 上自动化编排。以下指南涵盖容量规划、网络拓扑设计与生产运维实践。

<GitHubSourceCard
  items={[
    {
      title: '部署编排清单',
      path: 'litellm/deploy',
      description: '在 GitHub 上浏览 Docker Compose、Kubernetes 与各云平台部署文件。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/deploy',
    },
    {
      title: 'Helm values.yaml',
      path: 'litellm/deploy/helm/litellm/values.yaml',
      description: '查看 Helm Chart 关于副本数、Ingress、数据库与 Redis 的默认配置。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/helm/litellm/values.yaml',
    },
  ]}
/>

| 主题 | 相关文档 |
| --- | --- |
| [Docker 快速开始](/zh/docs/proxy/docker_quick_start) | [非 root 镜像说明](/zh/docs/proxy/docker_quick_start#non-root-docker-image)：v1.111.0 前使用 `litellm-non_root`，v1.111.0 起标准 `litellm` 镜像默认非 root 运行 |
| [Helm 部署](/docs/proxy/deploy/helm) | Kubernetes 部署与 `values.yaml` 配置 |
| [Terraform](/docs/proxy/deploy/terraform) | [AWS](/docs/proxy/deploy/terraform#aws)、[GCP](/docs/proxy/deploy/terraform#gcp) |
| [容量规划与扩缩容](/docs/proxy/deploy/sizing) | [自动扩缩容](/docs/proxy/deploy/autoscaling)、[PostgreSQL 选型](/docs/proxy/db_sizing)、[Redis 选型](/docs/proxy/redis_sizing)、[服务参数调优](/docs/proxy/server_tuning) |
| [参考架构](/docs/proxy/deploy/architecture) | [云平台部署](/docs/proxy/deploy/cloud/overview)、[身份感知代理 IAP](/docs/proxy/deploy/iap/overview)、[双向 TLS (mTLS)](/docs/proxy/deploy/mtls)、[高可用架构](/docs/proxy/deploy/ha/overview)、[多区域部署](/docs/proxy/multi_region)、[全局控制平面](/docs/proxy/global_control_plane) |
| [生产最佳实践](/docs/proxy/prod) | 生产环境配置与上线前检查 |
| [版本升级指南](/docs/proxy/upgrade_guide) | 零停机滚动升级与回滚 |
| [健康检查](/docs/proxy/health) | Readiness 与 Liveness 探针配置 |
