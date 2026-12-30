---
title: Docker 快速开始
sidebar_label: Docker 快速开始
description: 使用一条命令在本地启动 LiteLLM 网关与 PostgreSQL，约五分钟内通过 Admin UI 添加模型、创建虚拟密钥并发起首次请求。
---

import Image from '@theme/IdealImage';
import ThemedVideo from '@site/src/components/ThemedVideo';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import QuickStartBox from '@site/src/components/QuickStartBox';
import {OneClickDeploy} from '@site/src/components/Conversion';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# Docker 快速开始

在本地启动 LiteLLM 与 PostgreSQL，随后通过 Admin UI 添加模型、创建虚拟密钥，并从应用程序发起首次网关调用。

<QuickStartBox variant="gateway" showTitle={false} heading="一分钟启动网关" source="docker-quickstart-zh">

命令执行完成后打开 Admin UI，即可依次[添加模型](#3-add-your-first-model)、[创建虚拟密钥](#5-create-a-virtual-key)并[从应用调用网关](#6-call-the-gateway-from-your-app)。

</QuickStartBox>

## 1. 启动 LiteLLM {#1-start-litellm}

```bash
curl -sSLO https://github.com/BerriAI/litellm/raw/main/litellm/deploy/docker/docker-compose.quickstart.yml
printf 'LITELLM_MASTER_KEY=sk-%s\nLITELLM_SALT_KEY=sk-%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
docker compose -f docker-compose.quickstart.yml up -d
```

该 [Compose 文件](https://github.com/BerriAI/litellm/blob/main/litellm/deploy/docker/docker-compose.quickstart.yml) 会在 4000 端口启动完整的 LiteLLM 代理以及配套的 PostgreSQL 数据库。进入生产环境前，建议固定为经过验证的发布版本标签或镜像摘要。

如需在 Kubernetes 上部署，请参阅 [Helm 部署指南](/docs/proxy/deploy/helm)。

<GitHubSourceCard
  items={[
    {
      title: 'Quickstart Docker Compose',
      path: 'docker-compose.quickstart.yml',
      description: '运行前可先检查快速开始编排文件（4000 端口代理与 PostgreSQL）。',
      href: 'https://github.com/BerriAI/litellm/blob/main/litellm/deploy/docker/docker-compose.quickstart.yml',
    },
    {
      title: 'LiteLLM GitHub 仓库',
      path: 'BerriAI/litellm',
      description: '浏览 AI 网关源码、生产环境 Compose 配置与版本发布记录。',
      href: 'https://github.com/BerriAI/litellm',
    },
  ]}
/>

### `litellm-non_root` 镜像变更说明 {#non-root-docker-image}

**v1.111.0 之前：** 标准 `litellm` 镜像默认以 root 运行。如需非 root 运行，请使用 `ghcr.io/berriai/litellm-non_root:<tag>` 或 `docker.litellm.ai/berriai/litellm-non_root:<tag>`（例如 `v1.94.0` 或 `v1.110.1`），该镜像以 `nobody`（UID/GID `65534:65534`）运行。

**v1.111.0 及之后：** 直接使用标准镜像 `ghcr.io/berriai/litellm:<tag>` 或 `docker.litellm.ai/berriai/litellm:<tag>` 即可。该镜像默认以 `nonroot`（UID/GID `65532:65532`）运行，自该版本起 LiteLLM [不再单独发布 `litellm-non_root` 标签](/release_notes/v1.111.0/v1-111-0)。

**从 `litellm-non_root` 升级：** 默认 UID/GID 从 `65534:65534` 变更为 `65532:65532`。如果挂载文件或数据卷仅授权给 `65534`，或者 Kubernetes `securityContext` 将 `runAsUser` / `fsGroup` 固定为 `65534`，请相应调整权限，确保容器用户能够读取配置并写入所需挂载目录。

<OneClickDeploy source="docker-quickstart-zh" />

:::warning[两个核心密钥的作用]
本地命令会在 `.env` 中生成两个必需密钥；使用一键部署时，请在对应云平台的环境变量中设置它们。

`LITELLM_MASTER_KEY` 用于鉴权所有管理 API 调用，并作为默认 Admin UI 登录密码（`sk-` 前缀可选）。

`LITELLM_SALT_KEY` 用于加密你在 UI 中保存的模型提供商 API 密钥。它不支持原地轮换，请妥善保存生成的值；后续修改会导致已存储的凭据无法解密，必须重新录入。详见[密钥轮换文档](/docs/proxy/master_key_rotations)。
:::

## 2. 登录 Admin UI {#2-log-in-to-the-admin-ui}

在浏览器打开 [http://localhost:4000/ui](http://localhost:4000/ui)。用户名为 `admin`，密码为 `.env` 中的 `LITELLM_MASTER_KEY`。

<Image img={require('@site/img/ui_quickstart_login.png')} dark={require('@site/img/ui_quickstart_login_dark.png')} alt="LiteLLM Admin UI 登录页面" />

## 3. 添加第一个模型 {#3-add-your-first-model}

进入 **Models + Endpoints**，打开 **Add Model** 标签页，选择模型提供商与模型名称，并填入对应的提供商 API Key。

<Image img={require('@site/img/ui_quickstart_add_model.png')} dark={require('@site/img/ui_quickstart_add_model_dark.png')} alt="添加模型表单页面" />

点击 **Test Connect** 验证密钥连通性，然后点击 **Add Model**。添加完成后，模型会显示在 **Deployed Models** 列表中并自动关联计费单价：

<Image img={require('@site/img/ui_quickstart_models_list.png')} dark={require('@site/img/ui_quickstart_models_list_dark.png')} alt="已部署模型列表与计费数据" />

:::tip[避免在 UI 中直接保存明文提供商密钥]
如果你更希望通过环境变量管理提供商密钥，可以在 Compose 文件的 `litellm` 服务中注入环境变量（例如 `OPENAI_API_KEY: ${OPENAI_API_KEY}`），然后在 UI 的 API Key 输入框中填写 `os.environ/OPENAI_API_KEY`。
:::

## 4. 发送测试消息 {#4-send-a-test-message}

进入 **Playground**，选择刚刚添加的模型并发送一条消息。返回结果会展示延迟与 Token 统计信息：

<Image img={require('@site/img/ui_quickstart_playground.png')} dark={require('@site/img/ui_quickstart_playground_dark.png')} alt="Playground 测试响应与延迟统计" />

点击 **Get Code** 即可生成对应编程语言的调用代码。

## 5. 创建虚拟密钥 {#5-create-a-virtual-key}

不要把原始提供商 API Key 直接分发给应用或成员，而是为其签发虚拟密钥（Virtual Key）。每个虚拟密钥都可以独立配置预算上限、限流策略和可用模型列表，并自动统计消费。

进入 **Virtual Keys**，点击 **+ Create New Key**，填写名称后点击 **Create Key**：

<Image img={require('@site/img/ui_quickstart_create_key.png')} dark={require('@site/img/ui_quickstart_create_key_dark.png')} alt="保存新建虚拟密钥弹窗" />

请立即复制保存该密钥，系统仅展示一次。

## 6. 从应用调用网关 {#6-call-the-gateway-from-your-app}

LiteLLM 网关完全兼容 OpenAI 协议，将任意 OpenAI SDK 的 `base_url` 指向 `http://localhost:4000` 并传入虚拟密钥即可直接调用。

<Tabs>
<TabItem value="curl" label="curl">

```bash
curl http://localhost:4000/v1/chat/completions \
  -H 'Authorization: Bearer <your-virtual-key>' \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "{{openai_large}}",
    "messages": [{"role": "user", "content": "用五个字打个招呼。"}]
  }'
```

</TabItem>
<TabItem value="python" label="OpenAI Python SDK">

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://localhost:4000",
    api_key="<your-virtual-key>",
)

response = client.chat.completions.create(
    model="{{openai_large}}",
    messages=[{"role": "user", "content": "用五个字打个招呼。"}],
)
print(response.choices[0].message.content)
```

</TabItem>
<TabItem value="js" label="OpenAI JS SDK">

```javascript
import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "http://localhost:4000",
  apiKey: "<your-virtual-key>",
});

