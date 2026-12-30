---
title: CLI 命令行快速启动代理
sidebar_label: CLI 快速开始
keywords: [command line, litellm command, run proxy, pip, uv, without docker, litellm proxy]
description: 通过 uv 或 pip 安装 LiteLLM Python 包，并使用 litellm 命令行快速启动本地 AI 网关代理。
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# 通过 litellm CLI 启动代理

将 LiteLLM 安装为 Python 包并通过 `litellm` 命令直接启动网关。如需零配置、无数据库的本地编码工具代理，请参阅 [Local Quickstart](/docs/proxy/local_quick_start)；如需带 PostgreSQL 与 Admin UI 的容器化部署，请参阅 [Docker 快速开始](/zh/docs/proxy/docker_quick_start)。

<GitHubSourceCard
  items={[
    {
      title: '代理配置参考 proxy_config.yaml',
      path: 'litellm/proxy/proxy_config.yaml',
      description: '直接在仓库中查看标准代理 YAML 配置文件。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/proxy/proxy_config.yaml',
    },
    {
      title: 'Quickstart Docker Compose',
      path: 'docker-compose.quickstart.yml',
      description: '查看包含 PostgreSQL 的容器化快速开始编排文件。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/docker/docker-compose.quickstart.yml',
    },
  ]}
/>

:::tip 正在寻找 `lite` 命令？
`lite` 用于连接已经运行中的 LiteLLM 网关，支持管理模型与密钥，或通过网关启动 Claude Code、Codex 与 OpenCode。详见 [lite CLI 文档](/docs/proxy/management_cli)。
:::

## 安装

```shell
uv tool install 'litellm[proxy]'
```

:::warning[Python 最低版本要求]
LiteLLM 1.84.0 及更高版本要求 Python {{python_min_version}} 或以上（`requires-python >={{python_min_version}}`）。`uv tool install` 会自动准备兼容的 Python 版本；直接使用旧版 Python 执行 `pip install 'litellm[proxy]'` 时，pip 会静默降级安装支持旧版 Python 的最后一个版本（1.83.9）。如遇到版本异常偏旧，请检查 `python --version` 并升级至 {{python_min_version}}+ 或改用 `uv` 后重装。{/* keep-version-note */}
:::

## 启动与测试代理

使用单个模型快速启动代理（默认监听 4000 端口）：

```shell
litellm --model huggingface/bigcode/starcoder
# INFO: Proxy running on http://0.0.0.0:4000
```

如需排查请求细节，可附加 `--detailed_debug` 参数打印完整调试日志。在新终端中执行内置测试命令即可验证连通性：

```shell
litellm --test
```

## 常见模型提供商启动示例

网关支持 LiteLLM 全部 100+ 模型提供商（完整列表见[模型提供商总览](/zh/docs/providers)）：

<Tabs>
<TabItem value="openai" label="OpenAI">

```shell
export OPENAI_API_KEY="<your-api-key>"
litellm --model {{openai_small}}
```

</TabItem>
<TabItem value="deepseek" label="DeepSeek">

```shell
export DEEPSEEK_API_KEY="<your-api-key>"
litellm --model deepseek/deepseek-v4-pro
```

</TabItem>
<TabItem value="bedrock" label="AWS Bedrock">

```shell
export AWS_ACCESS_KEY_ID="<your-access-key>"
export AWS_SECRET_ACCESS_KEY="<your-secret-key>"
export AWS_REGION_NAME="us-east-1"
litellm --model bedrock/us.anthropic.{{anthropic}}
```

</TabItem>
<TabItem value="azure" label="Azure OpenAI">

```shell
export AZURE_API_KEY="<your-api-key>"
export AZURE_API_BASE="https://<your-resource>.openai.azure.com"
litellm --model azure/<your-deployment-name>
```

</TabItem>
<TabItem value="ollama" label="Ollama">

```shell
litellm --model ollama/<ollama-model-name>
```

</TabItem>
<TabItem value="openai-compatible" label="OpenAI 兼容端点">

```shell
export OPENAI_API_KEY="<your-api-key>"
litellm --model openai/<your-model-name> --api_base <your-api-base>
```

</TabItem>
</Tabs>

## 使用 `config.yaml` 管理多模型

生产或团队共享场景建议使用配置文件声明多个模型，并通过 `--config` 启动：

```yaml title="config.yaml"
model_list:
  - model_name: deepseek-v4-pro
    litellm_params:
      model: deepseek/deepseek-v4-pro
      api_key: os.environ/DEEPSEEK_API_KEY
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

```shell
litellm --config config.yaml --port 4000
```

更多命令行参数、热重载与生产配置请参阅[英文版完整 CLI 文档](/docs/proxy/quick_start)和[完整配置参考](/docs/proxy/configs)。
