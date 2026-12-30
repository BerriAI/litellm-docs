---
title: Admin UI 控制台快速开始
sidebar_label: Admin UI 控制台
keywords: [admin ui, proxy dashboard, admin console, 管理后台]
description: 启动并登录 LiteLLM Admin UI 控制台，安全切换至个人管理员账号、配置应急账号、登录防爆破限流与模型管理。
---

import Image from '@theme/IdealImage';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import GitHubSourceCard from '@site/src/components/GitHubSourceCard';

# Admin UI 控制台快速开始

通过内置的 Admin UI 可视化创建虚拟密钥、追踪消费并动态添加模型，无需手动编写配置文件或频繁调用管理 API。

<Image img={require('@site/img/litellm_ui_create_key.png')} dark={require('@site/img/litellm_ui_create_key_dark.png')} alt="Admin UI 虚拟密钥页面与新建密钥按钮" />

<GitHubSourceCard
  items={[
    {
      title: 'LiteLLM GitHub 仓库',
      path: 'BerriAI/litellm',
      description: '浏览开源 AI 网关仓库、快速开始指南与社区议题。',
      href: 'https://github.com/BerriAI/litellm',
    },
    {
      title: '最新版本发布',
      path: 'BerriAI/litellm/releases',
      description: '查看近期 Admin UI 更新、容器镜像标签与发布日志。',
      href: 'https://github.com/BerriAI/litellm/releases',
    },
  ]}
/>

## 前置条件

