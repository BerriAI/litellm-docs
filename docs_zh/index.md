---
keywords: [litellm 文档, litellm 中文文档, 快速开始, ai gateway]
id: index
title: 快速开始
sidebar_label: 快速开始
slug: /
description: LiteLLM 开源中文入门指南：使用统一的 OpenAI 兼容格式调用 100+ 大模型，支持 Python SDK、自托管 AI 网关、虚拟密钥、成本追踪与 MCP 网关。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import NavigationCards from '@site/src/components/NavigationCards';
import LiteLLMFlow from '@site/src/components/LiteLLMFlow';
import QuickStartBox from '@site/src/components/QuickStartBox';
import ThemedVideo from '@site/src/components/ThemedVideo';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

<LiteLLMFlow copyCommand={false} agentPrompt={false} />

<QuickStartBox source="docs-index-zh" />

**LiteLLM** 是一个开源项目，让你可以通过统一的 OpenAI 兼容接口调用 100+ 大模型（包括 OpenAI、Anthropic、Vertex AI、AWS Bedrock、DeepSeek、通义千问 DashScope、Kimi、智谱 GLM 等）。

- 使用相同的 `completion()` 接口调用任意模型提供商，无需为每家厂商重新适配协议
- 无论底层切换哪家模型，返回结构始终保持一致的 OpenAI 格式
- 内置 [Router 路由器](/zh/docs/routing)，支持跨多部署节点的负载均衡、自动重试与故障回退
- 提供自托管 [AI 网关（Proxy）](/zh/docs/simple_proxy)，支持虚拟密钥、费用统计、安全护栏与可视化 Admin UI

