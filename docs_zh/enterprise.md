---
title: 企业版（Enterprise）
sidebar_label: 企业版（Enterprise）
hide_title: true
description: LiteLLM Enterprise 在开源 AI 网关基础上提供企业级 SSO、审计日志、分级管理员权限、多区域部署与商业 SLA 支持，完全自托管于你的自有云环境。
---

import {EnterpriseHero, TierStack} from '@site/src/components/Conversion/Enterprise';
import {Tiles, SalesBand} from '@site/src/components/Conversion';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

<EnterpriseHero />

## 在开源版基础上的增强能力

LiteLLM Enterprise 与开源版共享同一个网关镜像，只需注入 License Key 即可原地解锁全部企业级功能，无需迁移架构或重建数据。

<TierStack />

<GitHubSourceCard
  items={[
    {
      title: '企业版网关模块',
      path: 'litellm/enterprise',
      description: '查看构建在开源网关之上的企业级 Hook、控制台模块与授权机制。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/enterprise',
    },
    {
      title: '统一网关发布版本',
      path: 'BerriAI/litellm/releases',
      description: '开源版与企业版共享同一版本标签、签名容器镜像与更新日志。',
      href: 'https://github.com/BerriAI/litellm/releases',
    },
  ]}
/>

## 为企业组织带来的核心升级

<Tiles size="lg" columns={3} items={[
  {icon: 'compliance', title: '可直接交付安全团队的合规认证', text: '通过 SOC 2 Type II 审计，完全自托管确保数据不出内网，并提供可验签的官方 Docker 镜像。', to: 'https://trust.litellm.ai/', more: '验证签名镜像', moreTo: '/docs/proxy/docker_image_security'},
  {icon: 'sso', title: '与企业身份系统打通', text: '支持 Okta、Entra ID、Google Workspace 及任意 OIDC / SAML 协议的 SSO 与 SCIM，权限随组织架构同步。', to: '/docs/proxy/admin_ui_sso'},
  {icon: 'audit', title: '管理员操作全程可审计', text: '完整记录密钥、团队与模型变更的审计日志，支持按合规要求配置保留周期。', to: '/docs/proxy/audit_logs'},
  {icon: 'budget', title: '团队自治管理密钥与预算', text: '团队管理员无需接触 Master Key 即可管理本项目下的密钥、模型与预算，并在触达上限前收到告警。', to: '/docs/proxy/access_control'},
  {icon: 'secrets', title: '提供商密钥留在企业密钥库', text: '原生对接 AWS、Azure、GCP、HashiCorp Vault 与 CyberArk 密钥管理器，支持虚拟密钥自动轮换。', to: '/docs/secret_managers/overview'},
  {icon: 'support', title: '原厂核心工程师直接响应', text: '配备与 LiteLLM 核心开发团队直连的专属沟通渠道，并可选 7x24 小时生产级 SLA 保障。', to: '/docs/enterprise/support'},
]} />

<SalesBand source="enterprise-page-mid-zh" title="在你的自有基础设施上试用企业版" text="与团队沟通部署架构与安全审查需求，申请包含完整功能的 30 天免费试用 License。" />

## 适用团队

适合在生产环境中规模化运行 LiteLLM（100+ 用户或 10+ 生产 AI 业务线），需要 SSO、审计日志、细粒度权限管控与原厂技术支持的团队。Admin UI SSO 免费支持最多 5 位用户，超过 5 位需要企业版授权。正在评估试用的工程师可参阅[企业版快速上线指南](/docs/learn/enterprise_quickstart)，已在使用开源版的团队可参考[从开源版平滑升级](/docs/enterprise/moving_from_oss)。

## 完整企业版功能清单

以下能力均通过同一个 License Key 解锁：

### 安全与访问控制

- **[Admin UI 单点登录（SSO）](/docs/proxy/admin_ui_sso)：** 支持 Okta、Azure AD、Google Workspace 及任意 OIDC/SAML 身份提供商
- **[基于 JWT 的请求鉴权](/docs/proxy/token_auth)：** 直接使用企业 IdP 签发的 Token 访问网关
- **[审计日志与保留策略](/docs/proxy/audit_logs)：** 记录所有管理操作与密钥级变更
- **[基于角色的访问控制（RBAC）](/docs/proxy/access_control)：** 组织、团队与用户多级权限模型
- **[公私路由隔离](/docs/proxy/public_routes)** 与 **[IP 白名单访问控制](/docs/proxy/ip_address)**
- **[虚拟密钥自动轮换](/docs/proxy/virtual_keys#-key-rotations)** 与 **[外部密钥管理器集成](/docs/secret_managers/overview)**（AWS KMS/Secrets Manager、Azure Key Vault、Google KMS、HashiCorp Vault、CyberArk）
- **[AI Hub 内部模型门户](/docs/proxy/ai_hub)：** 为内部开发者展示可用模型、MCP 服务、Agent 与技能清单

### 治理与成本管控

- **[多租户架构](/docs/proxy/multi_tenant_architecture)** 与 **[项目管理](/docs/proxy/project_management)**
- **[按标签统计预算](/docs/proxy/provider_budget_routing)** 与 **[单密钥分模型预算](/docs/proxy/per_model_budgets)**
- **[临时预算扩容](/docs/proxy/temporary_budget_increase)** 与 **[预算软阈值邮件告警](/docs/proxy/budget_alerts#team-soft-budget-alerts)**
- **[程序化消费报表导出](/docs/proxy/cost_tracking#-enterprise-generate-spend-reports)**

### 可观测、合规与安全护栏 {#guardrails-oss-vs-enterprise}

开源护栏框架默认包含自定义护栏与 Presidio PII 脱敏。以下内置回调集成需要 LiteLLM Enterprise 授权：`llmguard_moderations`、`llamaguard_moderations`、`hide_secrets`、`openai_moderations`、`google_text_moderation`、`lakera_prompt_injection` 以及 `aporia_prompt_injection`。

同时支持按团队隔离日志（[Team-Based Logging](/docs/proxy/team_logging)）、日志归档至 [GCS / Azure Blob](/docs/observability/gcs_bucket_integration)、强制必填元数据校验与请求体大小限制。

## 启用方式、版本支持与商业 SLA {#professional-support}

在现有 Docker 镜像或 pip 部署环境中添加环境变量并重启网关即可启用企业版：

```env
LITELLM_LICENSE="<your-enterprise-license-key>"
```

重启后访问 `http://<your-proxy-host>:<port>/`，API 文档页面描述中将显示 **Enterprise Edition**。数据全程留存在你的自有环境中，支持直接签约或通过 [AWS / Azure Marketplace 采购](/docs/data_security#legalcompliance-faqs)。

LiteLLM 同时维护最近 4 个稳定小版本线的安全与缺陷修复，详见[版本支持策略](/docs/enterprise/version_support)与[支持 SLA 说明](/docs/enterprise/support)。商务咨询请访问 [enterprise.litellm.ai/demo](https://enterprise.litellm.ai/demo) 或发送邮件至 [support@berri.ai](mailto:support@berri.ai)。

<SalesBand source="enterprise-page-bottom-zh" />
