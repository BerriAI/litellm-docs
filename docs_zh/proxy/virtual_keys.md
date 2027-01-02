---
title: 虚拟密钥（Virtual Keys）
sidebar_label: 虚拟密钥
description: 通过 LiteLLM 虚拟密钥统一追踪消费、控制模型访问权限、配置客户端 IP 白名单与密钥自动轮换。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 虚拟密钥（Virtual Keys）

虚拟密钥用于在团队与应用间安全分发网关访问权限，替代直接暴露上游模型提供商的原始 API Key。你可以为每个密钥单独配置可用模型、预算上限、RPM/TPM 限流、客户端 IP 白名单及自动轮换策略。

从 v1.111 起，如果你需要按外部客户或终端用户统计消费，建议直接参阅[客户管理（Customer Management）](/docs/proxy/customers)，使用单个应用密钥配合请求头透传客户标识即可。

:::info
- 可通过 [Admin UI 控制台](/zh/docs/proxy/ui) 可视化创建、编辑与吊销虚拟密钥
- Kubernetes 部署请参阅 [Helm 部署指南](/docs/proxy/deploy/helm)
:::

## 前置配置 {#setup}

启用虚拟密钥管理需要满足以下两项条件：

- 准备 PostgreSQL 数据库（如自建 Postgres、Supabase 或 Neon），并设置 `DATABASE_URL` 环境变量
- 设置代理 Master Key（`LITELLM_MASTER_KEY` 或 `config.yaml` 中的 `general_settings.master_key`，需以 `sk-` 开头），用于签发和管理虚拟密钥

```shell
export DATABASE_URL="postgresql://<user>:<password>@<host>:<port>/<dbname>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"
```

## 快速开始：生成虚拟密钥

**第 1 步：在 `config.yaml` 中配置模型与数据库连接**

```yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
  - model_name: {{openai_small}}
    litellm_params:
      model: openai/{{openai_small}}
      api_key: os.environ/OPENAI_API_KEY

general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  database_url: os.environ/DATABASE_URL
```

**第 2 步：启动网关**

```shell
litellm --config /path/to/config.yaml
```

**第 3 步：调用 `/key/generate` 生成虚拟密钥**

```shell
curl 'http://localhost:4000/key/generate' \
  --header "Authorization: Bearer $LITELLM_MASTER_KEY" \
  --header 'Content-Type: application/json' \
  --data-raw '{"models": ["{{openai_small}}", "{{openai_large}}"], "max_budget": 10.0, "metadata": {"user": "bob@example.com"}}'
```

## 按客户端 IP 限制虚拟密钥使用

在创建或更新密钥时设置 `allowed_ips`（v1.115.0+），可限制该密钥仅能从指定的 IPv4/IPv6 地址或 CIDR 网段发起调用。当列表非空且来源 IP 不匹配时，网关直接返回 HTTP 403。

```shell
curl -X POST 'http://localhost:4000/key/generate' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"allowed_ips": ["192.0.2.7", "198.51.100.0/24", "2001:db8::7"]}'
```

更新现有密钥的白名单：

```shell
curl -X POST 'http://localhost:4000/key/update' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"key": "<VIRTUAL_KEY>", "allowed_ips": ["192.0.2.0/24"]}'
```

:::warning[反向代理场景下的客户端 IP]
仅在网关部署于可信七层反向代理之后，且客户端无法绕过代理直连 LiteLLM 时，才应开启 `general_settings.use_x_forwarded_for`；否则客户端可能伪造 `X-Forwarded-For` 绕过 IP 限制。
:::

## 密钥权限继承与消费追踪

密钥的所有者由 `user_id` 决定。如果管理员在调用 `/key/generate` 时未显式指定 `user_id`，该密钥不归属任何个人用户（[服务账号密钥](/docs/proxy/service_accounts)同样无 `user_id`）。密钥所继承的模型、MCP 工具、Agent 访问权限及多级预算规则详见[权限继承说明](/docs/proxy/access_management/inheritance)。

每次调用的费用会自动计入数据库，并可通过管理接口按维度实时查询：

<Tabs>
<TabItem value="key-info" label="查询单密钥消费">

```bash
curl 'http://localhost:4000/key/info?key=<your-virtual-key>' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

</TabItem>
<TabItem value="user-info" label="查询用户消费">

```bash
curl 'http://localhost:4000/user/info?user_id=<user-id>' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

</TabItem>
<TabItem value="team-info" label="查询团队消费">

```bash
curl 'http://localhost:4000/team/info?team_id=<team-id>' \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY"
```

</TabItem>
</Tabs>

## 更多进阶能力

关于密钥级模型别名（Model Aliases）、自定义 Header 传递虚拟密钥、定时自动轮换（Scheduled Key Rotations）、自定义 `/key/generate` 钩子函数以及批量签发脚本，请参阅[英文版完整虚拟密钥文档](/docs/proxy/virtual_keys)和 [Key Management API 参考](https://docs.litellm.ai/api-reference/#tag/key~20management)。
