---
title: MCP 网关总览
sidebar_label: MCP 网关
keywords: [mcp gateway, model context protocol gateway, mcp 网关]
description: LiteLLM MCP 网关指南：通过统一端点集中托管 Streamable HTTP、SSE 与 STDIO MCP 工具服务，并按虚拟密钥、团队和组织控制工具访问权限。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import Image from '@theme/IdealImage';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# MCP 网关总览

LiteLLM 网关内置 **MCP（Model Context Protocol）网关**，让你可以通过单一固定端点集中托管所有 MCP 工具服务，并复用网关的虚拟密钥、团队和组织体系进行细粒度权限控制与审计。

<Image
  img={require('@site/img/mcp_2.png')}
  style={{width: '100%', display: 'block', margin: '2rem auto'}}
  alt="LiteLLM MCP 架构图：让所有支持的模型统一调用 MCP 工具"
/>

<GitHubSourceCard
  items={[
    {
      title: 'MCP 网关源码',
      path: 'litellm/proxy/mcp_server',
      description: '查看 MCP 服务管理、工具路由、OAuth 自动发现与传输层实现。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/proxy/mcp_server',
    },
    {
      title: '内置 MCP 注册表',
      path: 'litellm/proxy/mcp_registry.json',
      description: '浏览网关内置的常用 MCP 服务定义与元数据。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/proxy/mcp_registry.json',
    },
  ]}
/>

## 核心能力一览

| 能力 | 说明 |
| --- | --- |
| 支持的 MCP 操作 | 工具列表（List Tools）、工具调用（Call Tools）、Prompts 与 Resources |
| 直接 REST 调用 | 通过 [`/mcp-rest/tools/list` 与 `/mcp-rest/tools/call`](/docs/mcp_rest_api) 直接用 curl 调用工具，无需经过 LLM |
| 支持的传输协议 | Streamable HTTP、SSE（Server-Sent Events）与 Standard Input/Output（stdio） |
| 权限控制维度 | 按虚拟密钥（Key）、团队（Team）与组织（Organization）隔离可见工具 |

:::warning[MCP 协议与命名规范]
网关会在 `initialize` 阶段协商 MCP 协议版本，详见[MCP 配置参考](/docs/mcp_config_reference#protocol-version)。LiteLLM 通过为工具名加上服务器前缀来区分多个 MCP 服务，因此新创建的 MCP 服务器名称必须符合 SEP-986 命名规范。
:::

## 添加 MCP 服务器

### 前置条件：开启数据库存储

在 Admin UI 或通过管理接口持久化保存 MCP 服务前，需要开启数据库存储（也可通过 `supported_db_objects: ["mcp"]` 仅将 MCP 对象存入数据库）：

```yaml title="config.yaml"
general_settings:
  store_model_in_db: true
  # 可选：仅将 MCP 服务器存入数据库
  # supported_db_objects: ["mcp"]
```

### 在 Admin UI 中添加服务

进入 Admin UI 的 **MCP Servers** 页面并点击 **Add New MCP Server**，填写目标 MCP 服务端地址并选择传输协议（Streamable HTTP、SSE 或 stdio）：

<Image
  img={require('@site/img/add_mcp.png')}
  dark={require('@site/img/add_mcp_dark.png')}
  alt="在 Admin UI 中添加 Streamable HTTP MCP 服务器"
  style={{width: '80%', display: 'block', margin: '0'}}
/>

:::warning[STDIO 传输默认关闭]
出于安全考虑，除非在启动网关的进程环境变量中显式设置 `LITELLM_ENABLE_MCP_STDIO=true`，否则 stdio 类型的 MCP 服务器默认处于禁用状态。该开关仅从进程环境变量读取，写在 `config.yaml` 中不会生效。
:::

### 认证方式支持

- **OAuth 2.0 自动发现：** 在 UI 中将认证方式设为 **OAuth** 时，LiteLLM 默认按 RFC 8414 自动发现授权服务器元数据并执行 PKCE 授权，也支持手动填入 `client_id`、`client_secret` 或覆盖发现 URL。
- **AWS SigV4 认证：** 对接部署在 AWS Bedrock AgentCore 上的 MCP 服务时，选择 **AWS SigV4** 即可自动对出站请求签名，详见 [SigV4 配置指南](/docs/mcp_aws_sigv4)。
- **客户端凭据透传：** 支持通过按服务器区分的自定义请求头向后端 MCP 服务透传终端用户凭据（推荐方式，兼容 Cursor IDE、OpenAI Responses API 与 FastMCP 客户端）。

## 故障排查与完整参考

遇到连接或鉴权异常时，建议先查看 [MCP 五分钟排查指南](/docs/mcp_troubleshoot#locate-the-error-source)。关于 OpenAPI 自动转 MCP、完整客户端接入示例（Cursor / Responses API / Python FastMCP）以及 Python SDK MCP Bridge，请参阅[英文版完整 MCP 文档](/docs/mcp)与 [MCP 配置参考](/docs/mcp_config_reference)。
