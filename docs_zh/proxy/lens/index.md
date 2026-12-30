---
slug: /proxy/lens
title: LiteLLM Lens
sidebar_label: LiteLLM Lens 可观测
description: Lens 是 LiteLLM 的链路追踪与 AI 效能分析平台：在 Developer 视图中调试 Agent 运行轨迹，在 Internal 视图中按团队与任务类型追踪 AI 消费。
image: /img/lens/company-usage-demo.png
---

import {ReportScreenshot as LensScreenshot} from '@site/src/components/LensReports';
import {LensHero} from '@site/blog/litellm_lens_launch/LensHero';

# LiteLLM Lens

:::info Beta
Lens 目前处于 [Beta 阶段](/docs/development_stages#beta)。
:::

Lens 是 LiteLLM 网关之上的智能可观测层。[接入链路追踪](/docs/proxy/lens/first-trace)后，Lens 会将 Agent 运行过程和 AI 编程会话完整记录为 [Trace](/docs/proxy/lens/traces)，包含每一轮消息、模型调用、工具调用、耗时与费用。与 LiteLLM 网关打通后，Lens 直接复用现有用户与团队权限体系展示消费分布，将模型调用与网关账单对齐，并支持管理员把在 Trace 中发现的异常行为一键转化为网关安全护栏。

<LensHero />

Lens 为同一份 Trace 数据提供两个视角：**Developer 视图**面向构建与调试 Agent 的开发者；**Internal 视图**面向需要掌握公司整体 AI 使用情况与投入产出的管理者。你可以随时在顶部导航栏[切换视图](#change-workspaces)。

<span id="feature-guides" />

## Developer 开发者视图

深入检查 Agent 的每一步执行过程、沉淀典型样本并在改动前后进行评测验证。默认打开 **Traces** 页面，详见[开发者视图指南](/docs/proxy/lens/agent-development)。

<LensScreenshot src="/img/lens/evals-demo.png" alt="评测运行页面展示通过结论、各测试用例结果与完整对话记录" maxWidth="min(94%, 960px)" />

**[上报第一条 Trace](/docs/proxy/lens/first-trace)：** 打开 **Agents > Connect agent**，选择你使用的框架并运行一次 Agent。

**[排查单次运行](/docs/proxy/lens/traces#inspect-a-run)：** 在 **Thread** 中阅读完整对话，在 **Steps** 中逐项查看每次模型与工具调用的输入、输出与耗时。

**[使用 Signal 标记异常](/docs/proxy/lens/alerts)：** 在 **Signals** 中自动标记超时、模型调用失败或符合自定义条件（例如提示词注入）的运行记录。

**[提示词版本管理与发布](/docs/proxy/lens/prompt-management)：** 将 Prompt 与模型参数统一版本化，在线测试草稿并随时发布或回滚，无需重新部署应用。

**[基于评测集验证改动](/docs/proxy/lens/evals)：** 将代表性 Trace 沉淀为[数据集](/docs/proxy/lens/datasets)，修改 Prompt、工具或底层模型后自动回放回归。

**[多模型横向对比](/docs/proxy/lens/model-optimizations)：** 在真实 Agent 任务上对比不同模型的回答质量、成本与延迟，再决定是否切换默认模型。

<span id="how-lens-works" />

## Internal 企业视图

直观掌握团队如何使用 AI 以及预算花在何处：从全公司总消费下钻到具体业务类型，再定位到单次会话记录。详见[AI 使用与效能指南](/docs/proxy/lens/company-usage)。

<LensScreenshot src="/img/lens/company-usage-demo.png" alt="企业看板展示每日 AI 花费、任务类型分布与团队用量" maxWidth="min(94%, 960px)" />

**[从消费下钻到具体工作](/docs/proxy/lens/company-usage)：** 在 **Overview** 中筛选团队或个人，通过 **Work** 对比不同任务类型的成本，并点进分类查看原始 Trace。

**[在 Insights 中发现省钱空间](/docs/proxy/lens/insights)：** 量化模型替换或路由优化可节省的费用，并查看估算依据对应的真实会话。

**[将高频工作流沉淀为 Skill](/docs/proxy/lens/potential-skills)：** 自动识别团队跨会话重复执行的步骤，导出可复用的标准 Skill。

**[将 Signal 转化为网关护栏](/docs/proxy/lens/signal-to-guardrail)：** 在历史 Trace 中定位风险模式并核对命中样本，随后一键应用到网关实时拦截后续请求。

如需查看 AI 编程工具的会话记录，请参阅[接入 Coding Agent 指南](/docs/proxy/lens/coding-agents)。

## 快速开始

**[将 Lens 连接到现有 LiteLLM 网关](/docs/proxy/lens/deployment/litellm)**，直接继承网关的用户/团队权限与消费日志；如需先用示例数据体验，可按照[本地 Docker 快速开始](/docs/proxy/lens/deployment/local)启动并开启 **Demo data**。

## 切换视图与后台分析 {#change-workspaces}

在顶部栏可随时切换 **Developer** 与 **Internal** 视图，浏览器会自动记住你的选择。

查看已记录的 Trace 本身无需调用分析模型；任务分类（Work types）、Potential Skills 与 Signal 判定则由后台分析模型驱动。管理员可在 **Settings > Background analysis** 中选择启用范围：**Company usage only**、**Agent development only** 或 **Both experiences**。全新部署默认两者均关闭，在 Internal 视图配置分析模型后会自动开启 **Company usage only**。
