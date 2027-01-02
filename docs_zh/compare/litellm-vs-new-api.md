---
title: "LiteLLM 与 New API 对比"
sidebar_label: "LiteLLM 与 New API 对比"
description: "LiteLLM 与 QuantumNous/new-api 技术对比：Rust 高性能核心、企业级安全护栏、MCP 与 A2A 网关、Python SDK、国内主流模型提供商及部署架构。"
---

import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# LiteLLM 与 New API 对比

{/* keep-version-note */}

[LiteLLM](https://github.com/BerriAI/litellm) 和 [New API](https://github.com/QuantumNous/new-api) 都是开源、可自托管的 AI 网关，均可在多个模型提供商之上对外提供兼容 OpenAI 与 Anthropic 协议的统一接口。New API 基于 Go 语言开发（衍生自 `one-api`），凭借单容器快速部署、配额与订阅管理以及多语言 Web 控制台，在中文开发者社区中被广泛使用。LiteLLM 则将嵌入式 Python SDK 与搭载 [Rust 高性能核心](/rust-migration) 的生产级 AI 网关相结合，原生支持 100+ 模型提供商、[MCP 网关](/zh/docs/mcp) 与 [A2A 网关](/docs/a2a)，并提供企业级安全护栏与可观测性能力。

## 架构与核心能力对比

下表基于 LiteLLM 官方文档以及当前 `QuantumNous/new-api` 源码仓库的实际能力整理。

| 能力维度 | LiteLLM | New API (`QuantumNous/new-api`) |
|---|---|---|
| 核心运行时 | Python + [Rust 高性能核心](/rust-migration)（50 RPS 下 p50 延迟 0.9 ms、p99 1.8 ms、内存 357 MiB） | Go 单体二进制 |
| 嵌入式 SDK（无需部署代理） | 支持（Python `litellm.completion`，被 OpenHands、CrewAI、Aider、OpenAI Agents SDK、Google ADK 采用） | 仅支持网关模式 |
| 文本与多模态协议 | OpenAI Chat Completions 与 Responses、Anthropic `/v1/messages`、Gemini、Bedrock、Vertex、Azure | OpenAI Chat Completions 与 Responses、Anthropic `/v1/messages`、Gemini、Realtime WebSocket |
| 模型提供商覆盖 | 100+ 提供商，涵盖 AWS Bedrock、Vertex AI、Azure、Anthropic、OpenAI、DeepSeek、阿里云百炼 DashScope (Qwen)、月之暗面 Moonshot (Kimi)、智谱 Z.AI (GLM)、火山引擎 Volcengine、MiniMax | OpenAI、Anthropic、Gemini、Azure、Bedrock、Vertex AI、DeepSeek、Qwen 及兼容渠道 |
| MCP 与 A2A 网关 | 原生内置 [MCP 网关](/zh/docs/mcp) 与 [A2A 网关](/docs/a2a)，支持工具鉴权与按 Key 细粒度授权 | 支持用于异步图像与视频任务的 JavaScript 插件 |
| 安全护栏与内容合规 | 内置 [Guardrails 护栏框架](/docs/proxy/guardrails/quick_start)（PII 脱敏、提示词注入拦截、Lakera、Bedrock、Presidio、自定义 Hook） | 上游及渠道级基础控制 |
| 多租户预算与限流 | 按 Key、用户、团队、团队成员多级预算，RPM/TPM 限流、`max_parallel_requests`、动态限流器与故障冷却 | 用户、分组、配额、订阅、表达式计价与按 Key 限制 |
| 多副本共享状态 | PostgreSQL + Redis 共享路由、预算与限流状态 | SQLite（单节点）、MySQL 或 PostgreSQL + 可选 Redis 共享限流 |
| 可观测性与日志 | OpenTelemetry、Prometheus、Langfuse、Datadog、S3/GCS 冷存储以及 PostgreSQL 消费日志 | 内置用量与审计日志；可选独立日志库（`LOG_SQL_DSN` / ClickHouse） |
| Web 控制台与本地化 | Admin UI 管理虚拟密钥、团队、模型、护栏、MCP 服务与费用分析 | Web 控制台内置 Playground、模型广场及 7 种界面语言（EN、zh-CN、zh-TW、FR、JA、RU、VI） |

## Rust 高性能核心实测表现

社区中关于 Go 网关与 LiteLLM 的历史对比，大多测试的是 LiteLLM 早期纯 Python 代理路径。在 2026 年 11 月发布的 [Better Benchmarks](/blog/better-benchmarks) 压测中（AWS `m7i.4xlarge`、4 核独享 CPU、16 GiB 内存、50 RPS、单请求 10k 到 50k Token、80 个部署节点、1,000 个虚拟密钥、100 个用户与 10 个团队），LiteLLM 的 Rust 高性能核心将代理额外开销压低至 **0.9 ms p50** 与 **1.8 ms p99**，仅消耗 **0.15 个 CPU 核心** 与 **357 MiB** 峰值内存；作为对比，4 Worker 的 Python 路径为 **79.3 ms p50** 与 **9,553 MiB** 内存。完整的 Kubernetes 压测清单与原始数据已开源在 [BerriAI/ai-gateway-bench](https://github.com/BerriAI/ai-gateway-bench)。

## 如何选择 LiteLLM 或 New API

当团队需要面向 100+ 模型提供商的企业级 AI 网关或统一 Python SDK、原生 [MCP](/zh/docs/mcp) 与 [A2A](/docs/a2a) 工具治理、可插拔的 [安全护栏](/docs/proxy/guardrails/quick_start)、OpenTelemetry 与 Langfuse 可观测性，或基于 Redis 的多副本路由与组织/团队级多级预算控制时，推荐选择 **LiteLLM**。如果团队正在使用 Python Agent 框架（OpenHands、CrewAI、Aider、Google ADK、OpenAI Agents SDK），或者需要让 Claude Code 同时接入海外云厂商（Bedrock、Vertex、Azure、Anthropic）与国内大模型（DeepSeek、Qwen、Kimi、GLM、火山引擎、MiniMax），LiteLLM 也更为契合。

如果你需要一个开箱即用、基于 SQLite 的轻量级单容器 Go 中转服务，看重自带简繁体中文界面的用户配额与订阅管理系统，或依赖表达式渠道计价与 JavaScript 异步任务插件，**New API** 会是更轻便的选择。

## 使用 LiteLLM 快速接入国内与海外模型

创建 `config.yaml`，同时配置 DeepSeek、通义千问（DashScope）、Kimi（Moonshot）和智谱（Z.AI）等常用模型：

```yaml
model_list:
  - model_name: deepseek-v4-pro
    litellm_params:
      model: deepseek/deepseek-v4-pro
      api_key: os.environ/DEEPSEEK_API_KEY

  - model_name: qwen-plus
    litellm_params:
      model: dashscope/qwen-plus
      api_key: os.environ/DASHSCOPE_API_KEY
      # 根据 API Key 所属区域设置 api_base（或通过 DASHSCOPE_API_BASE 注入）：
      # 中国大陆（北京）：https://dashscope.aliyuncs.com/compatible-mode/v1
      # 国际站（新加坡）：https://dashscope-intl.aliyuncs.com/compatible-mode/v1
      api_base: os.environ/DASHSCOPE_API_BASE

  - model_name: kimi-k3
    litellm_params:
      model: moonshot/kimi-k3
      api_key: os.environ/MOONSHOT_API_KEY
      # 中国大陆：https://api.moonshot.cn/v1 | 国际站：https://api.moonshot.ai/v1
      api_base: os.environ/MOONSHOT_API_BASE

  - model_name: glm-4.7
    litellm_params:
      model: zai/glm-4.7
      api_key: os.environ/ZAI_API_KEY
```

先导出随机生成的 `LITELLM_MASTER_KEY` 以及各模型提供商的环境变量，并根据 API Key 所属区域设置 `DASHSCOPE_API_BASE` 和 `MOONSHOT_API_BASE`（中国大陆账号分别使用 `https://dashscope.aliyuncs.com/compatible-mode/v1` 和 `https://api.moonshot.cn/v1`，国际站账号使用 `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` 和 `https://api.moonshot.ai/v1`），随后用 Docker 在本地启动网关：

```bash
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"

docker run \
  -v "$(pwd)/config.yaml:/app/config.yaml" \
  -e LITELLM_MASTER_KEY="$LITELLM_MASTER_KEY" \
  -e DEEPSEEK_API_KEY="$DEEPSEEK_API_KEY" \
  -e DASHSCOPE_API_KEY="$DASHSCOPE_API_KEY" \
  -e DASHSCOPE_API_BASE="$DASHSCOPE_API_BASE" \
  -e MOONSHOT_API_KEY="$MOONSHOT_API_KEY" \
  -e MOONSHOT_API_BASE="$MOONSHOT_API_BASE" \
  -e ZAI_API_KEY="$ZAI_API_KEY" \
  -p 127.0.0.1:4000:4000 \
  docker.litellm.ai/berriai/litellm:main-stable \
  --config /app/config.yaml
```

接入 Claude Code 时，请将 `ANTHROPIC_MODEL` 和 `ANTHROPIC_SMALL_FAST_MODEL`（或命令行 `--model`）显式指定为 `config.yaml` 中的 `model_name`，确保主对话与后台轻量请求都通过网关正确路由：

```bash
export ANTHROPIC_BASE_URL="http://localhost:4000"
export ANTHROPIC_AUTH_TOKEN="$LITELLM_MASTER_KEY"
export ANTHROPIC_MODEL="deepseek-v4-pro"
export ANTHROPIC_SMALL_FAST_MODEL="deepseek-v4-pro"
claude --model deepseek-v4-pro
```

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub 仓库',
      path: 'BerriAI/litellm',
      description: '查看 AI 网关源码、Rust 高性能核心以及 100+ 模型提供商集成。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: 'AI Gateway 压测基准仓库',
      path: 'BerriAI/ai-gateway-bench',
      description: '获取 Kubernetes 压测清单与原始数据，复现 50 RPS Rust 核心基准测试。',
      href: 'https://github.com/BerriAI/ai-gateway-bench',
    },
  ]}
/>

更多生产部署与容量规划信息，请参阅 [Docker 快速开始](/zh/docs/proxy/docker_quick_start)、[DeepSeek 接入指南](/docs/providers/deepseek)、[DashScope (Qwen) 指南](/docs/providers/dashscope) 以及 [性能基准测试](/docs/benchmarks)。