[![PyPI](https://img.shields.io/pypi/v/litellm.svg)](https://pypi.org/project/litellm/)
[![GitHub Stars](https://img.shields.io/github/stars/BerriAI/litellm?style=social)](https://github.com/BerriAI/litellm)

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub 仓库',
      path: 'BerriAI/litellm',
      description: '浏览 Python SDK、AI 网关源码、发布记录与社区议题。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: '网关 Docker Compose 快速编排',
      path: 'docker-compose.quickstart.yml',
      description: '查看包含 PostgreSQL 与 Admin UI 的自托管快速开始编排文件。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/docker/docker-compose.quickstart.yml',
    },
  ]}
/>

---

## 安装

```shell
uv add litellm
```

### 更轻量的 SDK 安装方式

如果应用仅直接使用 Python SDK，可以安装 `litellm-core`：它提供核心 SDK 能力，依赖更精简，不包含网关 CLI 和内置控制台。Python 导入路径保持不变，仍然使用 `import litellm`。

请在新环境中安装 `litellm-core`（不要与 `litellm` 同时安装，两者共享同一模块路径）。详见 [LiteLLM Core 文档](/docs/litellm_core)。

如需部署带 Admin UI 的完整 AI 网关，推荐直接使用 [Docker 快速开始](/zh/docs/proxy/docker_quick_start)，无需配置本地 Python 环境；如需通过命令行启动，请参阅 [CLI 快速开始](/zh/docs/proxy/quick_start)。

你也可以在 Claude Code 中安装 LiteLLM 配置技能，随后输入 `/litellm-setup` 自动完成网关搭建：

```shell
npx skills add BerriAI/litellm -g
```

---

## 快速上手（Python SDK）

选择任意模型提供商，发起首次 LLM 调用：

<Tabs>
<TabItem value="openai" label="OpenAI">

```python
from litellm import completion
import os

os.environ["OPENAI_API_KEY"] = "<your-api-key>"

response = completion(
  model="openai/{{openai_large}}",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="deepseek" label="DeepSeek">

```python
from litellm import completion
import os

os.environ["DEEPSEEK_API_KEY"] = "<your-api-key>"

response = completion(
  model="deepseek/deepseek-v4-pro",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="anthropic" label="Anthropic">

```python
from litellm import completion
import os

os.environ["ANTHROPIC_API_KEY"] = "<your-api-key>"

response = completion(
  model="anthropic/{{anthropic}}",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="vertex" label="Vertex AI">

```python
from litellm import completion
import os

# 认证：先运行 'gcloud auth application-default login'
os.environ["VERTEXAI_PROJECT"] = "<your-project-id>"
os.environ["VERTEXAI_LOCATION"] = "us-central1"

response = completion(
  model="vertex_ai/{{gemini_pro}}",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="bedrock" label="AWS Bedrock">

```python
from litellm import completion
import os

os.environ["AWS_ACCESS_KEY_ID"] = "<your-access-key>"
os.environ["AWS_SECRET_ACCESS_KEY"] = "<your-secret-key>"
os.environ["AWS_REGION_NAME"] = "us-east-1"

response = completion(
  model="bedrock/us.anthropic.{{anthropic}}",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}]
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="ollama" label="Ollama">

```python
from litellm import completion

response = completion(
  model="ollama/llama3",
  messages=[{"role": "user", "content": "你好，介绍一下你自己。"}],
  api_base="http://localhost:11434"
)
print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

无论底层调用哪家提供商，返回结果都严格遵循 OpenAI Chat Completions 格式。完整响应字段说明请参阅[输出格式参考](/docs/completion/output)。

---

## 选择适合你的接入方式

<NavigationCards
columns={2}
items={[
{
title: "Python SDK",
description: "直接嵌入 Python 应用，无缝替代原生 OpenAI 客户端。",
listDescription: [
"统一封装 completion()、embedding()、image_generation() 等接口",
"内置 Router，支持重试、故障回退与多节点负载均衡",
"跨提供商统一映射 OpenAI 标准异常类型",
"一行代码对接 Langfuse、MLflow、OpenTelemetry 等可观测平台",
],
to: "#litellm-python-sdk",
},
{
title: "AI 网关（Proxy Server）",
description: "面向团队与平台工程的自托管 AI 网关，统一治理模型与工具调用。",
listDescription: [
"按密钥、团队、用户精细化管理预算与限流",
"集中日志审计、内容安全护栏与缓存加速",
"开箱即用的 Admin UI 监控与配置面板",
"兼容所有 OpenAI / Anthropic 客户端（含 Claude Code、Cursor 等）",
],
to: "#litellm-proxy-server-llm-gateway",
},
]}
/>

---

## LiteLLM Python SDK {#litellm-python-sdk}

### 流式输出（Streaming）

传入 `stream=True` 即可按块实时接收生成内容：

```python
from litellm import completion
import os

os.environ["OPENAI_API_KEY"] = "<your-api-key>"

for chunk in completion(
  model="openai/{{openai_large}}",
  messages=[{"role": "user", "content": "写一首四行小诗"}],
  stream=True,
):
    print(chunk.choices[0].delta.content or "", end="")
```

### 统一异常处理

LiteLLM 会将各模型提供商的错误统一映射为 OpenAI 异常类型，原有容错代码无需重写：

```python
import litellm

try:
    litellm.completion(
      model="anthropic/{{anthropic}}",
      messages=[{"role": "user", "content": "你好！"}]
    )
except litellm.AuthenticationError as e:
    print(f"API Key 无效: {e}")
except litellm.RateLimitError as e:
    print(f"触发限流: {e}")
except litellm.APIError as e:
    print(f"接口错误: {e}")
```

### 日志、可观测性与成本回调

一行配置即可将请求日志发送至 Langfuse、MLflow、Helicone 等平台，或注册自定义回调统计单次调用费用：

```python
import litellm

def track_cost(kwargs, completion_response, start_time, end_time):
    print("本次费用:", kwargs.get("response_cost", 0))

litellm.success_callback = [track_cost]

litellm.completion(
  model="{{openai_large}}",
  messages=[{"role": "user", "content": "你好！"}],
  stream=True
)
```

查看全部[可观测性集成文档](/docs/observability/opentelemetry_v2)与[自定义回调文档](/docs/observability/custom_callback)。

---

## LiteLLM AI 网关（Proxy Server） {#litellm-proxy-server-llm-gateway}

LiteLLM 网关是一个可自托管的 OpenAI 兼容服务端，任何支持 OpenAI 协议的应用或客户端都无需改动业务代码即可接入。

<ThemedVideo
  src={require('@site/img/gateway_dashboard_loop.mp4')}
  dark={require('@site/img/gateway_dashboard_loop_dark.mp4')}
  poster={require('@site/img/gateway_dashboard_loop_poster.png')}
  darkPoster={require('@site/img/gateway_dashboard_loop_poster_dark.png')}
  title="LiteLLM Admin UI：虚拟密钥预算、按模型统计的每日消费以及带费用明细的请求日志"
/>

使用 OpenAI 客户端调用本地网关：

```python
import openai

client = openai.OpenAI(api_key="<your-virtual-key>", base_url="http://localhost:4000")

response = client.chat.completions.create(
  model="{{openai_small}}",
  messages=[{"role": "user", "content": "写一首短诗"}]
)
print(response.choices[0].message.content)
```

查看完整 [Docker 快速开始](/zh/docs/proxy/docker_quick_start) 与 [API 参考文档](https://docs.litellm.ai/api-reference/)。

---

## Agent 与 MCP 统一网关

LiteLLM 将 **大模型路由、A2A Agent 与 MCP 工具网关** 合为一体，无需再单独维护多套网关。

<NavigationCards
columns={3}
items={[
{
title: "MCP 网关",
description: "统一托管 MCP 工具端点，按虚拟密钥和团队控制工具权限。",
to: "/zh/docs/mcp",
},
{
title: "A2A Agents",
description: "通过 LiteLLM 网关统一注册与调用 A2A Agent。",
to: "/docs/a2a",
},
{
title: "LiteLLM 与 New API 对比",
description: "了解 Rust 高性能核心、企业级护栏及国内模型配置差异。",
to: "/zh/docs/compare/litellm-vs-new-api",
},
]}
/>

---

## 继续探索

<NavigationCards
columns={3}
items={[
{
title: "路由与负载均衡",
description: "多节点加权路由、低延迟策略、冷却机制与自动故障转移。",
to: "/zh/docs/routing",
},
{
title: "虚拟密钥管理",
description: "按团队、用户或应用分配预算、限流与模型访问白名单。",
to: "/zh/docs/proxy/virtual_keys",
},
{
title: "Admin UI 控制台",
description: "通过浏览器管理模型、密钥、护栏与实时费用报表。",
to: "/zh/docs/proxy/ui",
},
{
title: "LiteLLM Lens 可观测",
description: "追踪 Agent 执行链路、分析团队 AI 消费与评估效果。",
to: "/zh/docs/proxy/lens",
},
{
title: "生产部署指南",
description: "Helm、Terraform、高可用架构与数据库容量规划。",
to: "/zh/docs/proxy/deploy",
},
{
title: "企业版 Enterprise",
description: "SSO/SAML、审计日志、多区域部署与 SLA 技术支持。",
to: "/zh/docs/enterprise",
},
]}
/>
