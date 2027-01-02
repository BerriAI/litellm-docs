---
keywords: [litellm proxy, ai gateway overview, llm gateway, ai 网关]
id: gateway_overview
title: LiteLLM AI 网关总览
sidebar_label: AI 网关总览
slug: /simple_proxy
description: LiteLLM AI 网关是一款可自托管的服务端代理，为应用程序提供兼容 OpenAI 的统一入口，集中接入 100+ 模型提供商、MCP 工具与 A2A Agent。
---

import NavigationCards from '@site/src/components/NavigationCards';
import QuickStartBox from '@site/src/components/QuickStartBox';
import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM AI 网关总览

LiteLLM AI 网关是一个可自托管的代理服务，为你的所有应用提供统一的 OpenAI 兼容入口，集中调度 100+ 模型提供商、MCP 工具与 A2A Agent。

应用程序只需将请求发送到网关，网关会自动转发给对应模型提供商，再将响应转换为标准 OpenAI 格式返回。任何原本支持 OpenAI API 的客户端都可以直接接入网关，无需修改客户端代码。

<QuickStartBox variant="gateway" showTitle={false} heading="立即启动网关" source="gateway-overview-zh">

命令执行完成后打开 `http://localhost:4000/ui` 进入 Admin UI。详细步骤请参阅 [Docker 快速开始](/zh/docs/proxy/docker_quick_start)。

</QuickStartBox>

<GitHubSourceCard
  items={[
    {
      title: '网关源码',
      path: 'litellm/proxy',
      description: '查看网关服务、鉴权中间件与管理接口实现。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/proxy',
    },
    {
      title: '入门 config.yaml 示例',
      path: 'simple_config.yaml',
      description: '复制仓库中的最小可运行代理 YAML 配置。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/proxy/example_config_yaml/simple_config.yaml',
    },
  ]}
/>

## 网关核心能力

- **访问控制：** 为每个用户、团队和应用签发独立的虚拟密钥，分别配置可用模型、预算上限与速率限制。
- **费用追踪：** 自动记录每次请求的 Token 消耗与成本，按密钥、团队、用户和标签维度聚合统计。
- **高可用与容错：** 通过负载均衡、自动重试与故障回退，在上游厂商波动或限流时自动切换节点。
- **安全护栏：** 对输入与输出执行内容审核、PII 敏感信息脱敏与自定义合规策略。
- **可观测性：** 将日志与指标实时上报至 Langfuse、Datadog、OpenTelemetry、Prometheus 等平台。
- **Admin UI：** 在浏览器中一站式添加模型、管理密钥、查看日志与消费报表。
- **MCP 与 Agent 治理：** 同一套网关同时托管 [MCP 工具](/zh/docs/mcp) 与 [A2A Agent](/docs/a2a)，复用统一的密钥与计费体系。

## 从零搭建网关的五个步骤

| 步骤 | 核心操作 | 推荐阅读 |
|---|---|---|
| 1. 启动部署 | 通过 Docker、Helm 或 Terraform 部署网关并连接 PostgreSQL | [Docker 快速开始](/zh/docs/proxy/docker_quick_start)、[生产部署总览](/zh/docs/proxy/deploy) |
| 2. 添加模型与提供商 | 配置团队可调用的模型列表，按需接入 MCP 工具与 Agent | [模型管理](/docs/proxy/model_management)、[模型提供商总览](/zh/docs/providers) |
| 3. 连接客户端 | 在应用或编码工具中配置网关 URL 与虚拟密钥 | [客户端接入指南](/docs/proxy/client_setup/overview) |
| 4. 配置鉴权与权限 | 签发虚拟密钥，并为 Admin UI 接入企业单点登录（SSO） | [虚拟密钥](/zh/docs/proxy/virtual_keys)、[Admin UI SSO](/docs/proxy/admin_ui_sso) |
| 5. 成本核算与预算 | 将费用归属到团队和项目，设置预算与 RPM/TPM 限流 | [费用追踪](/docs/proxy/cost_tracking)、[预算管理](/docs/proxy/budgets) |