- 已配置代理 Master Key（`LITELLM_MASTER_KEY`）
- 已连接 PostgreSQL 数据库（详见[虚拟密钥配置](/zh/docs/proxy/virtual_keys#setup)）

### 1. 启动代理

```bash
litellm --config /path/to/config.yaml

# INFO: Proxy running on http://0.0.0.0:4000
```

### 2. 打开 Admin UI

在浏览器访问 `<proxy_base_url>/ui`（本地默认地址为 `http://localhost:4000/ui`），也可以在 `http://localhost:4000/` 的 API 文档首页点击 Admin Panel 链接进入。

### 3. 首次初始化登录

默认情况下，UI 支持使用环境变量凭据完成首次登录：用户名为 `UI_USERNAME`（默认 `admin`），密码为 `UI_PASSWORD`；如果未设置 `UI_PASSWORD`，则默认使用 `LITELLM_MASTER_KEY` 作为密码。通过该方式登录的会话拥有代理管理员权限。

```shell
export LITELLM_MASTER_KEY="sk-$(openssl rand -hex 32)" # 代理 Master Key，需以 sk- 开头
export UI_USERNAME="admin"                             # 首次引导登录用户名
export UI_PASSWORD="<paste-a-strong-password>"         # 首次引导登录密码
```

:::warning[环境变量凭据仅用于初始化引导]
环境变量登录属于共享明文凭据，无法按个人轮换，也无法区分具体操作人。首次登录后请按下方步骤创建个人 `proxy_admin` 账号并关闭环境变量登录；在关闭之前，控制台会持续向所有管理员显示安全提示横幅。
:::

### 4. 创建个人管理员账号并关闭环境变量登录

使用引导凭据登录后，前往 **Internal Users** -> **+ Invite User**，创建角色为 `proxy_admin` 的个人账号，打开生成的邀请链接设置密码（也可通过 `POST /user/new` 指定 `user_role: "proxy_admin"`，详见[邀请用户文档](/docs/proxy/self_serve)）。先退出登录并用新创建的邮箱和密码确认能够正常登录。

确认无误后，在 `config.yaml` 中关闭环境变量登录并重启代理：

```yaml
general_settings:
  master_key: os.environ/LITELLM_MASTER_KEY
  disable_env_credential_login: true
```

重启后，使用 `UI_USERNAME`/`UI_PASSWORD` 或 Master Key 登录 UI 会被拒绝（返回 `401 Invalid credentials used to access UI`），安全警告横幅随即消失，系统仅允许数据库用户以及已配置的 [SSO](/docs/proxy/admin_ui_sso) 账号登录。此时可安全移除环境变量中的 `UI_USERNAME` 和 `UI_PASSWORD`。

:::note
请务必先创建带密码的 `proxy_admin` 用户，再启用 `disable_env_credential_login`。若误锁死登录入口，可通过 Master Key 调用接口或修改配置关闭该选项后重启恢复。
:::

如果已启用企业单点登录（SSO），`disable_password_login_when_sso_enabled` 也会自动拦截所有用户名密码登录。详见 [Admin UI SSO 配置](/docs/proxy/admin_ui_sso)。

### 5. 自定义根路径重定向

当 `DOCS_URL` 不为 `"/"` 时，可以通过 `ROOT_REDIRECT_URL` 将根路径（`/`）自动重定向到 `/ui`：

```shell
DOCS_URL="/docs"
ROOT_REDIRECT_URL="/ui"
```

## 为 SSO 故障保留应急管理员账号（Break-Glass）

如果团队平时全部通过 SSO 登录且已开启 `disable_env_credential_login`，建议保留一个带密码的 `proxy_admin` 数据库账号用于 SSO 服务中断时应急登录，并将凭据存入企业密码库。该账号通过 `/fallback/login` 使用邮箱和密码登录，不受 `disable_env_credential_login` 限制。请为其分配一个 SSO 体系中不存在的专用邮箱（例如 `breakglass-admin@example.com`），避免与 SSO 登录账号冲突。

在控制台进入 **Internal Users** -> **+ Invite User**，角色设为 **Admin (All Permissions)**。若已启用 SSO，创建后在该用户行的操作菜单中选择 **Reset password**，并在隐私窗口中打开重置链接设置密码。

也可以通过 Master Key 调用管理 API 创建并设置密码（需满足默认密码强度策略：至少 12 位且包含大小写字母、数字和特殊字符）：

```bash
curl -X POST "$PROXY_BASE_URL/user/new" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "breakglass-admin", "user_email": "breakglass-admin@example.com", "user_role": "proxy_admin", "auto_create_key": false}'

curl -X POST "$PROXY_BASE_URL/user/update" \
  -H "Authorization: Bearer $LITELLM_MASTER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "breakglass-admin", "password": "<strong-password>"}'
```

从 v1.104.0 起，通过 `/user/update` 设置的密码会在首次登录 `/fallback/login` 时要求修改，请在创建后立即完成一次应急登录验证并将最终密码存入密码库。注意：如果开启了 `disable_password_login_when_sso_enabled`，该应急账号也无法使用密码登录。

## 登录失败次数限制 {#limit-failed-sign-in-attempts}

Admin UI 默认按客户端来源 IP 统计用户名/密码登录失败次数：60 秒内同一 IP 失败超过 10 次将封禁该 IP 5 分钟；单个用户名在同 IP 下的默认容忍次数为总上限的一半（5 次）。封禁期间登录请求会直接返回 `429 Too many failed sign-in attempts` 及 `Retry-After` 响应头，但不会影响 Master Key 作为 API Bearer Token 的正常调用。

当网关连接 Redis 时，失败计数在所有副本间共享。如果网关部署在负载均衡器或反向代理之后，请配置 `trusted_proxy_ranges` 以准确提取真实客户端 IP：

```yaml
general_settings:
  trusted_proxy_ranges: ["10.0.0.0/8"]        # 直连场景设为 []
  max_failed_login_attempts_per_source: 10    # 默认值；单用户名限额为其一半
  failed_login_window_seconds: 60             # 默认值
  failed_login_block_seconds: 300             # 默认值
  max_failed_login_attempts_per_source_overrides:
    "203.0.113.7": 50                         # 多位管理员共享的 NAT 出口
    "192.0.2.0/24": 100                       # 最长前缀优先匹配
    "198.51.100.4": 0                         # 设为 0 表示豁免限制
```

如需全局关闭登录限流，可在启动环境中设置 `LITELLM_DISABLE_LOGIN_RATE_LIMIT=true`。更多安全说明参阅[安全最佳实践](/docs/proxy/security_best_practices#limit-failed-admin-ui-sign-in-attempts)。

## 模型管理与禁用 UI

在 Admin UI 中你可以动态添加模型（无需重启网关）、通过 [AI Hub](/docs/proxy/ai_hub) 向内部开发者公开可用模型与 Agent，或通过[模型价格同步](/docs/proxy/keep_prices_up_to_date)保持计费表最新。详见[模型管理文档](/docs/proxy/model_management)。

如果安全策略要求彻底关闭 Web 控制台，在环境变量中设置 `DISABLE_ADMIN_UI="True"` 即可禁用 Admin UI：

<Image img={require('@site/img/admin_ui_disabled.png')} dark={require('@site/img/admin_ui_disabled_dark.png')} alt="Admin UI 已禁用提示页面" />