const response = await client.chat.completions.create({
  model: "{{openai_large}}",
  messages: [{ role: "user", content: "用五个字打个招呼。" }],
});
console.log(response.choices[0].message.content);
```

</TabItem>
</Tabs>

## 完整端到端演示

<ThemedVideo
  src={require('@site/img/ui_quickstart_flow.mp4')}
  dark={require('@site/img/ui_quickstart_flow_dark.mp4')}
  poster={require('@site/img/ui_quickstart_flow_poster.png')}
  darkPoster={require('@site/img/ui_quickstart_flow_poster_dark.png')}
  title="完整流程：添加模型、Playground 测试与创建虚拟密钥"
/>

## 无数据库模式运行

如果只需要统一的 API 代理，暂不需要基于数据库的模型管理、虚拟密钥或费用追踪，可以直接挂载配置文件启动同一镜像：

```yaml
# litellm_config.yaml
model_list:
  - model_name: {{openai_large}}
    litellm_params:
      model: openai/{{openai_large}}
      api_key: os.environ/OPENAI_API_KEY
```

```bash
export OPENAI_API_KEY="<your-openai-key>"
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 24)"

docker run \
  -v "$PWD/litellm_config.yaml:/app/config.yaml:ro" \
  -e OPENAI_API_KEY \
  -e LITELLM_MASTER_KEY \
  -p 127.0.0.1:4000:4000 \
  docker.litellm.ai/berriai/litellm:latest \
  --config /app/config.yaml
```

在此模式下，请求使用 Master Key 鉴权。所有配置项请参阅[完整配置参考](/docs/proxy/configs)。

:::warning[无数据库模式下不会强制执行预算上限]

`litellm_settings.max_budget` 依赖数据库加载历史花费并强制执行全局预算。未连接数据库时，即使配置了 `max_budget: 100`，消费超过 100 美元后网关仍会继续放行请求，启动时代理会打印一次性警告日志。

虚拟密钥同样依赖数据库，无数据库时携带虚拟密钥的请求会返回 `No connected db.`。Master Key 本身不设预算上限。如需启用 LiteLLM 预算控制，请连接 PostgreSQL 数据库。

:::

## 下一步

继续阅读[生产部署指南](/zh/docs/proxy/deploy)了解 Helm 与 Terraform 部署方案，或查看[生产最佳实践清单](/docs/proxy/prod)完成安全加固与性能调优。仓库中的 [docker-compose.yml](https://github.com/BerriAI/litellm/blob/main/litellm/deploy/compose/docker-compose.yml) 还提供了包含数据库、Redis 和 Prometheus 的完整编排示例。