## 调用网关示例

网关启动后，直接使用 OpenAI SDK 指向网关地址并传入虚拟密钥：

```python
import openai

client = openai.OpenAI(api_key="<your-virtual-key>", base_url="http://localhost:4000")

response = client.chat.completions.create(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "写一首短诗"}],
)
print(response.choices[0].message.content)
```

## Admin UI 控制台预览

Admin UI 内置于网关中，可直接在浏览器完成配置与监控：

<Tabs>
<TabItem value="models" label="模型管理" default>

集中添加各家提供商的模型，列表自动展示每个模型的输入输出 Token 单价。

<Image img={require('@site/img/ui_tour_models.png')} dark={require('@site/img/ui_tour_models_dark.png')} alt="模型管理页面展示多家提供商模型及 Token 单价" />

</TabItem>
<TabItem value="keys" label="虚拟密钥">

为每个应用或成员分配独立虚拟密钥，关联所属团队、预算上限与模型白名单。

<Image img={require('@site/img/ui_tour_keys.png')} dark={require('@site/img/ui_tour_keys_dark.png')} alt="虚拟密钥管理页面展示所属团队与预算消耗" />

</TabItem>
<TabItem value="mcp" label="MCP 服务">

接入多个 MCP 服务器，Agent 通过同一套虚拟密钥安全调用外部工具。

<Image img={require('@site/img/ui_tour_mcp.png')} dark={require('@site/img/ui_tour_mcp_dark.png')} alt="MCP 服务列表与健康状态页面" />

</TabItem>
<TabItem value="guardrails" label="安全护栏">

为请求配置前置与后置护栏，例如 PII 敏感信息脱敏与违规内容拦截。

<Image img={require('@site/img/ui_tour_guardrails.png')} dark={require('@site/img/ui_tour_guardrails_dark.png')} alt="护栏配置页面展示 PII 脱敏与安全检测" />

</TabItem>
<TabItem value="usage" label="用量统计">

按团队、密钥和模型维度查看总花费、请求量与 Token 趋势。

<Image img={require('@site/img/ui_tour_usage.png')} dark={require('@site/img/ui_tour_usage_dark.png')} alt="用量页面展示总花费、请求数与每日趋势图" />

</TabItem>
<TabItem value="logs" label="请求日志">

按次检索每次请求的耗时、费用、调用方密钥、所属团队与目标模型。

<Image img={require('@site/img/ui_tour_logs.png')} dark={require('@site/img/ui_tour_logs_dark.png')} alt="请求日志列表展示每次调用的费用与元数据" />

</TabItem>
</Tabs>

## 选择网关还是 Python SDK

当有多个应用、多语言客户端或多位开发者共享 LLM 接入，或者需要集中式虚拟密钥、费用统计、审计日志与安全护栏时，推荐使用 **AI 网关**。如果只是单一 Python 应用直连模型且无需团队治理，直接使用 [Python SDK](/docs/python_sdk) 更为轻量。

## 下一步

<NavigationCards
columns={3}
items={[
{
title: "Docker 快速开始",
description: "约五分钟完成本地网关启动并发起首次调用。",
to: "/zh/docs/proxy/docker_quick_start",
},
{
title: "生产部署指南",
description: "使用 Helm 或 Terraform 部署，并规划 PostgreSQL 与 Redis 容量。",
to: "/zh/docs/proxy/deploy",
},
{
title: "客户端接入",
description: "连接 Claude Code、Codex、Cursor 等常见客户端。",
to: "/docs/proxy/client_setup/overview",
},
{
title: "MCP 网关",
description: "通过统一端点为 Agent 提供受控的 MCP 工具访问。",
to: "/zh/docs/mcp",
},
{
title: "LiteLLM 与 New API 对比",
description: "对比 Rust 高性能核心、国内模型配置与适用场景。",
to: "/zh/docs/compare/litellm-vs-new-api",
},
{
title: "企业版 Enterprise",
description: "了解 SSO、审计日志、多区域架构与商业支持。",
to: "/zh/docs/enterprise",
},
]}
/>
