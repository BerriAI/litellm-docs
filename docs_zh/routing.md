---
title: 路由与负载均衡（Router）
sidebar_label: 路由与负载均衡
description: LiteLLM Router 指南：跨多模型部署节点的负载均衡策略、自动重试、故障冷却（Cooldown）、故障回退（Fallback）与 Redis 多副本共享状态。
keywords: [router, load balancing, fallbacks, failover, retries, cooldowns, 负载均衡]
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# 路由与负载均衡（Router）

LiteLLM Router 负责管理多模型与多地域部署的高可用调度：

- **多节点负载均衡：** 在同一 `model_name` 下的多个部署节点（例如多个 Azure 区域、多组 API Key 或多家提供商）之间分发流量
- **可靠性保障：** 内置超时控制、固定/指数退避重试、异常节点自动冷却（Cooldown）以及跨模型故障回退（Fallback）
- **多副本状态共享：** 生产环境可接入 Redis，在多个网关副本间共享 RPM/TPM 用量与节点冷却状态

:::info
如果你需要独立部署的 HTTP 代理网关，也可以配合阅读[网关负载均衡与高可用文档](/docs/proxy/load_balancing)和[故障回退指南](/docs/proxy/reliability)。
:::

<GitHubSourceCard
  items={[
    {
      title: 'Router 核心实现',
      path: 'litellm/router.py',
      description: '查看负载均衡、重试、冷却与故障回退的核心实现逻辑。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/router.py',
    },
    {
      title: '路由策略模块',
      path: 'litellm/router_strategy',
      description: '浏览低延迟、用量感知、成本优先与标签路由策略源码。',
      href: 'https://github.com/BerriAI/litellm/tree/main/litellm/router_strategy',
    },
  ]}
/>

## 快速开始：跨多部署节点负载均衡

将多个底层部署配置为相同的 `model_name`，Router 会自动在它们之间执行负载均衡与失败重试。

<Tabs>
<TabItem value="proxy" label="AI 网关（config.yaml）" default>

```yaml title="config.yaml"
model_list:
  - model_name: my-chat-model
    litellm_params:
      model: deepseek/deepseek-v4-pro
      api_key: os.environ/DEEPSEEK_API_KEY
      rpm: 60
  - model_name: my-chat-model
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
      rpm: 60

router_settings:
  routing_strategy: simple-shuffle
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 30
```

使用配置文件启动网关：

```bash
litellm --config config.yaml
```

</TabItem>
<TabItem value="sdk" label="Python SDK">

```python
import os
from litellm import Router

model_list = [
    {
        "model_name": "{{openai_small}}",
        "litellm_params": {
            "model": "azure/deployment-east",
            "api_key": os.getenv("AZURE_API_KEY"),
            "api_base": os.getenv("AZURE_API_BASE"),
            "api_version": os.getenv("AZURE_API_VERSION"),
        },
    },
    {
        "model_name": "{{openai_small}}",
        "litellm_params": {
            "model": "openai/{{openai_small}}",
            "api_key": os.getenv("OPENAI_API_KEY"),
        },
    },
]

router = Router(model_list=model_list, routing_strategy="simple-shuffle", num_retries=2)

response = router.completion(
    model="{{openai_small}}",
    messages=[{"role": "user", "content": "你好，请简要介绍负载均衡。"}],
)
print(response.choices[0].message.content)
```

</TabItem>
</Tabs>

## 内置路由策略

在 `router_settings.routing_strategy`（或 `Router(routing_strategy=...)`）中可以按业务场景切换调度算法：

| 策略名称 | 说明 |
| --- | --- |
| `simple-shuffle` | 默认策略，按随机或 `weight` 权重分配请求，开销最低 |
| `least-busy` | 优先路由至当前并发在途请求数最少的部署节点 |
| `latency-based-routing` | 持续统计各节点响应延迟，优先选择最低延迟节点 |
| `cost-based-routing` | 根据模型单价优先选择成本最低的可用部署 |
| `usage-based-routing-v2` | 结合各节点 RPM/TPM 实时剩余额度（配合 Redis 多副本同步）优先调度低负载节点 |

## 重试、冷却与故障回退

- **重试（`num_retries`）：** 单次调用返回限流或临时错误时，自动在同一 `model_name` 下的其他健康节点重试。
- **故障冷却（`allowed_fails` / `cooldown_time`）：** 当某个部署在 1 分钟内连续失败达到 `allowed_fails` 次（或触发 429 限流 / 鉴权失败），Router 会将其临时移出候选池 `cooldown_time` 秒，避免持续打到故障节点。
- **跨模型回退（`fallbacks`）：** 当主模型组全部节点不可用时，按预设顺序自动降级到备用模型：

```yaml
router_settings:
  routing_strategy: latency-based-routing
  num_retries: 2
  allowed_fails: 3
  cooldown_time: 60
  fallbacks:
    - {"my-chat-model": ["backup-model"]}
```

更多高级特性（包括路由分组、会话粘性 Session Affinity、流量镜像、按错误类型定制重试策略、Pre-Call 上下文窗口检查及自定义回调）请参阅[英文版完整 Router 文档](/docs/routing)。
